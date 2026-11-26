import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { MiddlewareHandler } from 'hono';
import type { Logger } from './logger.ts';

export interface AuthUser {
  id: string;
  email: string | null;
}

export type VerifyToken = (token: string) => Promise<AuthUser | null>;

/**
 * Verifies Supabase Auth access tokens.
 * 1) Locally against the project's JWKS (asymmetric signing keys, the default for new projects).
 * 2) Fallback: ask Supabase (`/auth/v1/user`) for projects still on a legacy shared secret.
 *    Results are cached briefly to avoid a network call per request.
 */
export function createTokenVerifier(opts: {
  supabaseUrl: string;
  publishableKey: string;
  logger: Logger;
}): VerifyToken {
  const issuer = `${opts.supabaseUrl.replace(/\/$/, '')}/auth/v1`;
  const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
  const cache = new Map<string, { user: AuthUser; until: number }>();

  async function viaApi(token: string): Promise<AuthUser | null> {
    const hit = cache.get(token);
    if (hit && hit.until > Date.now()) return hit.user;
    const res = await fetch(`${issuer}/user`, {
      headers: { apikey: opts.publishableKey, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { id?: string; email?: string };
    if (!json.id) return null;
    const user = { id: json.id, email: json.email ?? null };
    if (cache.size > 5_000) cache.clear();
    cache.set(token, { user, until: Date.now() + 60_000 });
    return user;
  }

  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, jwks, { issuer, audience: 'authenticated' });
      if (!payload.sub) return null;
      return { id: payload.sub, email: typeof payload.email === 'string' ? payload.email : null };
    } catch (err) {
      const code = (err as { code?: string }).code;
      // Expired / tampered tokens are final; only fall back when the key type doesn't match.
      if (code === 'ERR_JWT_EXPIRED' || code === 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED')
        return null;
      try {
        return await viaApi(token);
      } catch (apiErr) {
        opts.logger.warn({ err: apiErr }, 'token verification via Supabase failed');
        return null;
      }
    }
  };
}

export type AuthEnv = { Variables: { user: AuthUser } };

export function requireUser(verify: VerifyToken): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const header = c.req.header('authorization');
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    const user = token ? await verify(token) : null;
    if (!user) return c.json({ error: 'Unauthorized' }, 401);
    c.set('user', user);
    await next();
  };
}
