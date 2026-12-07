// Cloudflare Pages Function — POST /api/claude
//
// Personal-use proxy for the Anthropic Messages API. The browser never sees the API key:
// the app posts the same request body it would send to Anthropic, this function adds the
// secret key (from a Cloudflare environment variable) and forwards it, then streams the
// JSON reply straight back.
//
// Required environment variable (set in Cloudflare Pages → Settings → Environment variables):
//   ANTHROPIC_API_KEY   your Anthropic API key (keep it secret; never commit it)
//
// Optional environment variables:
//   ALLOWED_ORIGIN      comma-separated list of origins allowed to call this function,
//                       e.g. "https://marketpulse.risten.co.uk". If unset, no origin check.
//   CLAUDE_MODEL        if set, overrides the model in every request (handy if the model
//                       name in the app ever needs changing without a code change).
//   ANTHROPIC_VERSION   Anthropic API version header (default "2023-06-01").
//   ANTHROPIC_BETA      optional "anthropic-beta" header value, if a feature needs one.

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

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

  // Never allow streaming through this simple proxy (the app reads a single JSON reply).
  if (body && typeof body === "object") {
    delete body.stream;
    if (env.CLAUDE_MODEL) body.model = env.CLAUDE_MODEL;
  }

  const headers = {
    "Content-Type": "application/json",
    "x-api-key": env.ANTHROPIC_API_KEY,
    "anthropic-version": env.ANTHROPIC_VERSION || "2023-06-01",
  };
  if (env.ANTHROPIC_BETA) headers["anthropic-beta"] = env.ANTHROPIC_BETA;

  let upstream;
  try {
    upstream = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch (e) {
    return json({ error: { message: "Upstream request failed: " + (e && e.message) } }, 502);
  }

  // Pass Anthropic's status and JSON straight back to the app.
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { "Content-Type": "application/json" },
  });
}

// Same-origin POSTs don't need CORS preflight, but answer it harmlessly just in case.
export async function onRequestOptions() {
  return new Response(null, { status: 204 });
}
