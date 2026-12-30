import { describe, expect, it } from "vitest";
import {
  normalizeEmailAddress,
  resolveEnquiryEmailRoute,
} from "@/lib/notifications/enquiry-email-routing";
import { buildEnquirySellerEmail } from "@/lib/email/enquiry-seller-template";
import {
  buildEnquiryWhatsAppForwardText,
  buildWhatsAppForwardUrl,
} from "@/lib/listing-contacts/whatsapp";

describe("enquiry email routing", () => {
  it("normalises emails with trim and case folding", () => {
    expect(normalizeEmailAddress("  Owner@Example.COM ")).toBe(
      "owner@example.com",
    );
    expect(normalizeEmailAddress("")).toBeNull();
    expect(normalizeEmailAddress(null)).toBeNull();
  });

  it("Case A: sends to a different private contact email and CCs the creator", () => {
    expect(
      resolveEnquiryEmailRoute({
        contactEmail: " Owner@Biz.example ",
        creatorEmail: "Helper@Example.com",
      }),
    ).toEqual({
      case: "A",
      to: "owner@biz.example",
      cc: "helper@example.com",
    });
  });

  it("Case B: empty private contact email notifies only the creator", () => {
    expect(
      resolveEnquiryEmailRoute({
        contactEmail: "  ",
        creatorEmail: "creator@example.com",
      }),
    ).toEqual({
      case: "B",
      to: "creator@example.com",
      cc: null,
    });
  });

  it("Case B: never sends to an empty address", () => {
    expect(
      resolveEnquiryEmailRoute({
        contactEmail: null,
        creatorEmail: null,
      }),
    ).toEqual({
      case: "B",
      to: null,
      cc: null,
      skipReason: "recipient_email_missing",
    });
  });

  it("Case C: matching emails send once with no duplicate CC", () => {
    expect(
      resolveEnquiryEmailRoute({
        contactEmail: "Seller@Example.com",
        creatorEmail: " seller@example.com ",
      }),
    ).toEqual({
      case: "C",
      to: "seller@example.com",
      cc: null,
    });
  });

  it("Case A still delivers to the owner when the creator has no login email", () => {
    expect(
      resolveEnquiryEmailRoute({
        contactEmail: "owner@example.com",
        creatorEmail: null,
      }),
    ).toEqual({
      case: "A",
      to: "owner@example.com",
      cc: null,
    });
  });
});

describe("enquiry email content", () => {
  it("includes listing, buyer contact, message, and public listing link", () => {
    const email = buildEnquirySellerEmail({
      listingTitle: "Corner Cafe",
      buyerName: "Priya Sharma",
      buyerPhone: "+91 98765 43210",
      buyerEmail: "priya@example.com",
      message: "I am interested in this listing.",
      listingUrl: "https://www.bizoraindia.com/listings/abc",
    });

    expect(email.subject).toBe("New enquiry for your Bizora listing");
    expect(email.text).toContain("This enquiry came via Bizora.");
    expect(email.text).toContain("Corner Cafe");
    expect(email.text).toContain("Priya Sharma");
    expect(email.text).toContain("+91 98765 43210");
    expect(email.text).toContain("priya@example.com");
    expect(email.text).toContain("I am interested in this listing.");
    expect(email.text).toContain("https://www.bizoraindia.com/listings/abc");
    expect(email.text).toContain("You can reply to the buyer directly.");
    expect(email.html).toContain("View listing");
  });
});

describe("admin WhatsApp forward helper", () => {
  it("builds a wa.me link from an E.164 mobile", () => {
    const url = buildWhatsAppForwardUrl(
      "+919876543210",
      buildEnquiryWhatsAppForwardText({
        listingTitle: "Corner Cafe",
        buyerName: "Priya Sharma",
        buyerPhone: "+919811122233",
        buyerEmail: "priya@example.com",
        message: "Interested",
      }),
    );
    expect(url).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
    expect(new URL(url ?? "").searchParams.get("text")).toContain("Corner Cafe");
  });
});
