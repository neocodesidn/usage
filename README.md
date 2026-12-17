# NeoUsage — Inferway account monitor (MVP)

Private mobile-friendly React/Vite dashboard with Vercel Node.js Functions. The server performs only GET requests to `/v1/usage` and `/v1/billing`. No inference, credential rotation, scraping, or quota pooling. Only monitor accounts you are authorized to manage and comply with Inferway's terms.

## Deploy to Vercel

1. Extract the ZIP, push this directory's contents to a private GitHub repository (never commit credentials).
2. Import the repository into Vercel, select Vite, use Node.js 22 or newer supported by Vercel. Build command `npm run build`, output `dist`.
3. Under Settings > Environment Variables, create `ADMIN_TOKEN` and `INFERWAY_ACCOUNTS` (server-only, never prefix with `VITE_`). Mark as sensitive where available. Generate the admin token locally with `openssl rand -hex 32`.
4. Set `INFERWAY_ACCOUNTS` to a single JSON array, for example:
   ```json
   [{"id":"account-01","name":"Personal","key":"inferway_live_REPLACE_ME"},{"id":"account-02","name":"Project","key":"inferway_live_REPLACE_ME_2"}]
   ```
   Use one API key per actual account. To add or remove accounts, update the variable and redeploy. Vercel environment variable size limits apply.
5. Deploy/redeploy, open the HTTPS URL, enter `ADMIN_TOKEN`. Do not share the token. It stays in browser memory until logout/reload. Enable additional Vercel deployment protection if available.

## Verify provider access first

The Inferway docs list usage and billing as Console API endpoints but do not establish that ordinary API keys can access them or provide a definitive response schema. Test one owned account locally (Bash):

```bash
read -rsp 'Inferway API key: ' KEY; echo
for endpoint in usage billing; do
  curl -sS --max-time 15 -w '\nHTTP %{http_code}\n' \
    -H "Authorization: Bearer $KEY" "https://api.inferway.ai/v1/$endpoint"
done
unset KEY
```

Do not share the key or unredacted account data. Share HTTP status and field names only if troubleshooting. If the response is 401/403, the endpoint may require a different officially supported account credential; consult Inferway support. No attempt to bypass authentication. For 200 but unmapped data, the adapter needs the actual documented response schema. It deliberately never fabricates daily usage, balances or percentages, and displays numeric allowlisted fields only. The reporting window is provider-defined; the reset timer is informational and based on the published 00:00 UTC reset for eligible free models, not an assertion of the returned usage window.

## Local development

`npm install`, then `npx vercel dev` with `.env.local` populated from `.env.example` (or Vercel environment variables). Plain `npm run dev` serves only the frontend and cannot run the API functions. `npm test` uses Node built-in tests; no dependency install needed for tests.

## Status and scope

- Six mocked backend tests pass. Live API, Vercel deployment, frontend build and browser rendering have not been verified. The authoring environment could not resolve the npm registry.
- Auto-refresh every 120 seconds is opt-in and runs only while the page is visible; it is not a background service. Checks run in batches of three accounts.
- No database, CRUD UI, persistent history, webhook alerts, or quota progress bars in this MVP. Server-side environment config is used until Inferway account access and quota schema are verified. Add Neon + encrypted storage after that if needed.
- Private dashboard is noindex; this is not an SEO/public landing page. A strong random token is required. Add deployment protection or identity-aware authentication before exposing to wider audiences.

References: https://inferway.ai/docs ; https://inferway.ai/aup ; https://vercel.com/docs/frameworks/frontend/vite
