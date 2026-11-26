# WhatsApp setup (Meta Cloud API)

You can build and test everything with `pnpm chat` (dry run) first. Do this when you want real WhatsApp.

## 1. Meta app + test number

1. Go to developers.facebook.com, then **My Apps → Create app**, and choose type **Business**.
2. Add the **WhatsApp** product. Meta creates a test business number for you.
3. On **WhatsApp → API Setup**, copy:
   - **Phone number ID** → `SEED_WA_PHONE_NUMBER_ID`
   - **Access token** → `SEED_WA_ACCESS_TOKEN` (the temporary token lasts 24h; create a permanent
     System User token in Business Settings for real use)
   - Add your own WhatsApp number under **To** (the test number can only message up to 5 verified numbers).
4. **App settings → Basic → App secret** → `WA_APP_SECRET` (replaces the `dev_…` value).
5. In `.env`, set `WA_DRY_RUN=false`, then run `pnpm seed` to store the number and token (the token is encrypted).

## 2. Webhook

Meta needs a public HTTPS URL that forwards to `http://localhost:8787`.

```powershell
winget install --id Cloudflare.cloudflared   # once
cloudflared tunnel --url http://localhost:8787
```

In **WhatsApp → Configuration → Webhook**:

- Callback URL: `https://<your-tunnel>.trycloudflare.com/webhooks/whatsapp`
- Verify token: the `WA_VERIFY_TOKEN` value from `.env`
- Click **Verify and save**, then subscribe to the **messages** field.

Message the test number from your phone. ZeroMiss replies within seconds.

## 3. Agent notification template

Agent alerts are business-initiated, so WhatsApp requires an approved template. Create it in
**WhatsApp Manager → Message templates**:

| Field    | Value                                    |
| -------- | ---------------------------------------- |
| Name     | `zeromiss_hot_lead`                      |
| Category | Utility                                  |
| Language | English (`en`)                           |
| Body     | `{{1}}`<br>`{{2}}`<br>`Open chat: {{3}}` |

Sample values for review: `🔥 Hot lead: Sara` / `Buy 2BR Dubai Marina · AED 2.5M mortgage · next month · wants viewing` / `https://wa.me/971501234567`.

Each agent's `whatsappNumber` in `apps/api/seed/brokerage.json` must be a real number. During testing,
put your own number there (and add it to the test number's allowed list).
