import type Anthropic from '@anthropic-ai/sdk';
import type { Message } from '@zeromiss/db';

/**
 * Turns stored messages (oldest first) into Claude turns. Lead messages become `user`,
 * AI/agent messages become `assistant`; consecutive same-role messages are merged.
 * The result always starts with a user turn (the API requires it).
 */
export function toClaudeHistory(
  rows: Pick<Message, 'direction' | 'sender' | 'body'>[],
): Anthropic.Beta.BetaMessageParam[] {
  const out: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const r of rows) {
    const role = r.direction === 'in' ? 'user' : 'assistant';
    const text = r.sender === 'agent' ? `(Human agent replied) ${r.body}` : r.body;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += `\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[0]?.role !== 'user') out.shift();
  return out;
}
