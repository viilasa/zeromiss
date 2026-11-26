import type { MiddlewareHandler } from 'hono';

/** Tiny fixed-window in-memory limiter. Good enough for one instance; swap for Redis/PG if scaled. */
export function rateLimit(opts: { windowMs: number; max: number }): MiddlewareHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return async (c, next) => {
    const ip =
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
      c.req.header('x-real-ip') ??
      'local';
    const now = Date.now();
    const entry = hits.get(ip);
    if (!entry || entry.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + opts.windowMs });
    } else if (++entry.count > opts.max) {
      return c.json({ error: 'Too many requests, please try again later.' }, 429);
    }
    if (hits.size > 10_000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }
    await next();
  };
}
