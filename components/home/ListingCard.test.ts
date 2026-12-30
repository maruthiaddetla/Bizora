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

  it("includes a single present business metric", () => {
    const stats = buildListingCardStats(
      {
        ...baseListing,
        annualRevenue: "₹10L",
        annualProfit: undefined,
        employees: undefined,
      },
      false,
    );
    expect(stats).toEqual([{ label: "Annual Revenue", value: "₹10L" }]);
  });

  it("includes all three present business metrics", () => {
    const stats = buildListingCardStats(
      {
        ...baseListing,
        annualRevenue: "₹10L",
        annualProfit: "₹2L",
        employees: 12,
      },
      false,
    );
    expect(stats).toEqual([
      { label: "Annual Revenue", value: "₹10L" },
      { label: "Annual Profit", value: "₹2L" },
      { label: "Employees", value: "12" },
    ]);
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

  it("keeps title/image consistency, bottom-aligned footer, and View Details CTA", () => {
    const source = readFileSync(
      resolve(process.cwd(), "components/home/ListingCard.tsx"),
      "utf8",
    );

    expect(source).toContain("line-clamp-2");
    expect(source).toContain("min-h-[2.75rem]");
    expect(source).toContain("min-h-[2.5rem]");
    expect(source).toContain("View Details →");
    expect(source).toContain('aria-label="Save listing"');
    expect(source).toContain("aspect-[4/3]");
    expect(source).toContain("h-full");
    // Default-card footer pins to the bottom so grid rows stay even.
    expect(source).toContain(
      "mt-auto flex items-start justify-between gap-x-5 gap-y-2 pt-3",
    );
    expect(source).not.toContain('?? "—"');
    expect(source).not.toContain(': "—"');
  });
});
