import { facebookGroupsAdapter } from "@/lib/ai/discovery/sources/facebook-groups";
import { googleSearchAdapter } from "@/lib/ai/discovery/sources/google-search";
import { instagramAdapter } from "@/lib/ai/discovery/sources/instagram";
import { manualUrlAdapter } from "@/lib/ai/discovery/sources/manual-url";
import type {
  DiscoverySourceAdapter,
  DiscoverySourceKey,
} from "@/lib/ai/discovery/types";

const adapters: Record<DiscoverySourceKey, DiscoverySourceAdapter> = {
  google_search: googleSearchAdapter,
  instagram: instagramAdapter,
  facebook_groups: facebookGroupsAdapter,
  manual_url: manualUrlAdapter,
};

export function listDiscoverySourceAdapters(): DiscoverySourceAdapter[] {
  return Object.values(adapters);
}

export function getDiscoverySourceAdapter(
  key: DiscoverySourceKey,
): DiscoverySourceAdapter {
  return adapters[key];
}

export function describeAllDiscoverySources() {
  return listDiscoverySourceAdapters().map((adapter) => {
    const status = adapter.describeAvailability();
    return {
      key: adapter.key,
      displayName: adapter.displayName,
      availability: status.availability,
      message: status.message,
    };
  });
}
