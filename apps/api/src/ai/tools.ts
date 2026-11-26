import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { eq, leads, type Db, type Lead, type Organization } from '@zeromiss/db';
import { HANDOFF_REASONS, type HandoffReason, type HandoffResult } from '../leads/handoff.ts';
import { formatListing, searchListings } from '../leads/listings.ts';
import { isHot, LeadUpdate, nextStatus, toLeadPatch } from '../leads/qualify.ts';
import type { Logger } from '../logger.ts';

/** Tool order is fixed so the cached prefix (tools -> system) stays byte-identical. */
export const TOOL_DEFS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'update_lead',
    description:
      'Save facts you just learned about the lead. Send only fields that are new or changed. Returns the lead status; if it says HOT, hand off.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        name: { type: 'string', description: 'First name if they shared it' },
        intent: { type: 'string', enum: ['buy', 'rent'] },
        budget_aed: {
          type: 'integer',
          description: 'Max budget in AED (purchase price, or yearly rent for tenants)',
        },
        payment: { type: 'string', enum: ['cash', 'mortgage'] },
        areas: {
          type: 'array',
          items: { type: 'string' },
          description: 'Dubai areas, e.g. "Dubai Marina"',
        },
        beds: { type: 'integer', description: 'Bedrooms; 0 = studio' },
        timeline: { type: 'string', description: 'Their words, e.g. "next month"' },
        timeline_months: { type: 'integer', description: 'Timeline normalized to months from now' },
        wants_viewing: { type: 'boolean' },
        language: { type: 'string', enum: ['en', 'ar'] },
      },
    },
  },
  {
    name: 'search_listings',
    description:
      "Search this brokerage's active listings. Only quote facts that appear in the results.",
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        purpose: { type: 'string', enum: ['sale', 'rent'] },
        area: { type: 'string', description: 'Area or community name' },
        beds: { type: 'integer', description: '0 = studio' },
        min_price_aed: { type: 'integer' },
        max_price_aed: { type: 'integer' },
      },
    },
  },
  {
    name: 'handoff_to_agent',
    description:
      'Hand the conversation to a human agent and notify them on WhatsApp. Use for hot leads, requests for a human, anger, negotiation, or questions you cannot answer.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        reason: { type: 'string', enum: [...HANDOFF_REASONS] },
        summary: {
          type: 'string',
          description:
            'One line for the agent: intent, beds, area, budget, payment, timeline, viewing wish.',
        },
      },
      required: ['reason', 'summary'],
    },
  },
];

const SearchInput = z
  .object({
    purpose: z.enum(['sale', 'rent']),
    area: z.string().trim().min(1).max(60),
    beds: z.number().int().min(0).max(10),
    min_price_aed: z.number().int().nonnegative(),
    max_price_aed: z.number().int().positive(),
  })
  .partial()
  .strict();

const HandoffInput = z.object({
  reason: z.enum(HANDOFF_REASONS),
  summary: z.string().trim().min(3).max(500),
});

export interface ToolContext {
  db: Db;
  org: Pick<Organization, 'id'>;
  /** Mutable holder so tools always see the latest lead row. */
  lead: { current: Lead };
  handoff: (lead: Lead, reason: HandoffReason, summary: string) => Promise<HandoffResult>;
  logger: Logger;
}

export interface ToolOutcome {
  content: string;
  isError?: boolean;
}

export type ToolExecutor = (name: string, input: unknown) => Promise<ToolOutcome>;

const invalid = (err: z.ZodError): ToolOutcome => ({
  content: `Invalid input: ${err.issues.map((i) => `${i.path.join('.') || 'input'} ${i.message}`).join('; ')}`,
  isError: true,
});

export function createToolExecutor(ctx: ToolContext): ToolExecutor {
  return async (name, input) => {
    switch (name) {
      case 'update_lead': {
        const parsed = LeadUpdate.safeParse(input);
        if (!parsed.success) return invalid(parsed.error);
        const patch = toLeadPatch(parsed.data);
        const merged = { ...ctx.lead.current, ...patch };
        const status = nextStatus(merged);
        const [row] = await ctx.db
          .update(leads)
          .set({ ...patch, status })
          .where(eq(leads.id, ctx.lead.current.id))
          .returning();
        if (row) ctx.lead.current = row;
        const hot = isHot(merged) && status !== 'handed_off';
        return {
          content: hot
            ? `Saved. Lead is now HOT. Call handoff_to_agent with reason "hot" and a one-line summary.`
            : `Saved. Status: ${status}.`,
        };
      }

      case 'search_listings': {
        const parsed = SearchInput.safeParse(input);
        if (!parsed.success) return invalid(parsed.error);
        const q = parsed.data;
        const rows = await searchListings(ctx.db, ctx.org.id, {
          purpose: q.purpose,
          areas: q.area ? [q.area] : undefined,
          beds: q.beds,
          minPriceAed: q.min_price_aed,
          maxPriceAed: q.max_price_aed,
          limit: 5,
        });
        return {
          content: rows.length
            ? rows.map(formatListing).join('\n')
            : 'No matching listings. Do not invent any; offer to have an agent look for options.',
        };
      }

      case 'handoff_to_agent': {
        const parsed = HandoffInput.safeParse(input);
        if (!parsed.success) return invalid(parsed.error);
        if (ctx.lead.current.status === 'handed_off') {
          return { content: 'Already handed off. Reassure them an agent will be in touch.' };
        }
        const res = await ctx.handoff(ctx.lead.current, parsed.data.reason, parsed.data.summary);
        ctx.lead.current = {
          ...ctx.lead.current,
          status: 'handed_off',
          handoffReason: parsed.data.reason,
          handoffSummary: parsed.data.summary,
        };
        return {
          content: res.agentName
            ? `Handed off to agent ${res.agentName}. Tell them ${res.agentName} from the team will contact them shortly on WhatsApp.`
            : 'Handed off to the team. Tell them an agent will contact them shortly on WhatsApp.',
        };
      }

      default:
        return { content: `Unknown tool: ${name}`, isError: true };
    }
  };
}
