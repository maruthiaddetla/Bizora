/** Pure normalization helpers for duplicate detection and lead storage. */

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeBusinessName(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = normalizeWhitespace(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizePhoneDigits(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  if (digits.length < 8) return null;
  // Prefer last 10 digits for Indian mobiles when longer.
  if (digits.length > 10 && digits.endsWith(digits.slice(-10))) {
    return digits.slice(-10);
  }
  return digits;
}

/**
 * Canonicalize URL for duplicate matching:
 * - lowercase host
 * - strip hash
 * - strip trailing slash (except root)
 * - drop common tracking params
 */
export function normalizeSourceUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    const drop = new Set([
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "fbclid",
      "gclid",
      "igshid",
    ]);
    [...url.searchParams.keys()].forEach((key) => {
      if (drop.has(key.toLowerCase())) url.searchParams.delete(key);
    });
    let path = url.pathname;
    if (path.length > 1 && path.endsWith("/")) {
      path = path.slice(0, -1);
    }
    url.pathname = path;
    return url.toString();
  } catch {
    return null;
  }
}

export function classifySourcePlatform(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("facebook.com") || host.includes("fb.com")) return "facebook";
    if (host.includes("google.")) return "google";
    return host.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}
