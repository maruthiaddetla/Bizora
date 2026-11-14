export type DiscoverySourceKey =
  | "google_search"
  | "instagram"
  | "facebook_groups"
  | "manual_url";

export type DiscoverySourceAvailability =
  | "available"
  | "unavailable"
  | "disabled"
  | "needs_config";

export type DiscoveryRunTriggerType = "manual_search" | "manual_url" | "cron";

export type DiscoveryRunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "skipped";

export type DiscoveryLeadStatus =
  | "pending_review"
  | "approved_for_conversion"
  | "rejected"
  | "duplicate"
  | "permission_required"
  | "archived";

export type SellerPermissionStatus =
  | "unknown"
  | "granted"
  | "denied"
  | "not_applicable";

export type FieldProvenance =
  | "stated"
  | "inferred"
  | "unverified"
  | "unknown";

export type DiscoveryDuplicateMatchKind =
  | "discovery_lead"
  | "business"
  | "commercial_space";

export type DiscoveryCandidate = {
  sourceKey: DiscoverySourceKey;
  sourcePlatform: string;
  sourceUrl: string;
  title?: string | null;
  snippet?: string | null;
  evidence?: Record<string, unknown>;
  discoveredAt?: string;
};

export type ExtractedBusinessFields = {
  title: string | null;
  businessName: string | null;
  localityName: string | null;
  city: string | null;
  state: string | null;
  categoryGuess: string | null;
  askingPrice: number | null;
  annualRevenue: number | null;
  annualProfit: number | null;
  description: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
};

export type ExtractionResult = {
  fields: ExtractedBusinessFields;
  provenance: Partial<Record<keyof ExtractedBusinessFields, FieldProvenance>>;
  confidence: number | null;
  raw?: Record<string, unknown>;
};

export type DuplicateMatchSuggestion = {
  matchKind: DiscoveryDuplicateMatchKind;
  matchedLeadId?: string | null;
  matchedBusinessId?: string | null;
  score: number;
  reasons: string[];
  label: string;
};

export type DiscoverySourceAdapterResult =
  | {
      ok: true;
      availability: DiscoverySourceAvailability;
      candidates: DiscoveryCandidate[];
      message?: string;
    }
  | {
      ok: false;
      availability: DiscoverySourceAvailability;
      candidates: [];
      message: string;
      code:
        | "unavailable"
        | "needs_config"
        | "disabled"
        | "rate_limited"
        | "provider_error";
    };

export type DiscoverySourceAdapter = {
  key: DiscoverySourceKey;
  displayName: string;
  describeAvailability(): {
    availability: DiscoverySourceAvailability;
    message: string;
  };
  search(params: {
    marketCity: string;
    marketState: string;
    query?: string | null;
  }): Promise<DiscoverySourceAdapterResult>;
  fetchUrl?(params: {
    url: string;
  }): Promise<DiscoverySourceAdapterResult>;
};
