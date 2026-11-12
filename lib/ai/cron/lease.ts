/**
 * Cron execution lease helpers — pure, unit-testable.
 * A running job is expired only when its last heartbeat is older than max duration.
 */

const DEFAULT_MAX_DURATION_MS = 15 * 60 * 1000;

export function getAiCronMaxDurationMs(): number {
  const raw = process.env.AI_CRON_MAX_DURATION_MS;
  if (!raw) return DEFAULT_MAX_DURATION_MS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_MAX_DURATION_MS;
}

export type JobLeaseSnapshot = {
  status: string;
  startedAtMs: number;
  heartbeatAtMs: number;
};

/**
 * Active jobs with a recent heartbeat must not be marked stale.
 * Expiry uses a strict less-than on the cutoff so a heartbeat at exactly
 * now - maxDuration is still considered alive (clock-skew friendly edge).
 */
export function isJobLeaseExpired(
  lease: JobLeaseSnapshot,
  nowMs: number,
  maxDurationMs = getAiCronMaxDurationMs(),
): boolean {
  if (lease.status !== "running") return false;
  const cutoff = nowMs - maxDurationMs;
  return lease.heartbeatAtMs < cutoff;
}

export function jobLeaseCutoffIso(
  nowMs = Date.now(),
  maxDurationMs = getAiCronMaxDurationMs(),
): string {
  return new Date(nowMs - maxDurationMs).toISOString();
}

/** In-memory job lease store for concurrent-execution / stale recovery tests. */
export type MemoryJobRun = {
  id: string;
  jobName: string;
  status: "running" | "succeeded" | "failed" | "skipped";
  attempt: number;
  startedAtMs: number;
  heartbeatAtMs: number;
  finishedAtMs: number | null;
  errorMessage: string | null;
};

export class MemoryJobRunStore {
  private rows = new Map<string, MemoryJobRun>();
  private chain: Promise<unknown> = Promise.resolve();

  reset(): void {
    this.rows.clear();
    this.chain = Promise.resolve();
  }

  list(): MemoryJobRun[] {
    return [...this.rows.values()];
  }

  get(id: string): MemoryJobRun | undefined {
    return this.rows.get(id);
  }

  private async serialize<T>(fn: () => T | Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private recoverExpiredSync(
    nowMs: number,
    maxDurationMs = getAiCronMaxDurationMs(),
  ): MemoryJobRun[] {
    const recovered: MemoryJobRun[] = [];
    for (const [id, row] of this.rows) {
      if (
        !isJobLeaseExpired(
          {
            status: row.status,
            startedAtMs: row.startedAtMs,
            heartbeatAtMs: row.heartbeatAtMs,
          },
          nowMs,
          maxDurationMs,
        )
      ) {
        continue;
      }
      const next: MemoryJobRun = {
        ...row,
        status: "failed",
        finishedAtMs: nowMs,
        errorMessage: "stale_lease_expired",
      };
      this.rows.set(id, next);
      recovered.push(next);
    }
    return recovered;
  }

  recoverExpired(
    nowMs: number,
    maxDurationMs = getAiCronMaxDurationMs(),
  ): Promise<MemoryJobRun[]> {
    return this.serialize(() =>
      this.recoverExpiredSync(nowMs, maxDurationMs),
    );
  }

  /**
   * Start a run after recovering expired leases.
   * Rejects with duplicate if another non-expired running job exists.
   */
  start(params: {
    id: string;
    jobName: string;
    attempt: number;
    nowMs?: number;
    maxDurationMs?: number;
  }): Promise<
    | { ok: true; run: MemoryJobRun; recovered: MemoryJobRun[] }
    | { ok: false; code: "duplicate"; recovered: MemoryJobRun[] }
  > {
    return this.serialize(() => {
      const nowMs = params.nowMs ?? Date.now();
      const maxDurationMs =
        params.maxDurationMs ?? getAiCronMaxDurationMs();
      const recovered = this.recoverExpiredSync(nowMs, maxDurationMs);

      const active = [...this.rows.values()].find(
        (row) =>
          row.jobName === params.jobName &&
          row.status === "running" &&
          !isJobLeaseExpired(
            {
              status: row.status,
              startedAtMs: row.startedAtMs,
              heartbeatAtMs: row.heartbeatAtMs,
            },
            nowMs,
            maxDurationMs,
          ),
      );

      if (active) {
        return { ok: false, code: "duplicate" as const, recovered };
      }

      const run: MemoryJobRun = {
        id: params.id,
        jobName: params.jobName,
        status: "running",
        attempt: params.attempt,
        startedAtMs: nowMs,
        heartbeatAtMs: nowMs,
        finishedAtMs: null,
        errorMessage: null,
      };
      this.rows.set(run.id, run);
      return { ok: true, run, recovered };
    });
  }

  heartbeat(id: string, nowMs = Date.now()): Promise<boolean> {
    return this.serialize(() => {
      const row = this.rows.get(id);
      if (!row || row.status !== "running") return false;
      this.rows.set(id, { ...row, heartbeatAtMs: nowMs });
      return true;
    });
  }

  finish(
    id: string,
    status: "succeeded" | "failed",
    nowMs = Date.now(),
    errorMessage: string | null = null,
  ): Promise<boolean> {
    return this.serialize(() => {
      const row = this.rows.get(id);
      if (!row || row.status !== "running") return false;
      this.rows.set(id, {
        ...row,
        status,
        finishedAtMs: nowMs,
        heartbeatAtMs: nowMs,
        errorMessage,
      });
      return true;
    });
  }
}

export const memoryJobRunStore = new MemoryJobRunStore();
