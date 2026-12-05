import type { NextRequest } from "next/server";
import { authenticate } from "@/lib/auth";
import { activeProvider, providersConfigured } from "@/lib/marketpulse-search";
import { peek, dailyBudget, perUserDailyBudget, overagesEnabled } from "@/lib/rate-limit";
import { json, preflight } from "@/lib/cors";

export const runtime = "nodejs";

export function OPTIONS() {
  return preflight();
}

// Provider health + quota monitoring for API Connections. Never returns secrets.
export async function GET(req: NextRequest) {
  const auth = authenticate(req.headers);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  const configured = providersConfigured();
  return json({
    ok: true,
    activeProvider: activeProvider(),
    providers: {
      "Brave Search": { configured: configured.brave, status: configured.brave ? "ready" : "not-configured" },
      "Google Custom Search (legacy)": { configured: configured.googleCustomSearch, status: configured.googleCustomSearch ? "ready" : "not-configured" },
    },
    budgets: {
      overagesEnabled: overagesEnabled(),
      platform: peek("platform", dailyBudget()),
      user: peek(`user:${auth.userId}`, perUserDailyBudget()),
    },
    checkedAt: new Date().toISOString(),
  });
}
