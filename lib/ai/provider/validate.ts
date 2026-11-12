import { AiProviderError } from "@/lib/ai/errors";
import type { AiStructuredSchema } from "@/lib/ai/types";

function isType(value: unknown, expected: string): boolean {
  if (expected === "null") return value === null;
  if (expected === "array") return Array.isArray(value);
  if (expected === "object") {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  return typeof value === expected;
}

/**
 * Validate a structured AI payload against a minimal schema.
 * Provider-agnostic — modules own the schema, not the vendor.
 */
export function validateStructuredResponse<T extends Record<string, unknown>>(
  raw: unknown,
  schema: AiStructuredSchema,
): T {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new AiProviderError({
      code: "invalid_response",
      message: "AI response was not a JSON object.",
      retryable: false,
    });
  }

  const data = raw as Record<string, unknown>;
  for (const key of schema.required ?? []) {
    if (!(key in data)) {
      throw new AiProviderError({
        code: "invalid_response",
        message: `AI response missing required field: ${key}.`,
        retryable: false,
      });
    }
  }

  for (const [key, def] of Object.entries(schema.properties)) {
    if (!(key in data)) continue;
    if (!isType(data[key], def.type)) {
      throw new AiProviderError({
        code: "invalid_response",
        message: `AI response field "${key}" must be type ${def.type}.`,
        retryable: false,
      });
    }
  }

  return data as T;
}

export function parseJsonObject(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AiProviderError({
      code: "invalid_response",
      message: "AI response was not valid JSON.",
      retryable: false,
    });
  }
}
