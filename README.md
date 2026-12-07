# MarketPulse AI

**MarketPulse AI** is a premium global market-intelligence and multi-agent trading-research
platform by Risten Global Ltd. A five-agent AI team (Marcus, Sophia, Daniel, Victoria,
Alexander) researches crypto and equities across the New York, London and Asia sessions —
live prices, news signals, a Research Command Centre, memecoin and mirror-mover finders,
overbought/oversold scanners, a wealth-transfer radar, and a Fear & Greed index split by
stocks and crypto with per-asset search. Built as a single-file React app with the
**MySIT Signature** design system (navy/gold, Light default + an optional Midnight theme).
Independent — not affiliated with Binance or Crypto.com. All AI scores and probabilities
are estimates, not financial advice.

```
marketpulse-ai/
├─ app/        Front-end — Vite + React + Tailwind (the MarketPulse UI)
└─ backend/    Web Intelligence Service — Next.js API (server-side search, keys)
```

## Prerequisites
- Node.js 18+ and npm (Windows, macOS or Linux)
- A GitHub account

## Run the app (front-end)
```bash
cd app
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → app/dist
```

## Run the backend (search API)
```bash
cd backend
npm install
cp .env.example .env.local   # then add your keys
npm run test                 # unit tests
npm run dev                  # http://localhost:3000
```
See `backend/README.md` for env vars, providers and deployment.

## Put it on GitHub
From the `marketpulse-ai` folder:
```bash
git init
git add .
git commit -m "Initial commit: MarketPulse AI (app + backend)"
git branch -M main
git remote add origin https://github.com/<your-username>/marketpulse-ai.git
git push -u origin main
```
`.gitignore` already excludes `node_modules`, builds and `.env` files — never commit real keys.

## Deploy
- **App** → Vercel or Cloudflare Pages. Framework: **Vite**. Root directory: `app`.
  Build command `npm run build`, output `dist`.
- **Backend** → Vercel. Framework: **Next.js**. Root directory: `backend`.
  Add the env vars from `backend/.env.example` in the host's dashboard.

## ⚠️ Important: the AI features need a server-side proxy when self-hosted
Inside the Claude artifact preview, the Copilot and the AI agents call the Claude API
directly and it "just works" because that environment proxies the request. **When you
host this yourself, those direct browser calls to `api.anthropic.com` will fail** (no
API key, and the API doesn't allow browser-origin calls). What this means for a
self-hosted deploy, out of the box:

- ✅ **Works:** the whole UI, navigation, live crypto prices (CoinGecko is public/CORS-ok),
  charts, and all client-side state.
- ❌ **Won't work until proxied:** the Pulse Copilot, the five agents, Command Centre,
  Memecoin Finder, Session Pairs, Timeframes, Mirror Movers, Wealth Radar, Signals and
  Web Research — everything that calls Claude.

To make the AI live when self-hosted you need a tiny server route that holds your
Anthropic API key and forwards requests (same pattern as the `backend/` search service).
The included backend covers **web search**; a **Claude chat/agent proxy route** is the
natural next addition — ask and it can be added to `backend/`, with the app pointed at it.

## Enable the AI features (personal use) — Cloudflare

The app now routes every Claude call through a same-origin proxy so your API key never
reaches the browser. The proxy is `app/functions/api/claude.js` (a Cloudflare Pages
Function at `POST /api/claude`). Inside the Claude artifact preview the app still calls the
Anthropic API directly; on your own domain it calls `/api/claude`.

**1. Add the secret key.** In the Pages project → Settings → Environment variables, add:
- `ANTHROPIC_API_KEY` = your Anthropic API key (Production, and Preview if you use it).

Optional hardening / control:
- `ALLOWED_ORIGIN` = `https://marketpulse.risten.co.uk` (rejects calls from any other site).
- `CLAUDE_MODEL` = a current model id, if the model name ever needs changing without a code edit.
- `ANTHROPIC_BETA` = a beta header value, only if a future feature requires one.

Then redeploy (Deployments → Retry, or push any commit) so the function picks up the vars.

**2. Lock the page to just you (Cloudflare Access).**
- Cloudflare dashboard → **Zero Trust** → Access → **Applications** → Add an application → **Self-hosted**.
- Application domain: `marketpulse.risten.co.uk`.
- Add a policy: Action **Allow**, rule **Emails** = your email address.
- Save. Now anyone opening the URL gets a one-time-code login wall; only your email passes,
  so no stranger can load the page or spend your API credits.

**3. Set a spend cap.** In the Anthropic Console → Billing, set a monthly usage limit so the
paid calls can never surprise you.

## Honesty notes (carried from the build)
- AI probabilities, scores, RSI reads, correlations and conviction values are **model
  estimates from live sources, not guarantees** — and nothing here is financial advice.
- The app is **independent** and not affiliated with or endorsed by Binance or Crypto.com;
  their names refer to design influence and public data only.
- Agent/alert persistence is per-browser (localStorage) until you add a database.
