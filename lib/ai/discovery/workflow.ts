import { recordAiActivity } from "@/lib/ai/activity";
import { extractBusinessFromSource } from "@/lib/ai/discovery/extract";
import {
  findDuplicateSuggestions,
  type DuplicateCandidateLead,
  type DuplicateCandidateListing,
} from "@/lib/ai/discovery/duplicates";
import { normalizeBusinessName, normalizePhoneDigits, normalizeSourceUrl } from "@/lib/ai/discovery/normalize";
import {
  insertDiscoveryLead,
  replaceDuplicateMatches,
  upsertLeadContact,
} from "@/lib/ai/discovery/repository";
import { describeAllDiscoverySources, getDiscoverySourceAdapter } from "@/lib/ai/discovery/sources";
import type { DiscoveryCandidate, DiscoverySourceKey } from "@/lib/ai/discovery/types";
import { validateDiscoveryUrl } from "@/lib/ai/discovery/url-validation";
import {
  findMarketBySlug,
  isMarketModuleEnabled,
  listAiMarkets,
} from "@/lib/ai/markets";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

const HYDERABAD_SLUG = "hyderabad-telangana";

async function requireHyderabadMarket(supabase: SupabaseClient<Database>) {
  const markets = await listAiMarkets();
  const market = findMarketBySlug(markets, HYDERABAD_SLUG);
  if (!market || !isMarketModuleEnabled(market, "discovery")) {
    return {
      ok: false as const,
      message:
        "Hyderabad discovery market is not active. Enable ai_markets.discovery_enabled for hyderabad-telangana.",
    };
  }

  // Prefer DB id when available
  const { data } = await supabase
    .from("ai_markets")
    .select("id, slug, city, state, is_active, discovery_enabled")
    .eq("slug", HYDERABAD_SLUG)
    .maybeSingle();

  if (data) {
    if (!data.is_active || !data.discovery_enabled) {
      return {
        ok: false as const,
        message: "Hyderabad discovery market is disabled in the database.",
      };
    }
    return {
      ok: true as const,
      market: {
        id: data.id,
        slug: data.slug,
        city: data.city,
        state: data.state,
      },
    };
  }

  return {
    ok: true as const,
    market: {
      id: market.id,
      slug: market.slug,
      city: market.city,
      state: market.state,
    },
  };
}

async function loadDuplicateUniverse(
  supabase: SupabaseClient<Database>,
): Promise<{
  leads: DuplicateCandidateLead[];
  listings: DuplicateCandidateListing[];
}> {
  const { data: leadRows } = await supabase
    .from("ai_discovery_leads")
    .select("id, source_url, normalized_name, city, status")
    .neq("status", "archived")
    .limit(500);

  const { data: contactRows } = await supabase
    .from("ai_discovery_lead_contacts")
    .select("lead_id, mobile_e164")
    .limit(500);

  const phoneByLead = new Map(
    (contactRows ?? []).map((c) => [
      c.lead_id,
      normalizePhoneDigits(c.mobile_e164),
    ]),
  );

  const leads: DuplicateCandidateLead[] = (leadRows ?? []).map((row) => ({
    id: row.id,
    sourceUrl: row.source_url,
    normalizedName: row.normalized_name,
    city: row.city,
    phoneDigits: phoneByLead.get(row.id) ?? null,
    status: row.status,
  }));

  const { data: listingRows } = await supabase
    .from("businesses")
    .select("id, title, status, listing_type, locality_name")
    .in("status", ["draft", "pending", "published", "rejected"])
    .limit(500);

  const listings: DuplicateCandidateListing[] = (listingRows ?? []).map(
    (row) => ({
      id: row.id,
      title: row.title,
      listingType:
        row.listing_type === "commercial_space"
          ? "commercial_space"
          : "business",
      status: row.status,
      localityName: row.locality_name,
      cityHint: null,
    }),
  );

  return { leads, listings };
}

