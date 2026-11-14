import {
  classifySourcePlatform,
  normalizeSourceUrl,
} from "@/lib/ai/discovery/normalize";
import type { DiscoverySourceKey } from "@/lib/ai/discovery/types";

export type ValidatedDiscoveryUrl =
  | {
      ok: true;
      url: string;
      normalizedUrl: string;
      platform: string;
      suggestedSourceKey: DiscoverySourceKey;
    }
  | { ok: false; code: string; message: string };

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
]);

function isIpv4(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (host === "::1" || host === "[::1]") return true;

  const ipv4 = isIpv4(host);
  if (ipv4) {
    const [a, b] = ipv4;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 192 && b === 0) return true;
  }

  // IPv6 unique-local / link-local (simple prefix checks)
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80")) {
    return true;
  }

  return false;
}

function suggestedSourceKey(platform: string): DiscoverySourceKey {
  if (platform === "instagram") return "instagram";
  if (platform === "facebook") return "facebook_groups";
  if (platform === "google") return "google_search";
  return "manual_url";
}

/**
 * Validate admin-submitted discovery URLs.
 * HTTPS preferred; HTTP allowed only for non-private hosts (still blocked from fetch).
 * Does not follow redirects — callers must not fetch unsafe targets.
 */
export function validateDiscoveryUrl(raw: string): ValidatedDiscoveryUrl {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, code: "empty", message: "Please enter a source URL." };
  }
  if (trimmed.length > 2048) {
    return { ok: false, code: "too_long", message: "URL is too long." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: "invalid", message: "That URL is not valid." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      ok: false,
      code: "unsupported_scheme",
      message: "Only http(s) URLs are supported.",
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      code: "credentials",
      message: "URLs with embedded credentials are not allowed.",
    };
  }

  if (isPrivateOrLocalHost(parsed.hostname)) {
    return {
      ok: false,
      code: "ssrf_blocked",
      message: "That host is not allowed (private or local network).",
    };
  }

  // Reject opaque private-looking hosts used in redirect tricks
  if (/^(0|127)\./.test(parsed.hostname)) {
    return {
      ok: false,
      code: "ssrf_blocked",
      message: "That host is not allowed (private or local network).",
    };
  }

  const normalized = normalizeSourceUrl(parsed.toString());
  if (!normalized) {
    return { ok: false, code: "invalid", message: "That URL is not valid." };
  }

  const platform = classifySourcePlatform(normalized);

  // Soft reject known private-group URL patterns without fetching
  if (
    platform === "facebook" &&
    /\/groups\//i.test(parsed.pathname) &&
    /\/permalink|\/posts\//i.test(parsed.pathname) === false &&
    parsed.pathname.toLowerCase().includes("/groups/")
  ) {
    // Groups listing URLs are often private — still allow storage as manual evidence,
    // but mark as unsupported for automated fetch (handled by adapter).
  }

  return {
    ok: true,
    url: parsed.toString(),
    normalizedUrl: normalized,
    platform,
    suggestedSourceKey: suggestedSourceKey(platform),
  };
}

/**
 * Whether automated network fetch is permitted for this validated URL.
 * Phase 2: never fetch Instagram/Facebook (no authorized API); never follow redirects.
 */
export function isAutomatedFetchAllowed(validated: {
  platform: string;
  url: string;
}): boolean {
  if (validated.platform === "instagram") return false;
  if (validated.platform === "facebook") return false;
  try {
    const u = new URL(validated.url);
    return u.protocol === "https:" && !isPrivateOrLocalHost(u.hostname);
  } catch {
    return false;
  }
}

export function isPrivateOrLocalHostForTests(hostname: string): boolean {
  return isPrivateOrLocalHost(hostname);
}
