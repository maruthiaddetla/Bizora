import type {
  DiscoverySourceAdapter,
  DiscoverySourceAdapterResult,
} from "@/lib/ai/discovery/types";

function getGoogleCseConfig(): { apiKey: string; cx: string } | null {
  const apiKey = process.env.GOOGLE_CSE_API_KEY?.trim();
  const cx = process.env.GOOGLE_CSE_CX?.trim();
  if (!apiKey || !cx) return null;
  return { apiKey, cx };
}

/**
 * Google Custom Search JSON API adapter (official).
 * Disabled / needs_config until GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX are set.
 * Does not scrape SERPs.
 */
export const googleSearchAdapter: DiscoverySourceAdapter = {
  key: "google_search",
  displayName: "Google Search",

  describeAvailability() {
    if (!getGoogleCseConfig()) {
      return {
        availability: "needs_config",
        message:
          "Google Custom Search is not configured. Set GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX.",
      };
    }
    return {
      availability: "available",
      message: "Google Custom Search JSON API is configured.",
    };
  },

  async search(params): Promise<DiscoverySourceAdapterResult> {
    const config = getGoogleCseConfig();
    if (!config) {
      return {
        ok: false,
        availability: "needs_config",
        candidates: [],
        code: "needs_config",
        message:
          "Google Custom Search is not configured. Set GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX.",
      };
    }

    const q =
      (params.query?.trim() ||
        `business for sale ${params.marketCity} ${params.marketState} India`) +
      "";

    const url = new URL("https://www.googleapis.com/customsearch/v1");
    url.searchParams.set("key", config.apiKey);
    url.searchParams.set("cx", config.cx);
    url.searchParams.set("q", q);
    url.searchParams.set("num", "10");

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
        redirect: "error",
      });

      if (response.status === 429) {
        return {
          ok: false,
          availability: "available",
          candidates: [],
          code: "rate_limited",
          message: "Google Custom Search rate limit reached. Try again later.",
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          availability: "available",
          candidates: [],
          code: "provider_error",
          message: `Google Custom Search failed (${response.status}).`,
        };
      }

      const body = (await response.json()) as {
        items?: Array<{
          link?: string;
          title?: string;
          snippet?: string;
        }>;
      };

      const candidates = (body.items ?? [])
        .filter((item) => typeof item.link === "string" && item.link.length > 0)
        .map((item) => ({
          sourceKey: "google_search" as const,
          sourcePlatform: "google",
          sourceUrl: item.link as string,
          title: item.title ?? null,
          snippet: item.snippet ?? null,
          evidence: {
            title: item.title ?? null,
            snippet: item.snippet ?? null,
            query: q,
            access: "google_custom_search_json_api",
          },
        }));

      return {
        ok: true,
        availability: "available",
        candidates,
        message: `Found ${candidates.length} Google Search result(s).`,
      };
    } catch {
      return {
        ok: false,
        availability: "available",
        candidates: [],
        code: "provider_error",
        message: "Google Custom Search request failed.",
      };
    }
  },
};
