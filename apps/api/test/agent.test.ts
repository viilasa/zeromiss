import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import { pino } from 'pino';
import { runAgent } from '../src/ai/agent.ts';

const logger = pino({ level: 'silent' });
const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0 };

type Fake = { stop_reason: string; content: unknown[] };
function fakeClient(responses: (Fake | Error)[]) {
  const calls: Record<string, unknown>[] = [];
  const create = vi.fn(async (params: Record<string, unknown>) => {
    calls.push(structuredClone(params)); // snapshot: the loop keeps mutating `messages`
    const next = responses.shift();
    if (!next) throw new Error('no more fake responses');
    if (next instanceof Error) throw next;
    return { usage, stop_details: null, ...next };
  });
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, calls };
}

const base = {
  models: { primary: 'claude-haiku-5-5', fallback: 'claude-sonnet-5-5' },
  systemStable: 'stable',
  systemContext: 'ctx',
  history: [{ role: 'user' as const, content: 'Hi, 2BR in Marina?' }],
  logger,
};

describe('runAgent', () => {
  it('runs tools, sends all results back, returns the final text', async () => {
    const { client, calls } = fakeClient([
      {
        stop_reason: 'tool_use',
        content: [
          { type: 'tool_use', id: 't1', name: 'update_lead', input: { intent: 'buy', beds: 2 } },
          { type: 'tool_use', id: 't2', name: 'search_listings', input: { beds: 2 } },
        ],
      },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Yes! Cash or mortgage?' }] },
    ]);
    const execute = vi.fn(async (name: string) => ({ content: `${name} ok` }));
    const res = await runAgent({ ...base, client, execute });

    expect(res.reply).toBe('Yes! Cash or mortgage?');
    expect(res.toolCalls).toEqual(['update_lead', 'search_listings']);
    expect(execute).toHaveBeenCalledTimes(2);
    const second = calls[1] as { messages: Anthropic.Beta.BetaMessageParam[]; model: string };
    const last = second.messages.at(-1);
    expect(last?.role).toBe('user');
    expect(Array.isArray(last?.content) && last.content.length).toBe(2);
    expect(second.model).toBe('claude-haiku-5-5');
  });

  it('falls back to Sonnet when Haiku is overloaded', async () => {
    const overloaded = new Anthropic.InternalServerError(
      529,
      { type: 'error' },
      'Overloaded',
      new Headers(),
    );
    const { client, calls } = fakeClient([
      overloaded,
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hello!' }] },
    ]);
    const res = await runAgent({ ...base, client, execute: vi.fn() });
    expect(res.reply).toBe('Hello!');
    expect(res.model).toBe('claude-sonnet-5-5');
    expect(calls[1]).toMatchObject({ model: 'claude-sonnet-5-5', fallbacks: 'default' });
  });

  it('retries a refusal on the fallback model', async () => {
    const { client } = fakeClient([
      { stop_reason: 'refusal', content: [] },
      { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Sure.' }] },
    ]);
    const res = await runAgent({ ...base, client, execute: vi.fn() });
    expect(res.reply).toBe('Sure.');
    expect(res.model).toBe('claude-sonnet-5-5');
  });

  it('does not fall back on a 400', async () => {
    const bad = new Anthropic.BadRequestError(400, { type: 'error' }, 'bad', new Headers());
    const { client } = fakeClient([bad]);
    await expect(runAgent({ ...base, client, execute: vi.fn() })).rejects.toBeInstanceOf(
      Anthropic.BadRequestError,
    );
  });
});
