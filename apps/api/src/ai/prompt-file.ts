import { readFileSync } from 'node:fs';

/** Node only: the system prompt template from prompts/system.md. */
export const SYSTEM_TEMPLATE = readFileSync(
  new URL('./prompts/system.md', import.meta.url),
  'utf8',
);
