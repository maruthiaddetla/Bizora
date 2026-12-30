/**
 * Build a WhatsApp click-to-chat URL for a private listing contact.
 * Admin-only helper — never import into public listing pages.
 */
export function buildWhatsAppForwardUrl(
  mobileE164: string | null | undefined,
  text: string,
): string | null {
  const digits = (mobileE164 ?? "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }

  const url = new URL(`https://wa.me/${digits}`);
  const trimmed = text.trim();
  if (trimmed) {
    url.searchParams.set("text", trimmed);
  }
  return url.toString();
}

export function buildEnquiryWhatsAppForwardText(input: {
  listingTitle: string;
  buyerName: string;
  buyerPhone: string | null;
  buyerEmail: string | null;
  message: string;
}): string {
  const lines = [
    `Bizora enquiry about "${input.listingTitle.trim() || "a listing"}".`,
    `Buyer: ${input.buyerName.trim() || "Buyer"}`,
  ];
  if (input.buyerPhone?.trim()) {
    lines.push(`Buyer phone: ${input.buyerPhone.trim()}`);
  }
  if (input.buyerEmail?.trim()) {
    lines.push(`Buyer email: ${input.buyerEmail.trim()}`);
  }
  lines.push("", input.message.trim());
  return lines.join("\n");
}
