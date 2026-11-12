/**
 * Pure AI budget reservation accounting — unit-testable without Supabase.
 * Outstanding reservations count toward monthly spend until finalized, released, or expired.
 */

export type ReservationStatus =
  | "reserved"
  | "final"
  | "released"
  | "expired";

export type BudgetReservation = {
  id: string;
  reservedUsd: number;
  /** Amount currently counted against the budget. */
  committedUsd: number;
  status: ReservationStatus;
  expiresAtMs: number;
  providerKey: string;
  module: string;
  operation: string;
  actorUserId: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  finalizedAtMs: number | null;
  createdAtMs: number;
};

export type FinalizeReservationResult =
  | {
      ok: true;
      reservation: BudgetReservation;
      idempotent: boolean;
    }
  | { ok: false; code: "not_found" | "terminal"; message: string };

export type ReleaseReservationResult =
  | { ok: true; reservation: BudgetReservation; idempotent: boolean }
  | { ok: false; code: "not_found" | "terminal"; message: string };

const DEFAULT_RESERVE_USD = 0.05;
const DEFAULT_SAFETY_MARGIN_USD = 0.01;
const DEFAULT_RESERVATION_TTL_MS = 15 * 60 * 1000;

export function getAiBudgetReserveUsd(): number {
  return readNonNegEnv("AI_BUDGET_RESERVE_USD", DEFAULT_RESERVE_USD);
}

export function getAiBudgetSafetyMarginUsd(): number {
  return readNonNegEnv(
    "AI_BUDGET_SAFETY_MARGIN_USD",
    DEFAULT_SAFETY_MARGIN_USD,
  );
}

export function getAiBudgetReservationTtlMs(): number {
  return readNonNegEnv(
    "AI_BUDGET_RESERVATION_TTL_MS",
    DEFAULT_RESERVATION_TTL_MS,
  );
}

function readNonNegEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

/** Reserve amount including configurable safety margin. */
export function computeReserveWithMargin(
  baseReserveUsd = getAiBudgetReserveUsd(),
  safetyMarginUsd = getAiBudgetSafetyMarginUsd(),
): number {
  return roundUsd(Math.max(0, baseReserveUsd) + Math.max(0, safetyMarginUsd));
}

export function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/** Whether another claim of `reserveUsd` fits under budget given current commitment. */
export function canAcceptBudgetClaim(params: {
  committedUsd: number;
  reserveUsd: number;
  budgetUsd: number;
}): boolean {
  if (params.budgetUsd <= 0) return false;
  return (
    roundUsd(params.committedUsd + params.reserveUsd) <=
    roundUsd(params.budgetUsd)
  );
}

/**
 * Final committed cost after a successful (or billed-failure) call.
 * Never discards a known actual cost; if actual exceeds reserve, use actual.
 */
export function reconcileReservedAndActual(
  reservedUsd: number,
  actualUsd: number | null | undefined,
): number {
  if (actualUsd == null || !Number.isFinite(actualUsd)) {
    return roundUsd(Math.max(0, reservedUsd));
  }
  return roundUsd(Math.max(0, actualUsd));
}

export function createReservation(params: {
  id: string;
  reservedUsd: number;
  expiresAtMs: number;
  providerKey: string;
  module: string;
  operation: string;
  actorUserId?: string | null;
  nowMs?: number;
}): BudgetReservation {
  const reservedUsd = roundUsd(Math.max(0, params.reservedUsd));
  return {
    id: params.id,
    reservedUsd,
    committedUsd: reservedUsd,
    status: "reserved",
    expiresAtMs: params.expiresAtMs,
    providerKey: params.providerKey,
    module: params.module,
    operation: params.operation,
    actorUserId: params.actorUserId ?? null,
    promptTokens: null,
    completionTokens: null,
    totalTokens: null,
    finalizedAtMs: null,
    createdAtMs: params.nowMs ?? Date.now(),
  };
}

export function finalizeReservation(
  current: BudgetReservation | null | undefined,
  params: {
    actualUsd?: number | null;
    providerKey?: string;
    promptTokens?: number | null;
    completionTokens?: number | null;
    totalTokens?: number | null;
    nowMs?: number;
  },
): FinalizeReservationResult {
  if (!current) {
    return { ok: false, code: "not_found", message: "Reservation not found." };
  }

  if (current.status === "final") {
    return { ok: true, reservation: current, idempotent: true };
  }

  if (current.status === "released" || current.status === "expired") {
    return {
      ok: false,
      code: "terminal",
      message: `Reservation is ${current.status} and cannot be finalized.`,
    };
  }

  const committedUsd = reconcileReservedAndActual(
    current.reservedUsd,
    params.actualUsd,
  );

  return {
    ok: true,
    idempotent: false,
    reservation: {
      ...current,
      status: "final",
      committedUsd,
      providerKey: params.providerKey ?? current.providerKey,
      promptTokens: params.promptTokens ?? current.promptTokens,
      completionTokens: params.completionTokens ?? current.completionTokens,
      totalTokens: params.totalTokens ?? current.totalTokens,
      finalizedAtMs: params.nowMs ?? Date.now(),
    },
  };
}

