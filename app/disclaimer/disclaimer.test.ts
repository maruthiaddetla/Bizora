import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("buyer disclaimer and due diligence surfaces", () => {
  it("publishes /disclaimer with metadata and canonical helper", () => {
    const source = readFileSync(
      resolve(process.cwd(), "app/disclaimer/page.tsx"),
      "utf8",
    );
    expect(source).toContain("Important Buyer Disclaimer");
    expect(source).toContain("getCanonicalUrl");
    expect(source).toContain('"/disclaimer"');
    expect(source).toContain("due diligence");
  });

  it("links Disclaimer from the footer Company section", () => {
    const source = readFileSync(
      resolve(process.cwd(), "components/home/Footer.tsx"),
      "utf8",
    );
    expect(source).toContain('{ label: "Disclaimer", href: "/disclaimer" }');
  });

  it("shows listing-type-specific notices on the detail page", () => {
    const page = readFileSync(
      resolve(process.cwd(), "app/listings/[id]/page.tsx"),
      "utf8",
    );
    const notice = readFileSync(
      resolve(process.cwd(), "components/listing/BuyerDueDiligenceNotice.tsx"),
      "utf8",
    );
    expect(page).toContain("BuyerDueDiligenceNotice");
    expect(notice).toContain("Buyer Due Diligence Required");
    expect(notice).toContain("Property & Lease Verification");
    expect(notice).toContain('href="/disclaimer"');
  });

  it("requires enquiry acknowledgement without changing enquiry fields", () => {
    const form = readFileSync(
      resolve(process.cwd(), "components/listing/EnquiryForm.tsx"),
      "utf8",
    );
    const actions = readFileSync(
      resolve(process.cwd(), "lib/enquiries/actions.ts"),
      "utf8",
    );
    expect(form).toContain('name="dueDiligenceAcknowledged"');
    expect(form).toContain("full disclaimer");
    expect(form).toContain("does not waive any statutory rights");
    expect(actions).toContain("dueDiligenceAcknowledged");
    expect(actions).toContain("Acknowledgement is required to send an enquiry.");
  });

  it("includes /disclaimer in sitemap and robots allow list", () => {
    const sitemap = readFileSync(
      resolve(process.cwd(), "app/sitemap.ts"),
      "utf8",
    );
    const robots = readFileSync(resolve(process.cwd(), "app/robots.ts"), "utf8");
    expect(sitemap).toContain("/disclaimer");
    expect(robots).toContain('"/disclaimer"');
    expect(robots).toContain('disallow: ["/dashboard", "/admin", "/auth/"]');
  });
});
