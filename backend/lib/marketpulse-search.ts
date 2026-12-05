// MarketPulse AI — server-side search engine (provider-independent)
// Live providers: Brave Search, then legacy Google Custom Search (eligible users only).
// Credentials are read from server-side env vars and never returned to the client.

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
  source: string;
};

export type SearchResponse = {
  provider: string;
  query: string;
  retrievedAt: string;
  results: SearchResult[];
};

export type ProviderName = "Brave Search" | "Google Custom Search";

function safeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Which provider will be used, or null if none configured. Never exposes keys. */
export function activeProvider(): ProviderName | null {
  if (process.env.BRAVE_SEARCH_API_KEY) return "Brave Search";
  if (process.env.GOOGLE_SEARCH_API_KEY && process.env.GOOGLE_SEARCH_ENGINE_ID) return "Google Custom Search";
  return null;
}

export function providersConfigured(): { brave: boolean; googleCustomSearch: boolean } {
  return {
    brave: Boolean(process.env.BRAVE_SEARCH_API_KEY),
    googleCustomSearch: Boolean(process.env.GOOGLE_SEARCH_API_KEY && process.env.GOOGLE_SEARCH_ENGINE_ID),
  };
}

export async function marketPulseSearch(
  query: string,
  maxResults = 10
): Promise<SearchResponse> {
  const q = query.trim();
  if (!q || q.length > 200) {
    throw new Error("Query must contain 1–200 characters");
  }

  const braveKey = process.env.BRAVE_SEARCH_API_KEY;
  const googleKey = process.env.GOOGLE_SEARCH_API_KEY;
  const googleCx = process.env.GOOGLE_SEARCH_ENGINE_ID;
  const count = Math.max(1, Math.min(10, maxResults));

  let provider: ProviderName;
  let url: URL;
  let headers: Record<string, string> = {};

  if (braveKey) {
    provider = "Brave Search";
    url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.searchParams.set("q", q);
    url.searchParams.set("count", String(count));
    headers = { Accept: "application/json", "X-Subscription-Token": braveKey };
  } else if (googleKey && googleCx) {
    // Legacy integration for eligible existing customers only.
    provider = "Google Custom Search";
    url = new URL("https://www.googleapis.com/customsearch/v1");
    url.searchParams.set("key", googleKey);
    url.searchParams.set("cx", googleCx);
    url.searchParams.set("q", q);
    url.searchParams.set("num", String(count));
  } else {
    throw new Error("No search provider configured");
  }

  const response = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Search provider returned HTTP ${response.status}`);
  }

  const data: any = await response.json();

  const rawResults =
    provider === "Brave Search"
      ? (data.web?.results ?? []).map((item: any) => ({
          title: item.title,
          url: item.url,
          snippet: item.description,
        }))
      : (data.items ?? []).map((item: any) => ({
          title: item.title,
          url: item.link,
          snippet: item.snippet,
        }));

  const results: SearchResult[] = rawResults
    .map((item: any) => {
      const url = safeUrl(String(item.url ?? ""));
      return url
        ? {
            title: String(item.title ?? ""),
            url,
            snippet: String(item.snippet ?? ""),
            source: new URL(url).hostname,
          }
        : null;
    })
    .filter((item: SearchResult | null): item is SearchResult => item !== null);

  return {
    provider,
    query: q,
    retrievedAt: new Date().toISOString(),
    results,
  };
}

export const __test = { safeUrl };
