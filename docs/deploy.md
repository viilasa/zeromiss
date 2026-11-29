# Deploying ZeroMiss

| Part             | Host                      | URL                              |
| ---------------- | ------------------------- | -------------------------------- |
| Web (site + app) | Vercel                    | https://zeromiss.viilasa.com     |
| API              | Railway                   | https://api.zeromiss.viilasa.com |
| Worker           | Railway                   | (no URL; background jobs)        |
| Database         | Supabase (already set up) |                                  |

Secrets go into each host's **Environment Variables** screen. They are never committed.

---

## 1. Railway: API + worker

1. Go to railway.com, **New Project**, choose **Deploy from GitHub repo**, and pick `viilasa/zeromiss`.
2. That creates one service. Rename it **api**. Under **Settings**:
   - **Config-as-code → Railway config file:** `railway/api.json`
   - **Networking → Custom domain:** `api.zeromiss.viilasa.com`. Railway shows a CNAME target; add it in DNS (step 4).
3. In the same project, click **New**, then **GitHub Repo**, and pick `viilasa/zeromiss` again. Rename it **worker**.
   - **Config-as-code → Railway config file:** `railway/worker.json`
   - No domain needed.
4. **Variables:** set these on **both** services. Tip: create a **Shared Variable** group and attach it to both.

| Variable                 | Value                                                                                                                                          |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`               | `production`                                                                                                                                   |
| `DATABASE_URL`           | Supabase → **Connect → Session pooler** URI (IPv4; Railway can't reach the direct `db.` host). The password must be URL-encoded (`@` → `%40`). |
| `SUPABASE_URL`           | `https://kcoitxtjjudnzuqhfisv.supabase.co`                                                                                                     |
| `SUPABASE_ANON_KEY`      | your `sb_publishable_…` key                                                                                                                    |
| `ANTHROPIC_API_KEY`      | from console.anthropic.com                                                                                                                     |
| `AI_MODEL`               | `claude-haiku-5-5`                                                                                                                             |
| `AI_FALLBACK_MODEL`      | `claude-sonnet-5-5`                                                                                                                            |
| `ENCRYPTION_KEY`         | **same value as your local `.env`** (tokens encrypted locally must stay readable)                                                              |
| `WA_APP_SECRET`          | Meta app → App settings → Basic → App secret                                                                                                   |
| `WA_VERIFY_TOKEN`        | same as local `.env`                                                                                                                           |
| `WA_GRAPH_VERSION`       | `v27.0`                                                                                                                                        |
| `WA_DRY_RUN`             | `false`                                                                                                                                        |
| `WA_AGENT_TEMPLATE`      | `zeromiss_hot_lead`                                                                                                                            |
| `WA_AGENT_TEMPLATE_LANG` | `en`                                                                                                                                           |
| `META_APP_ID`            | `1604175391318028`                                                                                                                             |
| `FOUNDER_WHATSAPP`       | your number, `+971…` (fallback for hot-lead alerts)                                                                                            |
| `WEB_ORIGIN`             | `https://zeromiss.viilasa.com`                                                                                                                 |
| `LOG_LEVEL`              | `info`                                                                                                                                         |

`PORT` is set by Railway automatically. The API runs `pnpm db:migrate` before each deploy, so the database stays up to date.

Check: open `https://<api-service>.up.railway.app/health`. It should show `{"ok":true,"db":"up"}`.

---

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

Use this if viilasa.com's DNS is already on Cloudflare. **Workers & Pages → Create → Import a repository** (`viilasa/zeromiss`):

- **Root directory:** `apps/web` (important: the repo root holds several apps)
- **Build command:** `pnpm build`
- **Deploy command:** `npx wrangler deploy` (uses `apps/web/wrangler.jsonc`: static assets + SPA routing)
- **Build variables** (Settings → Build → Variables, not runtime variables, because Vite bakes them in at build time): the same `VITE_…` list as Vercel above.
- **Custom domain:** Settings → Domains & Routes → add `zeromiss.viilasa.com` (DNS is created automatically when the zone is on Cloudflare).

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
