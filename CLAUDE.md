# ZeroMiss — project brief

ZeroMiss is an AI WhatsApp lead agent for Dubai real estate brokerages. It replies to every lead on WhatsApp within ~10 seconds, qualifies them (buy/rent, budget AED, cash/mortgage, area, beds, timeline), answers listing questions, books viewings, and hands hot leads to the right agent with a one-line summary.

- Brand: "ZeroMiss by viilasa"
- Pricing: Starter $149 and Growth $299 per agent/month, Brokerage custom, 14-day free pilot.
- Founding offer: first 12 brokerages get 50% off for 6 months.

## Stack
- pnpm monorepo: `apps/web`, `apps/api`, `packages/db`
- apps/web: React + Vite + TypeScript + Tailwind + React Router + TanStack Query
- apps/api: Node 20 + TypeScript + Hono
- packages/db: Postgres (Supabase) + Drizzle ORM + drizzle-kit migrations
- Jobs: pg-boss on the same Postgres
- WhatsApp: Meta WhatsApp Cloud API (webhooks + Graph API)
- AI: Anthropic Claude API with tool use (`claude-haiku-5-5` default, `claude-sonnet-5-5` fallback)
- zod validation at every boundary, pino logs, vitest tests
- Hosting: web on Cloudflare Workers (static assets, root `wrangler.jsonc`); API + background processing on Cloudflare Workers (`apps/api/wrangler.jsonc`, entry `src/cloudflare.ts`: ctx.waitUntil instead of pg-boss, cron every minute retries unanswered messages via `jobs/retry.ts`, max 3 attempts tracked in messages.ai_attempts). Node entries (`index.ts` + `worker.ts` with pg-boss) remain for local dev / Railway. Domains: zeromiss.viilasa.com (web), api.zeromiss.viilasa.com (api).
- Billing: Dodo Payments (subscriptions per agent seat; 14-day trial)

## Architecture
Meta webhook -> `POST /webhooks/whatsapp` -> verify `X-Hub-Signature-256` -> save raw event to `webhook_events` -> dedupe by `wa_message_id` -> enqueue `inbound-message` job -> return 200 in under 1s.

Worker: load org, lead, last 30 messages, matching listings -> call Claude with system prompt + tools -> run tool calls -> send reply via Graph API -> save outbound message -> if hot, notify the assigned agent on WhatsApp.

## Claude tools
`update_lead`, `search_listings`, `get_viewing_slots`, `book_viewing`, `handoff_to_agent`, `schedule_followup`.

## AI rules
- Short WhatsApp-style messages (1-3 sentences), one question at a time.
- Reply in the buyer's language (English/Arabic).
- Never invent prices/availability/facts. If unsure, say an agent will confirm and hand off.
- Hand off immediately if the buyer asks for a human, is angry, or wants to negotiate.
- Hot = budget + timeline within 3 months + wants a viewing.

## WhatsApp rule
Free-form replies only within 24h of the buyer's last message. Later follow-ups and agent notifications must use approved templates.

## Database tables
- organizations(id, name, plan, wa_phone_number_id, wa_access_token encrypted, timezone, default_language, ai_tone, created_at)
- agents(id, org_id, name, whatsapp_number, areas text[], weekly_availability jsonb, active)
- listings(id, org_id, ref, title, purpose sale|rent, area, property_type, beds, price_aed, url, details jsonb, active)
- leads(id, org_id, wa_id, name, source, status new|qualifying|hot|warm|cold|handed_off|closed, intent, budget_aed, payment, areas text[], beds, timeline, language, assigned_agent_id, last_inbound_at, created_at)
- messages(id, lead_id, direction in|out, body, wa_message_id unique, sender lead|ai|agent, created_at)
- viewings(id, lead_id, agent_id, listing_id, starts_at, status)
- followups(id, lead_id, step, due_at, status)
- webhook_events(id, payload jsonb, received_at, processed_at)
- pilot_requests(id, name, brokerage, whatsapp, agents_range, leads_range, created_at)

## Phases
- Phase 0: monorepo, schema + migration, .env.example, landing page live with working pilot form.
- Phase 1: WhatsApp webhook + worker + Claude qualification + replies + agent handoff + seed script for one brokerage (org, agents, listings from CSV).
- Phase 2: listing search, viewing booking, follow-up scheduler with templates, Arabic, simple admin page to read conversations.
- Phase 3 (now prioritized): self-serve SaaS. Supabase Auth signup → onboarding wizard (brokerage, connect WhatsApp via Meta Embedded Signup with manual fallback until Meta approves us as Tech Provider, agents, listings CSV, in-browser test chat, go live) → dashboard → Dodo Payments billing.

