import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pino } from 'pino';
import { createTokenVerifier, requireUser, type AuthEnv } from '../src/auth.ts';

const logger = pino({ level: 'silent' });
afterEach(() => vi.unstubAllGlobals());

describe('requireUser', () => {
  const app = new Hono<AuthEnv>();
  app.use(
    '*',
    requireUser(async (t) => (t === 'good' ? { id: 'u1', email: 'a@b.c' } : null)),
  );
  app.get('/me', (c) => c.json(c.get('user')));

  it('rejects missing or invalid tokens', async () => {
    expect((await app.request('/me')).status).toBe(401);
    expect((await app.request('/me', { headers: { authorization: 'Bearer bad' } })).status).toBe(
      401,
    );
  });

  it('passes the user through', async () => {
    const res = await app.request('/me', { headers: { authorization: 'Bearer good' } });
    expect(await res.json()).toEqual({ id: 'u1', email: 'a@b.c' });
  });
});

describe('createTokenVerifier', () => {
  it('falls back to Supabase /auth/v1/user when the token is not verifiable via JWKS', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.endsWith('/.well-known/jwks.json'))
        return new Response('{"keys":[]}', { status: 200 });
      if (url.endsWith('/auth/v1/user')) {
        return new Response(JSON.stringify({ id: 'u-123', email: 'x@y.z' }), { status: 200 });
      }
      return new Response('nope', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const verify = createTokenVerifier({
      supabaseUrl: 'https://p.supabase.co',
      publishableKey: 'pk',
      logger,
    });
    // A syntactically valid HS256 JWT (legacy projects) cannot be checked against JWKS.
    const legacy =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1LTEyMyJ9.c2lnbmF0dXJlLW5vdC1jaGVja2VkLWxvY2FsbHk';
    expect(await verify(legacy)).toEqual({ id: 'u-123', email: 'x@y.z' });
    // cached: second call doesn't hit /user again
    await verify(legacy);
    const userCalls = fetchMock.mock.calls.filter((c) => String(c[0]).endsWith('/auth/v1/user'));
    expect(userCalls).toHaveLength(1);
  });

  it('returns null when Supabase rejects the token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) =>
        String(input).endsWith('jwks.json')
          ? new Response('{"keys":[]}')
          : new Response('{"msg":"bad jwt"}', { status: 401 }),
      ),
    );
    const verify = createTokenVerifier({
      supabaseUrl: 'https://p.supabase.co',
      publishableKey: 'pk',
      logger,
    });
    expect(await verify('not-a-jwt')).toBeNull();
  });
});
