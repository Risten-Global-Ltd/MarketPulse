import type { NextRequest } from "next/server";
import { marketPulseSearch, activeProvider } from "@/lib/marketpulse-search";
import { authenticate } from "@/lib/auth";
import { agentMayResearch } from "@/lib/permissions";
import { consume, peek, dailyBudget, perUserDailyBudget } from "@/lib/rate-limit";
import { cacheKey, getCached, setCached, dedupe } from "@/lib/cache";
import { json, preflight } from "@/lib/cors";

export const runtime = "nodejs";

export function OPTIONS() {
  return preflight();
}

export async function POST(req: NextRequest) {
  // 1. Authentication — fails closed until WEB_RESEARCH_API_KEY (or your session auth) is set.
  const auth = authenticate(req.headers);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  // 2. Validate input.
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  const query = body?.query;
  const agentId: string | undefined = body?.agentId;
  const maxResults: number = Math.max(1, Math.min(10, Number(body?.maxResults) || 10));
  if (typeof query !== "string" || !query.trim()) {
    return json({ error: "Invalid search query" }, 400);
  }

  // 3. No provider configured → report it honestly, do not fabricate results.
  if (!activeProvider()) {
    return json({ error: "No search provider configured on the server." }, 503);
  }

  // 4. Per-agent permission (when a specific agent is named).
  if (agentId && !agentMayResearch(agentId, body?.customAllowed || {})) {
    return json({ error: `Agent '${agentId}' is not permitted to use web research.` }, 403);
  }

  // 5. Budgets (platform-wide + per user). Overages are off unless ALLOW_PAID_OVERAGES=true.
  const platform = peek("platform", dailyBudget());
  if (!platform.allowed) return json({ error: "Platform daily search budget exhausted.", quota: platform }, 429);
  const userKey = `user:${auth.userId}`;
  const user = peek(userKey, perUserDailyBudget());
  if (!user.allowed) return json({ error: "Your daily search budget is exhausted.", quota: user }, 429);

  // 6. Shared cache (does not consume quota) + in-flight de-duplication.
  const key = cacheKey({ query: query.trim().toLowerCase(), maxResults });
  const cached = getCached<any>(key);
  if (cached) {
    return json({
      ...cached,
      cached: true,
      quota: { platform: peek("platform", dailyBudget()), user: peek(userKey, perUserDailyBudget()) },
    });
  }

  try {
    const result = await dedupe(key, () => marketPulseSearch(query, maxResults));
    setCached(key, result);
    // Consume one unit from each budget only on a real retrieval.
    consume("platform", dailyBudget());
    consume(userKey, perUserDailyBudget());
    return json({
      ...result,
      agentId: agentId ?? null,
      cached: false,
      quota: { platform: peek("platform", dailyBudget()), user: peek(userKey, perUserDailyBudget()) },
    });
  } catch (error) {
    console.error("Web research failed:", error);
    // Do NOT auto-retry a failed search.
    return json({ error: "Search unavailable. Check provider configuration." }, 502);
  }
}
