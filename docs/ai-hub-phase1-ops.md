# Bizora AI Hub — Phase 1 ops notes

## Required deployment environment variables

Server-only (never `NEXT_PUBLIC_*`):

| Variable | Required | Notes |
|---|---|---|
| `AI_PROVIDER` | Yes | Default `none`. Do not enable a vendor until approved. |
| `AI_MONTHLY_BUDGET_USD` | Recommended | Monthly spend gate (default `50`). Includes open reservations. |
| `AI_BUDGET_RESERVE_USD` | Optional | Base per-request reservation (default `0.05`). |
| `AI_BUDGET_SAFETY_MARGIN_USD` | Optional | Added to each reservation (default `0.01`). |
| `AI_BUDGET_RESERVATION_TTL_MS` | Optional | Abandoned hold TTL (default `900000` = 15m). |
| `AI_CRON_SECRET` | Yes for cron | Bearer / `x-cron-secret` for `/api/cron/ai/*`. Empty → cron returns 503. |
| `AI_CRON_MAX_DURATION_MS` | Optional | Job lease max age without heartbeat (default `900000`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes for budget claim + cron history | Used server-side only for atomic budget claims and `ai_job_runs`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Existing. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Existing. |

Copy from `.env.example`. Never commit real secrets.

## Migration 023 (ops hardening)

**File:** `supabase/migrations/023_ai_hub_ops_hardening.sql`

**Depends on:** `022_ai_hub_foundation_and_image_limit.sql`

**Does:**

- Adds reservation lifecycle columns on `ai_usage_events` (`reservation_status`, `reserved_cost_usd`, `expires_at`, `finalized_at`)
- Replaces `ai_claim_budget_usage` (TTL + expire-before-sum); adds `ai_finalize_budget_usage`, `ai_release_budget_usage`
- Adds `heartbeat_at` on `ai_job_runs` + `ai_recover_stale_job_runs`

**Does not delete** usage or job history rows (released/expired/stale are status transitions).

### Rollback (023 only)

1. `drop function if exists public.ai_recover_stale_job_runs(integer);`
2. `drop function if exists public.ai_finalize_budget_usage(uuid, text, numeric, integer, integer, integer, jsonb);`
3. `drop function if exists public.ai_release_budget_usage(uuid, jsonb);`
4. Optionally drop added columns after restoring the prior `ai_claim_budget_usage` signature from 022.

## Migration 022

**File:** `supabase/migrations/022_ai_hub_foundation_and_image_limit.sql`

**Depends on:** prior Bizora migrations, especially:

- `005_business_image_storage.sql` (creates `enforce_business_image_count` + `business_images_count_guard` BEFORE INSERT trigger)
- profiles / `is_admin()` used by new RLS policies

**Does:**

- Replaces image-count function to max **5** + per-listing advisory lock
- Creates `ai_markets`, `ai_integrations`, `ai_activity_logs`, `ai_usage_events`, `ai_job_runs`
- Seeds Hyderabad market; seeds disabled `none` integration
- Admin-only RLS on new tables
- Adds `ai_claim_budget_usage` (service_role)

**Does not:**

- Mutate or delete `businesses` / published listings
- Delete existing `business_images` rows (grandfathered >5 remain)
- Weaken storage bucket policies

### Rollback plan (manual; do not run in prod without approval)

1. Restore image limit function to previous body (max 8) from `005_business_image_storage.sql`, or keep max 5 if that policy should remain.
2. `drop function if exists public.ai_claim_budget_usage(text, text, text, uuid, numeric, numeric, jsonb);`
3. Drop AI Hub tables in reverse dependency order if fully reverting Phase 1:
   - `drop table if exists public.ai_job_runs;`
   - `drop table if exists public.ai_usage_events;`
   - `drop table if exists public.ai_activity_logs;`
   - `drop table if exists public.ai_integrations;`
   - `drop table if exists public.ai_markets;`
4. Remove `vercel.json` cron entry and unset `AI_*` env vars.
5. Redeploy app without AI Hub routes if rolling back application code.

No automatic down-migration is applied by this repo.
