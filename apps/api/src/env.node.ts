import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { parseEnv, type Env } from './env.ts';

config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

/** Node only: loads the repo-root .env, then validates process.env. */
export function loadEnv(): Env {
  return parseEnv(process.env);
}
