import { describe, expect, it, vi } from 'vitest';
import { pino } from 'pino';
import { buildTextWebhook } from '../src/scripts/sim.ts';
import { whatsappWebhook } from '../src/webhooks/whatsapp.ts';
import { extractMessages, WebhookPayload } from '../src/whatsapp/payload.ts';
import { signPayload, verifySignature } from '../src/whatsapp/signature.ts';

const logger = pino({ level: 'silent' });
const SECRET = 'test-secret';

describe('signature', () => {
  it('verifies a correct signature and rejects tampering', () => {
    const body = '{"a":1}';
    const sig = signPayload(body, SECRET);
    expect(verifySignature(body, sig, SECRET)).toBe(true);
    expect(verifySignature('{"a":2}', sig, SECRET)).toBe(false);
    expect(verifySignature(body, sig, 'other')).toBe(false);
    expect(verifySignature(body, undefined, SECRET)).toBe(false);
    expect(verifySignature(body, 'sha256=short', SECRET)).toBe(false);
  });
});

describe('extractMessages', () => {
  it('flattens text messages with contact name', () => {
    const p = WebhookPayload.parse(
      buildTextWebhook({
        phoneNumberId: 'P1',
        from: '971501',
        name: 'Sara',
        text: 'Hi',
        messageId: 'w1',
      }),
    );
    expect(extractMessages(p)).toMatchObject([
      {
        phoneNumberId: 'P1',
        waMessageId: 'w1',
        from: '971501',
        profileName: 'Sara',
        body: 'Hi',
        source: 'whatsapp',
      },
    ]);
  });

  it('handles interactive, media, referrals and skips status updates', () => {
    const p = WebhookPayload.parse({
      object: 'whatsapp_business_account',
      entry: [
        {
          id: 'x',
          changes: [
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                metadata: { phone_number_id: 'P1' },
                messages: [
                  {
                    id: 'a',
                    from: '1',
                    timestamp: '1700000000',
                    type: 'interactive',
                    interactive: { button_reply: { title: 'Yes' } },
                  },
                  {
                    id: 'b',
                    from: '1',
                    timestamp: '1700000000',
                    type: 'image',
                    referral: { source_type: 'ad' },
                  },
                ],
              },
            },
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                metadata: { phone_number_id: 'P1' },
                statuses: [{ id: 's' }],
              },
            },
          ],
        },
      ],
    });
    const out = extractMessages(p);
    expect(out.map((m) => m.body)).toEqual(['Yes', '[image message]']);
    expect(out[1]?.source).toBe('ctwa:ad');
  });
});

describe('webhook route', () => {
  const setup = () => {
    const ingest = vi.fn().mockResolvedValue({});
    const app = whatsappWebhook({ verifyToken: 'vt', appSecret: SECRET, logger, ingest });
    return { app, ingest };
  };
  const post = (app: ReturnType<typeof setup>['app'], body: string, sig?: string) =>
    app.request('/', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(sig ? { 'x-hub-signature-256': sig } : {}),
      },
      body,
    });

  it('answers the verification handshake only with the right token', async () => {
    const { app } = setup();
    const ok = await app.request('/?hub.mode=subscribe&hub.verify_token=vt&hub.challenge=123');
    expect(await ok.text()).toBe('123');
    expect(
      (await app.request('/?hub.mode=subscribe&hub.verify_token=no&hub.challenge=1')).status,
    ).toBe(403);
  });

  it('rejects bad signatures', async () => {
    const { app, ingest } = setup();
    const res = await post(app, '{}', 'sha256=deadbeef');
    expect(res.status).toBe(401);
    expect(ingest).not.toHaveBeenCalled();
  });

  it('ingests valid signed payloads', async () => {
    const { app, ingest } = setup();
    const body = JSON.stringify(
      buildTextWebhook({ phoneNumberId: 'P1', from: '1', name: 'A', text: 'hi' }),
    );
    const res = await post(app, body, signPayload(body, SECRET));
    expect(res.status).toBe(200);
    expect(ingest).toHaveBeenCalledOnce();
  });

  it('acknowledges unknown signed payloads without ingesting', async () => {
    const { app, ingest } = setup();
    const body = JSON.stringify({ object: 'page', entry: [] });
    const res = await post(app, body, signPayload(body, SECRET));
    expect(res.status).toBe(200);
    expect(ingest).not.toHaveBeenCalled();
  });

  it('returns 503 when the app secret is missing', async () => {
    const app = whatsappWebhook({
      verifyToken: 'vt',
      appSecret: undefined,
      logger,
      ingest: vi.fn(),
    });
    expect((await app.request('/', { method: 'POST', body: '{}' })).status).toBe(503);
  });
});
