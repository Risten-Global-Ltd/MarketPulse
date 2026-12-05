import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { __test, marketPulseSearch, activeProvider } from "@/lib/marketpulse-search";

describe("safeUrl", () => {
  it("accepts https urls", () => {
    expect(__test.safeUrl("https://example.com/a")).toBe("https://example.com/a");
  });
  it("rejects http and junk", () => {
    expect(__test.safeUrl("http://example.com")).toBeNull();
    expect(__test.safeUrl("not a url")).toBeNull();
    expect(__test.safeUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("marketPulseSearch", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.BRAVE_SEARCH_API_KEY;
    delete process.env.GOOGLE_SEARCH_API_KEY;
    delete process.env.GOOGLE_SEARCH_ENGINE_ID;
  });
  afterEach(() => vi.restoreAllMocks());

  it("rejects empty and over-long queries", async () => {
    process.env.BRAVE_SEARCH_API_KEY = "x";
    await expect(marketPulseSearch("")).rejects.toThrow();
    await expect(marketPulseSearch("a".repeat(201))).rejects.toThrow();
  });

  it("throws when no provider is configured", async () => {
    expect(activeProvider()).toBeNull();
    await expect(marketPulseSearch("bitcoin")).rejects.toThrow("No search provider configured");
  });

  it("parses Brave results and drops non-https urls", async () => {
    process.env.BRAVE_SEARCH_API_KEY = "brave-key";
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      json: async () => ({
        web: { results: [
          { title: "A", url: "https://a.com/x", description: "snip a" },
          { title: "B", url: "http://insecure.com", description: "snip b" },
        ] },
      }),
    })) as any);
    const res = await marketPulseSearch("bitcoin etf");
    expect(res.provider).toBe("Brave Search");
    expect(res.results).toHaveLength(1);
    expect(res.results[0]).toMatchObject({ title: "A", url: "https://a.com/x", source: "a.com" });
  });

  it("surfaces provider HTTP errors", async () => {
    process.env.BRAVE_SEARCH_API_KEY = "brave-key";
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 429 })) as any);
    await expect(marketPulseSearch("bitcoin")).rejects.toThrow("HTTP 429");
  });
});
