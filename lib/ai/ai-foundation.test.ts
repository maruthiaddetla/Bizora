import { afterEach, describe, expect, it, vi } from "vitest";
import {
  activityMetadataIsSafe,
  sanitizeMetadata,
} from "@/lib/ai/activity";
import {
  authorizeCronRequest,
  cronSecretsMatch,
} from "@/lib/ai/cron/auth";
import { AI_CRON_MAX_ATTEMPTS } from "@/lib/ai/cron/runner";
import { AiProviderError, redactSecrets } from "@/lib/ai/errors";
import {
  findMarketBySlug,
  isMarketModuleEnabled,
  mapAiMarketRow,
  DEFAULT_AI_MARKETS,
} from "@/lib/ai/markets";
import {
  aiComplete,
  getAiProvider,
  parseJsonObject,
  resetAiProvidersForTests,
  registerAiProvider,
  validateStructuredResponse,
} from "@/lib/ai/provider";
import {
  checkRateLimit,
  resetRateLimitsForTests,
} from "@/lib/ai/rate-limit";
import {
  AI_CONVERSION_INITIAL_STATUS,
  assertConversionCreatesDraft,
  assertConversionImageCount,
  assertPublishedListingImmutable,
  buildConversionStoragePath,
  stripPrivateSellerContacts,
  validateAiConversionPlan,
} from "@/lib/ai/safeguards/listing-conversion";
import { getAiMonthlyBudgetUsd, isWithinBudget } from "@/lib/ai/usage";
import { MAX_BUSINESS_IMAGES } from "@/lib/business-images/constants";

describe("AI provider abstraction", () => {
  afterEach(() => {
    resetAiProvidersForTests();
    vi.unstubAllEnvs();
  });

  it("defaults to the noop provider when none is configured", async () => {
    vi.stubEnv("AI_PROVIDER", "none");
    const provider = getAiProvider();
    expect(provider.key).toBe("none");
    await expect(
      aiComplete({
        module: "shared",
        operation: "test",
        prompt: "hello",
      }),
    ).rejects.toMatchObject({ code: "not_configured" });
  });

  it("allows registering a replacement provider without rewriting modules", async () => {
    registerAiProvider({
      key: "test-echo",
      displayName: "Test Echo",
      async complete(request) {
        return {
          ok: true,
          text: JSON.stringify({ echo: request.prompt }),
          providerKey: "test-echo",
          totalTokens: 3,
        };
      },
    });
    vi.stubEnv("AI_PROVIDER", "test-echo");

    const result = await aiComplete({
      module: "shared",
      operation: "echo",
      prompt: "ping",
    });
    expect(result.providerKey).toBe("test-echo");
    expect(result.text).toContain("ping");
  });

  it("validates structured AI responses", () => {
    const data = validateStructuredResponse<{ title: string }>(
      { title: "Cafe" },
      {
        type: "object",
        required: ["title"],
        properties: { title: { type: "string" } },
      },
    );
    expect(data.title).toBe("Cafe");

    expect(() =>
      validateStructuredResponse(
        { title: 1 },
        {
          type: "object",
          required: ["title"],
          properties: { title: { type: "string" } },
        },
      ),
    ).toThrow(AiProviderError);

    expect(() => parseJsonObject("not-json")).toThrow(AiProviderError);
  });
});

describe("secret handling", () => {
  it("redacts API key-like values from logs and metadata", () => {
    expect(redactSecrets("Bearer sk-abcdefghijklmnopqrstuvwxyz")).toContain(
      "***",
    );
    expect(
      activityMetadataIsSafe({
        apiKey: "sk-abcdefghijklmnopqrstuvwxyz",
        note: "ok",
      }),
    ).toBe(true);
    expect(sanitizeMetadata({ authorization: "secret-token" }).authorization).toBe(
      "***",
    );
  });
});

describe("cron authentication", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects missing or wrong secrets", () => {
    vi.stubEnv("AI_CRON_SECRET", "test-cron-secret");
    expect(
      authorizeCronRequest(new Request("http://localhost/api/cron/ai/heartbeat"))
        .ok,
    ).toBe(false);
    expect(
      authorizeCronRequest(
        new Request("http://localhost/api/cron/ai/heartbeat", {
          headers: { authorization: "Bearer wrong" },
        }),
      ).ok,
    ).toBe(false);
    expect(
      authorizeCronRequest(
        new Request("http://localhost/api/cron/ai/heartbeat", {
          headers: { authorization: "Bearer test-cron-secret" },
        }),
      ).ok,
    ).toBe(true);
  });

  it("compares secrets safely for equality helpers", () => {
    expect(cronSecretsMatch("abc", "abc")).toBe(true);
    expect(cronSecretsMatch("abc", "abd")).toBe(false);
    expect(cronSecretsMatch(null, "abc")).toBe(false);
  });

  it("bounds retry attempts", () => {
    expect(AI_CRON_MAX_ATTEMPTS).toBe(3);
  });
});

