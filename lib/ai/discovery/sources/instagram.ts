import type {
  DiscoverySourceAdapter,
  DiscoverySourceAdapterResult,
} from "@/lib/ai/discovery/types";

/**
 * Instagram adapter — no scraping, no private graph access.
 * Official Meta Graph / oEmbed requires authorized credentials (not invented here).
 * Manual URL submission remains available as a fallback elsewhere.
 */
export const instagramAdapter: DiscoverySourceAdapter = {
  key: "instagram",
  displayName: "Instagram",

  describeAvailability() {
    const token = process.env.INSTAGRAM_GRAPH_ACCESS_TOKEN?.trim();
    if (!token) {
      return {
        availability: "unavailable",
        message:
          "Instagram Graph API is not authorized. Use Manual URL + notes; do not scrape.",
      };
    }
    return {
      availability: "needs_config",
      message:
        "An Instagram token env is present, but Graph media lookup is not enabled until Meta app permissions are approved.",
    };
  },

  async search(): Promise<DiscoverySourceAdapterResult> {
    return {
      ok: false,
      availability: "unavailable",
      candidates: [],
      code: "unavailable",
      message:
        "Instagram discovery search is unavailable without authorized Meta Graph access.",
    };
  },

  async fetchUrl(): Promise<DiscoverySourceAdapterResult> {
    return {
      ok: false,
      availability: "unavailable",
      candidates: [],
      code: "unavailable",
      message:
        "Instagram URL fetch is unavailable. Store the URL and provide manual notes for extraction.",
    };
  },
};
