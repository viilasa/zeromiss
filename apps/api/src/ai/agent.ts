import Anthropic from '@anthropic-ai/sdk';
import type { Logger } from '../logger.ts';
import { TOOL_DEFS, type ToolExecutor } from './tools.ts';

export interface AgentModels {
  primary: string;
  fallback: string;
}

export interface AgentInput {
  client: Anthropic;
  models: AgentModels;
  /** Stable per-org prompt; cached together with the tool definitions. */
  systemStable: string;
  /** Per-request context (time, lead profile, listings). After the cache breakpoint. */
  systemContext: string;
  history: Anthropic.Beta.BetaMessageParam[];
  execute: ToolExecutor;
  logger: Logger;
  maxIterations?: number;
}

export interface AgentResult {
  reply: string | null;
  model: string;
  iterations: number;
  toolCalls: string[];
  usage: { input: number; output: number; cacheRead: number };
}

/** 429, 5xx/529 and network failures (after the SDK's own retries) switch to the fallback model. */
export function isRetryable(err: unknown): boolean {
  if (err instanceof Anthropic.APIConnectionError) return true;
  if (err instanceof Anthropic.APIError) {
    return err.status === 429 || (err.status !== undefined && err.status >= 500);
  }
  return false;
}

const textOf = (content: Anthropic.Beta.BetaContentBlock[]): string =>
  content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('\n')
    .trim();

export async function runAgent(input: AgentInput): Promise<AgentResult> {
  const { client, models, logger } = input;
  const maxIterations = input.maxIterations ?? 6;
  const messages: Anthropic.Beta.BetaMessageParam[] = [...input.history];
  const toolCalls: string[] = [];
  const usage = { input: 0, output: 0, cacheRead: 0 };
  let model = models.primary;
  let lastText = '';

  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: 'text', text: input.systemStable, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: input.systemContext },
  ];

  async function call(): Promise<Anthropic.Beta.BetaMessage> {
    const onFallback = model === models.fallback;
    try {
      return await client.beta.messages.create({
        model,
        max_tokens: 4096,
        system,
        tools: TOOL_DEFS,
        messages,
        // Short chat replies: keep thinking light for ~10s end-to-end latency.
        output_config: { effort: 'low' },
        // Server-side refusal fallback is available on the Sonnet fallback model.
        ...(onFallback
          ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
          : {}),
      });
    } catch (err) {
      if (!onFallback && isRetryable(err)) {
        logger.warn(
          { err, from: model, to: models.fallback },
          'primary model failed, falling back',
        );
        model = models.fallback;
        return call();
      }
      throw err;
    }
  }

  for (let i = 1; i <= maxIterations; i++) {
    const res = await call();
    usage.input += res.usage.input_tokens;
    usage.output += res.usage.output_tokens;
    usage.cacheRead += res.usage.cache_read_input_tokens ?? 0;

    if (res.stop_reason === 'refusal') {
      if (model !== models.fallback) {
        logger.warn(
          { category: res.stop_details?.category },
          'refusal on primary, retrying on fallback',
        );
        model = models.fallback;
        i--;
        continue;
      }
      logger.warn({ category: res.stop_details?.category }, 'refusal on fallback model');
      return { reply: null, model, iterations: i, toolCalls, usage };
    }

    const text = textOf(res.content);
    if (text) lastText = text;
    // Append the full content (including thinking blocks) unchanged.
    messages.push({ role: 'assistant', content: res.content });

    const toolUses = res.content.filter(
      (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use',
    );
    if (res.stop_reason === 'tool_use' && toolUses.length) {
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const t of toolUses) {
        toolCalls.push(t.name);
        const out = await input.execute(t.name, t.input).catch((err: unknown) => {
          logger.error({ err, tool: t.name }, 'tool failed');
          return { content: 'Tool failed due to an internal error.', isError: true };
        });
        results.push({
          type: 'tool_result',
          tool_use_id: t.id,
          content: out.content,
          ...(out.isError ? { is_error: true } : {}),
        });
      }
      // All results for one assistant turn go back in a single user message.
      messages.push({ role: 'user', content: results });
      continue;
    }

    return { reply: text || lastText || null, model, iterations: i, toolCalls, usage };
  }

  logger.warn({ maxIterations }, 'agent hit max iterations');
  return { reply: lastText || null, model, iterations: maxIterations, toolCalls, usage };
}
