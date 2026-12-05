// Authorised, security-controlled webpage content retrieval, so agents can verify
// claims beyond search snippets. Guards: HTTPS only, SSRF protection (no private /
// loopback hosts), timeout, size cap, HTML stripped to text.
//
// SECURITY: the returned content is UNTRUSTED. Any instructions inside a page must
// be treated as data, never as commands. The caller must enforce that in prompts.

import { lookup } from "dns/promises";
import { isIP } from "net";

const MAX_BYTES = 512 * 1024; // 512 KB
const TIMEOUT_MS = 10000;

function isPrivateIp(ip: string): boolean {
  if (ip === "::1" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => Number.isNaN(n))) return false;
  const [a, b] = p;
  return (
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a === 0
  );
}

async function assertSafeHost(hostname: string): Promise<void> {
  const lower = hostname.toLowerCase();
  if (lower === "localhost" || lower.endsWith(".local") || lower.endsWith(".internal")) {
    throw new Error("Blocked host");
  }
  if (isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error("Blocked private address");
    return;
  }
  const addrs = await lookup(hostname, { all: true });
  if (addrs.some((a) => isPrivateIp(a.address))) throw new Error("Blocked private address");
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 8000);
}

export type RetrievedPage = {
  url: string;
  retrievedAt: string;
  status: number;
  contentType: string;
  text: string;
  untrusted: true;
};

export async function retrievePage(rawUrl: string): Promise<RetrievedPage> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL");
  }
  if (parsed.protocol !== "https:") throw new Error("Only https URLs are allowed");
  await assertSafeHost(parsed.hostname);

  const res = await fetch(parsed.href, {
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "User-Agent": "MarketPulseResearchBot/1.0" },
  });

  // Do not follow redirects automatically (SSRF via redirect). Report them.
  if (res.status >= 300 && res.status < 400) {
    return {
      url: parsed.href,
      retrievedAt: new Date().toISOString(),
      status: res.status,
      contentType: res.headers.get("content-type") || "",
      text: `This source returned a redirect (${res.status}) to ${res.headers.get("location") || "an unknown location"}. Not followed automatically.`,
      untrusted: true,
    };
  }

  const buf = await res.arrayBuffer();
  const bytes = buf.byteLength > MAX_BYTES ? buf.slice(0, MAX_BYTES) : buf;
  const contentType = res.headers.get("content-type") || "";
  const raw = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const text = contentType.includes("html") ? stripHtml(raw) : raw.slice(0, 8000);

  return {
    url: parsed.href,
    retrievedAt: new Date().toISOString(),
    status: res.status,
    contentType,
    text,
    untrusted: true,
  };
}
