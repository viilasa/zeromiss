import { randomInt } from 'node:crypto';
import { z } from 'zod';

/**
 * Server side of Meta WhatsApp Embedded Signup (v5), run right after the brokerage finishes the popup:
 *  1. exchange the one-time code (5 min TTL) for a business integration system-user token
 *  2. subscribe our app to the brokerage's WhatsApp Business Account webhooks
 *  3. register the phone number for Cloud API (skipped for WhatsApp Business app numbers)
 *  4. read the display number for the dashboard
 */

export const EmbeddedSignupInput = z.object({
  code: z.string().min(10).max(2000),
  wabaId: z.string().regex(/^\d+$/),
  phoneNumberId: z.string().regex(/^\d+$/).optional(),
  businessId: z.string().regex(/^\d+$/).optional(),
  /** 'cloud' = FINISH (new Cloud API number); 'business_app' = FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING */
  flow: z.enum(['cloud', 'business_app']).default('cloud'),
});
export type EmbeddedSignupInput = z.infer<typeof EmbeddedSignupInput>;

export interface OnboardingConfig {
  appId: string;
  appSecret: string;
  graphVersion: string;
  fetch?: typeof fetch;
}

export interface OnboardingResult {
  accessToken: string;
  wabaId: string;
  phoneNumberId: string;
  displayPhone: string | null;
  verifiedName: string | null;
  /** Two-step verification PIN we set while registering; null when we didn't register. */
  pin: string | null;
}

export class MetaOnboardingError extends Error {
  constructor(
    public step: 'exchange' | 'subscribe' | 'phone_lookup' | 'register' | 'details',
    message: string,
    public metaError?: unknown,
  ) {
    super(message);
  }
}

interface GraphErrorBody {
  error?: { message?: string; code?: number; error_subcode?: number };
}

export function newPin(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export async function completeEmbeddedSignup(
  cfg: OnboardingConfig,
  input: EmbeddedSignupInput,
): Promise<OnboardingResult> {
  const f = cfg.fetch ?? fetch;
  const base = `https://graph.facebook.com/${cfg.graphVersion}`;

  async function call<T>(
    step: MetaOnboardingError['step'],
    url: string,
    init: RequestInit = {},
  ): Promise<T> {
    const res = await f(url, { ...init, signal: AbortSignal.timeout(15_000) });
    const json = (await res.json().catch(() => ({}))) as T & GraphErrorBody;
    if (!res.ok || json.error) {
      throw new MetaOnboardingError(
        step,
        json.error?.message ?? `Meta API ${res.status}`,
        json.error,
      );
    }
    return json;
  }

  // 1. Code → business token (server-to-server only; never expose the app secret).
  const tokenUrl = new URL(`${base}/oauth/access_token`);
  tokenUrl.searchParams.set('client_id', cfg.appId);
  tokenUrl.searchParams.set('client_secret', cfg.appSecret);
  tokenUrl.searchParams.set('code', input.code);
  const { access_token: accessToken } = await call<{ access_token: string }>(
    'exchange',
    tokenUrl.toString(),
  );
  if (!accessToken) throw new MetaOnboardingError('exchange', 'Meta returned no access token');

  const auth = { authorization: `Bearer ${accessToken}` };

  // 2. Receive this WABA's messages on our app webhook.
  await call('subscribe', `${base}/${input.wabaId}/subscribed_apps`, {
    method: 'POST',
    headers: auth,
  });

  // Business-app numbers may not include phone_number_id in the popup event; look it up.
  let phoneNumberId = input.phoneNumberId;
  if (!phoneNumberId) {
    const list = await call<{ data?: { id: string }[] }>(
      'phone_lookup',
      `${base}/${input.wabaId}/phone_numbers?fields=id`,
      { headers: auth },
    );
    phoneNumberId = list.data?.[0]?.id;
    if (!phoneNumberId)
      throw new MetaOnboardingError(
        'phone_lookup',
        'No phone number found on this WhatsApp account',
      );
  }

  // 3. Register new Cloud API numbers. WhatsApp Business app (coexistence) numbers are already registered.
  let pin: string | null = null;
  if (input.flow === 'cloud') {
    pin = newPin();
    await call('register', `${base}/${phoneNumberId}/register`, {
      method: 'POST',
      headers: { ...auth, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', pin }),
    });
  }

  // 4. Friendly display info (best effort).
  let displayPhone: string | null = null;
  let verifiedName: string | null = null;
  try {
    const d = await call<{ display_phone_number?: string; verified_name?: string }>(
      'details',
      `${base}/${phoneNumberId}?fields=display_phone_number,verified_name`,
      { headers: auth },
    );
    displayPhone = d.display_phone_number ?? null;
    verifiedName = d.verified_name ?? null;
  } catch {
    // non-fatal
  }

  return { accessToken, wabaId: input.wabaId, phoneNumberId, displayPhone, verifiedName, pin };
}
