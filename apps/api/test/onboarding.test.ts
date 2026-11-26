import { describe, expect, it, vi } from 'vitest';
import { completeEmbeddedSignup, MetaOnboardingError, newPin } from '../src/whatsapp/onboarding.ts';

type Route = (url: URL, init?: RequestInit) => { status?: number; body: unknown } | undefined;

function fakeFetch(route: Route) {
  const calls: { url: string; method: string; body?: string }[] = [];
  const f = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? 'GET',
      body: init?.body as string | undefined,
    });
    const r = route(url, init) ?? {
      status: 404,
      body: { error: { message: 'unexpected ' + url.pathname } },
    };
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
  });
  return { f: f as unknown as typeof fetch, calls };
}

const cfg = { appId: 'APP', appSecret: 'SECRET', graphVersion: 'v27.0' };

describe('completeEmbeddedSignup', () => {
  it('exchanges the code, subscribes, registers and reads display info (cloud flow)', async () => {
    const { f, calls } = fakeFetch((url) => {
      if (url.pathname === '/v27.0/oauth/access_token')
        return { body: { access_token: 'BIZ_TOKEN', token_type: 'bearer' } };
      if (url.pathname === '/v27.0/111/subscribed_apps') return { body: { success: true } };
      if (url.pathname === '/v27.0/222/register') return { body: { success: true } };
      if (url.pathname === '/v27.0/222')
        return {
          body: { display_phone_number: '+971 50 123 4567', verified_name: 'Marina Homes' },
        };
    });
    const r = await completeEmbeddedSignup(
      { ...cfg, fetch: f },
      { code: 'C'.repeat(20), wabaId: '111', phoneNumberId: '222', flow: 'cloud' },
    );

    expect(r).toMatchObject({
      accessToken: 'BIZ_TOKEN',
      wabaId: '111',
      phoneNumberId: '222',
      displayPhone: '+971 50 123 4567',
    });
    expect(r.pin).toMatch(/^\d{6}$/);
    const exchange = new URL(calls[0]!.url);
    expect(exchange.searchParams.get('client_secret')).toBe('SECRET');
    expect(calls[1]).toMatchObject({ method: 'POST' });
    expect(JSON.parse(calls[2]!.body!)).toEqual({ messaging_product: 'whatsapp', pin: r.pin });
  });

  it('looks up the number and skips register for WhatsApp Business app numbers', async () => {
    const { f, calls } = fakeFetch((url) => {
      if (url.pathname.endsWith('/oauth/access_token')) return { body: { access_token: 'T' } };
      if (url.pathname.endsWith('/111/subscribed_apps')) return { body: { success: true } };
      if (url.pathname.endsWith('/111/phone_numbers')) return { body: { data: [{ id: '333' }] } };
      if (url.pathname.endsWith('/333'))
        return { body: { display_phone_number: '+971 4 000 0000' } };
    });
    const r = await completeEmbeddedSignup(
      { ...cfg, fetch: f },
      { code: 'C'.repeat(20), wabaId: '111', flow: 'business_app' },
    );
    expect(r.phoneNumberId).toBe('333');
    expect(r.pin).toBeNull();
    expect(calls.some((c) => c.url.includes('/register'))).toBe(false);
  });

  it('reports which step failed with Meta’s message', async () => {
    const { f } = fakeFetch((url) => {
      if (url.pathname.endsWith('/oauth/access_token'))
        return { status: 400, body: { error: { message: 'Invalid verification code format.' } } };
    });
    const err = await completeEmbeddedSignup(
      { ...cfg, fetch: f },
      { code: 'C'.repeat(20), wabaId: '111', phoneNumberId: '2', flow: 'cloud' },
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MetaOnboardingError);
    expect((err as MetaOnboardingError).step).toBe('exchange');
    expect((err as MetaOnboardingError).message).toBe('Invalid verification code format.');
  });

  it('generates 6-digit PINs', () => {
    for (let i = 0; i < 50; i++) expect(newPin()).toMatch(/^\d{6}$/);
  });
});
