import {
  MAX_BUSINESS_IMAGES,
  type AllowedBusinessImageMime,
} from "@/lib/business-images/constants";
import {
  buildBusinessImageStoragePath,
  extensionForBusinessImageMime,
} from "@/lib/business-images/storage-path";
import type { BusinessStatus } from "@/lib/supabase/database.types";

/**
 * Phase 1 safeguards for future AI Discovery → listing conversion.
 * Pure helpers — no Discovery workflow yet.
 */

export const AI_CONVERSION_INITIAL_STATUS: BusinessStatus = "draft";

export type AiConversionImageInput = {
  mime: AllowedBusinessImageMime;
};

export type AiConversionGuardResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

/** Converted listings must start as draft — never published. */
export function assertConversionCreatesDraft(
  status: BusinessStatus,
): AiConversionGuardResult {
  if (status !== "draft") {
    return {
      ok: false,
      code: "invalid_status",
      message:
        "AI Discovery conversion must create listings with status draft only.",
    };
  }
  return { ok: true };
}

/** New uploads cannot exceed the launch image limit (1 cover + 4 additional). */
export function assertConversionImageCount(
  imageCount: number,
): AiConversionGuardResult {
  if (imageCount < 0) {
    return {
      ok: false,
      code: "invalid_image_count",
      message: "Image count cannot be negative.",
    };
  }
  if (imageCount > MAX_BUSINESS_IMAGES) {
    return {
      ok: false,
      code: "image_limit",
      message: `AI conversion may attach at most ${MAX_BUSINESS_IMAGES} images per listing.`,
    };
  }
  return { ok: true };
}

/** Storage paths must follow `{seller_uid}/{business_id}/{image_id}.ext`. */
export function buildConversionStoragePath(params: {
  sellerUserId: string;
  businessId: string;
  imageId: string;
  mime: AllowedBusinessImageMime;
}): string {
  return buildBusinessImageStoragePath({
    userId: params.sellerUserId,
    businessId: params.businessId,
    imageId: params.imageId,
    extension: extensionForBusinessImageMime(params.mime),
  });
}

/**
 * Public Discovery / listing APIs must never include private seller contacts.
 * Pure structural guard for response shaping.
 */
export function stripPrivateSellerContacts<T extends Record<string, unknown>>(
  payload: T,
): Omit<T, "listing_seller_contacts" | "sellerContacts" | "contactPhone" | "contactMobile"> {
  const rest = { ...payload };
  delete rest.listing_seller_contacts;
  delete rest.sellerContacts;
  delete rest.contactPhone;
  delete rest.contactMobile;
  return rest as Omit<
    T,
    "listing_seller_contacts" | "sellerContacts" | "contactPhone" | "contactMobile"
  >;
}

/** Published rows must not be mutated by AI conversion — create a new draft instead. */
export function assertPublishedListingImmutable(
  existingStatus: BusinessStatus | null | undefined,
): AiConversionGuardResult {
  if (existingStatus === "published") {
    return {
      ok: false,
      code: "published_immutable",
      message:
        "AI conversion must not mutate published listings. Create a new draft (or use the existing revision approval flow).",
    };
  }
  return { ok: true };
}

export function validateAiConversionPlan(params: {
  targetStatus: BusinessStatus;
  imageCount: number;
  existingListingStatus?: BusinessStatus | null;
}): AiConversionGuardResult {
  const draft = assertConversionCreatesDraft(params.targetStatus);
  if (!draft.ok) return draft;

  const images = assertConversionImageCount(params.imageCount);
  if (!images.ok) return images;

  return assertPublishedListingImmutable(params.existingListingStatus);
}
