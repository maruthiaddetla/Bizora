import { AiProviderError } from "@/lib/ai/errors";
import type { AiProvider } from "@/lib/ai/types";

/**
 * Default provider until an approved implementation is configured.
 * Keeps modules provider-agnostic without committing to a vendor.
 */
export const noopAiProvider: AiProvider = {
  key: "none",
  displayName: "No provider (disabled)",
  async complete() {
    throw new AiProviderError({
      code: "not_configured",
      message:
        "No AI provider is configured. Set AI_PROVIDER and the matching server-side API key in environment variables.",
      retryable: false,
    });
  },
};
