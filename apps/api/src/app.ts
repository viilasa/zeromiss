import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { pilotRequests, sql, type Db } from '@zeromiss/db';
import type { Logger } from './logger.ts';
import { rateLimit } from './rate-limit.ts';
import { PilotRequestInput } from './routes/pilot-schema.ts';
import { appRoutes, type AppRouteDeps } from './routes/app.ts';
import { whatsappWebhook, type WhatsappWebhookDeps } from './webhooks/whatsapp.ts';

export interface AppDeps {
  db: Db;
  logger: Logger;
  webOrigins: string[];
  /** Omit to disable the WhatsApp webhook (e.g. in tests that don't need it). */
  whatsapp?: Omit<WhatsappWebhookDeps, 'logger'>;
  /** Omit to disable the logged-in app API (needs SUPABASE_URL + key). */
  appApi?: Omit<AppRouteDeps, 'db' | 'logger'>;
}

export function createApp({ db, logger, webOrigins, whatsapp, appApi }: AppDeps) {
  const app = new Hono();

  app.use('*', secureHeaders());
  app.use('*', bodyLimit({ maxSize: 1024 * 1024 }));
  app.use('*', async (c, next) => {
    const start = performance.now();
    await next();
    logger.info(
      {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        ms: Math.round(performance.now() - start),
      },
      'request',
    );
  });
  app.use(
    '/api/*',
    cors({
      origin: webOrigins,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowHeaders: ['content-type', 'authorization'],
      maxAge: 600,
    }),
  );

  app.get('/health', async (c) => {
    try {
      await db.execute(sql`select 1`);
      return c.json({ ok: true, db: 'up' });
    } catch (err) {
      logger.error({ err }, 'health db check failed');
      return c.json({ ok: false, db: 'down' }, 503);
    }
  });

  app.post('/api/pilot-requests', rateLimit({ windowMs: 60_000, max: 5 }), async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON' }, 400);
    }

    const parsed = PilotRequestInput.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: 'Validation failed', fields: parsed.error.flatten().fieldErrors },
        400,
      );
    }

    const { website, ...input } = parsed.data;
    if (website) {
      // Honeypot tripped: pretend success, store nothing.
      return c.json({ ok: true }, 201);
    }

    const [row] = await db.insert(pilotRequests).values(input).returning({ id: pilotRequests.id });
    logger.info({ pilotRequestId: row?.id, brokerage: input.brokerage }, 'pilot request saved');
    return c.json({ ok: true, id: row?.id }, 201);
  });

  if (appApi) {
    app.route('/api/app', appRoutes({ ...appApi, db, logger }));
  }

  if (whatsapp) {
    app.route('/webhooks/whatsapp', whatsappWebhook({ ...whatsapp, logger }));
  }

  app.notFound((c) => c.json({ error: 'Not found' }, 404));
  app.onError((err, c) => {
    logger.error({ err }, 'unhandled error');
    return c.json({ error: 'Internal server error' }, 500);
  });

  return app;
}
