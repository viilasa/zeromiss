import { and, eq, lt, messages, sql, type Db } from '@zeromiss/db';

export const MAX_AI_ATTEMPTS = 3;

/**
 * Atomically counts an attempt; returns false when the cap is reached
 * (so a message that keeps failing doesn't loop forever).
 */
export async function claimAttempt(db: Db, messageId: string): Promise<boolean> {
  const rows = await db
    .update(messages)
    .set({ aiAttempts: sql`${messages.aiAttempts} + 1` })
    .where(and(eq(messages.id, messageId), lt(messages.aiAttempts, MAX_AI_ATTEMPTS)))
    .returning({ id: messages.id });
  return rows.length > 0;
}

export interface UnansweredJob {
  messageId: string;
  leadId: string;
}

/**
 * Inbound messages that are still the last word in their conversation (no reply after them),
 * older than 90s (so in-flight processing isn't duplicated) and younger than 15 min.
 */
export async function findUnanswered(db: Db, limit = 5): Promise<UnansweredJob[]> {
  const rows = await db.execute<{ message_id: string; lead_id: string }>(sql`
    select m.id as message_id, m.lead_id
    from messages m
    join leads l on l.id = m.lead_id
    where m.direction = 'in'
      and m.ai_attempts < ${MAX_AI_ATTEMPTS}
      and m.created_at between now() - interval '15 minutes' and now() - interval '90 seconds'
      and l.status not in ('handed_off', 'closed')
      and not exists (
        select 1 from messages o where o.lead_id = m.lead_id and o.created_at > m.created_at
      )
    order by m.created_at
    limit ${limit}
  `);
  return rows.map((r) => ({ messageId: r.message_id, leadId: r.lead_id }));
}
