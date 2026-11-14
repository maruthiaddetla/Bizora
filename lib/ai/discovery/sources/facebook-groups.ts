import type {
  DiscoverySourceAdapter,
  DiscoverySourceAdapterResult,
} from "@/lib/ai/discovery/types";

/**
 * Facebook Groups adapter — private groups are never scraped.
 * No Groups content API is activated without explicit authorization.
 */
export const facebookGroupsAdapter: DiscoverySourceAdapter = {
  key: "facebook_groups",
  displayName: "Facebook Groups",

  describeAvailability() {
    return {
      availability: "unavailable",
      message:
        "Facebook Groups discovery is unavailable. Private groups are not scraped; use Manual URL if content is publicly shareable by the admin.",
    };
  },

  async search(): Promise<DiscoverySourceAdapterResult> {
    return {
      ok: false,
      availability: "unavailable",
      candidates: [],
      code: "unavailable",
      message:
        "Facebook Groups search is unavailable without authorized API access.",
    };
  },

  async fetchUrl(): Promise<DiscoverySourceAdapterResult> {
    return {
      ok: false,
      availability: "unavailable",
      candidates: [],
      code: "unavailable",
      message:
        "Facebook Groups URL fetch is unavailable. Do not bypass authentication or scrape private groups.",
    };
  },
};
