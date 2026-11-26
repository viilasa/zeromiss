# ZeroMiss by viilasa

AI WhatsApp lead agent for Dubai real estate brokerages. See [CLAUDE.md](CLAUDE.md) for the full brief.

## Requirements

- Node 22 (`nvm use` reads `.nvmrc`)
- pnpm 9 (`corepack enable`)
- A Supabase project (Postgres)

## Setup

```bash
corepack enable
pnpm install
cp .env.example .env      # then fill in DATABASE_URL (Supabase → Connect → Session pooler)
pnpm db:migrate           # creates all tables
pnpm seed                 # demo brokerage: org + agents + listings (apps/api/seed/)
pnpm dev                  # web :5173, api :8787, worker
pnpm chat                 # talk to the AI as a WhatsApp buyer (dry run, no Meta needed)
```

Real WhatsApp: see [docs/whatsapp-setup.md](docs/whatsapp-setup.md).

## Scripts

| Command            | What it does                                     |
| ------------------ | ------------------------------------------------ |
| `pnpm dev`         | Runs web (Vite), api (Hono) and worker (pg-boss) |
| `pnpm seed`        | Seeds one brokerage (optional CSV path argument) |
| `pnpm chat`        | Terminal WhatsApp simulator (`/lead`, `/reset`)  |
| `pnpm build`       | Typechecks everything and builds `apps/web/dist` |
| `pnpm test`        | Vitest for api and web                           |
| `pnpm lint`        | ESLint                                           |
| `pnpm typecheck`   | `tsc --noEmit` in every package                  |
| `pnpm db:generate` | New migration from `packages/db/src/schema.ts`   |
| `pnpm db:migrate`  | Applies migrations to `DATABASE_URL`             |

## Layout

```
apps/web      React + Vite + Tailwind landing page
apps/api      Hono API (health, pilot form, WhatsApp webhook) + worker + Claude agent
packages/db   Drizzle schema, client and migrations
```