async function persistCandidateAsLead(params: {
  supabase: SupabaseClient<Database>;
  marketId: string;
  marketCity: string;
  marketState: string;
  runId: string | null;
  candidate: DiscoveryCandidate;
  sourceText: string;
  adminNotes?: string | null;
  actorUserId: string;
}): Promise<{ leadId: string | null; created: boolean; message?: string }> {
  const normalizedUrl =
    normalizeSourceUrl(params.candidate.sourceUrl) ||
    params.candidate.sourceUrl;

  const extraction = await extractBusinessFromSource({
    sourceUrl: params.candidate.sourceUrl,
    sourceText: params.sourceText,
    marketCity: params.marketCity,
    marketState: params.marketState,
    actorUserId: params.actorUserId,
  });

  const fields = extraction.result.fields;
  const businessName = fields.businessName || fields.title;
  const lead = await insertDiscoveryLead(params.supabase, {
    marketId: params.marketId,
    runId: params.runId,
    sourceKey: params.candidate.sourceKey,
    sourceUrl: params.candidate.sourceUrl,
    sourceUrlNormalized: normalizedUrl,
    sourcePlatform: params.candidate.sourcePlatform,
    title: fields.title || params.candidate.title || null,
    businessName: businessName,
    normalizedName: normalizeBusinessName(businessName),
    localityName: fields.localityName,
    city: fields.city || params.marketCity,
    state: fields.state || params.marketState,
    categoryGuess: fields.categoryGuess,
    askingPrice: fields.askingPrice,
    annualRevenue: fields.annualRevenue,
    annualProfit: fields.annualProfit,
    description: fields.description || params.candidate.snippet || null,
    extracted: fields as unknown as Json,
    fieldProvenance: extraction.result.provenance as unknown as Json,
    confidence: extraction.result.confidence,
    evidence: {
      ...(params.candidate.evidence ?? {}),
      snippet: params.candidate.snippet ?? null,
      extractionMode: extraction.ok ? extraction.mode : "heuristic_fallback",
    } as unknown as Json,
    adminNotes: params.adminNotes ?? null,
    sellerPermission: "unknown",
    status: "pending_review",
  });

  if (!lead) {
    return {
      leadId: null,
      created: false,
      message: "Lead already exists for this source URL or insert failed.",
    };
  }

  if (fields.contactName || fields.contactPhone || fields.contactEmail) {
    await upsertLeadContact(params.supabase, lead.id, {
      contactName: fields.contactName,
      mobileE164: fields.contactPhone,
      email: fields.contactEmail,
    });
  }

  const universe = await loadDuplicateUniverse(params.supabase);
  const suggestions = findDuplicateSuggestions({
    sourceUrl: lead.source_url,
    businessName: lead.business_name,
    city: lead.city,
    phone: fields.contactPhone,
    excludeLeadId: lead.id,
    leads: universe.leads,
    listings: universe.listings,
  });

  await replaceDuplicateMatches(
    params.supabase,
    lead.id,
    suggestions.map((s) => ({
      matchKind: s.matchKind,
      matchedLeadId: s.matchedLeadId,
      matchedBusinessId: s.matchedBusinessId,
      score: s.score,
      reasons: s.reasons,
    })),
  );

  if (suggestions.some((s) => s.score >= 0.95)) {
    await params.supabase
      .from("ai_discovery_leads")
      .update({ status: "duplicate" })
      .eq("id", lead.id)
      .eq("status", "pending_review");
  }

  return { leadId: lead.id, created: true };
}

export async function runManualDiscoverySearch(params: {
  supabase: SupabaseClient<Database>;
  actorUserId: string;
  query?: string | null;
}): Promise<
  | {
      ok: true;
      runId: string;
      candidatesFound: number;
      leadsCreated: number;
      sourceStatuses: ReturnType<typeof describeAllDiscoverySources>;
      message: string;
    }
  | { ok: false; message: string }
> {
  const rate = checkRateLimit({
    key: `discovery:search:${params.actorUserId}`,
    limit: 5,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      message: `Rate limit reached. Retry in ${Math.ceil(rate.retryAfterMs / 1000)}s.`,
    };
  }

  const marketGate = await requireHyderabadMarket(params.supabase);
  if (!marketGate.ok) return marketGate;

  const sourceStatuses = describeAllDiscoverySources();
  const enabledSearchKeys: DiscoverySourceKey[] = ["google_search"];

  const { data: run, error: runError } = await params.supabase
    .from("ai_discovery_runs")
    .insert({
      market_id: marketGate.market.id,
      triggered_by: params.actorUserId,
      trigger_type: "manual_search",
      status: "running",
      source_keys: enabledSearchKeys,
      query: params.query?.trim() || null,
      metadata: { sourceStatuses } as unknown as Json,
    })
    .select("*")
    .single();

  if (runError || !run) {
    return { ok: false, message: "Could not start discovery run." };
  }

  let candidatesFound = 0;
  let leadsCreated = 0;
  const errors: string[] = [];
  const allCandidates: DiscoveryCandidate[] = [];

  for (const key of enabledSearchKeys) {
    const adapter = getDiscoverySourceAdapter(key);
    const result = await adapter.search({
      marketCity: marketGate.market.city,
      marketState: marketGate.market.state,
      query: params.query,
    });
    if (!result.ok) {
      errors.push(`${adapter.displayName}: ${result.message}`);
      continue;
    }
    allCandidates.push(...result.candidates);
  }

  // Instagram / Facebook intentionally not auto-searched (unavailable).
  candidatesFound = allCandidates.length;

  for (const candidate of allCandidates) {
    const sourceText = [candidate.title, candidate.snippet]
      .filter(Boolean)
      .join("\n");
    const persisted = await persistCandidateAsLead({
      supabase: params.supabase,
      marketId: marketGate.market.id,
      marketCity: marketGate.market.city,
      marketState: marketGate.market.state,
      runId: run.id,
      candidate,
      sourceText,
      actorUserId: params.actorUserId,
    });
    if (persisted.created) leadsCreated += 1;
  }

  const succeeded = errors.length === 0 || leadsCreated > 0 || candidatesFound >= 0;
  const status =
    candidatesFound === 0 && errors.length > 0 && leadsCreated === 0
      ? "failed"
      : "succeeded";

  await params.supabase
    .from("ai_discovery_runs")
    .update({
      status: succeeded ? status : "failed",
      candidates_found: candidatesFound,
      leads_created: leadsCreated,
      finished_at: new Date().toISOString(),
      error_message: errors.length ? errors.join(" | ").slice(0, 1000) : null,
      metadata: {
        sourceStatuses,
        errors,
      } as unknown as Json,
    })
    .eq("id", run.id);

  await recordAiActivity({
    module: "discovery",
    action: "run.manual_search",
    actorUserId: params.actorUserId,
    entityType: "ai_discovery_runs",
    entityId: run.id,
    status: status === "succeeded" ? "ok" : "error",
    message: `Discovery search finished: ${candidatesFound} candidates, ${leadsCreated} leads.`,
    metadata: { candidatesFound, leadsCreated, errors },
  });

  if (status === "failed") {
    return {
      ok: false,
      message:
        errors[0] ||
        "Discovery search completed without results. Configure Google CSE or use Manual URL.",
    };
  }

  return {
    ok: true,
    runId: run.id,
    candidatesFound,
    leadsCreated,
    sourceStatuses,
    message:
      candidatesFound === 0
        ? "Search finished with no candidates. Google CSE may be unconfigured — use Manual URL or set GOOGLE_CSE_* env vars."
        : `Search finished: ${candidatesFound} candidate(s), ${leadsCreated} new lead(s).`,
  };
}

