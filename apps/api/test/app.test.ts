import { describe, expect, it, vi } from 'vitest';
import { pino } from 'pino';
import type { Db } from '@zeromiss/db';
import { createApp } from '../src/app.ts';

function makeDb() {
  const returning = vi.fn().mockResolvedValue([{ id: 'abc-123' }]);
  const values = vi.fn(() => ({ returning }));
  const insert = vi.fn(() => ({ values }));
  const execute = vi.fn().mockResolvedValue([]);
  return { db: { insert, execute } as unknown as Db, insert, values, execute };
}

const logger = pino({ level: 'silent' });
const valid = {
  name: 'Sara Khan',
  brokerage: 'Marina Homes',
  whatsapp: '+971 50 123 4567',
  agentsRange: '6-15',
  leadsRange: '100-300',
};

function post(app: ReturnType<typeof createApp>, body: unknown, ip = '1.1.1.1') {
  return app.request('/api/pilot-requests', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

describe('API', () => {
  it('GET /health reports db up', async () => {
    const { db } = makeDb();
    const res = await createApp({ db, logger, webOrigins: [] }).request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, db: 'up' });
  });

  it('GET /health returns 503 when db is down', async () => {
    const { db, execute } = makeDb();
    execute.mockRejectedValueOnce(new Error('nope'));
    const res = await createApp({ db, logger, webOrigins: [] }).request('/health');
    expect(res.status).toBe(503);
  });

  it('POST /api/pilot-requests saves a valid request', async () => {
    const { db, values } = makeDb();
    const res = await post(createApp({ db, logger, webOrigins: [] }), valid);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, id: 'abc-123' });
    expect(values).toHaveBeenCalledWith({ ...valid, whatsapp: '+971501234567' });
  });

  it('returns 400 with field errors on invalid input', async () => {
    const { db, insert } = makeDb();
    const res = await post(createApp({ db, logger, webOrigins: [] }), { ...valid, whatsapp: 'x' });
    expect(res.status).toBe(400);
    const json = (await res.json()) as { fields: Record<string, string[]> };
    expect(json.fields.whatsapp).toBeDefined();
    expect(insert).not.toHaveBeenCalled();
  });

  it('silently drops honeypot submissions', async () => {
    const { db, insert } = makeDb();
    const res = await post(createApp({ db, logger, webOrigins: [] }), {
      ...valid,
      website: 'spam.com',
    });
    expect(res.status).toBe(201);
    expect(insert).not.toHaveBeenCalled();
  });

  it('rate-limits after 5 requests per minute per IP', async () => {
    const { db } = makeDb();
    const app = createApp({ db, logger, webOrigins: [] });
    for (let i = 0; i < 5; i++) expect((await post(app, valid, '9.9.9.9')).status).toBe(201);
    expect((await post(app, valid, '9.9.9.9')).status).toBe(429);
  });
});
