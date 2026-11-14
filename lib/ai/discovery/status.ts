import type {
  DiscoveryLeadStatus,
  SellerPermissionStatus,
} from "@/lib/ai/discovery/types";

const ALLOWED: Record<DiscoveryLeadStatus, DiscoveryLeadStatus[]> = {
  pending_review: [
    "approved_for_conversion",
    "rejected",
    "duplicate",
    "permission_required",
    "archived",
  ],
  permission_required: [
    "pending_review",
    "approved_for_conversion",
    "rejected",
    "archived",
  ],
  approved_for_conversion: ["archived", "pending_review"],
  rejected: ["pending_review", "archived"],
  duplicate: ["pending_review", "archived"],
  archived: ["pending_review"],
};

export function canTransitionLeadStatus(
  from: DiscoveryLeadStatus,
  to: DiscoveryLeadStatus,
): boolean {
  if (from === to) return true;
  return ALLOWED[from]?.includes(to) ?? false;
}

export function assertLeadStatusTransition(
  from: DiscoveryLeadStatus,
  to: DiscoveryLeadStatus,
): { ok: true } | { ok: false; message: string } {
  if (!canTransitionLeadStatus(from, to)) {
    return {
      ok: false,
      message: `Cannot change lead status from ${from} to ${to}.`,
    };
  }
  return { ok: true };
}

/**
 * Conversion requires approved_for_conversion.
 * If seller_permission is denied, conversion of media/contacts is blocked.
 * Public source content never implies permission granted.
 */
export function canConvertLead(params: {
  status: DiscoveryLeadStatus;
  sellerPermission: SellerPermissionStatus;
  alreadyConvertedBusinessId?: string | null;
}): { ok: true } | { ok: false; code: string; message: string } {
  if (params.alreadyConvertedBusinessId) {
    return {
      ok: false,
      code: "already_converted",
      message: "This lead was already converted to a draft listing.",
    };
  }
  if (params.status !== "approved_for_conversion") {
    return {
      ok: false,
      code: "status",
      message: "Approve the lead for conversion before creating a draft.",
    };
  }
  if (params.sellerPermission === "denied") {
    return {
      ok: false,
      code: "permission_denied",
      message:
        "Seller permission was denied. Do not convert republishable content.",
    };
  }
  return { ok: true };
}

export function publicContentImpliesRepublishPermission(): false {
  return false;
}
