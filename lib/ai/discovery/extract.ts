import { aiCompleteStructured } from "@/lib/ai/provider";
import {
  EXTRACTION_SYSTEM_PROMPT,
  buildExtractionUserPrompt,
} from "@/lib/ai/discovery/prompt-sanitize";
import type {
  ExtractedBusinessFields,
  ExtractionResult,
  FieldProvenance,
} from "@/lib/ai/discovery/types";
import type { AiStructuredSchema } from "@/lib/ai/types";

const EMPTY_FIELDS: ExtractedBusinessFields = {
  title: null,
  businessName: null,
  localityName: null,
  city: null,
  state: null,
  categoryGuess: null,
  askingPrice: null,
  annualRevenue: null,
  annualProfit: null,
  description: null,
  contactName: null,
  contactPhone: null,
  contactEmail: null,
};

const EXTRACTION_SCHEMA: AiStructuredSchema = {
  type: "object",
  required: ["fields", "provenance", "confidence"],
  properties: {
    fields: { type: "object" },
    provenance: { type: "object" },
    confidence: { type: "number" },
  },
};

const PROVENANCE_VALUES = new Set<FieldProvenance>([
  "stated",
  "inferred",
  "unverified",
  "unknown",
]);

function asNullableString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || /^unknown$/i.test(trimmed) || /^n\/?a$/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function asNullableNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[,₹$]/g, "").trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function normalizeProvenance(
  raw: unknown,
): Partial<Record<keyof ExtractedBusinessFields, FieldProvenance>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Partial<Record<keyof ExtractedBusinessFields, FieldProvenance>> =
    {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!(key in EMPTY_FIELDS)) continue;
    if (typeof value === "string" && PROVENANCE_VALUES.has(value as FieldProvenance)) {
      out[key as keyof ExtractedBusinessFields] = value as FieldProvenance;
    } else {
      out[key as keyof ExtractedBusinessFields] = "unknown";
    }
  }
  return out;
}

/**
 * Normalize model output: invent nothing — coerce bad numbers to null,
 * force unknown provenance when value is null.
 */
export function normalizeExtractionPayload(
  raw: Record<string, unknown>,
): ExtractionResult {
  const fieldsRaw =
    raw.fields && typeof raw.fields === "object" && !Array.isArray(raw.fields)
      ? (raw.fields as Record<string, unknown>)
      : raw;

  const fields: ExtractedBusinessFields = {
    title: asNullableString(fieldsRaw.title),
    businessName: asNullableString(
      fieldsRaw.businessName ?? fieldsRaw.business_name,
    ),
    localityName: asNullableString(
      fieldsRaw.localityName ?? fieldsRaw.locality_name,
    ),
    city: asNullableString(fieldsRaw.city),
    state: asNullableString(fieldsRaw.state),
    categoryGuess: asNullableString(
      fieldsRaw.categoryGuess ?? fieldsRaw.category_guess,
    ),
    askingPrice: asNullableNumber(
      fieldsRaw.askingPrice ?? fieldsRaw.asking_price,
    ),
    annualRevenue: asNullableNumber(
      fieldsRaw.annualRevenue ?? fieldsRaw.annual_revenue,
    ),
    annualProfit: asNullableNumber(
      fieldsRaw.annualProfit ?? fieldsRaw.annual_profit,
    ),
    description: asNullableString(fieldsRaw.description),
    contactName: asNullableString(
      fieldsRaw.contactName ?? fieldsRaw.contact_name,
    ),
    contactPhone: asNullableString(
      fieldsRaw.contactPhone ?? fieldsRaw.contact_phone,
    ),
    contactEmail: asNullableString(
      fieldsRaw.contactEmail ?? fieldsRaw.contact_email,
    ),
  };

  const provenance = normalizeProvenance(raw.provenance);
  for (const key of Object.keys(EMPTY_FIELDS) as (keyof ExtractedBusinessFields)[]) {
    if (fields[key] == null) {
      provenance[key] = "unknown";
    } else if (!provenance[key]) {
      provenance[key] = "unverified";
    }
  }

  let confidence: number | null = null;
  if (typeof raw.confidence === "number" && Number.isFinite(raw.confidence)) {
    confidence = Math.min(1, Math.max(0, raw.confidence));
  }

  return { fields, provenance, confidence, raw };
}

/** Heuristic extraction when AI provider is none — never invents numbers. */
export function extractFromTextHeuristic(params: {
  sourceUrl: string;
  sourceText: string;
  marketCity: string;
  marketState: string;
}): ExtractionResult {
  const text = params.sourceText.trim();
  if (!text) {
    return {
      fields: {
        ...EMPTY_FIELDS,
        city: params.marketCity,
        state: params.marketState,
      },
      provenance: {
        city: "inferred",
        state: "inferred",
      },
      confidence: 0.1,
    };
  }

  const firstLine = text.split(/\n|\./)[0]?.trim().slice(0, 120) || null;
  return {
    fields: {
      ...EMPTY_FIELDS,
      title: firstLine,
      businessName: firstLine,
      city: params.marketCity,
      state: params.marketState,
      description: text.slice(0, 2000),
    },
    provenance: {
      title: "unverified",
      businessName: "unverified",
      city: "inferred",
      state: "inferred",
      description: "stated",
    },
    confidence: 0.25,
  };
}

export async function extractBusinessFromSource(params: {
  sourceUrl: string;
  sourceText: string;
  marketCity: string;
  marketState: string;
  actorUserId?: string | null;
}): Promise<
  | { ok: true; result: ExtractionResult; mode: "ai" | "heuristic" }
  | { ok: false; message: string; result: ExtractionResult }
> {
  const providerKey = (process.env.AI_PROVIDER || "none").trim() || "none";
  if (providerKey === "none" || !params.sourceText.trim()) {
    const result = extractFromTextHeuristic(params);
    return { ok: true, result, mode: "heuristic" };
  }

  const structured = await aiCompleteStructured<{
    fields: Record<string, unknown>;
    provenance: Record<string, unknown>;
    confidence: number;
  }>(
    {
      module: "discovery",
      operation: "extract_business_ad",
      system: EXTRACTION_SYSTEM_PROMPT,
      prompt: buildExtractionUserPrompt(params),
      actorUserId: params.actorUserId ?? null,
      timeoutMs: 45_000,
    },
    EXTRACTION_SCHEMA,
  );

  if (!structured.ok) {
    const fallback = extractFromTextHeuristic(params);
    return {
      ok: false,
      message: structured.error.message,
      result: fallback,
    };
  }

  return {
    ok: true,
    result: normalizeExtractionPayload(structured.data as Record<string, unknown>),
    mode: "ai",
  };
}

export { EMPTY_FIELDS };
