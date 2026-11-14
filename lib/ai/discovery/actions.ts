"use server";

import { revalidatePath } from "next/cache";
import { convertLeadToDraftListing } from "@/lib/ai/discovery/convert";
import {
  getDiscoveryLead,
  getDiscoveryLeadContact,
  upsertLeadContact,
} from "@/lib/ai/discovery/repository";
import { assertLeadStatusTransition } from "@/lib/ai/discovery/status";
import {
  runManualDiscoverySearch,
  submitManualDiscoveryUrl,
} from "@/lib/ai/discovery/workflow";
import type {
  DiscoveryLeadStatus,
  SellerPermissionStatus,
} from "@/lib/ai/discovery/types";
import { recordAiActivity } from "@/lib/ai/activity";
import { requireAdmin } from "@/lib/auth/session";
import { normalizeListingContactPhone } from "@/lib/listing-contacts/phone";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeBusinessName } from "@/lib/ai/discovery/normalize";

const GENERIC = "Something went wrong. Please try again.";
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DiscoveryActionResult =
  | { ok: true; message: string; leadId?: string; businessId?: string }
  | { ok: false; message: string };

async function assertDiscoveryAdmin() {
  const { user, isAdmin } = await requireAdmin("/admin/ai/discovery");
  if (!isAdmin || !user) {
    return { user: null, supabase: null, error: "Access denied." as const };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { user: null, supabase: null, error: GENERIC };
  }
  return { user, supabase, error: null };
}

function revalidateDiscovery(leadId?: string) {
  revalidatePath("/admin/ai/discovery");
  revalidatePath("/admin/ai");
  if (leadId) {
    revalidatePath(`/admin/ai/discovery/leads/${leadId}`);
  }
}

export async function searchNowAction(
  query?: string,
): Promise<DiscoveryActionResult> {
  const { user, supabase, error } = await assertDiscoveryAdmin();
  if (error || !user || !supabase) {
    return { ok: false, message: error ?? GENERIC };
  }

  const result = await runManualDiscoverySearch({
    supabase,
    actorUserId: user.id,
    query: query?.trim() || null,
  });

  revalidateDiscovery();
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, message: result.message };
}

export async function submitManualUrlAction(input: {
  url: string;
  notes?: string;
}): Promise<DiscoveryActionResult> {
  const { user, supabase, error } = await assertDiscoveryAdmin();
  if (error || !user || !supabase) {
    return { ok: false, message: error ?? GENERIC };
  }

  const result = await submitManualDiscoveryUrl({
    supabase,
    actorUserId: user.id,
    url: input.url,
    notes: input.notes ?? null,
  });

  revalidateDiscovery(result.ok ? result.leadId : undefined);
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, message: result.message, leadId: result.leadId };
}

