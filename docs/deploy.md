# Deploying ZeroMiss

| Part             | Host                      | URL                              |
| ---------------- | ------------------------- | -------------------------------- |
| Web (site + app) | Vercel                    | https://zeromiss.viilasa.com     |
| API              | Railway                   | https://api.zeromiss.viilasa.com |
| Worker           | Railway                   | (no URL; background jobs)        |
| Database         | Supabase (already set up) |                                  |

Secrets go into each host's **Environment Variables** screen. They are never committed.

---

## 1. API + background processing: Cloudflare Workers (`zeromiss-api`)

The API runs as a Cloudflare Worker (`apps/api/wrangler.jsonc`, entry `apps/api/src/cloudflare.ts`). New WhatsApp messages are processed right after the webhook returns (`ctx.waitUntil`), and a cron runs every minute to retry any unanswered message (max 3 attempts). The Railway configs in `railway/` stay as an alternative.

1. **Workers & Pages → Create → Import a repository →** `viilasa/zeromiss`
   - Project name: `zeromiss-api`
   - **Root directory:** `apps/api`
   - **Build command:** leave empty (wrangler bundles the TypeScript itself)
   - **Deploy command:** `npx wrangler deploy`
2. Non-secret settings are in `apps/api/wrangler.jsonc` (`vars`). Add the **secrets** under the Worker's **Settings → Variables and Secrets** (type: Secret):

| Secret              | Value                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`      | Supabase **Connect → Transaction pooler** URI (port **6543**), password URL-encoded (`@` → `%40`) |
| `ENCRYPTION_KEY`    | **same value as your local `.env`**                                                               |
| `WA_VERIFY_TOKEN`   | same as local `.env`                                                                              |
| `WA_APP_SECRET`     | Meta app → App settings → Basic → App secret                                                      |
| `ANTHROPIC_API_KEY` | console.anthropic.com                                                                             |
| `FOUNDER_WHATSAPP`  | your number `+971…`                                                                               |

3. Check: `https://zeromiss-api.<your-subdomain>.workers.dev/health` should show `{"ok":true,"db":"up"}`.
4. Database migrations aren't run by Cloudflare. Run `pnpm db:migrate` from your laptop after pulling schema changes.

Free-plan note: Workers Free allows 10 ms of CPU per request. Waiting for Claude or the database doesn't count, but if logs show "exceeded CPU" errors, upgrade to Workers Paid ($5/month).

## 2. Vercel: web

1. Go to vercel.com, **Add New → Project**, and import `viilasa/zeromiss`.
2. **Root Directory:** `apps/web`. The framework (Vite) and the build settings come from `apps/web/vercel.json`.
3. **Environment Variables** (Production):

| Variable                        | Value                                      |
| ------------------------------- | ------------------------------------------ |
| `VITE_API_URL`                  | `https://api.zeromiss.viilasa.com`         |
| `VITE_SITE_URL`                 | `https://zeromiss.viilasa.com`             |
| `VITE_SUPABASE_URL`             | `https://kcoitxtjjudnzuqhfisv.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | your `sb_publishable_…` key                |
| `VITE_META_APP_ID`              | `1604175391318028`                         |
| `VITE_META_ES_CONFIG_ID`        | `1156231853623338`                         |
| `VITE_AUTH_GOOGLE`              | `false`                                    |
| `VITE_SUPPORT_EMAIL`            | e.g. `support@viilasa.com`                 |

4. **Deploy**, then go to **Settings → Domains**, add `zeromiss.viilasa.com`, and copy the DNS record Vercel shows.

---

### 2b. Alternative: Cloudflare (instead of Vercel)

**Workers & Pages → Create → Import a repository** (`viilasa/zeromiss`). Leave the root directory as the repo root:

- **Build command:** `pnpm build:web`
- **Deploy command:** `npx wrangler deploy` (uses the root `wrangler.jsonc`: serves `apps/web/dist` with SPA routing)
- **Build variables** (Settings → Build → Variables, not runtime variables, because Vite bakes them in at build time): the same `VITE_…` list as Vercel above.
- **Custom domain:** Settings → Domains & Routes → add `zeromiss.viilasa.com`.

(If you set Root directory = `apps/web` instead, use Build command `pnpm build`; `apps/web/wrangler.jsonc` covers that case.)

## 3. DNS (where viilasa.com is managed)

| Type  | Name           | Value                                                    |
| ----- | -------------- | -------------------------------------------------------- |
| CNAME | `zeromiss`     | the target Vercel shows (usually `cname.vercel-dns.com`) |
| CNAME | `api.zeromiss` | the target Railway shows (`…up.railway.app`)             |

Add any TXT verification records they ask for. HTTPS certificates are issued automatically within minutes.

---

## 4. Supabase Auth

**Authentication → URL Configuration**

- Site URL: `https://zeromiss.viilasa.com`
- Redirect URLs: `https://zeromiss.viilasa.com/**` (keep `http://localhost:5173/**` for local dev)

---

## 5. Meta app (`1604175391318028`)

**Facebook Login for Business → Settings**

- Turn on **Login with the JavaScript SDK** and **Embedded browser OAuth login**.
- **Allowed domains for the JavaScript SDK:** `https://zeromiss.viilasa.com`
- **Valid OAuth redirect URIs:** `https://zeromiss.viilasa.com/`
- Save.

**WhatsApp → Configuration → Webhook**

- Callback URL: `https://api.zeromiss.viilasa.com/webhooks/whatsapp`
- Verify token: your `WA_VERIFY_TOKEN`
- **Verify and save**, then subscribe to **messages** (and **account_update**).

**App settings → Basic:** set **App domains** to `zeromiss.viilasa.com`, and the Privacy, Terms and Data deletion URLs to `https://zeromiss.viilasa.com/privacy`, `/terms` and `/data-deletion`.

---

## 6. Smoke test

1. Open `https://zeromiss.viilasa.com`, sign up, and create a brokerage.
2. In onboarding step 2, click **Continue with Facebook** and connect a test number.
3. Message that number from your phone. ZeroMiss should reply within seconds, and the lead appears under **Leads**.
