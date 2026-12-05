import { describe, it, expect, beforeEach } from "vitest";
import { authenticate } from "@/lib/auth";
import { agentMayResearch } from "@/lib/permissions";
import { consume, peek } from "@/lib/rate-limit";

const h = (auth?: string) => new Headers(auth ? { authorization: auth } : {});

describe("authenticate (fails closed)", () => {
  beforeEach(() => { delete process.env.WEB_RESEARCH_API_KEY; });

  it("rejects when no key configured", () => {
    const r = authenticate(h("Bearer anything"));
    expect(r.ok).toBe(false);
  });
  it("rejects a wrong token", () => {
    process.env.WEB_RESEARCH_API_KEY = "secret";
    expect(authenticate(h("Bearer nope")).ok).toBe(false);
    expect(authenticate(h()).ok).toBe(false);
  });
  it("accepts the correct token", () => {
    process.env.WEB_RESEARCH_API_KEY = "secret";
    const r = authenticate(h("Bearer secret"));
    expect(r.ok).toBe(true);
  });
});

describe("agent permissions", () => {
  it("allows the five named specialists", () => {
    for (const id of ["sophia", "marcus", "daniel", "victoria", "alexander"]) {
      expect(agentMayResearch(id)).toBe(true);
    }
  });
  it("blocks custom agents unless granted", () => {
    expect(agentMayResearch("custom-123")).toBe(false);
    expect(agentMayResearch("custom-123", { "custom-123": true })).toBe(true);
  });
});

describe("daily budgets", () => {
  beforeEach(() => { delete process.env.ALLOW_PAID_OVERAGES; });

  it("consumes until the limit, then blocks", () => {
    const key = "test:" + Math.random();
    expect(consume(key, 2).allowed).toBe(true);
    expect(consume(key, 2).allowed).toBe(true);
    const third = consume(key, 2);
    expect(third.allowed).toBe(false);
    expect(third.used).toBe(2);
    expect(peek(key, 2).allowed).toBe(false);
  });
});
