import { redactSecrets } from "@/lib/ai/errors";
import type { AiActivityStatus, AiModule } from "@/lib/ai/types";
import type { Json } from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AiActivityInput = {
  module: AiModule;
  action: string;
  actorUserId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  status?: AiActivityStatus;
  message?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Append an AI Hub activity/audit log row (admin-readable via RLS).
 * Failures are swallowed so logging never breaks the primary action.
 */
export async function recordAiActivity(input: AiActivityInput): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return;

    const metadata = sanitizeMetadata(input.metadata ?? {}) as Json;
    await supabase.from("ai_activity_logs").insert({
      module: input.module,
      action: input.action,
      actor_user_id: input.actorUserId ?? null,
      entity_type: input.entityType ?? null,
      entity_id: input.entityId ?? null,
      status: input.status ?? "ok",
      message: input.message ? redactSecrets(input.message) : null,
      metadata,
    });
  } catch {
    if (process.env.NODE_ENV === "development") {
      console.warn("[Bizora AI] activity log write failed");
    }
  }
}

export function sanitizeMetadata(
  metadata: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (/secret|token|password|api[_-]?key|authorization/i.test(key)) {
      out[key] = "***";
      continue;
    }
    if (typeof value === "string") {
      out[key] = redactSecrets(value).slice(0, 2000);
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Pure helper for tests — never logs secrets. */
export function activityMetadataIsSafe(
  metadata: Record<string, unknown>,
): boolean {
  const serialized = JSON.stringify(sanitizeMetadata(metadata));
  return !/sk-[A-Za-z0-9]{10,}/.test(serialized);
}
