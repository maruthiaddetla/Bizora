export type EnquiryEmailRouteCase = "A" | "B" | "C";

export type EnquiryEmailRoute =
  | {
      case: EnquiryEmailRouteCase;
      to: string;
      cc: string | null;
    }
  | {
      case: EnquiryEmailRouteCase;
      to: null;
      cc: null;
      skipReason: "recipient_email_missing";
    };

export function normalizeEmailAddress(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed.toLowerCase() : null;
}

/**
 * Route a buyer-enquiry email from the listing's private contact email
 * versus the listing creator's login email. Comparison is trim + case-insensitive.
 *
 * Case A: private contact email present and different from creator → owner To, creator CC
 * Case B: private contact email empty → creator only
 * Case C: private contact email equals creator → one email, no duplicate CC
 */
export function resolveEnquiryEmailRoute(input: {
  contactEmail: string | null | undefined;
  creatorEmail: string | null | undefined;
}): EnquiryEmailRoute {
  const contactEmail = normalizeEmailAddress(input.contactEmail);
  const creatorEmail = normalizeEmailAddress(input.creatorEmail);

  if (!contactEmail) {
    if (!creatorEmail) {
      return {
        case: "B",
        to: null,
        cc: null,
        skipReason: "recipient_email_missing",
      };
    }
    return { case: "B", to: creatorEmail, cc: null };
  }

  if (creatorEmail && contactEmail === creatorEmail) {
    return { case: "C", to: contactEmail, cc: null };
  }

  return {
    case: "A",
    to: contactEmail,
    cc: creatorEmail,
  };
}
