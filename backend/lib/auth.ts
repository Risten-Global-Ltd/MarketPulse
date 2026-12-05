// Server-side authentication for the web-research API.
// FAILS CLOSED: if no key is configured, every request is rejected.
// Replace mapTokenToUser() with your real session/user lookup when integrating.

import { timingSafeEqual } from "crypto";

export type AuthResult =
  | { ok: true; userId: string }
  | { ok: false; status: number; error: string };

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Map an authenticated token to a stable user id. Swap for your real auth. */
function mapTokenToUser(_token: string): string {
  return "api-key-user";
}

export function authenticate(headers: Headers): AuthResult {
  const configured = process.env.WEB_RESEARCH_API_KEY;
  if (!configured) {
    // Fail closed until authentication is wired to your real session system.
    return { ok: false, status: 401, error: "Authentication not configured. Set WEB_RESEARCH_API_KEY (or integrate your session auth)." };
  }
  const header = headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || !safeEqual(token, configured)) {
    return { ok: false, status: 401, error: "Invalid or missing API key." };
  }
  return { ok: true, userId: mapTokenToUser(token) };
}
