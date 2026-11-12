import { recordAiActivity } from "@/lib/ai/activity";
import {
  computeReserveWithMargin,
  getAiBudgetReservationTtlMs,
  memoryBudgetLedger,
  reconcileReservedAndActual,
} from "@/lib/ai/budget-accounting";
import { AiProviderError } from "@/lib/ai/errors";
import type { AiBudgetOverride, AiModule } from "@/lib/ai/types";
import type { Json } from "@/lib/supabase/database.types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { randomUUID } from "node:crypto";

export type AiUsageInput = {
  module: AiModule;
  providerKey: string;
  operation: string;
  actorUserId?: string | null;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
  metadata?: Record<string, unknown>;
};

export type { AiBudgetOverride };

const DEFAULT_MONTHLY_BUDGET_USD = 50;

/** @deprecated Prefer computeReserveWithMargin(); kept for callers/tests. */
export const AI_BUDGET_RESERVE_USD = 0.05;

export function getAiMonthlyBudgetUsd(): number {
  const raw = process.env.AI_MONTHLY_BUDGET_USD;
  if (!raw) return DEFAULT_MONTHLY_BUDGET_USD;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0
    ? parsed
    : DEFAULT_MONTHLY_BUDGET_USD;
}

/** Soft helper — true when spent is strictly below budget. */
export function isWithinBudget(
  spentUsd: number,
  budgetUsd = getAiMonthlyBudgetUsd(),
): boolean {
  if (budgetUsd <= 0) return false;
  return spentUsd < budgetUsd;
}

export async function getAiMonthlySpendUsd(): Promise<number> {
  const admin = createSupabaseAdminClient();
  if (admin) {
    const start = startOfUtcMonthIso();
    const { data, error } = await admin
      .from("ai_usage_events")
      .select("estimated_cost_usd, reservation_status")
      .gte("created_at", start)
      .in("reservation_status", ["reserved", "final"]);

    if (!error && data) {
      return data.reduce(
        (sum, row) => sum + Number(row.estimated_cost_usd ?? 0),
        0,
      );
    }
  }

  return memoryBudgetLedger.committedUsd();
}

function startOfUtcMonthIso(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0),
  ).toISOString();
}

async function assertAdminOverride(
  override: AiBudgetOverride,
): Promise<void> {
  const reason = override.reason.trim();
  if (!override.adminUserId || reason.length < 3) {
    throw new AiProviderError({
      code: "unauthorized",
      message: "Budget override requires an admin user id and reason.",
      retryable: false,
    });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new AiProviderError({
      code: "unauthorized",
      message: "Budget override is unavailable without the admin client.",
      retryable: false,
    });
  }

  const { data: profile, error } = await admin
    .from("profiles")
    .select("id, role")
    .eq("id", override.adminUserId)
    .maybeSingle();

  if (error || !profile || profile.role !== "admin") {
    throw new AiProviderError({
      code: "unauthorized",
      message: "Budget override is administrator-only.",
      retryable: false,
    });
  }

  await recordAiActivity({
    module: "settings",
    action: "budget.override",
    actorUserId: override.adminUserId,
    status: "ok",
    message: reason.slice(0, 500),
    metadata: { reason: reason.slice(0, 500) },
  });
}

export type BudgetClaim = {
  usageEventId: string | null;
  reservedUsd: number;
  source: "db" | "memory" | "override";
};

/**
 * Atomically reserve budget before a provider call.
 * Outstanding reservations are included in the spend calculation.
 */
export async function assertAiBudgetAllowsRequest(params: {
  module: AiModule;
  operation: string;
  actorUserId?: string | null;
  providerKey?: string;
  reserveUsd?: number;
  override?: AiBudgetOverride | null;
}): Promise<BudgetClaim> {
  if (params.override) {
    await assertAdminOverride(params.override);
    return { usageEventId: null, reservedUsd: 0, source: "override" };
  }

  const budgetUsd = getAiMonthlyBudgetUsd();
  const reservedUsd = computeReserveWithMargin(
    params.reserveUsd ?? undefined,
  );

  if (budgetUsd <= 0) {
    throw new AiProviderError({
      code: "budget_exceeded",
      message: "AI monthly budget is zero; requests are blocked.",
      retryable: false,
    });
  }

  const admin = createSupabaseAdminClient();
  if (admin) {
    const ttlSeconds = Math.max(
      60,
      Math.floor(getAiBudgetReservationTtlMs() / 1000),
    );
    const { data, error } = await admin.rpc("ai_claim_budget_usage", {
      p_module: params.module,
      p_provider_key: params.providerKey ?? "pending",
      p_operation: params.operation,
      p_actor_user_id: params.actorUserId ?? null,
      p_estimated_cost_usd: reservedUsd,
      p_budget_usd: budgetUsd,
      p_metadata: {
        hold: true,
        reserved_usd: reservedUsd,
        safety_margin_included: true,
      } as Json,
      p_ttl_seconds: ttlSeconds,
    });

    if (error) {
      if (/budget_exceeded/i.test(error.message)) {
        await recordAiActivity({
          module: params.module,
          action: "budget.blocked",
          actorUserId: params.actorUserId ?? null,
          status: "denied",
          message: "Monthly AI budget exhausted.",
        });
        throw new AiProviderError({
          code: "budget_exceeded",
          message:
            "Monthly AI budget has been reached. Additional requests are blocked.",
          retryable: false,
        });
      }
      throw new AiProviderError({
        code: "provider_error",
        message: "Could not reserve AI budget.",
        retryable: true,
      });
    }

    return { usageEventId: data, reservedUsd, source: "db" };
  }

  try {
    const nowMs = Date.now();
    const reservation = await memoryBudgetLedger.claim({
      id: randomUUID(),
      reservedUsd,
      budgetUsd,
      expiresAtMs: nowMs + getAiBudgetReservationTtlMs(),
      providerKey: params.providerKey ?? "pending",
      module: params.module,
      operation: params.operation,
      actorUserId: params.actorUserId,
      nowMs,
    });
    return {
      usageEventId: reservation.id,
      reservedUsd,
      source: "memory",
    };
  } catch (error) {
    if (error instanceof Error && /budget_exceeded/i.test(error.message)) {
      throw new AiProviderError({
        code: "budget_exceeded",
        message:
          "Monthly AI budget has been reached. Additional requests are blocked.",
        retryable: false,
      });
    }
    throw error;
  }
}

