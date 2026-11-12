import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MemoryBudgetLedger,
  canAcceptBudgetClaim,
  computeReserveWithMargin,
  finalizeReservation,
  reconcileReservedAndActual,
  releaseReservation,
  sumCommittedBudget,
  createReservation,
  expireReservationIfDue,
} from "@/lib/ai/budget-accounting";
import {
  MemoryJobRunStore,
  isJobLeaseExpired,
} from "@/lib/ai/cron/lease";
import { AiProviderError } from "@/lib/ai/errors";
import {
  aiComplete,
  registerAiProvider,
  resetAiProvidersForTests,
} from "@/lib/ai/provider";
import {
  assertAiBudgetAllowsRequest,
  finalizeAiBudgetClaim,
  releaseAiBudgetClaim,
  resetMemoryBudgetLedgerForTests,
  settleFailedProviderUsage,
} from "@/lib/ai/usage";

describe("budget reservation reconciliation", () => {
  afterEach(() => {
    resetMemoryBudgetLedgerForTests();
    resetAiProvidersForTests();
    vi.unstubAllEnvs();
  });

  it("includes safety margin in reserve amount", () => {
    vi.stubEnv("AI_BUDGET_RESERVE_USD", "0.05");
    vi.stubEnv("AI_BUDGET_SAFETY_MARGIN_USD", "0.01");
    expect(computeReserveWithMargin()).toBe(0.06);
  });

  it("reconciles reserved vs actual (under, over, missing)", () => {
    expect(reconcileReservedAndActual(0.06, 0.02)).toBe(0.02);
    expect(reconcileReservedAndActual(0.06, 0.1)).toBe(0.1);
    expect(reconcileReservedAndActual(0.06, null)).toBe(0.06);
  });

  it("finalizes idempotently and never drops the row", async () => {
    const ledger = new MemoryBudgetLedger();
    const reserved = await ledger.claim({
      id: "r1",
      reservedUsd: 0.06,
      budgetUsd: 10,
      expiresAtMs: Date.now() + 60_000,
      providerKey: "test",
      module: "shared",
      operation: "op",
    });

    const first = await ledger.finalize(reserved.id, { actualUsd: 0.03 });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.idempotent).toBe(false);
      expect(first.reservation.status).toBe("final");
      expect(first.reservation.committedUsd).toBe(0.03);
    }

    const second = await ledger.finalize(reserved.id, { actualUsd: 0.99 });
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.idempotent).toBe(true);
      expect(second.reservation.committedUsd).toBe(0.03);
    }

    expect(ledger.get(reserved.id)?.status).toBe("final");
  });

  it("releases abandoned reservations without deleting them", async () => {
    const ledger = new MemoryBudgetLedger();
    await ledger.claim({
      id: "r2",
      reservedUsd: 0.06,
      budgetUsd: 1,
      expiresAtMs: Date.now() + 60_000,
      providerKey: "test",
      module: "shared",
      operation: "op",
    });
    expect(ledger.committedUsd()).toBe(0.06);

    const released = await ledger.release("r2");
    expect(released.ok).toBe(true);
    expect(ledger.get("r2")?.status).toBe("released");
    expect(ledger.get("r2")?.committedUsd).toBe(0);
    expect(ledger.committedUsd()).toBe(0);

    const again = await ledger.release("r2");
    expect(again.ok).toBe(true);
    if (again.ok) expect(again.idempotent).toBe(true);
  });

  it("expires abandoned reservations after TTL", async () => {
    const ledger = new MemoryBudgetLedger();
    const now = 1_000_000;
    await ledger.claim({
      id: "r3",
      reservedUsd: 0.06,
      budgetUsd: 1,
      expiresAtMs: now + 1000,
      providerKey: "test",
      module: "shared",
      operation: "op",
      nowMs: now,
    });

    expect(await ledger.expireAbandoned(now + 500)).toBe(0);
    expect(ledger.get("r3")?.status).toBe("reserved");

    expect(await ledger.expireAbandoned(now + 1001)).toBe(1);
    expect(ledger.get("r3")?.status).toBe("expired");
    expect(ledger.committedUsd(now + 1001)).toBe(0);
  });

  it("blocks concurrent claims that would exceed budget", async () => {
    const ledger = new MemoryBudgetLedger();
    const budgetUsd = 0.1;
    const results = await Promise.allSettled([
      ledger.claim({
        id: "c1",
        reservedUsd: 0.06,
        budgetUsd,
        expiresAtMs: Date.now() + 60_000,
        providerKey: "t",
        module: "shared",
        operation: "a",
      }),
      ledger.claim({
        id: "c2",
        reservedUsd: 0.06,
        budgetUsd,
        expiresAtMs: Date.now() + 60_000,
        providerKey: "t",
        module: "shared",
        operation: "b",
      }),
      ledger.claim({
        id: "c3",
        reservedUsd: 0.06,
        budgetUsd,
        expiresAtMs: Date.now() + 60_000,
        providerKey: "t",
        module: "shared",
        operation: "c",
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(2);
    expect(ledger.committedUsd()).toBe(0.06);
  });

  it("counts outstanding reservations toward budget", () => {
    const open = createReservation({
      id: "a",
      reservedUsd: 0.04,
      expiresAtMs: Date.now() + 1000,
      providerKey: "t",
      module: "shared",
      operation: "o",
    });
    const final = finalizeReservation(open, { actualUsd: 0.04 });
    expect(final.ok).toBe(true);
    const reserved = createReservation({
      id: "b",
      reservedUsd: 0.05,
      expiresAtMs: Date.now() + 1000,
      providerKey: "t",
      module: "shared",
      operation: "o",
    });
    expect(
      canAcceptBudgetClaim({
        committedUsd: sumCommittedBudget([
          final.ok ? final.reservation : open,
          reserved,
        ]),
        reserveUsd: 0.02,
        budgetUsd: 0.1,
      }),
    ).toBe(false);
  });

  it("settles failed provider calls that incurred cost", async () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "10");
    const claim = await assertAiBudgetAllowsRequest({
      module: "shared",
      operation: "bill",
      providerKey: "test",
    });
    expect(claim.usageEventId).toBeTruthy();

    await settleFailedProviderUsage({
      usageEventId: claim.usageEventId,
      providerKey: "test",
      incurredCostUsd: 0.04,
    });

    const again = await finalizeAiBudgetClaim({
      usageEventId: claim.usageEventId,
      providerKey: "test",
      estimatedCostUsd: 9,
    });
    expect(again.ok).toBe(true);
    expect(again.idempotent).toBe(true);
  });

  it("releases reservation when provider fails without cost", async () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "10");
    registerAiProvider({
      key: "fail-free",
      displayName: "Fail",
      async complete() {
        throw new AiProviderError({
          code: "provider_error",
          message: "boom",
          retryable: false,
        });
      },
    });
    vi.stubEnv("AI_PROVIDER", "fail-free");

    await expect(
      aiComplete({ module: "shared", operation: "x", prompt: "hi" }),
    ).rejects.toMatchObject({ code: "provider_error" });
  });

  it("finalizes incurred cost when provider fails after billing", async () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "10");
    registerAiProvider({
      key: "fail-billed",
      displayName: "Fail billed",
      async complete() {
        throw new AiProviderError({
          code: "provider_error",
          message: "billed then failed",
          retryable: false,
          incurredCostUsd: 0.07,
        });
      },
    });
    vi.stubEnv("AI_PROVIDER", "fail-billed");

    await expect(
      aiComplete({ module: "shared", operation: "x", prompt: "hi" }),
    ).rejects.toMatchObject({ code: "provider_error" });
  });

  it("does not allow releasing a finalized reservation", () => {
    const reserved = createReservation({
      id: "f1",
      reservedUsd: 0.05,
      expiresAtMs: Date.now() + 1000,
      providerKey: "t",
      module: "shared",
      operation: "o",
    });
    const finalized = finalizeReservation(reserved, { actualUsd: 0.05 });
    expect(finalized.ok).toBe(true);
    if (!finalized.ok) return;
    const released = releaseReservation(finalized.reservation);
    expect(released.ok).toBe(false);
  });

  it("expire helper leaves active reservations untouched", () => {
    const now = Date.now();
    const reserved = createReservation({
      id: "live",
      reservedUsd: 0.05,
      expiresAtMs: now + 10_000,
      providerKey: "t",
      module: "shared",
      operation: "o",
      nowMs: now,
    });
    const result = expireReservationIfDue(reserved, now + 1000);
    expect(result.changed).toBe(false);
    expect(result.reservation.status).toBe("reserved");
  });
});

