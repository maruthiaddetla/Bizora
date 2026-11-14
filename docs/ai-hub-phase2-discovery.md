# Bizora AI Hub — Phase 2 Business Discovery

## Scope

Internal AI Business Discovery for the active **Hyderabad** market.

- Leads are never public listings automatically
- Conversion creates **draft** businesses only
- Seller permission is tracked separately from lead status
- Default `AI_PROVIDER=none` remains until separately authorized

## Migration

**File:** `supabase/migrations/024_ai_business_discovery.sql`  
**Verify (read-only):** `supabase/staging_phase2_discovery_verify_readonly.sql`

**Do not apply automatically.** Apply to staging only after approval.

### Tables

- `ai_discovery_sources`
- `ai_discovery_runs`
- `ai_discovery_leads`
- `ai_discovery_lead_contacts` (private, admin-only)
- `ai_discovery_duplicate_matches` (suggestions only)

## Source adapters

| Source | Status | Notes |
|---|---|---|
| Google Search | `needs_config` until env set | Official Custom Search JSON API (`GOOGLE_CSE_API_KEY`, `GOOGLE_CSE_CX`) |
| Instagram | `unavailable` | No scraping; no Graph fetch without approval |
| Facebook Groups | `unavailable` | Private groups never scraped |
| Manual URL | `available` | SSRF checks; notes-based extraction fallback |

## Staging verification steps (after migration approval)

1. Apply `024_ai_business_discovery.sql` to staging project only.
2. Run `staging_phase2_discovery_verify_readonly.sql` in SQL Editor.
3. Confirm Hyderabad market is active with `discovery_enabled`.
4. Sign in as admin → `/admin/ai/discovery`.
5. Submit a public manual URL + notes; confirm lead appears.
6. Confirm private contacts are not exposed on public listing routes.
7. Approve for conversion → create draft → confirm status remains `draft`.
8. Keep `AI_PROVIDER=none` unless a provider is separately approved.

## Outstanding integrations

- Google CSE credentials (optional)
- Meta Instagram Graph authorization (optional, not invented)
- Facebook Groups API authorization (not available / not used)
- Real AI provider beyond `none` (separate approval)
