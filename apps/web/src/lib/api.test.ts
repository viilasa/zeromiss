import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, submitPilotRequest } from './api.ts';
import { formatAed, USD_TO_AED } from './config.ts';

const payload = {
  name: 'Sara',
  brokerage: 'Marina Homes',
  whatsapp: '+971501234567',
  agentsRange: '6-15',
  leadsRange: '100-300',
};

afterEach(() => vi.unstubAllGlobals());

describe('submitPilotRequest', () => {
  it('returns id on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ ok: true, id: 'x1' }), { status: 201 })),
    );
    await expect(submitPilotRequest(payload)).resolves.toEqual({ id: 'x1' });
  });

  it('maps 400 field errors to ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error: 'Validation failed', fields: { whatsapp: ['Bad'] } }),
            { status: 400 },
          ),
        ),
    );
    const err = await submitPilotRequest(payload).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).fields.whatsapp).toEqual(['Bad']);
  });

  it('reports network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fail')));
    await expect(submitPilotRequest(payload)).rejects.toMatchObject({ status: 0 });
  });
});

describe('ROI copy', () => {
  it('matches the advertised numbers', () => {
    const yearly = 299 * 12 * USD_TO_AED;
    expect(formatAed(2_000_000 * 0.02)).toBe('AED 40,000');
    expect(formatAed(yearly)).toBe('AED 13,177');
    expect(Math.floor((40_000 / yearly) * 10) / 10).toBe(3);
  });
});