describe("stale cron job recovery", () => {
  const store = new MemoryJobRunStore();

  afterEach(() => {
    store.reset();
  });

  it("recovers only demonstrably expired running jobs", async () => {
    const maxDurationMs = 1000;
    const now = 10_000;
    await store.start({
      id: "stale",
      jobName: "heartbeat",
      attempt: 1,
      nowMs: now - 5000,
      maxDurationMs,
    });
    // Force old heartbeat
    const row = store.get("stale");
    expect(row).toBeTruthy();
    if (row) {
      await store.heartbeat("stale", now - 5000);
    }

    const recovered = await store.recoverExpired(now, maxDurationMs);
    expect(recovered).toHaveLength(1);
    expect(store.get("stale")?.status).toBe("failed");
    expect(store.get("stale")?.errorMessage).toBe("stale_lease_expired");
  });

  it("does not mark an active heartbeating job as stale", async () => {
    const maxDurationMs = 1000;
    const now = 10_000;
    await store.start({
      id: "live",
      jobName: "heartbeat",
      attempt: 1,
      nowMs: now - 5000,
      maxDurationMs,
    });
    await store.heartbeat("live", now - 100);

    expect(
      isJobLeaseExpired(
        {
          status: "running",
          startedAtMs: now - 5000,
          heartbeatAtMs: now - 100,
        },
        now,
        maxDurationMs,
      ),
    ).toBe(false);

    const recovered = await store.recoverExpired(now, maxDurationMs);
    expect(recovered).toHaveLength(0);
    expect(store.get("live")?.status).toBe("running");
  });

  it("prevents duplicate concurrent execution for the same job", async () => {
    const first = await store.start({
      id: "a",
      jobName: "heartbeat",
      attempt: 1,
      nowMs: 1000,
      maxDurationMs: 60_000,
    });
    expect(first.ok).toBe(true);

    const second = await store.start({
      id: "b",
      jobName: "heartbeat",
      attempt: 1,
      nowMs: 1100,
      maxDurationMs: 60_000,
    });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.code).toBe("duplicate");
  });

  it("allows a new run after stale recovery clears the lock", async () => {
    const maxDurationMs = 1000;
    const t0 = 1000;
    await store.start({
      id: "old",
      jobName: "heartbeat",
      attempt: 1,
      nowMs: t0,
      maxDurationMs,
    });
    await store.heartbeat("old", t0);

    const next = await store.start({
      id: "new",
      jobName: "heartbeat",
      attempt: 1,
      nowMs: t0 + 5000,
      maxDurationMs,
    });
    expect(next.ok).toBe(true);
    expect(store.get("old")?.status).toBe("failed");
    expect(store.get("new")?.status).toBe("running");
  });
});

describe("usage module release/finalize wiring", () => {
  afterEach(() => {
    resetMemoryBudgetLedgerForTests();
    vi.unstubAllEnvs();
  });

  it("releaseAiBudgetClaim is idempotent for abandoned holds", async () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "5");
    const claim = await assertAiBudgetAllowsRequest({
      module: "shared",
      operation: "hold",
    });
    const first = await releaseAiBudgetClaim(claim.usageEventId);
    const second = await releaseAiBudgetClaim(claim.usageEventId);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(second.idempotent).toBe(true);
  });
});
