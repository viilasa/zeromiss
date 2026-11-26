import { randomUUID } from 'node:crypto';
import type { Logger } from '../logger.ts';

export interface GraphConfig {
  graphVersion: string;
  dryRun: boolean;
  logger: Logger;
}

export interface WaCredentials {
  phoneNumberId: string;
  /** Decrypted access token, or null when the org has none (forces dry run). */
  accessToken: string | null;
}

export interface TemplateParam {
  type: 'text';
  text: string;
}

export class GraphError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
  }
}

/** Thin WhatsApp Cloud API client. In dry-run mode every call is logged and returns a fake id. */
export function createGraphClient({ graphVersion, dryRun, logger }: GraphConfig) {
  async function call(creds: WaCredentials, payload: Record<string, unknown>): Promise<unknown> {
    const res = await fetch(
      `https://graph.facebook.com/${graphVersion}/${creds.phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${creds.accessToken ?? ''}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    const json: unknown = await res.json().catch(() => ({}));
    if (!res.ok) throw new GraphError(`Graph API ${res.status}`, res.status, json);
    return json;
  }

  /** Sends a message and returns its wamid. Dry run logs and returns a fake id. */
  async function send(creds: WaCredentials, payload: Record<string, unknown>): Promise<string> {
    if (dryRun || !creds.accessToken) {
      const id = `dryrun.${randomUUID()}`;
      logger.info(
        { dryRun: true, phoneNumberId: creds.phoneNumberId, payload },
        'WA send (dry run)',
      );
      return id;
    }
    const json = (await call(creds, payload)) as { messages?: { id: string }[] };
    const id = json.messages?.[0]?.id;
    if (!id) throw new GraphError('Graph API returned no message id', 200, json);
    return id;
  }

  return {
    sendText(creds: WaCredentials, to: string, body: string): Promise<string> {
      return send(creds, {
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { preview_url: false, body },
      });
    },

    sendTemplate(
      creds: WaCredentials,
      to: string,
      name: string,
      lang: string,
      bodyParams: TemplateParam[],
    ): Promise<string> {
      return send(creds, {
        to,
        type: 'template',
        template: {
          name,
          language: { code: lang },
          components: [{ type: 'body', parameters: bodyParams }],
        },
      });
    },

    /** Marks a message read (blue ticks) and shows "typing…" to the buyer. Best effort. */
    async markReadWithTyping(creds: WaCredentials, waMessageId: string): Promise<void> {
      if (dryRun || !creds.accessToken || waMessageId.startsWith('sim.')) return;
      try {
        await call(creds, {
          status: 'read',
          message_id: waMessageId,
          typing_indicator: { type: 'text' },
        });
      } catch (err) {
        logger.warn({ err, waMessageId }, 'markRead failed (ignored)');
      }
    },
  };
}

export type GraphClient = ReturnType<typeof createGraphClient>;
