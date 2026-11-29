import Anthropic from '@anthropic-ai/sdk';
import { createDb } from '@zeromiss/db';
import { loadEnv } from './env.node.ts';
import { SYSTEM_TEMPLATE } from './ai/prompt-file.ts';
import { handleInboundMessage, type InboundDeps } from './jobs/inbound-message.ts';
import { parseKey } from './lib/crypto.ts';
import { createLogger } from './logger.ts';
import { createBoss, InboundJob, QUEUES } from './queue.ts';
import { createGraphClient } from './whatsapp/graph.ts';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL, env.NODE_ENV === 'development').child({ svc: 'worker' });

if (!env.ANTHROPIC_API_KEY) {
  logger.fatal('ANTHROPIC_API_KEY is not set. The worker cannot reply to leads.');
  if (env.NODE_ENV === 'production') process.exit(1);
  // In dev, stay up (so `pnpm dev` keeps web + api running); messages wait in the queue.
  logger.warn('Add ANTHROPIC_API_KEY to .env and restart `pnpm dev`. Waiting...');
  setInterval(() => {}, 60_000);
  await new Promise<void>((resolve) => process.once('SIGINT', resolve));
  process.exit(0);
}

const { db, sql } = createDb(env.DATABASE_URL);
const boss = await createBoss(env.DATABASE_URL, logger);

const deps: InboundDeps = {
  db,
  anthropic: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 30_000 }),
  graph: createGraphClient({ graphVersion: env.WA_GRAPH_VERSION, dryRun: env.WA_DRY_RUN, logger }),
  sandboxGraph: createGraphClient({ graphVersion: env.WA_GRAPH_VERSION, dryRun: true, logger }),
  logger,
  models: { primary: env.AI_MODEL, fallback: env.AI_FALLBACK_MODEL },
  encryptionKey: env.ENCRYPTION_KEY ? parseKey(env.ENCRYPTION_KEY) : null,
  systemTemplate: SYSTEM_TEMPLATE,
  template: { name: env.WA_AGENT_TEMPLATE, lang: env.WA_AGENT_TEMPLATE_LANG },
  founderWhatsapp: env.FOUNDER_WHATSAPP,
};

await boss.work<InboundJob>(
  QUEUES.inbound,
  { batchSize: 1, localConcurrency: 5, pollingIntervalSeconds: 0.5 },
  async ([job]) => {
    if (!job) return;
    const data = InboundJob.parse(job.data);
    const outcome = await handleInboundMessage(deps, data);
    logger.info({ jobId: job.id, ...data, outcome }, 'inbound job done');
    return { outcome };
  },
);

logger.info(
  { models: deps.models, dryRun: env.WA_DRY_RUN },
  `worker listening on queue "${QUEUES.inbound}"`,
);

const shutdown = () => {
  logger.info('worker shutting down');
  void Promise.allSettled([boss.stop({ graceful: true }), sql.end()]).finally(() =>
    process.exit(0),
  );
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