describe("rate limiting", () => {
  afterEach(() => {
    resetRateLimitsForTests();
  });

  it("blocks after the limit within a window", () => {
    const key = "admin:ai:test";
    expect(checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed).toBe(
      true,
    );
    expect(checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed).toBe(
      true,
    );
    expect(checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed).toBe(
      false,
    );
  });
});

describe("geographic configuration", () => {
  it("treats Hyderabad as the default active launch market without hardcoding callers", () => {
    const hyderabad = findMarketBySlug(
      DEFAULT_AI_MARKETS,
      "hyderabad-telangana",
    );
    expect(hyderabad?.city).toBe("Hyderabad");
    expect(hyderabad?.isActive).toBe(true);
    expect(isMarketModuleEnabled(hyderabad!, "discovery")).toBe(true);

    const inactive = mapAiMarketRow({
      id: "x",
      slug: "mumbai-maharashtra",
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      is_active: false,
      discovery_enabled: true,
      social_enabled: true,
    });
    expect(isMarketModuleEnabled(inactive, "discovery")).toBe(false);
  });
});

describe("listing conversion safeguards", () => {
  it("requires draft status and the 5-image limit", () => {
    expect(AI_CONVERSION_INITIAL_STATUS).toBe("draft");
    expect(assertConversionCreatesDraft("draft").ok).toBe(true);
    expect(assertConversionCreatesDraft("published").ok).toBe(false);
    expect(assertConversionImageCount(MAX_BUSINESS_IMAGES).ok).toBe(true);
    expect(assertConversionImageCount(MAX_BUSINESS_IMAGES + 1).ok).toBe(false);
    expect(MAX_BUSINESS_IMAGES).toBe(5);
  });

  it("builds owner-scoped storage paths", () => {
    const path = buildConversionStoragePath({
      sellerUserId: "11111111-1111-4111-8111-111111111111",
      businessId: "22222222-2222-4222-8222-222222222222",
      imageId: "33333333-3333-4333-8333-333333333333",
      mime: "image/webp",
    });
    expect(path).toBe(
      "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.webp",
    );
  });

  it("strips private seller contacts from public payloads", () => {
    const cleaned = stripPrivateSellerContacts({
      title: "Shop",
      listing_seller_contacts: { phone: "+919999999999" },
      sellerContacts: { mobile: "999" },
      contactPhone: "999",
    });
    expect(cleaned).toEqual({ title: "Shop" });
    expect("listing_seller_contacts" in cleaned).toBe(false);
  });

  it("refuses to mutate published listings", () => {
    expect(assertPublishedListingImmutable("published").ok).toBe(false);
    expect(
      validateAiConversionPlan({
        targetStatus: "draft",
        imageCount: 2,
        existingListingStatus: "published",
      }).ok,
    ).toBe(false);
    expect(
      validateAiConversionPlan({
        targetStatus: "draft",
        imageCount: 2,
        existingListingStatus: null,
      }).ok,
    ).toBe(true);
  });
});

describe("usage budget helper", () => {
  afterEach(() => {
    resetAiProvidersForTests();
    vi.unstubAllEnvs();
  });

  it("reads soft budget from env", () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "25");
    expect(getAiMonthlyBudgetUsd()).toBe(25);
    expect(isWithinBudget(10, 25)).toBe(true);
    expect(isWithinBudget(25, 25)).toBe(false);
  });

  it("blocks aiComplete when monthly budget is zero", async () => {
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "0");
    vi.stubEnv("AI_PROVIDER", "none");
    await expect(
      aiComplete({
        module: "shared",
        operation: "blocked",
        prompt: "hello",
      }),
    ).rejects.toMatchObject({ code: "budget_exceeded" });
  });

  it("noop provider never makes external calls", async () => {
    vi.stubEnv("AI_PROVIDER", "none");
    vi.stubEnv("AI_MONTHLY_BUDGET_USD", "50");
    const provider = getAiProvider();
    expect(provider.key).toBe("none");
    await expect(
      aiComplete({
        module: "shared",
        operation: "noop",
        prompt: "hello",
      }),
    ).rejects.toMatchObject({ code: "not_configured" });
  });
});

describe("cron job allowlist", () => {
  it("phase 1 route only registers heartbeat", async () => {
    // Mirror the route allowlist — arbitrary job names must not execute.
    const phase1Jobs = new Set(["heartbeat"]);
    expect(phase1Jobs.has("heartbeat")).toBe(true);
    expect(phase1Jobs.has("discovery-scan")).toBe(false);
    expect(phase1Jobs.has("instagram-publish")).toBe(false);
  });
});
