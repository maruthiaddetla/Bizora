import { authorizeCronRequest } from "@/lib/ai/cron/auth";
import { runAiCronJob } from "@/lib/ai/cron/runner";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Secured cron entrypoint for AI Hub jobs.
 * Phase 1 registers a heartbeat only — Discovery/Social workflows come later.
 *
 * Auth: Authorization: Bearer <AI_CRON_SECRET> (or x-cron-secret header).
 */
const PHASE1_JOBS: Record<
  string,
  (ctx: {
    jobName: string;
    attempt: number;
    params: Record<string, unknown>;
    runId: string;
    heartbeat: () => Promise<void>;
  }) => Promise<
    | { ok: true; metadata?: Record<string, unknown> }
    | { ok: false; message: string; retryable?: boolean }
  >
> = {
  heartbeat: async (ctx) => {
    await ctx.heartbeat();
    return {
      ok: true,
      metadata: { note: "AI Hub cron foundation heartbeat" },
    };
  },
};

type RouteParams = { params: Promise<{ job: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  const auth = authorizeCronRequest(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, message: auth.message },
      { status: auth.status },
    );
  }

  const { job } = await params;
  const handler = PHASE1_JOBS[job];
  if (!handler) {
    return NextResponse.json(
      { ok: false, message: "Unknown AI cron job." },
      { status: 404 },
    );
  }

  let jobParams: Record<string, unknown> = {};
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as unknown;
      if (body && typeof body === "object" && !Array.isArray(body)) {
        jobParams = body as Record<string, unknown>;
      } else if (body != null) {
        return NextResponse.json(
          { ok: false, message: "Job parameters must be a JSON object." },
          { status: 400 },
        );
      }
    }
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const result = await runAiCronJob({
    jobName: job,
    handler,
    jobParams,
  });

  return NextResponse.json(
    {
      ok: result.status === "succeeded",
      status: result.status,
      runId: result.runId,
      message: result.message,
    },
    { status: result.httpStatus },
  );
}

/** Vercel Cron uses GET by default — accept GET with the same auth. */
export async function GET(request: Request, ctx: RouteParams) {
  return POST(request, ctx);
}
