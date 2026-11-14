import {
  isAutomatedFetchAllowed,
  validateDiscoveryUrl,
} from "@/lib/ai/discovery/url-validation";
import type {
  DiscoverySourceAdapter,
  DiscoverySourceAdapterResult,
} from "@/lib/ai/discovery/types";

/**
 * Manual URL submission — always available as the compliant fallback.
 * Does not scrape Instagram/Facebook. Stores validated URL + optional admin notes later.
 */
export const manualUrlAdapter: DiscoverySourceAdapter = {
  key: "manual_url",
  displayName: "Manual URL submission",

  describeAvailability() {
    return {
      availability: "available",
      message:
        "Admins may submit supported public URLs. Automated fetch is limited; private platforms require notes.",
    };
  },

  async search(): Promise<DiscoverySourceAdapterResult> {
    return {
      ok: false,
      availability: "available",
      candidates: [],
      code: "disabled",
      message: "Manual URL does not perform search. Submit a URL instead.",
    };
  },

  async fetchUrl(params): Promise<DiscoverySourceAdapterResult> {
    const validated = validateDiscoveryUrl(params.url);
    if (!validated.ok) {
      return {
        ok: false,
        availability: "available",
        candidates: [],
        code: "disabled",
        message: validated.message,
      };
    }

    const canFetch = isAutomatedFetchAllowed(validated);
    return {
      ok: true,
      availability: "available",
      candidates: [
        {
          sourceKey: "manual_url",
          sourcePlatform: validated.platform,
          sourceUrl: validated.url,
          title: null,
          snippet: null,
          evidence: {
            submittedUrl: validated.url,
            normalizedUrl: validated.normalizedUrl,
            platform: validated.platform,
            automatedFetch: canFetch ? "not_used_phase2" : "not_permitted",
            note: canFetch
              ? "URL validated. Phase 2 stores evidence from admin notes / permitted APIs only."
              : "Platform fetch not permitted. Preserve URL and use admin notes for extraction.",
          },
        },
      ],
      message: canFetch
        ? "URL accepted. Provide notes for extraction if needed."
        : "URL accepted without automated fetch (unsupported or private platform).",
    };
  },
};
