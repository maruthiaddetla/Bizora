import { noopAiProvider } from "@/lib/ai/provider/noop";
import type { AiProvider } from "@/lib/ai/types";

const providers = new Map<string, AiProvider>([
  [noopAiProvider.key, noopAiProvider],
]);

/**
 * Register a server-side provider implementation.
 * Call from server-only modules — never from client components.
 */
export function registerAiProvider(provider: AiProvider): void {
  providers.set(provider.key, provider);
}

export function listAiProviders(): AiProvider[] {
  return [...providers.values()];
}

export function getAiProvider(key?: string | null): AiProvider {
  const resolved = (key || process.env.AI_PROVIDER || "none").trim() || "none";
  return providers.get(resolved) ?? noopAiProvider;
}

/** Test helper — reset to noop only. */
export function resetAiProvidersForTests(): void {
  providers.clear();
  providers.set(noopAiProvider.key, noopAiProvider);
}
