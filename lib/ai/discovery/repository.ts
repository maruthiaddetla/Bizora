import type {
  DiscoveryLeadStatus,
  DiscoverySourceKey,
  SellerPermissionStatus,
} from "@/lib/ai/discovery/types";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

export type DiscoveryLeadRow =
  Database["public"]["Tables"]["ai_discovery_leads"]["Row"];
export type DiscoveryRunRow =
  Database["public"]["Tables"]["ai_discovery_runs"]["Row"];

export async function listDiscoveryRuns(
  supabase: SupabaseClient<Database>,
  limit = 20,
): Promise<DiscoveryRunRow[]> {
  const { data } = await supabase
    .from("ai_discovery_runs")
    .select("*")
    .order("started_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function listDiscoveryLeads(
  supabase: SupabaseClient<Database>,
  params?: { status?: DiscoveryLeadStatus | "all"; limit?: number },
): Promise<DiscoveryLeadRow[]> {
  let query = supabase
    .from("ai_discovery_leads")
    .select("*")
    .order("discovered_at", { ascending: false })
    .limit(params?.limit ?? 50);

  if (params?.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }

  const { data } = await query;
  return data ?? [];
}

export async function getDiscoveryLead(
  supabase: SupabaseClient<Database>,
  leadId: string,
): Promise<DiscoveryLeadRow | null> {
  const { data } = await supabase
    .from("ai_discovery_leads")
    .select("*")
    .eq("id", leadId)
    .maybeSingle();
  return data ?? null;
}

export async function getDiscoveryLeadContact(
  supabase: SupabaseClient<Database>,
  leadId: string,
) {
  const { data } = await supabase
    .from("ai_discovery_lead_contacts")
    .select("*")
    .eq("lead_id", leadId)
    .maybeSingle();
  return data ?? null;
}

export async function listDuplicateMatches(
  supabase: SupabaseClient<Database>,
  leadId: string,
) {
  const { data } = await supabase
    .from("ai_discovery_duplicate_matches")
    .select("*")
    .eq("lead_id", leadId)
    .order("score", { ascending: false });
  return data ?? [];
}

export async function upsertLeadContact(
  supabase: SupabaseClient<Database>,
  leadId: string,
  contact: {
    contactName: string | null;
    mobileE164: string | null;
    email: string | null;
  },
) {
  await supabase.from("ai_discovery_lead_contacts").upsert(
    {
      lead_id: leadId,
      contact_name: contact.contactName,
      mobile_e164: contact.mobileE164,
      email: contact.email,
    },
    { onConflict: "lead_id" },
  );
}

export async function replaceDuplicateMatches(
  supabase: SupabaseClient<Database>,
  leadId: string,
  matches: Array<{
    matchKind: "discovery_lead" | "business" | "commercial_space";
    matchedLeadId?: string | null;
    matchedBusinessId?: string | null;
    score: number;
    reasons: string[];
  }>,
) {
  await supabase
    .from("ai_discovery_duplicate_matches")
    .delete()
    .eq("lead_id", leadId);

  if (matches.length === 0) return;

  await supabase.from("ai_discovery_duplicate_matches").insert(
    matches.map((m) => ({
      lead_id: leadId,
      match_kind: m.matchKind,
      matched_lead_id: m.matchedLeadId ?? null,
      matched_business_id: m.matchedBusinessId ?? null,
      score: m.score,
      reasons: m.reasons as unknown as Json,
    })),
  );
}

export type NewLeadInsert = {
  marketId: string;
  runId: string | null;
  sourceKey: DiscoverySourceKey;
  sourceUrl: string;
  sourceUrlNormalized: string;
  sourcePlatform: string;
  title?: string | null;
  businessName?: string | null;
  normalizedName?: string | null;
  localityName?: string | null;
  city?: string | null;
  state?: string | null;
  categoryGuess?: string | null;
  askingPrice?: number | null;
  annualRevenue?: number | null;
  annualProfit?: number | null;
  description?: string | null;
  extracted?: Json;
  fieldProvenance?: Json;
  confidence?: number | null;
  evidence?: Json;
  status?: DiscoveryLeadStatus;
  sellerPermission?: SellerPermissionStatus;
  adminNotes?: string | null;
};

export async function insertDiscoveryLead(
  supabase: SupabaseClient<Database>,
  lead: NewLeadInsert,
): Promise<DiscoveryLeadRow | null> {
  const { data, error } = await supabase
    .from("ai_discovery_leads")
    .insert({
      market_id: lead.marketId,
      run_id: lead.runId,
      source_key: lead.sourceKey,
      source_url: lead.sourceUrl,
      source_url_normalized: lead.sourceUrlNormalized,
      source_platform: lead.sourcePlatform,
      title: lead.title ?? null,
      business_name: lead.businessName ?? null,
      normalized_name: lead.normalizedName ?? null,
      locality_name: lead.localityName ?? null,
      city: lead.city ?? null,
      state: lead.state ?? null,
      category_guess: lead.categoryGuess ?? null,
      asking_price: lead.askingPrice ?? null,
      annual_revenue: lead.annualRevenue ?? null,
      annual_profit: lead.annualProfit ?? null,
      description: lead.description ?? null,
      extracted: lead.extracted ?? {},
      field_provenance: lead.fieldProvenance ?? {},
      confidence: lead.confidence ?? null,
      evidence: lead.evidence ?? {},
      status: lead.status ?? "pending_review",
      seller_permission: lead.sellerPermission ?? "unknown",
      admin_notes: lead.adminNotes ?? null,
    })
    .select("*")
    .single();

  if (error || !data) return null;
  return data;
}
