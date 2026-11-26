import { PgBoss } from 'pg-boss';
import { z } from 'zod';
import type { Logger } from './logger.ts';

export const QUEUES = {
  inbound: 'inbound-message',
} as const;

export const InboundJob = z.object({
  messageId: z.string().uuid(),
  leadId: z.string().uuid(),
});
export type InboundJob = z.infer<typeof InboundJob>;

/** Small wait before processing so a burst of messages ("hi" / "2BR" / "marina") gets one reply. */
export const INBOUND_DEBOUNCE_SECONDS = 2;

export async function createBoss(connectionString: string, logger: Logger): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString, max: 5 });
  boss.on('error', (err) => logger.error({ err }, 'pg-boss error'));
  await boss.start();
  if (!(await boss.getQueue(QUEUES.inbound))) {
    await boss.createQueue(QUEUES.inbound, {
      // One job at a time per lead (singletonKey = leadId), in order.
      policy: 'key_strict_fifo',
      retryLimit: 3,
      retryDelay: 5,
      retryBackoff: true,
    });
  }
  return boss;
}

export function createEnqueue(boss: PgBoss) {
  return async (job: InboundJob): Promise<void> => {
    await boss.send(QUEUES.inbound, job, {
      singletonKey: job.leadId,
      startAfter: INBOUND_DEBOUNCE_SECONDS,
    });
  };
}
export type Enqueue = ReturnType<typeof createEnqueue>;
