import {
  normalizeBusinessName,
  normalizePhoneDigits,
  normalizeSourceUrl,
} from "@/lib/ai/discovery/normalize";
import type { DuplicateMatchSuggestion } from "@/lib/ai/discovery/types";

export type DuplicateCandidateLead = {
  id: string;
  sourceUrl: string;
  normalizedName: string | null;
  city: string | null;
  phoneDigits?: string | null;
  status: string;
};

export type DuplicateCandidateListing = {
  id: string;
  title: string;
  listingType: "business" | "commercial_space";
  status: string;
  localityName?: string | null;
  cityHint?: string | null;
};

function scoreNameOverlap(a: string | null, b: string | null): number {
  if (!a || !b) return 0;
  if (a === b) return 0.9;
  if (a.includes(b) || b.includes(a)) return 0.7;
  const aTokens = new Set(a.split(" ").filter((t) => t.length > 2));
  const bTokens = b.split(" ").filter((t) => t.length > 2);
  if (aTokens.size === 0 || bTokens.length === 0) return 0;
  const hit = bTokens.filter((t) => aTokens.has(t)).length;
  const ratio = hit / Math.max(aTokens.size, bTokens.length);
  return ratio >= 0.5 ? 0.45 + ratio * 0.4 : 0;
}

/**
 * Pure duplicate scoring — suggestions only; never merges.
 */
export function findDuplicateSuggestions(params: {
  sourceUrl: string;
  businessName?: string | null;
  city?: string | null;
  phone?: string | null;
  excludeLeadId?: string | null;
  leads: DuplicateCandidateLead[];
  listings: DuplicateCandidateListing[];
}): DuplicateMatchSuggestion[] {
  const suggestions: DuplicateMatchSuggestion[] = [];
  const normUrl = normalizeSourceUrl(params.sourceUrl);
  const normName = normalizeBusinessName(params.businessName);
  const phone = normalizePhoneDigits(params.phone);
  const city = params.city?.trim().toLowerCase() || null;

  for (const lead of params.leads) {
    if (params.excludeLeadId && lead.id === params.excludeLeadId) continue;
    const reasons: string[] = [];
    let score = 0;

    const leadUrl = normalizeSourceUrl(lead.sourceUrl);
    if (normUrl && leadUrl && normUrl === leadUrl) {
      score = Math.max(score, 1);
      reasons.push("Identical source URL");
    }

    const nameScore = scoreNameOverlap(normName, lead.normalizedName);
    if (nameScore >= 0.45) {
      score = Math.max(score, nameScore);
      reasons.push("Similar business name");
    }

    if (
      city &&
      lead.city &&
      city === lead.city.trim().toLowerCase() &&
      nameScore >= 0.45
    ) {
      score = Math.min(1, score + 0.05);
      reasons.push("Same city");
    }

    if (phone && lead.phoneDigits && phone === lead.phoneDigits) {
      score = Math.max(score, 0.95);
      reasons.push("Matching phone number");
    }

    if (score >= 0.45 && reasons.length > 0) {
      suggestions.push({
        matchKind: "discovery_lead",
        matchedLeadId: lead.id,
        matchedBusinessId: null,
        score: Number(score.toFixed(4)),
        reasons,
        label: `Lead ${lead.id.slice(0, 8)}… (${lead.status})`,
      });
    }
  }

  for (const listing of params.listings) {
    const reasons: string[] = [];
    const listingName = normalizeBusinessName(listing.title);
    let score = scoreNameOverlap(normName, listingName);

    if (score >= 0.45) {
      reasons.push("Similar listing title");
    }

    if (
      city &&
      listing.cityHint &&
      city === listing.cityHint.trim().toLowerCase() &&
      score >= 0.45
    ) {
      score = Math.min(1, score + 0.05);
      reasons.push("Same city hint");
    }

    if (
      params.businessName &&
      listing.localityName &&
      normName &&
      listing.localityName.toLowerCase().includes(city || "")
    ) {
      // locality alone is weak — ignore
    }

    if (score >= 0.45 && reasons.length > 0) {
      suggestions.push({
        matchKind:
          listing.listingType === "commercial_space"
            ? "commercial_space"
            : "business",
        matchedLeadId: null,
        matchedBusinessId: listing.id,
        score: Number(score.toFixed(4)),
        reasons,
        label: `${listing.listingType} “${listing.title}” (${listing.status})`,
      });
    }
  }

  return suggestions
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
}

export function shouldBlockAutoMerge(): true {
  return true;
}
