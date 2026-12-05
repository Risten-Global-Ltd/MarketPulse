// CORS so the MarketPulse app (served from a different origin) can call this API.
// Set ALLOWED_ORIGIN to your app's origin in production; "*" is the permissive default.

import { NextResponse } from "next/server";

export function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data as any, { status, headers: corsHeaders() });
}

export function preflight(): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}