export function releaseReservation(
  current: BudgetReservation | null | undefined,
  nowMs = Date.now(),
): ReleaseReservationResult {
  if (!current) {
    return { ok: false, code: "not_found", message: "Reservation not found." };
  }

  if (current.status === "released" || current.status === "expired") {
    return { ok: true, reservation: current, idempotent: true };
  }

  if (current.status === "final") {
    return {
      ok: false,
      code: "terminal",
      message: "Finalized usage cannot be released.",
    };
  }

  return {
    ok: true,
    idempotent: false,
    reservation: {
      ...current,
      status: "released",
      committedUsd: 0,
      finalizedAtMs: nowMs,
    },
  };
}

export function expireReservationIfDue(
  current: BudgetReservation,
  nowMs: number,
): { changed: boolean; reservation: BudgetReservation } {
  if (current.status !== "reserved") {
    return { changed: false, reservation: current };
  }
  if (current.expiresAtMs > nowMs) {
    return { changed: false, reservation: current };
  }
  return {
    changed: true,
    reservation: {
      ...current,
      status: "expired",
      committedUsd: 0,
      finalizedAtMs: nowMs,
    },
  };
}

/** Sum of committed amounts that still count against the budget. */
export function sumCommittedBudget(
  reservations: Iterable<BudgetReservation>,
): number {
  let total = 0;
  for (const row of reservations) {
    if (row.status === "reserved" || row.status === "final") {
      total = roundUsd(total + row.committedUsd);
    }
  }
  return total;
}

/**
 * In-memory ledger for tests and soft fallback when Supabase admin is unavailable.
 * Serializes claims so concurrent awaits cannot bypass the budget.
 */
export class MemoryBudgetLedger {
  private rows = new Map<string, BudgetReservation>();
  private chain: Promise<unknown> = Promise.resolve();

  reset(): void {
    this.rows.clear();
    this.chain = Promise.resolve();
  }

  list(): BudgetReservation[] {
    return [...this.rows.values()];
  }

  get(id: string): BudgetReservation | undefined {
    return this.rows.get(id);
  }

  committedUsd(nowMs = Date.now()): number {
    this.expireDue(nowMs);
    return sumCommittedBudget(this.rows.values());
  }

  private expireDue(nowMs: number): number {
    let expired = 0;
    for (const [id, row] of this.rows) {
      const result = expireReservationIfDue(row, nowMs);
      if (result.changed) {
        this.rows.set(id, result.reservation);
        expired += 1;
      }
    }
    return expired;
  }

  private async serialize<T>(fn: () => T | Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  claim(params: {
    id: string;
    reservedUsd: number;
    budgetUsd: number;
    expiresAtMs: number;
    providerKey: string;
    module: string;
    operation: string;
    actorUserId?: string | null;
    nowMs?: number;
  }): Promise<BudgetReservation> {
    return this.serialize(() => {
      const nowMs = params.nowMs ?? Date.now();
      this.expireDue(nowMs);
      const committed = sumCommittedBudget(this.rows.values());
      if (
        !canAcceptBudgetClaim({
          committedUsd: committed,
          reserveUsd: params.reservedUsd,
          budgetUsd: params.budgetUsd,
        })
      ) {
        throw new Error("budget_exceeded");
      }
      const reservation = createReservation({
        id: params.id,
        reservedUsd: params.reservedUsd,
        expiresAtMs: params.expiresAtMs,
        providerKey: params.providerKey,
        module: params.module,
        operation: params.operation,
        actorUserId: params.actorUserId,
        nowMs,
      });
      this.rows.set(reservation.id, reservation);
      return reservation;
    });
  }

  finalize(
    id: string,
    params: {
      actualUsd?: number | null;
      providerKey?: string;
      promptTokens?: number | null;
      completionTokens?: number | null;
      totalTokens?: number | null;
      nowMs?: number;
    },
  ): Promise<FinalizeReservationResult> {
    return this.serialize(() => {
      const result = finalizeReservation(this.rows.get(id), params);
      if (result.ok) {
        this.rows.set(id, result.reservation);
      }
      return result;
    });
  }

  release(id: string, nowMs = Date.now()): Promise<ReleaseReservationResult> {
    return this.serialize(() => {
      const result = releaseReservation(this.rows.get(id), nowMs);
      if (result.ok) {
        this.rows.set(id, result.reservation);
      }
      return result;
    });
  }

  expireAbandoned(nowMs = Date.now()): Promise<number> {
    return this.serialize(() => this.expireDue(nowMs));
  }
}

export const memoryBudgetLedger = new MemoryBudgetLedger();
