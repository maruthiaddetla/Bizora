import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildListingCardStats } from "@/components/home/ListingCard";
import type { Listing } from "@/lib/listings";

const baseListing: Listing = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Sample listing",
  location: "Bengaluru, Karnataka",
  price: "₹50L",
  description: "Sample description",
  category: "Retail",
  image: "/placeholder.jpg",
  listingType: "business",
};

describe("ListingCard refinements", () => {
  it("omits missing business metrics instead of showing dashes", () => {
    const stats = buildListingCardStats(
      { ...baseListing, annualRevenue: undefined, annualProfit: undefined, employees: undefined },
      false,
    );
    expect(stats).toEqual([]);
  });

  it("includes only present business metrics", () => {
    const stats = buildListingCardStats(
      {
        ...baseListing,
        annualRevenue: "₹10L",
        annualProfit: "  ",
        employees: 12,
      },
      false,
    );
    expect(stats).toEqual([
      { label: "Annual Revenue", value: "₹10L" },
      { label: "Employees", value: "12" },
    ]);
  });

  it("includes only present commercial metrics", () => {
    const stats = buildListingCardStats(
      {
        ...baseListing,
        listingType: "commercial_space",
        areaSqft: 2500,
        spaceTypeLabel: undefined,
        floor: "2",
      },
      true,
    );
    expect(stats.map((s) => s.label)).toEqual(["Area", "Floor"]);
    expect(stats[0]?.value).toContain("2,500");
  });

  it("keeps two-line title clamp, natural footer flow, and View Details CTA", () => {
    const source = readFileSync(
      resolve(process.cwd(), "components/home/ListingCard.tsx"),
      "utf8",
    );

    expect(source).toContain("line-clamp-2");
    expect(source).toContain("min-h-[2.75rem]");
    expect(source).toContain("View Details →");
    expect(source).toContain('aria-label="Save listing"');
    expect(source).toContain("aspect-[4/3]");
    // Footer should follow content, not stretch away when stats are missing.
    expect(source).not.toMatch(/mt-auto[\s\S]{0,80}View Details/);
    expect(source).not.toContain('?? "—"');
    expect(source).not.toContain(': "—"');
  });
});
