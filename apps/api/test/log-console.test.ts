import { afterEach, describe, expect, it, vi } from 'vitest';
import { createConsoleLogger } from '../src/log-console.ts';

afterEach(() => vi.restoreAllMocks());

describe('createConsoleLogger', () => {
  it('writes JSON lines with bindings, respects level, serializes errors', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const logger = createConsoleLogger('info', { svc: 'x' }).child({ leadId: 'l1' });
    logger.debug('hidden');
    logger.info({ a: 1 }, 'hello');
    logger.error({ err: new Error('boom') }, 'failed');
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0]![0] as string)).toEqual({
      level: 'info',
      svc: 'x',
      leadId: 'l1',
      a: 1,
      msg: 'hello',
    });
    const e = JSON.parse(err.mock.calls[0]![0] as string) as { err: { message: string } };
    expect(e.err.message).toBe('boom');
  });
});