/**
 * Idempotent reconciliation of reserved → actual cost.
 * Never deletes the usage row.
 */
export async function finalizeAiBudgetClaim(params: {
  usageEventId: string | null;
  providerKey: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number | null;
  metadata?: Record<string, unknown>;
}): Promise<{ ok: boolean; idempotent?: boolean }> {
  if (!params.usageEventId) return { ok: true, idempotent: true };

  const hasActual =
    params.estimatedCostUsd != null &&
    Number.isFinite(params.estimatedCostUsd);
  // null → DB/memory keeps reserved amount; numeric → settle at that cost.
  const actualUsd = hasActual
    ? reconcileReservedAndActual(0, params.estimatedCostUsd)
    : null;

  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc("ai_finalize_budget_usage", {
      p_usage_id: params.usageEventId,
      p_provider_key: params.providerKey,
      p_estimated_cost_usd: actualUsd as number,
      p_prompt_tokens: params.promptTokens ?? null,
      p_completion_tokens: params.completionTokens ?? null,
      p_total_tokens: params.totalTokens ?? null,
      p_metadata: (params.metadata ?? {}) as Json,
    });

    if (error) {
      if (/reservation_not_found/i.test(error.message)) {
        return { ok: false };
      }
      if (/reservation_terminal/i.test(error.message)) {
        return { ok: false };
      }
      if (process.env.NODE_ENV === "development") {
        console.warn("[Bizora AI] finalize budget failed:", error.message);
      }
      return { ok: false };
    }

    return { ok: true, idempotent: data === "idempotent" };
  }

  const result = await memoryBudgetLedger.finalize(params.usageEventId, {
    actualUsd: params.estimatedCostUsd,
    providerKey: params.providerKey,
    promptTokens: params.promptTokens ?? null,
    completionTokens: params.completionTokens ?? null,
    totalTokens: params.totalTokens ?? null,
  });

  if (!result.ok) return { ok: false };
  return { ok: true, idempotent: result.idempotent };
}

/**
 * Release an unused reservation (provider never billed).
 * Retains the row with status=released and committed cost 0.
 */
export async function releaseAiBudgetClaim(
  usageEventId: string | null,
): Promise<{ ok: boolean; idempotent?: boolean }> {
  if (!usageEventId) return { ok: true, idempotent: true };

  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc("ai_release_budget_usage", {
      p_usage_id: usageEventId,
      p_metadata: { released: true } as Json,
    });
    if (error) {
      if (/reservation_terminal/i.test(error.message)) {
        return { ok: false };
      }
      return { ok: false };
    }
    return { ok: true, idempotent: data === "idempotent" };
  }

  const result = await memoryBudgetLedger.release(usageEventId);
  if (!result.ok) return { ok: false };
  return { ok: true, idempotent: result.idempotent };
}

/**
 * When a provider fails after billing, settle the reservation at the incurred cost.
 * Does not discard the usage event.
 */
export async function settleFailedProviderUsage(params: {
  usageEventId: string | null;
  providerKey: string;
  incurredCostUsd: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}): Promise<void> {
  await finalizeAiBudgetClaim({
    usageEventId: params.usageEventId,
    providerKey: params.providerKey,
    estimatedCostUsd: Math.max(0, params.incurredCostUsd),
    promptTokens: params.promptTokens,
    completionTokens: params.completionTokens,
    totalTokens: params.totalTokens,
    metadata: { provider_failed_with_cost: true },
  });
}

export async function expireAbandonedBudgetReservations(): Promise<number> {
  const admin = createSupabaseAdminClient();
  if (admin) {
    // Expiry is performed inside ai_claim_budget_usage; also sweep via no-op claim path
    // by selecting reserved rows is unnecessary — memory path used in tests:
    return 0;
  }
  return memoryBudgetLedger.expireAbandoned();
}

export async function recordAiUsageEvent(input: AiUsageInput): Promise<void> {
  try {
    const supabase =
      createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (!supabase) return;

    await supabase.from("ai_usage_events").insert({
      module: input.module,
      provider_key: input.providerKey,
      operation: input.operation,
      actor_user_id: input.actorUserId ?? null,
      prompt_tokens: input.promptTokens ?? null,
      completion_tokens: input.completionTokens ?? null,
      total_tokens: input.totalTokens ?? null,
      estimated_cost_usd: input.estimatedCostUsd ?? null,
      reserved_cost_usd: input.estimatedCostUsd ?? null,
      reservation_status: "final",
      finalized_at: new Date().toISOString(),
      metadata: (input.metadata ?? {}) as Json,
    });
  } catch {
    if (process.env.NODE_ENV === "development") {
      console.warn("[Bizora AI] usage event write failed");
    }
  }
}

/** Test helper */
export function resetMemoryBudgetLedgerForTests(): void {
  memoryBudgetLedger.reset();
}
