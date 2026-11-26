import { eq, leads, messages, organizations, sql, webhookEvents, type Db } from '@zeromiss/db';
import type { Logger } from './logger.ts';
import type { Enqueue } from './queue.ts';
import { extractMessages, type WebhookPayload } from './whatsapp/payload.ts';

export interface IngestResult {
  received: number;
  enqueued: number;
}

/**
 * Persists a verified webhook and enqueues one job per *new* inbound message.
 * Idempotent: Meta retries are deduped by the unique messages.wa_message_id.
 */
export async function ingestWebhook(
  db: Db,
  enqueue: Enqueue,
  logger: Logger,
  payload: WebhookPayload,
): Promise<IngestResult> {
  const [event] = await db
    .insert(webhookEvents)
    .values({ payload })
    .returning({ id: webhookEvents.id });

  const inbound = extractMessages(payload);
  let enqueued = 0;

  for (const m of inbound) {
    const [org] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.waPhoneNumberId, m.phoneNumberId))
      .limit(1);
    if (!org) {
      logger.warn({ phoneNumberId: m.phoneNumberId }, 'message for unknown phone number, ignoring');
      continue;
    }

    const [lead] = await db
      .insert(leads)
      .values({
        orgId: org.id,
        waId: m.from,
        name: m.profileName,
        source: m.source,
        lastInboundAt: m.timestamp,
      })
      .onConflictDoUpdate({
        target: [leads.orgId, leads.waId],
        set: {
          name: sql`coalesce(${leads.name}, excluded.name)`,
          lastInboundAt: sql`greatest(${leads.lastInboundAt}, excluded.last_inbound_at)`,
        },
      })
      .returning({ id: leads.id });
    if (!lead) continue;

    const [msg] = await db
      .insert(messages)
      .values({
        leadId: lead.id,
        direction: 'in',
        sender: 'lead',
        body: m.body,
        waMessageId: m.waMessageId,
        createdAt: m.timestamp,
      })
      .onConflictDoNothing({ target: messages.waMessageId })
      .returning({ id: messages.id });

    if (!msg) {
      logger.debug({ waMessageId: m.waMessageId }, 'duplicate message, skipped');
      continue;
    }
    await enqueue({ messageId: msg.id, leadId: lead.id });
    enqueued++;
  }

  if (event) {
    await db
      .update(webhookEvents)
      .set({ processedAt: new Date() })
      .where(eq(webhookEvents.id, event.id));
  }
  return { received: inbound.length, enqueued };
}
