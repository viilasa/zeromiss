import { serve } from '@hono/node-server';
import { createDb } from '@zeromiss/db';
import { createApp } from './app.ts';
import { createTokenVerifier } from './auth.ts';
import { parseKey } from './lib/crypto.ts';
import { loadEnv } from './env.node.ts';
import { ingestWebhook } from './ingest.ts';
import { createLogger } from './logger.ts';
import { createBoss, createEnqueue } from './queue.ts';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL, env.NODE_ENV === 'development').child({ svc: 'api' });
const { db, sql } = createDb(env.DATABASE_URL);
const boss = await createBoss(env.DATABASE_URL, logger);
const enqueue = createEnqueue(boss);

if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
  logger.warn('SUPABASE_URL / SUPABASE_ANON_KEY missing: sign-in and the app API are disabled');
}
const verify =
  env.SUPABASE_URL && env.SUPABASE_ANON_KEY
    ? createTokenVerifier({
        supabaseUrl: env.SUPABASE_URL,
        publishableKey: env.SUPABASE_ANON_KEY,
        logger,
      })
    : null;

const app = createApp({
  db,
  logger,
  webOrigins: env.WEB_ORIGIN.split(',').map((o) => o.trim()),
  appApi: verify
    ? {
        verify,
        enqueue,
        embeddedSignup:
          env.META_APP_ID && env.WA_APP_SECRET && env.ENCRYPTION_KEY
            ? {
                appId: env.META_APP_ID,
                appSecret: env.WA_APP_SECRET,
                graphVersion: env.WA_GRAPH_VERSION,
                encryptionKey: parseKey(env.ENCRYPTION_KEY),
              }
            : undefined,
      }
    : undefined,
  whatsapp: {
    verifyToken: env.WA_VERIFY_TOKEN,
    appSecret: env.WA_APP_SECRET,
    ingest: (payload) => ingestWebhook(db, enqueue, logger, payload),
  },
});

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  logger.info(`API listening on http://localhost:${info.port}`);
});

const shutdown = () => {
  logger.info('shutting down');
  server.close(() => {
    void Promise.allSettled([boss.stop({ graceful: true }), sql.end()]).finally(() =>
      process.exit(0),
    );
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
