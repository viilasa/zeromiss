import { z } from 'zod';

/**
 * Zod schema for the subset of the WhatsApp Cloud API webhook we use.
 * Unknown fields pass through (Meta adds fields over time); we only require what we read.
 */
const Message = z.looseObject({
  id: z.string(),
  from: z.string(),
  timestamp: z.string(),
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  button: z.object({ text: z.string() }).optional(),
  interactive: z
    .looseObject({
      button_reply: z.object({ title: z.string() }).optional(),
      list_reply: z.object({ title: z.string() }).optional(),
    })
    .optional(),
  referral: z
    .looseObject({
      source_type: z.string().optional(),
      source_url: z.string().optional(),
      headline: z.string().optional(),
    })
    .optional(),
});

const Value = z.looseObject({
  messaging_product: z.literal('whatsapp'),
  metadata: z.object({ phone_number_id: z.string(), display_phone_number: z.string().optional() }),
  contacts: z
    .array(z.looseObject({ wa_id: z.string(), profile: z.object({ name: z.string() }).optional() }))
    .optional(),
  messages: z.array(Message).optional(),
});

export const WebhookPayload = z.object({
  object: z.literal('whatsapp_business_account'),
  entry: z.array(
    z.object({
      id: z.string(),
      changes: z.array(z.object({ field: z.string(), value: z.unknown() })),
    }),
  ),
});
export type WebhookPayload = z.infer<typeof WebhookPayload>;

export interface InboundMessage {
  phoneNumberId: string;
  waMessageId: string;
  from: string;
  profileName: string | undefined;
  body: string;
  timestamp: Date;
  source: string;
}

/** Best-effort text for any message type; non-text types become a bracketed marker. */
export function messageBody(m: z.infer<typeof Message>): string {
  if (m.type === 'text' && m.text) return m.text.body;
  if (m.type === 'button' && m.button) return m.button.text;
  if (m.type === 'interactive' && m.interactive) {
    return m.interactive.button_reply?.title ?? m.interactive.list_reply?.title ?? '[interactive]';
  }
  return `[${m.type} message]`;
}

/** Flattens a webhook payload into inbound messages. Status updates and unknown changes are skipped. */
export function extractMessages(payload: WebhookPayload): InboundMessage[] {
  const out: InboundMessage[] = [];
  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      if (change.field !== 'messages') continue;
      const parsed = Value.safeParse(change.value);
      if (!parsed.success || !parsed.data.messages) continue;
      const value = parsed.data;
      for (const m of value.messages ?? []) {
        const contact = value.contacts?.find((c) => c.wa_id === m.from);
        out.push({
          phoneNumberId: value.metadata.phone_number_id,
          waMessageId: m.id,
          from: m.from,
          profileName: contact?.profile?.name,
          body: messageBody(m),
          timestamp: new Date(Number(m.timestamp) * 1000),
          source: m.referral?.source_type ? `ctwa:${m.referral.source_type}` : 'whatsapp',
        });
      }
    }
  }
  return out;
}
