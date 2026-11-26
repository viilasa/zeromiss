import { and, agents, count, eq, leads, type Agent, type Db, type Lead } from '@zeromiss/db';
import type { Logger } from '../logger.ts';
import type { GraphClient, WaCredentials } from '../whatsapp/graph.ts';

export const HANDOFF_REASONS = [
  'hot',
  'human_requested',
  'angry',
  'negotiation',
  'unsure',
  'other',
] as const;
export type HandoffReason = (typeof HANDOFF_REASONS)[number];

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Prefers active agents covering one of the lead's areas, then the least-loaded one.
 * `load` = open leads currently assigned per agent id.
 */
export function pickAgent(
  candidates: Pick<Agent, 'id' | 'areas' | 'active'>[],
  leadAreas: string[],
  load: Map<string, number>,
): string | undefined {
  const active = candidates.filter((a) => a.active);
  if (!active.length) return undefined;
  const wanted = new Set(leadAreas.map(norm));
  const covering = active.filter((a) => a.areas.some((x) => wanted.has(norm(x))));
  const pool = covering.length ? covering : active;
  return [...pool].sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0))[0]?.id;
}

export interface HandoffDeps {
  db: Db;
  graph: GraphClient;
  logger: Logger;
  creds: WaCredentials;
  template: { name: string; lang: string };
  founderWhatsapp: string | undefined;
}

export interface HandoffResult {
  agentName: string | null;
  notified: boolean;
}

/** Assigns an agent, marks the lead handed_off and notifies the agent via an approved template. */
export async function handoffLead(
  deps: HandoffDeps,
  lead: Lead,
  reason: HandoffReason,
  summary: string,
): Promise<HandoffResult> {
  const { db, graph, logger, creds, template } = deps;

  let agent: Agent | undefined;
  if (lead.assignedAgentId) {
    [agent] = await db.select().from(agents).where(eq(agents.id, lead.assignedAgentId)).limit(1);
  }
  if (!agent?.active) {
    const orgAgents = await db.select().from(agents).where(eq(agents.orgId, lead.orgId));
    const loadRows = await db
      .select({ agentId: leads.assignedAgentId, n: count() })
      .from(leads)
      .where(and(eq(leads.orgId, lead.orgId), eq(leads.status, 'handed_off')))
      .groupBy(leads.assignedAgentId);
    const load = new Map(loadRows.flatMap((r) => (r.agentId ? [[r.agentId, r.n] as const] : [])));
    const id = pickAgent(orgAgents, lead.areas, load);
    agent = orgAgents.find((a) => a.id === id);
  }

  await db
    .update(leads)
    .set({
      status: 'handed_off',
      assignedAgentId: agent?.id ?? null,
      handoffReason: reason,
      handoffSummary: summary,
      handedOffAt: new Date(),
    })
    .where(eq(leads.id, lead.id));

  const to = agent?.whatsappNumber ?? deps.founderWhatsapp;
  if (!to) {
    logger.error({ leadId: lead.id }, 'handoff: no active agent and no FOUNDER_WHATSAPP set');
    return { agentName: null, notified: false };
  }

  const label = reason === 'hot' ? '🔥 Hot lead' : `Lead needs you (${reason.replace('_', ' ')})`;
  try {
    // Agent notifications are business-initiated, so they must use an approved template.
    await graph.sendTemplate(creds, to.replace(/^\+/, ''), template.name, template.lang, [
      { type: 'text', text: `${label}: ${lead.name ?? `+${lead.waId}`}` },
      { type: 'text', text: summary.slice(0, 900) },
      { type: 'text', text: `https://wa.me/${lead.waId}` },
    ]);
    logger.info({ leadId: lead.id, agentId: agent?.id, reason }, 'handoff notified');
    return { agentName: agent?.name ?? null, notified: true };
  } catch (err) {
    logger.error({ err, leadId: lead.id }, 'handoff notification failed');
    return { agentName: agent?.name ?? null, notified: false };
  }
}