export async function updateLeadStatusAction(input: {
  leadId: string;
  status: DiscoveryLeadStatus;
}): Promise<DiscoveryActionResult> {
  if (!UUID.test(input.leadId)) {
    return { ok: false, message: "Lead not found." };
  }
  const { user, supabase, error } = await assertDiscoveryAdmin();
  if (error || !user || !supabase) {
    return { ok: false, message: error ?? GENERIC };
  }

  const lead = await getDiscoveryLead(supabase, input.leadId);
  if (!lead) return { ok: false, message: "Lead not found." };

  const transition = assertLeadStatusTransition(lead.status, input.status);
  if (!transition.ok) return transition;

  const { error: updateError } = await supabase
    .from("ai_discovery_leads")
    .update({
      status: input.status,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", input.leadId);

  if (updateError) return { ok: false, message: GENERIC };

  await recordAiActivity({
    module: "discovery",
    action: "lead.status_change",
    actorUserId: user.id,
    entityType: "ai_discovery_leads",
    entityId: input.leadId,
    message: `Status ${lead.status} → ${input.status}`,
  });

  revalidateDiscovery(input.leadId);
  return {
    ok: true,
    message: `Lead marked as ${input.status.replace(/_/g, " ")}.`,
  };
}

export async function updateSellerPermissionAction(input: {
  leadId: string;
  sellerPermission: SellerPermissionStatus;
}): Promise<DiscoveryActionResult> {
  if (!UUID.test(input.leadId)) {
    return { ok: false, message: "Lead not found." };
  }
  const { user, supabase, error } = await assertDiscoveryAdmin();
  if (error || !user || !supabase) {
    return { ok: false, message: error ?? GENERIC };
  }

  const { error: updateError } = await supabase
    .from("ai_discovery_leads")
    .update({
      seller_permission: input.sellerPermission,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", input.leadId);

  if (updateError) return { ok: false, message: GENERIC };

  await recordAiActivity({
    module: "discovery",
    action: "lead.seller_permission",
    actorUserId: user.id,
    entityType: "ai_discovery_leads",
    entityId: input.leadId,
    message: `Seller permission → ${input.sellerPermission}`,
  });

  revalidateDiscovery(input.leadId);
  return { ok: true, message: "Seller permission updated." };
}

export async function updateLeadDetailsAction(input: {
  leadId: string;
  title?: string;
  businessName?: string;
  description?: string;
  localityName?: string;
  city?: string;
  state?: string;
  adminNotes?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
}): Promise<DiscoveryActionResult> {
  if (!UUID.test(input.leadId)) {
    return { ok: false, message: "Lead not found." };
  }
  const { user, supabase, error } = await assertDiscoveryAdmin();
  if (error || !user || !supabase) {
    return { ok: false, message: error ?? GENERIC };
  }

  const businessName = input.businessName?.trim() || null;
  const { error: updateError } = await supabase
    .from("ai_discovery_leads")
    .update({
      title: input.title?.trim() || null,
      business_name: businessName,
      normalized_name: normalizeBusinessName(businessName),
      description: input.description?.trim() || null,
      locality_name: input.localityName?.trim() || null,
      city: input.city?.trim() || null,
      state: input.state?.trim() || null,
      admin_notes: input.adminNotes?.trim() || null,
      manual_corrections: {
        correctedAt: new Date().toISOString(),
        correctedBy: user.id,
      },
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", input.leadId);

  if (updateError) return { ok: false, message: GENERIC };

  const mobile = input.contactPhone
    ? normalizeListingContactPhone(input.contactPhone)
    : null;

  await upsertLeadContact(supabase, input.leadId, {
    contactName: input.contactName?.trim() || null,
    mobileE164: mobile,
    email: input.contactEmail?.trim() || null,
  });

  await recordAiActivity({
    module: "discovery",
    action: "lead.edit",
    actorUserId: user.id,
    entityType: "ai_discovery_leads",
    entityId: input.leadId,
    message: "Lead details updated by admin.",
  });

  revalidateDiscovery(input.leadId);
  return { ok: true, message: "Lead updated." };
}

export async function convertLeadAction(
  leadId: string,
): Promise<DiscoveryActionResult> {
  if (!UUID.test(leadId)) {
    return { ok: false, message: "Lead not found." };
  }
  const { user, supabase, error } = await assertDiscoveryAdmin();
  if (error || !user || !supabase) {
    return { ok: false, message: error ?? GENERIC };
  }

  const lead = await getDiscoveryLead(supabase, leadId);
  if (!lead) return { ok: false, message: "Lead not found." };
  const contact = await getDiscoveryLeadContact(supabase, leadId);

  const result = await convertLeadToDraftListing({
    supabase,
    adminUserId: user.id,
    lead: {
      id: lead.id,
      status: lead.status,
      sellerPermission: lead.seller_permission,
      convertedBusinessId: lead.converted_business_id,
      title: lead.title,
      businessName: lead.business_name,
      description: lead.description,
      askingPrice: lead.asking_price,
      annualRevenue: lead.annual_revenue,
      annualProfit: lead.annual_profit,
      localityName: lead.locality_name,
      city: lead.city,
      state: lead.state,
      sourceUrl: lead.source_url,
      sourceKey: lead.source_key,
      contact: contact
        ? {
            contactName: contact.contact_name,
            mobileE164: contact.mobile_e164,
            email: contact.email,
          }
        : null,
    },
  });

  if (!result.ok) return result;

  await recordAiActivity({
    module: "discovery",
    action: "lead.convert_draft",
    actorUserId: user.id,
    entityType: "businesses",
    entityId: result.businessId,
    message: `Converted lead ${leadId} to draft listing ${result.slug}.`,
    metadata: { leadId, slug: result.slug, status: "draft" },
  });

  revalidateDiscovery(leadId);
  revalidatePath(`/dashboard/listings/${result.businessId}/edit`);
  revalidatePath("/admin/listings");

  return {
    ok: true,
    message: `Draft listing created (${result.slug}). Not published.`,
    businessId: result.businessId,
    leadId,
  };
}
