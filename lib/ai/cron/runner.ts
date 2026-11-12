import { recordAiActivity } from "@/lib/ai/activity";
import {
  getAiCronMaxDurationMs,
  jobLeaseCutoffIso,
} from "@/lib/ai/cron/lease";
import { redactSecrets } from "@/lib/ai/errors";
import type { AiJobRunStatus } from "@/lib/ai/types";
import type { Json } from "@/lib/supabase/database.types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type AiCronJobHandler = (ctx: {
  jobName: string;
  attempt: number;
  params: Record<string, unknown>;
  runId: string;
  heartbeat: () => Promise<void>;
}) => Promise<
  | { ok: true; metadata?: Record<string, unknown> }
  | { ok: false; message: string; retryable?: boolean }
>;

const MAX_ATTEMPTS = 3;

export type RunAiCronJobResult = {
  status: AiJobRunStatus;
  runId: string | null;
  message: string;
  httpStatus: number;
  recoveredStale?: number;
};

/**
 * Recover running jobs whose heartbeat is strictly older than the lease cutoff.
 * Server/service-role only — never call from browser code.
 */
export async function recoverStaleAiJobRuns(params?: {
  maxDurationMs?: number;
}): Promise<number> {
  const admin = createSupabaseAdminClient();
  if (!admin) return 0;

  const maxDurationMs = params?.maxDurationMs ?? getAiCronMaxDurationMs();
  const maxAgeSeconds = Math.max(60, Math.floor(maxDurationMs / 1000));

  const { data, error } = await admin.rpc("ai_recover_stale_job_runs", {
    p_max_age_seconds: maxAgeSeconds,
  });

  if (error) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[Bizora AI] stale job recovery failed:", error.message);
    }
    return 0;
  }

  const recovered = typeof data === "number" ? data : Number(data ?? 0);
  if (recovered > 0) {
    await recordAiActivity({
      module: "cron",
      action: "job.stale_recovered",
      status: "ok",
      entityType: "ai_job_runs",
      message: `Recovered ${recovered} stale job run(s).`,
      metadata: {
        recovered,
        cutoff: jobLeaseCutoffIso(Date.now(), maxDurationMs),
        max_age_seconds: maxAgeSeconds,
      },
    });
  }

  return Number.isFinite(recovered) ? recovered : 0;
}

async function heartbeatAiJobRun(runId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  await admin
    .from("ai_job_runs")
    .update({ heartbeat_at: new Date().toISOString() })
    .eq("id", runId)
    .eq("status", "running");
}

/**
 * Execute a named cron job with:
 * - stale lease recovery before start
 * - duplicate concurrent execution prevention
 * - heartbeat lease updates
 * - execution history in ai_job_runs
 */
export async function runAiCronJob(params: {
  jobName: string;
  handler: AiCronJobHandler;
  jobParams?: Record<string, unknown>;
  attempt?: number;
}): Promise<RunAiCronJobResult> {
  const jobName = params.jobName.trim();
  if (!/^[a-z][a-z0-9_-]{1,63}$/.test(jobName)) {
    return {
      status: "failed",
      runId: null,
      message: "Invalid job name.",
      httpStatus: 400,
    };
  }

  const attempt = params.attempt ?? 1;
  if (attempt < 1 || attempt > MAX_ATTEMPTS) {
    return {
      status: "failed",
      runId: null,
      message: `Attempt must be between 1 and ${MAX_ATTEMPTS}.`,
      httpStatus: 400,
    };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      status: "failed",
      runId: null,
      message: "Job runner is unavailable (admin client not configured).",
      httpStatus: 503,
    };
  }

  const recoveredStale = await recoverStaleAiJobRuns();

  const nowIso = new Date().toISOString();
  const { data: run, error: insertError } = await admin
    .from("ai_job_runs")
    .insert({
      job_name: jobName,
      status: "running",
      attempt,
      started_at: nowIso,
      heartbeat_at: nowIso,
      metadata: { params: params.jobParams ?? {} } as Json,
    })
    .select("id")
    .single();

  if (insertError || !run) {
    const duplicate =
      insertError?.code === "23505" ||
      /duplicate|unique/i.test(insertError?.message ?? "");
    await recordAiActivity({
      module: "cron",
      action: "job.skip_duplicate",
      status: "skipped",
      entityType: "ai_job",
      entityId: jobName,
      message: duplicate
        ? "Skipped: another run is already in progress."
        : insertError?.message ?? "Failed to start job run.",
      metadata: { recovered_stale: recoveredStale },
    });
    return {
      status: "skipped",
      runId: null,
      message: duplicate
        ? "Another run of this job is already in progress."
        : "Could not start job run.",
      httpStatus: duplicate ? 409 : 500,
      recoveredStale,
    };
  }

  try {
    const outcome = await params.handler({
      jobName,
      attempt,
      params: params.jobParams ?? {},
      runId: run.id,
      heartbeat: () => heartbeatAiJobRun(run.id),
    });

    if (outcome.ok) {
      await admin
        .from("ai_job_runs")
        .update({
          status: "succeeded",
          finished_at: new Date().toISOString(),
          heartbeat_at: new Date().toISOString(),
          metadata: {
            params: params.jobParams ?? {},
            ...(outcome.metadata ?? {}),
          } as Json,
        })
        .eq("id", run.id);

      await recordAiActivity({
        module: "cron",
        action: "job.succeeded",
        status: "ok",
        entityType: "ai_job_run",
        entityId: run.id,
        message: `Job ${jobName} succeeded.`,
      });

      return {
        status: "succeeded",
        runId: run.id,
        message: "ok",
        httpStatus: 200,
        recoveredStale,
      };
    }

    await admin
      .from("ai_job_runs")
      .update({
        status: "failed",
        finished_at: new Date().toISOString(),
        heartbeat_at: new Date().toISOString(),
        error_message: redactSecrets(outcome.message),
      })
      .eq("id", run.id);

    await recordAiActivity({
      module: "cron",
      action: "job.failed",
      status: "error",
      entityType: "ai_job_run",
      entityId: run.id,
      message: outcome.message,
    });

    return {
      status: "failed",
      runId: run.id,
      message: outcome.message,
      httpStatus: 500,
      recoveredStale,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unhandled job failure.";
    await admin
      .from("ai_job_runs")
      .update({
        status: "failed",
        finished_at: new Date().toISOString(),
        heartbeat_at: new Date().toISOString(),
        error_message: redactSecrets(message),
      })
      .eq("id", run.id);

    await recordAiActivity({
      module: "cron",
      action: "job.failed",
      status: "error",
      entityType: "ai_job_run",
      entityId: run.id,
      message,
    });

    return {
      status: "failed",
      runId: run.id,
      message,
      httpStatus: 500,
      recoveredStale,
    };
  }
}

export const AI_CRON_MAX_ATTEMPTS = MAX_ATTEMPTS;
