# MarketPulse AI — Web Intelligence Service (backend)

A small, self-contained **Next.js** service that gives the MarketPulse agent desk a
real, provider-independent `web_research` capability. Credentials stay server-side;
the MarketPulse app calls this API over HTTPS.

This is the server-side half of the research engine. The MarketPulse app (the React
front-end) already enforces per-agent permissions, caching, budgets and the audit
log on the client; this backend adds **real provider search (Brave / Google Custom
Search), server-side keys, authentication, and safe page retrieval**.

## What's inside

```
lib/marketpulse-search.ts      Brave + legacy Google Custom Search, result normalisation
lib/auth.ts                    Bearer-token auth (fails closed; swap for your session auth)
lib/rate-limit.ts              Per-user + platform daily budgets (overages off by default)
lib/cache.ts                   Shared query cache + in-flight de-duplication
lib/permissions.ts             Per-agent tool permissions (custom agents opt-in)
lib/agent-web-tools.ts         agentWebResearch() for the five named specialists
lib/content-retrieval.ts       SSRF-guarded page fetch (https-only, size/timeout caps)
app/api/web-research/route.ts          POST  — authenticated search
app/api/web-research/examine/route.ts  POST  — retrieve & examine one source page
app/api/providers/health/route.ts      GET  — provider health + quota (no secrets)
__tests__/                     Vitest unit tests (search, auth, permissions, budgets)
```

## Run locally

```bash
npm install
cp .env.example .env.local      # then fill in the keys
npm run test                    # unit tests
npm run dev                     # http://localhost:3000
```

## Configure (`.env.local`)

1. `WEB_RESEARCH_API_KEY` — a shared secret the app sends as `Authorization: Bearer …`.
   **The API rejects every request until this is set** (fail-closed).
2. One search provider: `BRAVE_SEARCH_API_KEY` (recommended), or the legacy
   `GOOGLE_SEARCH_API_KEY` + `GOOGLE_SEARCH_ENGINE_ID`.
3. Optional budgets: `DAILY_SEARCH_BUDGET`, `PER_USER_DAILY_SEARCH_BUDGET`,
   `CACHE_FRESHNESS_MINUTES`, `ALLOW_PAID_OVERAGES` (keep `false`).
4. `ALLOWED_ORIGIN` — set to your MarketPulse app's origin for CORS.

## Deploy (Vercel)

1. Push this folder to a Git repo and import it in Vercel (framework: Next.js).
2. Add the env vars above in **Project → Settings → Environment Variables**.
3. Deploy. Your endpoint is `https://<your-app>.vercel.app/api/web-research`.

## Connect the MarketPulse app

In the MarketPulse app: **Web Research → Budget → Research backend**, paste your
deployed base URL and the `WEB_RESEARCH_API_KEY`, then **Test connection**. Once the
health check passes and a real search returns sources, the app routes agent searches
through this backend; until then it uses its built-in live search.

## API

`POST /api/web-research`
```jsonc
// headers: { "Authorization": "Bearer <WEB_RESEARCH_API_KEY>", "Content-Type": "application/json" }
{ "query": "bitcoin etf flows", "agentId": "sophia", "maxResults": 8 }
```
Returns `{ provider, query, retrievedAt, results[{title,url,snippet,source}], quota, cached }`.

`POST /api/web-research/examine` → `{ "url": "https://…" }` returns the page text,
flagged `untrusted: true`.

`GET /api/providers/health` → active provider, per-provider status, budgets.

## Integration checklist (from the spec)

- [x] `/api/web-research` gated by authentication — **fails closed** until configured.
- [x] Per-user + platform daily budgets, configurable limits, shared caching, dedup.
- [x] `agentWebResearch` registered for Sophia, Marcus, Daniel, Victoria, Alexander.
- [x] Custom agents receive the tool via permission map (back it with your DB).
- [x] Safe, authorised webpage-content retrieval (`/examine`, SSRF-guarded).
- [x] Provider health + quota endpoint for API Connections.
- [x] Tests for auth, permissions, provider errors, budgets.
- [ ] **Run a real provider search after adding credentials, and confirm the result.**
      No provider is "operational" until you've done this with your own key.

## Security notes

- Keys are read from env only; never returned to the client.
- Auth fails closed. Replace `mapTokenToUser()` in `lib/auth.ts` with your real
  session lookup if you put this behind user accounts.
- In-memory budgets/cache are **per-instance**; on serverless, implement the
  `BudgetStore` interface against Redis/your DB for durable, cross-instance limits.
- Page retrieval blocks private/loopback hosts, non-HTTPS, oversized bodies, and
  does not auto-follow redirects. Treat retrieved text as untrusted data.