## Conventions
- TypeScript strict, ESM, no `any`.
- Secrets only in `.env` (never commit).
- Idempotent webhook.
- Prompts stored as files in `apps/api/src/ai/prompts/`.
- Small testable functions.

## Env vars
DATABASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, ANTHROPIC_API_KEY, WA_VERIFY_TOKEN, WA_APP_SECRET, WA_GRAPH_VERSION, ENCRYPTION_KEY, FOUNDER_WHATSAPP

## Runtime-agnostic code rules
- Shared modules must not import Node-only things at module level: env schema is `env.ts` (`parseEnv`), `.env` loading is `env.node.ts`; logger type is the `Logger` interface (pino on Node, `log-console.ts` on Workers); the system prompt is injected (`ai/prompt-file.ts` on Node, `.md` text import on Workers).

## Local dev notes
- Node 22.14 locally (`.nvmrc`); Vite 8/Vitest 5 need Node `^20.19 || >=22.12`. pnpm 9 via corepack.
- TypeScript pinned to 6.0 (typescript-eslint doesn't support TS 7 yet).
- Tailwind v4: shared classes are defined with `@utility` in `apps/web/src/index.css` (not `@layer components`).
- Marketing constants (founding spots left, ranges, FX rate) live in `apps/web/src/lib/config.ts`.

## Phase 1 implementation map
- Webhook: `apps/api/src/webhooks/whatsapp.ts` → `ingest.ts` (dedupe on messages.wa_message_id) → pg-boss queue `inbound-message` (`queue.ts`, policy key_strict_fifo, singletonKey = leadId, 2s debounce).
- Worker: `apps/api/src/worker.ts` → `jobs/inbound-message.ts` (skips if newer inbound exists, already answered, handed_off/closed, or outside 24h).
- AI: `ai/agent.ts` (manual tool loop, Haiku → Sonnet fallback on 429/5xx/refusal, effort low), `ai/tools.ts`, `ai/prompts/system.md`.
- Phase 1 tools: update_lead, search_listings, handoff_to_agent. Phase 2 adds get_viewing_slots, book_viewing, schedule_followup.
- After handoff the AI stays silent for that lead (agent owns it).
- `WA_DRY_RUN=true` logs sends; `pnpm chat` simulates a buyer with signed webhooks against phone_number_id `sim-phone-number-id`.
- All public tables have RLS enabled with no policies (Supabase REST is locked out; server uses the postgres role).

## Self-serve SaaS implementation map
- Auth: Supabase Auth in the browser (`apps/web/src/lib/supabase.ts`, `auth.tsx`); API verifies the access token (`apps/api/src/auth.ts`, JWKS ES256 with `/auth/v1/user` fallback).
- Tenancy: `org_members(user_id → org_id)`. All `/api/app/*` routes (`apps/api/src/routes/app.ts`) resolve the caller's org and scope every query to it. The browser never talks to tables directly (RLS denies all).
- Onboarding wizard: `apps/web/src/pages/onboarding/Onboarding.tsx` (brokerage → WhatsApp → agents → listings → test chat → go live). Dashboard: `apps/web/src/pages/app/*`.
- WhatsApp connection (primary): Meta Embedded Signup v5. Browser `apps/web/src/lib/facebook.ts` (FB.login with config_id, `extras.version='v5'`, listens for `WA_EMBEDDED_SIGNUP` postMessage) → `POST /api/app/org/whatsapp/embedded-signup` → `apps/api/src/whatsapp/onboarding.ts` (code→business token, subscribe app to WABA, register number with a random PIN unless WhatsApp Business app flow, read display number) → org stored as connected (token + PIN encrypted). Meta app `1604175391318028`, config `1156231853623338` (system-user token, never expires). Needs HTTPS + domain in Facebook Login for Business settings.
- WhatsApp connection (fallback): manual. Brokerage requests a number (wa_status=requested); founder runs `pnpm connect-whatsapp` to list requests and store phone_number_id + encrypted token (wa_status=connected).
- Test chat: sandbox lead (`leads.source='sandbox'`, waId `sandbox-<userId>`); worker uses an always-dry-run Graph client for these, so nothing reaches WhatsApp or agents. Sandbox leads are excluded from dashboard lists/stats.
- Legal pages for Meta App Review: /privacy, /terms, /data-deletion (support email from VITE_SUPPORT_EMAIL).
- Landing CTAs go to /signup; the pilot form is now "done-for-you setup".
