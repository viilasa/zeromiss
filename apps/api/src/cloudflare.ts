/**
 * Cloudflare Workers entry for the API + background processing.
 *
 * - fetch: the same Hono app as Node (webhook, /api/app/*, pilot form, /health).
 *   New WhatsApp messages are processed right after the 200 is returned (ctx.waitUntil),
 *   replacing the pg-boss queue used on Node.
 * - scheduled (every minute): retries inbound messages that never got an answer.
 */
import Anthropic from '@anthropic-ai/sdk';
import { createDb } from '@zeromiss/db';
import SYSTEM_TEMPLATE from './ai/prompts/system.md';
import { createApp } from './app.ts';
import { createTokenVerifier, type VerifyToken } from './auth.ts';
import { parseEnv, type Env } from './env.ts';
import { ingestWebhook } from './ingest.ts';
import { handleInboundMessage, type InboundDeps } from './jobs/inbound-message.ts';
import { claimAttempt, findUnanswered } from './jobs/retry.ts';
import { parseKey } from './lib/crypto.ts';
import { createConsoleLogger } from './log-console.ts';
import type { Logger } from './logger.ts';
import type { InboundJob } from './queue.ts';
import { createGraphClient } from './whatsapp/graph.ts';

interface WorkerCtx {
  waitUntil(promise: Promise<unknown>): void;
}
type Bindings = Record<string, unknown>;

const DEBOUNCE_MS = 2_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Per-isolate caches (cheap to keep between requests).
let verifier: { key: string; verify: VerifyToken } | null = null;

function setup(bindings: Bindings) {
  const env: Env = parseEnv(bindings);
  const logger: Logger = createConsoleLogger(env.LOG_LEVEL, { svc: 'api-cf' });
  // One small connection pool per invocation (Supabase transaction pooler, prepare:false).
  const { db, sql } = createDb(env.DATABASE_URL, { max: 3 });
  const encryptionKey = env.ENCRYPTION_KEY ? parseKey(env.ENCRYPTION_KEY) : null;

  const deps: InboundDeps | null = env.ANTHROPIC_API_KEY
    ? {
        db,
        anthropic: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20_000 }),
        graph: createGraphClient({
          graphVersion: env.WA_GRAPH_VERSION,
          dryRun: env.WA_DRY_RUN,
          logger,
        }),
        sandboxGraph: createGraphClient({
          graphVersion: env.WA_GRAPH_VERSION,
          dryRun: true,
          logger,
        }),
        logger,
        models: { primary: env.AI_MODEL, fallback: env.AI_FALLBACK_MODEL },
        encryptionKey,
        systemTemplate: SYSTEM_TEMPLATE,
        template: { name: env.WA_AGENT_TEMPLATE, lang: env.WA_AGENT_TEMPLATE_LANG },
        founderWhatsapp: env.FOUNDER_WHATSAPP,
      }
    : null;

  const pending: Promise<unknown>[] = [];
  return {
    env,
    logger,
    db,
    deps,
    encryptionKey,
    track: (p: Promise<unknown>) => pending.push(p),
    /** Close the DB connection only after all background work has finished. */
    finish: () => Promise.allSettled(pending).then(() => sql.end({ timeout: 5 })),
  };
}

async function processJob(s: ReturnType<typeof setup>, job: InboundJob, debounce: boolean) {
  if (!s.deps) {
    s.logger.error('ANTHROPIC_API_KEY is not set; cannot answer leads');
    return;
  }
  try {
    if (debounce) await sleep(DEBOUNCE_MS);
    if (!(await claimAttempt(s.db, job.messageId))) return;
    const outcome = await handleInboundMessage(s.deps, job);
    s.logger.info({ ...job, outcome }, 'inbound processed');
  } catch (err) {
    s.logger.error({ err, ...job }, 'inbound processing failed (will retry via cron)');
  }
}

export default {
  async fetch(request: Request, bindings: Bindings, ctx: WorkerCtx): Promise<Response> {
    const s = setup(bindings);
    const { env } = s;

    if (env.SUPABASE_URL && env.SUPABASE_ANON_KEY) {
      const key = `${env.SUPABASE_URL}|${env.SUPABASE_ANON_KEY}`;
      if (verifier?.key !== key) {
        verifier = {
          key,
          verify: createTokenVerifier({
            supabaseUrl: env.SUPABASE_URL,
            publishableKey: env.SUPABASE_ANON_KEY,
            logger: s.logger,
          }),
        };
      }
    }

    const enqueue = async (job: InboundJob) => {
      s.track(processJob(s, job, true));
    };

    const app = createApp({
      db: s.db,
      logger: s.logger,
      webOrigins: env.WEB_ORIGIN.split(',').map((o) => o.trim()),
      appApi: verifier
        ? {
            verify: verifier.verify,
            enqueue,
            embeddedSignup:
              env.META_APP_ID && env.WA_APP_SECRET && s.encryptionKey
                ? {
                    appId: env.META_APP_ID,
                    appSecret: env.WA_APP_SECRET,
                    graphVersion: env.WA_GRAPH_VERSION,
                    encryptionKey: s.encryptionKey,
                  }
                : undefined,
          }
        : undefined,
      whatsapp: {
        verifyToken: env.WA_VERIFY_TOKEN,
        appSecret: env.WA_APP_SECRET,
        ingest: (payload) => ingestWebhook(s.db, enqueue, s.logger, payload),
      },
    });

    try {
      return await app.fetch(request);
    } finally {
      ctx.waitUntil(s.finish());
    }
  },

  async scheduled(_controller: unknown, bindings: Bindings, ctx: WorkerCtx): Promise<void> {
    const s = setup(bindings);
    const run = async () => {
      const jobs = await findUnanswered(s.db);
      for (const job of jobs) await processJob(s, job, false);
      if (jobs.length) s.logger.info({ retried: jobs.length }, 'retry sweep');
    };
    s.track(run().catch((err: unknown) => s.logger.error({ err }, 'retry sweep failed')));
    ctx.waitUntil(s.finish());
  },
};
