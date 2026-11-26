import { randomUUID } from 'node:crypto';
import { signPayload } from '../whatsapp/signature.ts';

/** phone_number_id used by the seed + simulator when no real Meta number is configured. */
export const SIM_PHONE_NUMBER_ID = 'sim-phone-number-id';

/** Builds a Meta-shaped inbound text webhook. */
export function buildTextWebhook(opts: {
  phoneNumberId: string;
  from: string;
  name: string;
  text: string;
  messageId?: string;
}) {
  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: 'sim-waba',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: '000', phone_number_id: opts.phoneNumberId },
              contacts: [{ profile: { name: opts.name }, wa_id: opts.from }],
              messages: [
                {
                  from: opts.from,
                  id: opts.messageId ?? `sim.${randomUUID()}`,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: 'text',
                  text: { body: opts.text },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

export async function postSignedWebhook(url: string, appSecret: string, payload: unknown) {
  const body = JSON.stringify(payload);
  return fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-hub-signature-256': signPayload(body, appSecret),
    },
    body,
  });
}
