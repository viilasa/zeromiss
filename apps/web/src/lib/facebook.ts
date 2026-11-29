/** Meta WhatsApp Embedded Signup (v5) in the browser. Requires HTTPS and an allowed domain in the Meta app. */

const APP_ID = import.meta.env.VITE_META_APP_ID as string | undefined;
const CONFIG_ID = import.meta.env.VITE_META_ES_CONFIG_ID as string | undefined;
const GRAPH_VERSION = (import.meta.env.VITE_META_GRAPH_VERSION as string | undefined) || 'v27.0';

interface FbLoginResponse {
  authResponse?: { code?: string } | null;
  status?: string;
}
interface FbSdk {
  init(opts: { appId: string; autoLogAppEvents?: boolean; xfbml?: boolean; version: string }): void;
  login(cb: (r: FbLoginResponse) => void, opts: Record<string, unknown>): void;
}
declare global {
  interface Window {
    FB?: FbSdk;
    fbAsyncInit?: () => void;
  }
}

export type EmbeddedSignupAvailability = 'ready' | 'not_configured' | 'needs_https';

export function embeddedSignupAvailability(): EmbeddedSignupAvailability {
  if (!APP_ID || !CONFIG_ID) return 'not_configured';
  if (window.location.protocol !== 'https:') return 'needs_https';
  return 'ready';
}

let sdk: Promise<FbSdk> | null = null;
function loadSdk(): Promise<FbSdk> {
  if (sdk) return sdk;
  sdk = new Promise<FbSdk>((resolve, reject) => {
    if (window.FB) return resolve(window.FB);
    window.fbAsyncInit = () => {
      if (!window.FB) return reject(new Error('Facebook SDK failed to load'));
      window.FB.init({
        appId: APP_ID ?? '',
        autoLogAppEvents: true,
        xfbml: false,
        version: GRAPH_VERSION,
      });
      resolve(window.FB);
    };
    const s = document.createElement('script');
    s.src = 'https://connect.facebook.net/en_US/sdk.js';
    s.async = true;
    s.defer = true;
    s.crossOrigin = 'anonymous';
    s.onerror = () => {
      sdk = null;
      reject(new Error('Could not load Facebook. Check your connection or ad blocker.'));
    };
    document.body.appendChild(s);
  });
  return sdk;
}

export interface EmbeddedSignupResult {
  code: string;
  wabaId: string;
  phoneNumberId?: string;
  businessId?: string;
  flow: 'cloud' | 'business_app';
}

export class EmbeddedSignupCancelled extends Error {}

function isFacebookOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname;
    return host === 'facebook.com' || host.endsWith('.facebook.com');
  } catch {
    return false;
  }
}

/**
 * Opens Meta's popup. Resolves when we have BOTH the one-time code (FB.login callback) and the
 * account IDs (postMessage from facebook.com). The code expires after ~5 minutes; send it to the API at once.
 */
export async function launchEmbeddedSignup(): Promise<EmbeddedSignupResult> {
  const FB = await loadSdk();
  return new Promise((resolve, reject) => {
    let code: string | null = null;
    let session: Omit<EmbeddedSignupResult, 'code'> | null = null;
    let settled = false;

    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);
      fn();
    };
    const tryResolve = () => {
      if (code && session) {
        const c = code;
        const s = session;
        settle(() => resolve({ code: c, ...s }));
      }
    };

    function onMessage(event: MessageEvent) {
      if (!isFacebookOrigin(event.origin)) return;
      let data: { type?: string; event?: string; data?: Record<string, string | undefined> };
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (data?.type !== 'WA_EMBEDDED_SIGNUP') return;
      const d = data.data ?? {};
      if (data.event === 'FINISH' || data.event === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') {
        if (!d.waba_id) return;
        session = {
          wabaId: d.waba_id,
          phoneNumberId: d.phone_number_id || undefined,
          businessId: d.business_id || undefined,
          flow: data.event === 'FINISH' ? 'cloud' : 'business_app',
        };
        tryResolve();
      } else if (data.event === 'CANCEL') {
        settle(() =>
          reject(
            new EmbeddedSignupCancelled(
              `Setup was closed at "${d.current_step ?? 'unknown step'}"`,
            ),
          ),
        );
      } else if (data.event === 'ERROR') {
        settle(() =>
          reject(new Error(d.error_message || 'Facebook reported an error during setup')),
        );
      }
    }
    window.addEventListener('message', onMessage);

    // FB.login needs a synchronous callback.
    FB.login(
      (response) => {
        code = response.authResponse?.code ?? null;
        if (!code) {
          // Popup closed without finishing: give the CANCEL message a moment to arrive first.
          setTimeout(
            () =>
              settle(() =>
                reject(new EmbeddedSignupCancelled('Setup was closed before finishing')),
              ),
            1500,
          );
          return;
        }
        tryResolve();
        setTimeout(
          () =>
            settle(() =>
              reject(
                new Error('Facebook didn’t send your WhatsApp account details. Please try again.'),
              ),
            ),
          10_000,
        );
      },
      {
        config_id: CONFIG_ID,
        response_type: 'code',
        override_default_response_type: true,
        extras: {
          version: 'v5',
          // WhatsApp Business app numbers ("coexistence") need extra Meta approval; hidden until enabled.
          features: [{ name: 'whatsapp_business_app_onboarding', enabled: false }],
        },
      },
    );
  });
}
