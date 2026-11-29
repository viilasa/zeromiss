import type Anthropic from '@anthropic-ai/sdk';
import {
  and,
  desc,
  eq,
  gt,
  leads,
  messages,
  organizations,
  type Db,
  type Lead,
} from '@zeromiss/db';
import { runAgent, type AgentModels } from '../ai/agent.ts';
import { toClaudeHistory } from '../ai/history.ts';
import { renderContext, renderSystemPrompt } from '../ai/prompt.ts';
import { createToolExecutor } from '../ai/tools.ts';
import { decrypt } from '../lib/crypto.ts';
import { handoffLead, type HandoffDeps } from '../leads/handoff.ts';
import { searchListings } from '../leads/listings.ts';
import { fallbackSummary, isHot } from '../leads/qualify.ts';
import type { Logger } from '../logger.ts';
import type { InboundJob } from '../queue.ts';
import { SANDBOX_SOURCE } from '../constants.ts';
import type { GraphClient, WaCredentials } from '../whatsapp/graph.ts';

const HISTORY_LIMIT = 30;
const FREE_FORM_WINDOW_MS = 24 * 60 * 60 * 1000;
const WA_TEXT_LIMIT = 4096;

export interface InboundDeps {
  db: Db;
  anthropic: Anthropic;
  graph: GraphClient;
  /** Always dry-run: used for dashboard test-chat leads so nothing reaches WhatsApp. */
  sandboxGraph: GraphClient;
  logger: Logger;
  models: AgentModels;
  encryptionKey: Buffer | null;
  /** Contents of ai/prompts/system.md. */
  systemTemplate: string;
  template: { name: string; lang: string };
  founderWhatsapp: string | undefined;
}

export type InboundOutcome =
  | 'replied'
  | 'no_reply'
  | 'skipped_missing'
  | 'skipped_newer'
  | 'skipped_answered'
  | 'skipped_handed_off'
  | 'skipped_window';

export async function handleInboundMessage(
  deps: InboundDeps,
  job: InboundJob,
): Promise<InboundOutcome> {
  const { db, logger } = deps;
  const log = logger.child({ leadId: job.leadId, messageId: job.messageId });

  const [row] = await db
    .select({ message: messages, lead: leads, org: organizations })
    .from(messages)
    .innerJoin(leads, eq(messages.leadId, leads.id))
    .innerJoin(organizations, eq(leads.orgId, organizations.id))
    .where(eq(messages.id, job.messageId))
    .limit(1);
  if (!row) return 'skipped_missing';
  const { message, org } = row;
  let lead: Lead = row.lead;

  // A newer inbound message exists: its job will answer the whole burst.
  const [newer] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.leadId, lead.id),
        eq(messages.direction, 'in'),
        gt(messages.createdAt, message.createdAt),
      ),
    )
    .limit(1);
  if (newer) return 'skipped_newer';

  // Already replied after this message (e.g. a retry after the send succeeded).
  const [answered] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.leadId, lead.id),
        eq(messages.direction, 'out'),
        gt(messages.createdAt, message.createdAt),
      ),
    )
    .limit(1);
  if (answered) return 'skipped_answered';

  if (lead.status === 'handed_off' || lead.status === 'closed') {
    log.info({ status: lead.status }, 'lead owned by a human, AI stays quiet');
    return 'skipped_handed_off';
  }

  const lastInbound = lead.lastInboundAt ?? message.createdAt;
  if (Date.now() - lastInbound.getTime() > FREE_FORM_WINDOW_MS) {
    log.warn('outside 24h window; free-form reply not allowed');
    return 'skipped_window';
  }

  const sandbox = lead.source === SANDBOX_SOURCE;
  const graph = sandbox ? deps.sandboxGraph : deps.graph;
  const creds: WaCredentials = {
    phoneNumberId: org.waPhoneNumberId ?? 'unknown',
    accessToken:
      org.waAccessToken && deps.encryptionKey
        ? decrypt(org.waAccessToken, deps.encryptionKey)
        : null,
  };
  if (!sandbox) void graph.markReadWithTyping(creds, message.waMessageId ?? '');

  const recent = await db
    .select({ direction: messages.direction, sender: messages.sender, body: messages.body })
    .from(messages)
    .where(eq(messages.leadId, lead.id))
    .orderBy(desc(messages.createdAt))
    .limit(HISTORY_LIMIT);
  const history = toClaudeHistory(recent.reverse());
  if (!history.length) return 'no_reply';

  const matches = await searchListings(db, org.id, {
    purpose: lead.intent === 'buy' ? 'sale' : lead.intent === 'rent' ? 'rent' : undefined,
    areas: lead.areas,
    beds: lead.beds ?? undefined,
    maxPriceAed: lead.budgetAed ? Math.round(lead.budgetAed * 1.1) : undefined,
    limit: 5,
  });

  const handoffDeps: HandoffDeps = {
    db,
    graph,
    logger: log,
    creds,
    template: deps.template,
    founderWhatsapp: deps.founderWhatsapp,
  };
  const leadRef = { current: lead };
  const execute = createToolExecutor({
    db,
    org,
    lead: leadRef,
    logger: log,
    handoff: (l, reason, summary) => handoffLead(handoffDeps, l, reason, summary),
  });

  const started = Date.now();
  const result = await runAgent({
    client: deps.anthropic,
    models: deps.models,
    systemStable: renderSystemPrompt(deps.systemTemplate, org),
    systemContext: renderContext(org, lead, matches),
    history,
    execute,
    logger: log,
  });
  lead = leadRef.current;
  log.info(
    {
      model: result.model,
      iterations: result.iterations,
      tools: result.toolCalls,
      usage: result.usage,
      ms: Date.now() - started,
    },
    'agent finished',
  );

  // Safety net: hot by the rule but the model didn't hand off.
  if (isHot(lead) && lead.status !== 'handed_off') {
    log.info('hot lead without handoff call; handing off automatically');
    await handoffLead(handoffDeps, lead, 'hot', fallbackSummary(lead));
  }

  if (!result.reply) return 'no_reply';

  const body = result.reply.slice(0, WA_TEXT_LIMIT);
  const waMessageId = await graph.sendText(creds, lead.waId, body);
  await db.insert(messages).values({
    leadId: lead.id,
    direction: 'out',
    sender: 'ai',
    body,
    waMessageId,
  });
  return 'replied';
}