export async function submitManualDiscoveryUrl(params: {
  supabase: SupabaseClient<Database>;
  actorUserId: string;
  url: string;
  notes?: string | null;
}): Promise<
  | { ok: true; leadId: string; runId: string; message: string }
  | { ok: false; message: string }
> {
  const rate = checkRateLimit({
    key: `discovery:manual_url:${params.actorUserId}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return {
      ok: false,
      message: `Rate limit reached. Retry in ${Math.ceil(rate.retryAfterMs / 1000)}s.`,
    };
  }

  const validated = validateDiscoveryUrl(params.url);
  if (!validated.ok) {
    return { ok: false, message: validated.message };
  }

  const marketGate = await requireHyderabadMarket(params.supabase);
  if (!marketGate.ok) return marketGate;

  const adapter = getDiscoverySourceAdapter("manual_url");
  const fetched = await adapter.fetchUrl?.({ url: validated.url });
  if (!fetched || !fetched.ok || fetched.candidates.length === 0) {
    return {
      ok: false,
      message: fetched?.message || "Could not accept that URL.",
    };
  }

  const candidate = fetched.candidates[0];

  const { data: run } = await params.supabase
    .from("ai_discovery_runs")
    .insert({
      market_id: marketGate.market.id,
      triggered_by: params.actorUserId,
      trigger_type: "manual_url",
      status: "running",
      source_keys: ["manual_url"],
      query: validated.url,
    })
    .select("*")
    .single();

  if (!run) {
    return { ok: false, message: "Could not start manual URL run." };
  }

  const sourceText = [params.notes?.trim(), candidate.snippet]
    .filter(Boolean)
    .join("\n\n");

  const persisted = await persistCandidateAsLead({
    supabase: params.supabase,
    marketId: marketGate.market.id,
    marketCity: marketGate.market.city,
    marketState: marketGate.market.state,
    runId: run.id,
    candidate,
    sourceText,
    adminNotes: params.notes?.trim() || null,
    actorUserId: params.actorUserId,
  });

  await params.supabase
    .from("ai_discovery_runs")
    .update({
      status: persisted.created ? "succeeded" : "failed",
      candidates_found: 1,
      leads_created: persisted.created ? 1 : 0,
      finished_at: new Date().toISOString(),
      error_message: persisted.created ? null : persisted.message || "Insert failed",
    })
    .eq("id", run.id);

  await recordAiActivity({
    module: "discovery",
    action: "run.manual_url",
    actorUserId: params.actorUserId,
    entityType: "ai_discovery_leads",
    entityId: persisted.leadId,
    status: persisted.created ? "ok" : "error",
    message: persisted.created
      ? "Manual URL lead created."
      : persisted.message || "Manual URL lead failed.",
    metadata: {
      platform: validated.platform,
      sourceKey: candidate.sourceKey,
    },
  });

  if (!persisted.created || !persisted.leadId) {
    return {
      ok: false,
      message: persisted.message || "Could not create lead (possible duplicate URL).",
    };
  }

  return {
    ok: true,
    leadId: persisted.leadId,
    runId: run.id,
    message: "Manual URL lead created for review.",
  };
}
