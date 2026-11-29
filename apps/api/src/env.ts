import { z } from 'zod';

/** Runtime-agnostic env schema (Node and Cloudflare Workers). Node loads .env via env.node.ts. */

const optional = z
  .string()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8787),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().url(),
  // Required from Phase 1 onwards:
  SUPABASE_URL: optional,
  SUPABASE_ANON_KEY: optional,
  ANTHROPIC_API_KEY: optional,
  WA_VERIFY_TOKEN: optional,
  WA_APP_SECRET: optional,
  WA_GRAPH_VERSION: z.string().default('v27.0'),
  /** Meta app id (same app as WA_APP_SECRET); needed to exchange Embedded Signup codes. */
  META_APP_ID: optional,
  /** When true, WhatsApp sends are logged instead of hitting the Graph API. */
  WA_DRY_RUN: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** Approved template used to notify agents of hot leads (see docs/whatsapp-templates.md). */
  WA_AGENT_TEMPLATE: z.string().default('zeromiss_hot_lead'),
  WA_AGENT_TEMPLATE_LANG: z.string().default('en'),
  ENCRYPTION_KEY: optional,
  FOUNDER_WHATSAPP: optional,
  AI_MODEL: z.string().default('claude-haiku-5-5'),
  AI_FALLBACK_MODEL: z.string().default('claude-sonnet-5-5'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(source: Record<string, unknown>): Env {
  // Trim pasted values (dashboards often keep a trailing space or newline, which breaks secrets).
  const trimmed = Object.fromEntries(
    Object.entries(source).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  );
  const parsed = EnvSchema.safeParse(trimmed);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment:\n${issues.join('\n')}\nSee .env.example.`);
  }
  return parsed.data;
}
