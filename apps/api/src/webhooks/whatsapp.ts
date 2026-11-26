import { Hono } from 'hono';
import type { Logger } from '../logger.ts';
import { WebhookPayload } from '../whatsapp/payload.ts';
import { verifySignature } from '../whatsapp/signature.ts';

export interface WhatsappWebhookDeps {
  verifyToken: string | undefined;
  appSecret: string | undefined;
  logger: Logger;
  ingest: (payload: WebhookPayload) => Promise<unknown>;
}

export function whatsappWebhook({ verifyToken, appSecret, logger, ingest }: WhatsappWebhookDeps) {
  const r = new Hono();

  // Meta's one-time subscription handshake.
  r.get('/', (c) => {
    const mode = c.req.query('hub.mode');
    const token = c.req.query('hub.verify_token');
    const challenge = c.req.query('hub.challenge') ?? '';
    if (mode === 'subscribe' && verifyToken && token === verifyToken) {
      logger.info('WhatsApp webhook verified');
      return c.text(challenge);
    }
    return c.text('Forbidden', 403);
  });

  r.post('/', async (c) => {
    if (!appSecret) {
      logger.error('WA_APP_SECRET is not set; refusing webhook');
      return c.text('Not configured', 503);
    }
    const raw = await c.req.text();
    if (!verifySignature(raw, c.req.header('x-hub-signature-256'), appSecret)) {
      logger.warn('invalid webhook signature');
      return c.text('Invalid signature', 401);
    }

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return c.text('Invalid JSON', 400);
    }
    const parsed = WebhookPayload.safeParse(json);
    if (!parsed.success) {
      // Signed by Meta but a shape we don't handle: acknowledge so Meta doesn't retry forever.
      logger.warn({ issues: parsed.error.issues.slice(0, 3) }, 'unrecognized webhook payload');
      return c.text('OK', 200);
    }

    // Errors propagate to onError -> 500 -> Meta retries; ingest is idempotent.
    await ingest(parsed.data);
    return c.text('OK', 200);
  });

  return r;
}
