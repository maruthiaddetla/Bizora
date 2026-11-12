import { toAiProviderError, extractIncurredCostUsd } from "@/lib/ai/errors";
import { getAiProvider } from "@/lib/ai/provider/registry";
import {
  parseJsonObject,
  validateStructuredResponse,
} from "@/lib/ai/provider/validate";
import {
  assertAiBudgetAllowsRequest,
  finalizeAiBudgetClaim,
  recordAiUsageEvent,
  releaseAiBudgetClaim,
  settleFailedProviderUsage,
} from "@/lib/ai/usage";
import type {
  AiCompletionRequest,
  AiCompletionResult,
  AiStructuredResult,
  AiStructuredSchema,
} from "@/lib/ai/types";

export {
  getAiProvider,
  listAiProviders,
  registerAiProvider,
  resetAiProvidersForTests,
} from "@/lib/ai/provider/registry";
export { validateStructuredResponse, parseJsonObject } from "@/lib/ai/provider/validate";
export { noopAiProvider } from "@/lib/ai/provider/noop";

const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * Provider-independent completion entry point.
 * Reserves budget atomically, reconciles actual usage, and never deletes usage rows.
 */
export async function aiComplete(
  request: AiCompletionRequest,
): Promise<AiCompletionResult> {
  const provider = getAiProvider();
  const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const claim = await assertAiBudgetAllowsRequest({
    module: request.module,
    operation: request.operation,
    actorUserId: request.actorUserId ?? null,
    providerKey: provider.key,
    override: request.budgetOverride ?? null,
  });

  try {
    const result = await Promise.race([
      provider.complete(request),
      new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`AI provider timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);

    if (claim.usageEventId) {
      await finalizeAiBudgetClaim({
        usageEventId: claim.usageEventId,
        providerKey: result.providerKey,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
        totalTokens: result.totalTokens,
        estimatedCostUsd:
          result.estimatedCostUsd ?? claim.reservedUsd,
      });
    } else {
      await recordAiUsageEvent({
        module: request.module,
        providerKey: result.providerKey,
        operation: request.operation,
        actorUserId: request.actorUserId ?? null,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
        totalTokens: result.totalTokens,
        estimatedCostUsd: result.estimatedCostUsd,
        metadata: request.budgetOverride
          ? { budget_override: true }
          : undefined,
      });
    }

    return result;
  } catch (error) {
    const incurred = extractIncurredCostUsd(error);
    if (claim.usageEventId && incurred != null) {
      await settleFailedProviderUsage({
        usageEventId: claim.usageEventId,
        providerKey: provider.key,
        incurredCostUsd: incurred,
      });
    } else if (claim.usageEventId) {
      await releaseAiBudgetClaim(claim.usageEventId);
    }
    throw toAiProviderError(error);
  }
}

export async function aiCompleteStructured<T extends Record<string, unknown>>(
  request: AiCompletionRequest,
  schema: AiStructuredSchema,
): Promise<AiStructuredResult<T>> {
  try {
    const completion = await aiComplete(request);
    const parsed = parseJsonObject(completion.text);
    const data = validateStructuredResponse<T>(parsed, schema);
    return {
      ok: true,
      data,
      providerKey: completion.providerKey,
      usage: {
        promptTokens: completion.promptTokens,
        completionTokens: completion.completionTokens,
        totalTokens: completion.totalTokens,
        estimatedCostUsd: completion.estimatedCostUsd,
      },
    };
  } catch (error) {
    const shaped = toAiProviderError(error).toShape();
    return { ok: false, error: shaped };
  }
}
