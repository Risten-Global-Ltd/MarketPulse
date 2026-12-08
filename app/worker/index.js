// Cloudflare Worker entry for MarketPulse.
//
// Responsibilities:
//  1. POST /api/claude  -> proxy to the Anthropic Messages API, injecting the secret key
//     server-side so it never reaches the browser (personal-use AI proxy).
//  2. Everything else   -> serve the static Vite build (env.ASSETS), with SPA fallback.
//
// Set these in the Worker's Settings -> Variables and secrets:
//   ANTHROPIC_API_KEY   (required) your Anthropic API key — add it as a Secret.
// Optional:
//   ALLOWED_ORIGIN      comma-separated origins allowed to call /api/claude.
//   CLAUDE_MODEL        override the model on every request.
//   ANTHROPIC_VERSION   Anthropic API version header (default "2023-06-01").
//   ANTHROPIC_BETA      optional "anthropic-beta" header value.

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function handleClaude(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  if (request.method !== "POST") return json({ error: { message: "Method not allowed." } }, 405);

  // Optional origin guard — only let your own site trigger the (paid) API calls.
  const allowed = (env.ALLOWED_ORIGIN || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const origin = request.headers.get("Origin") || "";
  if (allowed.length && origin && !allowed.includes(origin)) {
    return json({ error: { message: "Origin not allowed." } }, 403);
  }

  if (!env.ANTHROPIC_API_KEY) {
    return json({ error: { message: "Server is missing ANTHROPIC_API_KEY." } }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: { message: "Invalid JSON body." } }, 400);
  }

  if (body && typeof body === "object") {
    delete body.stream; // this proxy returns a single JSON reply, never a stream
    if (env.CLAUDE_MODEL) body.model = env.CLAUDE_MODEL;
  }

  // Strip any stray whitespace/newlines that can sneak in when pasting the key/vars
  // into the dashboard — a newline in a header value makes fetch throw "Invalid header value".
  const clean = (v) => String(v || "").replace(/[\r\n\t]/g, "").trim();
  const headers = {
    "Content-Type": "application/json",
    "x-api-key": clean(env.ANTHROPIC_API_KEY),
    "anthropic-version": clean(env.ANTHROPIC_VERSION) || "2023-06-01",
  };
  const beta = clean(env.ANTHROPIC_BETA);
  if (beta) headers["anthropic-beta"] = beta;

  let upstream;
  try {
    upstream = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch (e) {
    console.error("ANTHROPIC fetch threw:", (e && e.message) || e);
    return json({ error: { message: "Upstream request failed: " + ((e && e.message) || e) } }, 502);
  }

  const text = await upstream.text();
  if (!upstream.ok) console.error("Anthropic returned", upstream.status, text.slice(0, 300));
  return new Response(text, {
    status: upstream.status,
    headers: { "Content-Type": "application/json" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/claude") {
      return handleClaude(request, env);
    }
    // Serve static assets; not_found_handling: single-page-application returns index.html
    // for unknown routes so client-side navigation works.
    return env.ASSETS.fetch(request);
  },
};
