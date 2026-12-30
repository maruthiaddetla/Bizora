"use client";

import { Heart, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { LISTING_PLACEHOLDER_IMAGE } from "@/lib/constants/images";
import type { Listing } from "@/lib/listings";

type ListingCardProps = {
  listing: Listing;
  variant?: "default" | "compact" | "horizontal";
};

type CardStat = {
  label: string;
  value: string;
};

/** Only include metrics that have real values — never dashes or placeholders. */
export function buildListingCardStats(
  listing: Listing,
  isCommercial: boolean,
): CardStat[] {
  const stats: CardStat[] = [];

  if (isCommercial) {
    if (listing.areaSqft != null && listing.areaSqft > 0) {
      stats.push({
        label: "Area",
        value: `${listing.areaSqft.toLocaleString("en-IN")} sq.ft`,
      });
    }
    if (listing.spaceTypeLabel?.trim()) {
      stats.push({
        label: "Type",
        value: listing.spaceTypeLabel.trim(),
      });
    }
    if (listing.floor?.trim()) {
      stats.push({
        label: "Floor",
        value: listing.floor.trim(),
      });
    }
    return stats;
  }

  if (listing.annualRevenue?.trim()) {
    stats.push({
      label: "Annual Revenue",
      value: listing.annualRevenue.trim(),
    });
  }
  if (listing.annualProfit?.trim()) {
    stats.push({
      label: "Annual Profit",
      value: listing.annualProfit.trim(),
    });
  }
  if (listing.employees != null) {
    stats.push({
      label: "Employees",
      value: listing.employees.toLocaleString("en-IN"),
    });
  }

  return stats;
}

function statsGridClass(count: number): string {
  if (count === 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-2";
  return "grid-cols-3";
}

export function ListingCard({
  listing,
  variant = "default",
}: ListingCardProps) {
  const isHorizontal = variant === "horizontal";
  const isCommercial = listing.listingType === "commercial_space";
  const [imageSrc, setImageSrc] = useState(listing.image);
  const detailsHref = `/listings/${listing.id}`;

  const priceLabel = isCommercial
    ? listing.monthlyRent ?? listing.price
    : listing.price;

  const stats = buildListingCardStats(listing, isCommercial);
  const category = listing.category?.trim() || "";

  if (isHorizontal) {
    return (
      <article className="flex overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <Link
          href={detailsHref}
          className="relative w-28 shrink-0 self-stretch sm:w-36"
        >
          <Image
            src={imageSrc}
            alt={listing.title}
            fill
            className="object-cover"
            sizes="144px"
            onError={() => setImageSrc(LISTING_PLACEHOLDER_IMAGE)}
          />
          {listing.premium && (
            <span className="absolute left-2 top-2 z-10 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-white">
              Premium
            </span>
          )}
        </Link>
        <div className="min-w-0 flex-1 p-3 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-navy sm:min-h-[2.75rem] sm:text-base">
                <Link href={detailsHref}>{listing.title}</Link>
              </h3>
              <p className="mt-1 flex items-start gap-1 text-xs text-muted">
                <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                <span className="line-clamp-2 min-w-0">{listing.location}</span>
              </p>
            </div>
            <Link
              href={detailsHref}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted hover:text-primary"
              aria-label="Save listing"
            >
              <Heart className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          {priceLabel ? (
            <p className="mt-2 text-base font-bold tabular-nums text-primary">
              {priceLabel}
            </p>
          ) : null}
          {stats.length > 0 ? (
            <div className={`mt-2 grid gap-2 ${statsGridClass(stats.length)}`}>
              {stats.map((stat) => (
                <div key={stat.label}>
                  <p className="truncate text-[10px] text-muted">{stat.label}</p>
                  <p className="truncate text-xs font-semibold text-navy">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
          <div
            className={`flex items-start justify-between gap-x-5 gap-y-2 ${
              stats.length > 0 ? "mt-3" : "mt-2"
            }`}
          >
            {category ? (
              <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-primary line-clamp-2 break-words">
                {category}
              </p>
            ) : (
              <span className="min-w-0 flex-1" aria-hidden />
            )}
            <Link
              href={detailsHref}
              className="shrink-0 text-xs font-semibold text-primary underline underline-offset-[3px] hover:text-primary-hover focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              View Details →
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="relative">
        <Link href={detailsHref} className="relative block">
          <div className="relative aspect-[4/3]">
            <Image
              src={imageSrc}
              alt={listing.title}
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px"
              onError={() => setImageSrc(LISTING_PLACEHOLDER_IMAGE)}
            />
          </div>
        </Link>
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          {listing.premium && (
            <span className="rounded-md bg-primary px-2 py-1 text-xs font-semibold text-white shadow-sm">
              Premium
            </span>
          )}
        </div>
        <Link
          href={detailsHref}
          className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-muted shadow-sm backdrop-blur hover:text-primary"
          aria-label="Save listing"
        >
          <Heart className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      {/*
        Card body fills remaining height (h-full + flex-1). Title/price/location
        stay at the top; optional stats follow when present. Category + View
        Details use mt-auto so footers align across a grid row even when some
        cards omit metrics — without inventing dash placeholders.
      */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-h-[2.75rem] min-w-0 flex-1 text-base font-bold leading-snug text-navy line-clamp-2">
            <Link href={detailsHref}>{listing.title}</Link>
          </h3>
          {priceLabel ? (
            <p className="shrink-0 pt-0.5 text-right text-lg font-bold leading-snug tabular-nums text-primary">
              {priceLabel}
            </p>
          ) : null}
        </div>

        <p className="mt-1.5 flex min-h-[2.5rem] items-start gap-1 text-sm text-muted">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="line-clamp-2 min-w-0">{listing.location}</span>
        </p>

        {stats.length > 0 ? (
          <div
            className={`mt-3 grid gap-2 border-t border-border pt-3 ${statsGridClass(stats.length)}`}
          >
            {stats.map((stat) => (
              <div key={stat.label}>
                <p className="text-[11px] text-muted">{stat.label}</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-navy">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-auto flex items-start justify-between gap-x-5 gap-y-2 pt-3">
          {category ? (
            <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-primary line-clamp-2 break-words">
              {category}
            </p>
          ) : (
            <span className="min-w-0 flex-1" aria-hidden />
          )}
          <Link
            href={detailsHref}
            className="shrink-0 text-sm font-semibold text-primary underline underline-offset-[3px] hover:text-primary-hover focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            View Details →
          </Link>
        </div>
      </div>
    </article>
  );
}
