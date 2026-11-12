export type AiModule =
  | "shared"
  | "discovery"
  | "social"
  | "cron"
  | "settings";

export type AiActivityStatus = "ok" | "error" | "denied" | "skipped";

export type AiJobRunStatus = "running" | "succeeded" | "failed" | "skipped";

export type AiProviderKey = "none" | string;

export type AiStructuredSchema = {
  /** Simple JSON-schema-like shape for Phase 1 validation. */
  type: "object";
  required?: string[];
  properties: Record<
    string,
    { type: "string" | "number" | "boolean" | "array" | "object" | "null" }
  >;
};

export type AiBudgetOverride = {
  adminUserId: string;
  reason: string;
};

export type AiCompletionRequest = {
  module: AiModule;
  operation: string;
  prompt: string;
  system?: string;
  /** Soft timeout hint in ms (providers may clamp). */
  timeoutMs?: number;
  actorUserId?: string | null;
  /**
   * Administrator-only bypass when monthly budget is exhausted.
   * Must include admin user id + reason; audited in ai_activity_logs.
   */
  budgetOverride?: AiBudgetOverride | null;
};

export type AiCompletionResult = {
  ok: true;
  text: string;
  providerKey: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
  raw?: unknown;
};

export type AiStructuredResult<T> =
  | { ok: true; data: T; providerKey: string; usage?: AiUsageSnapshot }
  | { ok: false; error: AiProviderErrorShape };

export type AiUsageSnapshot = {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
};

export type AiProviderErrorShape = {
  code:
    | "not_configured"
    | "timeout"
    | "rate_limited"
    | "invalid_response"
    | "provider_error"
    | "budget_exceeded"
    | "unauthorized";
  message: string;
  retryable: boolean;
};

export interface AiProvider {
  readonly key: string;
  readonly displayName: string;
  complete(request: AiCompletionRequest): Promise<AiCompletionResult>;
}

export type AiMarket = {
  id: string;
  slug: string;
  city: string;
  state: string;
  country: string;
  isActive: boolean;
  discoveryEnabled: boolean;
  socialEnabled: boolean;
};
