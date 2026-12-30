export type EnquirySellerEmailContent = {
  listingTitle: string;
  buyerName: string;
  buyerPhone: string | null;
  buyerEmail: string | null;
  message: string;
  listingUrl: string;
  enquiryUrl?: string | null;
};

const MESSAGE_PREVIEW_MAX = 500;

export function truncateEnquiryMessage(message: string): string {
  const trimmed = message.trim();
  if (trimmed.length <= MESSAGE_PREVIEW_MAX) {
    return trimmed;
  }
  return `${trimmed.slice(0, MESSAGE_PREVIEW_MAX - 1)}…`;
}

export function buildEnquirySellerEmail(
  content: EnquirySellerEmailContent,
): { subject: string; html: string; text: string } {
  const listingTitle = content.listingTitle.trim() || "your listing";
  const buyerName = content.buyerName.trim() || "A buyer";
  const buyerPhone = content.buyerPhone?.trim() || null;
  const buyerEmail = content.buyerEmail?.trim() || null;
  const message = truncateEnquiryMessage(content.message);
  const subject = "New enquiry for your Bizora listing";

  const textLines = [
    "This enquiry came via Bizora.",
    "",
    "Listing:",
    listingTitle,
    "",
    "Buyer:",
    buyerName,
  ];
  if (buyerPhone) {
    textLines.push(`Phone: ${buyerPhone}`);
  }
  if (buyerEmail) {
    textLines.push(`Email: ${buyerEmail}`);
  }
  textLines.push(
    "",
    "Message:",
    message,
    "",
    "View listing:",
    content.listingUrl,
    "",
    "You can reply to the buyer directly.",
  );
  if (content.enquiryUrl) {
    textLines.push("", "View enquiry in Bizora:", content.enquiryUrl);
  }

  const htmlParts = [
    "<p>This enquiry came via Bizora.</p>",
    `<p><strong>Listing:</strong><br />${escapeHtml(listingTitle)}</p>`,
    `<p><strong>Buyer:</strong><br />${escapeHtml(buyerName)}`,
  ];
  if (buyerPhone) {
    htmlParts.push(`<br />Phone: ${escapeHtml(buyerPhone)}`);
  }
  if (buyerEmail) {
    htmlParts.push(`<br />Email: ${escapeHtml(buyerEmail)}`);
  }
  htmlParts.push("</p>");
  htmlParts.push(
    `<p><strong>Message:</strong><br />${escapeHtml(message).replace(/\n/g, "<br />")}</p>`,
  );
  htmlParts.push(
    `<p><a href="${escapeHtml(content.listingUrl)}">View listing</a></p>`,
  );
  htmlParts.push("<p>You can reply to the buyer directly.</p>");
  if (content.enquiryUrl) {
    htmlParts.push(
      `<p><a href="${escapeHtml(content.enquiryUrl)}">View enquiry in Bizora</a></p>`,
    );
  }

  return { subject, html: htmlParts.join("\n").trim(), text: textLines.join("\n") };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildEnquiryDashboardUrl(
  siteUrl: string,
  enquiryId: string,
): string {
  const base = siteUrl.replace(/\/$/, "");
  return `${base}/dashboard/enquiries/${enquiryId}`;
}

export function buildPublicListingUrl(
  siteUrl: string,
  listingId: string,
): string {
  const base = siteUrl.replace(/\/$/, "");
  return `${base}/listings/${listingId}`;
}
