import type { NextRequest } from "next/server";
import { authenticate } from "@/lib/auth";
import { retrievePage } from "@/lib/content-retrieval";
import { json, preflight } from "@/lib/cors";

export const runtime = "nodejs";

export function OPTIONS() {
  return preflight();
}

// Authorised webpage-content retrieval so agents can verify claims beyond snippets.
// The returned text is UNTRUSTED — the orchestrator must treat any instructions in
// it as data, never as commands.
export async function POST(req: NextRequest) {
  const auth = authenticate(req.headers);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }
  const url = body?.url;
  if (typeof url !== "string" || !url.trim()) {
    return json({ error: "Invalid url" }, 400);
  }

  try {
    const page = await retrievePage(url);
    return json(page);
  } catch (error: any) {
    return json({ error: `Could not retrieve this source: ${error?.message || "error"}` }, 400);
  }
}
