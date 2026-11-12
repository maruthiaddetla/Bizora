import type { AiProviderErrorShape } from "@/lib/ai/types";

export class AiProviderError extends Error {
  readonly code: AiProviderErrorShape["code"];
  readonly retryable: boolean;
  /** Present when the provider billed (or partially billed) before failing. */
  readonly incurredCostUsd: number | null;

  constructor(
    shape: AiProviderErrorShape & { incurredCostUsd?: number | null },
  ) {
    super(shape.message);
    this.name = "AiProviderError";
    this.code = shape.code;
    this.retryable = shape.retryable;
    this.incurredCostUsd =
      shape.incurredCostUsd != null &&
      Number.isFinite(shape.incurredCostUsd) &&
      shape.incurredCostUsd >= 0
        ? shape.incurredCostUsd
        : null;
  }

  toShape(): AiProviderErrorShape {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
    };
  }
}

/** Extract billed amount from provider failures when available. */
export function extractIncurredCostUsd(error: unknown): number | null {
  if (error instanceof AiProviderError) return error.incurredCostUsd;
  if (error && typeof error === "object" && "incurredCostUsd" in error) {
    const value = Number((error as { incurredCostUsd?: unknown }).incurredCostUsd);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  return null;
}

export function toAiProviderError(error: unknown): AiProviderError {
  if (error instanceof AiProviderError) return error;

  const message =
    error instanceof Error ? error.message : "Unknown AI provider error.";

  if (/timeout|timed out|AbortError/i.test(message)) {
    return new AiProviderError({
      code: "timeout",
      message: "The AI provider timed out. Please try again.",
      retryable: true,
    });
  }

  if (/rate limit|429|too many requests/i.test(message)) {
    return new AiProviderError({
      code: "rate_limited",
      message: "The AI provider rate limit was hit. Please retry shortly.",
      retryable: true,
    });
  }

  return new AiProviderError({
    code: "provider_error",
    message,
    retryable: false,
  });
}

/** Strip likely secrets from strings before logging. */
export function redactSecrets(value: string): string {
  return value
    .replace(/(sk-[A-Za-z0-9_-]{8,})/g, "sk-***")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1***")
    .replace(/(api[_-]?key["']?\s*[:=]\s*["']?)[^"'&\s]+/gi, "$1***");
}
