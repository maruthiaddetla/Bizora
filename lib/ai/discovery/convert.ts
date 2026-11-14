import {
  AI_CONVERSION_INITIAL_STATUS,
  validateAiConversionPlan,
} from "@/lib/ai/safeguards/listing-conversion";
import { canConvertLead } from "@/lib/ai/discovery/status";
import type {
  DiscoveryLeadStatus,
  SellerPermissionStatus,
} from "@/lib/ai/discovery/types";
import { generateUniqueSlug } from "@/lib/listing-creation/slug";
import type { Database } from "@/lib/supabase/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ConvertibleLead = {
  id: string;
  status: DiscoveryLeadStatus;
  sellerPermission: SellerPermissionStatus;
  convertedBusinessId: string | null;
  title: string | null;
  businessName: string | null;
  description: string | null;
  askingPrice: number | null;
  annualRevenue: number | null;
  annualProfit: number | null;
  localityName: string | null;
  city: string | null;
  state: string | null;
  sourceUrl: string;
  sourceKey: string;
  contact?: {
    contactName: string | null;
    mobileE164: string | null;
    email: string | null;
  } | null;
};

/**
 * Convert an approved discovery lead into a NEW draft Bizora listing.
 * Never publishes. Never mutates published rows.
 * Phase 2 does not copy remote images automatically (permission + max-5 rules).
 */
export async function convertLeadToDraftListing(params: {
  supabase: SupabaseClient<Database>;
  lead: ConvertibleLead;
  adminUserId: string;
}): Promise<
  | { ok: true; businessId: string; slug: string }
  | { ok: false; message: string }
> {
  const gate = canConvertLead({
    status: params.lead.status,
    sellerPermission: params.lead.sellerPermission,
    alreadyConvertedBusinessId: params.lead.convertedBusinessId,
  });
  if (!gate.ok) {
    return { ok: false, message: gate.message };
  }

  const plan = validateAiConversionPlan({
    targetStatus: AI_CONVERSION_INITIAL_STATUS,
    imageCount: 0,
    existingListingStatus: null,
  });
  if (!plan.ok) {
    return { ok: false, message: plan.message };
  }

  const title =
    params.lead.title?.trim() ||
    params.lead.businessName?.trim() ||
    "Untitled discovery draft";

  const slug = await generateUniqueSlug(title, async (candidate) => {
    const { data } = await params.supabase
      .from("businesses")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    return Boolean(data);
  });

  const descriptionParts = [
    params.lead.description?.trim() || null,
    `Source: ${params.lead.sourceUrl}`,
    "Created from AI Business Discovery. Draft only — not published.",
  ].filter(Boolean);

  const { data: business, error } = await params.supabase
    .from("businesses")
    .insert({
      title,
      slug,
      description: descriptionParts.join("\n\n"),
      asking_price: params.lead.askingPrice,
      annual_revenue: params.lead.annualRevenue,
      annual_profit: params.lead.annualProfit,
      locality_name: params.lead.localityName,
      status: "draft",
      listing_type: "business",
      seller_id: params.adminUserId,
      is_premium: false,
      is_verified: false,
    })
    .select("id, slug, status")
    .single();

  if (error || !business) {
    return {
      ok: false,
      message: "Could not create draft listing from this lead.",
    };
  }

  if (business.status !== "draft") {
    await params.supabase.from("businesses").delete().eq("id", business.id);
    return {
      ok: false,
      message: "Safety check failed: conversion must create draft listings only.",
    };
  }

  if (
    params.lead.sellerPermission === "granted" &&
    params.lead.contact &&
    (params.lead.contact.contactName ||
      params.lead.contact.mobileE164 ||
      params.lead.contact.email)
  ) {
    await params.supabase.from("listing_seller_contacts").upsert(
      {
        business_id: business.id,
        contact_name: params.lead.contact.contactName,
        mobile_e164: params.lead.contact.mobileE164,
        email: params.lead.contact.email,
        sharing_authorised: false,
      },
      { onConflict: "business_id" },
    );
  }

  await params.supabase
    .from("ai_discovery_leads")
    .update({
      converted_business_id: business.id,
      converted_at: new Date().toISOString(),
      reviewed_by: params.adminUserId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", params.lead.id);

  return { ok: true, businessId: business.id, slug: business.slug };
}
