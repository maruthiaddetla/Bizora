import { timingSafeEqual } from "node:crypto";

/**
 * Authenticate Vercel Cron / scheduled job requests.
 * Secret is server-only — never NEXT_PUBLIC_*.
 */

export function getAiCronSecret(): string | null {
  const secret = process.env.AI_CRON_SECRET?.trim();
  return secret ? secret : null;
}

function secretsEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function authorizeCronRequest(request: Request): {
  ok: boolean;
  status: number;
  message: string;
} {
  const expected = getAiCronSecret();
  if (!expected) {
    return {
      ok: false,
      status: 503,
      message: "Cron secret is not configured.",
    };
  }

  const header =
    request.headers.get("authorization") ||
    request.headers.get("x-cron-secret") ||
    "";

  const bearer = header.startsWith("Bearer ")
    ? header.slice("Bearer ".length).trim()
    : header.trim();

  if (!bearer || !secretsEqual(bearer, expected)) {
    return {
      ok: false,
      status: 401,
      message: "Unauthorized cron request.",
    };
  }

  return { ok: true, status: 200, message: "ok" };
}

/** Timing-safe compare for tests / helpers. */
export function cronSecretsMatch(
  provided: string | null | undefined,
  expected: string | null | undefined,
): boolean {
  if (!provided || !expected) return false;
  return secretsEqual(provided, expected);
}
