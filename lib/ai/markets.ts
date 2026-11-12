import type { AiMarket } from "@/lib/ai/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Fallback used when DB is unavailable (tests / misconfig). Hyderabad is launch market. */
export const DEFAULT_AI_MARKETS: AiMarket[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    slug: "hyderabad-telangana",
    city: "Hyderabad",
    state: "Telangana",
    country: "India",
    isActive: true,
    discoveryEnabled: true,
    socialEnabled: true,
  },
];

export function mapAiMarketRow(row: {
  id: string;
  slug: string;
  city: string;
  state: string;
  country: string;
  is_active: boolean;
  discovery_enabled: boolean;
  social_enabled: boolean;
}): AiMarket {
  return {
    id: row.id,
    slug: row.slug,
    city: row.city,
    state: row.state,
    country: row.country,
    isActive: row.is_active,
    discoveryEnabled: row.discovery_enabled,
    socialEnabled: row.social_enabled,
  };
}

export async function listAiMarkets(): Promise<AiMarket[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return DEFAULT_AI_MARKETS;

  const { data, error } = await supabase
    .from("ai_markets")
    .select(
      "id, slug, city, state, country, is_active, discovery_enabled, social_enabled",
    )
    .order("city", { ascending: true });

  if (error || !data) {
    return DEFAULT_AI_MARKETS;
  }

  return data.map(mapAiMarketRow);
}

export async function listActiveAiMarkets(): Promise<AiMarket[]> {
  const markets = await listAiMarkets();
  return markets.filter((m) => m.isActive);
}

export function isMarketModuleEnabled(
  market: AiMarket,
  module: "discovery" | "social",
): boolean {
  if (!market.isActive) return false;
  return module === "discovery" ? market.discoveryEnabled : market.socialEnabled;
}

/** Pure: never hardcode city names in callers — look up by slug. */
export function findMarketBySlug(
  markets: AiMarket[],
  slug: string,
): AiMarket | null {
  return markets.find((m) => m.slug === slug) ?? null;
}
