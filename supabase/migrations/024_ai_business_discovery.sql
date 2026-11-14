-- Bizora Phase 2: AI Business Discovery (additive)
-- Depends on: 022_ai_hub_foundation_and_image_limit.sql (+ 023 optional)
-- Does not drop/recreate existing application tables.
-- Does not publish listings or contact sellers.

-- ---------------------------------------------------------------------------
-- Source registry (capability flags; secrets stay in env)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_discovery_sources (
  source_key text primary key,
  display_name text not null,
  availability text not null default 'unavailable',
  is_enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_discovery_sources_availability_check check (
    availability in ('available', 'unavailable', 'disabled', 'needs_config')
  ),
  constraint ai_discovery_sources_config_object check (jsonb_typeof(config) = 'object')
);

comment on table public.ai_discovery_sources is
  'Discovery source adapters. Official API readiness only — no scraping credentials.';

insert into public.ai_discovery_sources (source_key, display_name, availability, is_enabled, notes)
values
  (
    'google_search',
    'Google Search',
    'needs_config',
    false,
    'Requires Google Custom Search JSON API (GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX).'
  ),
  (
    'instagram',
    'Instagram',
    'unavailable',
    false,
    'No authorized Meta Graph / oEmbed credentials. Manual URL + notes fallback only.'
  ),
  (
    'facebook_groups',
    'Facebook Groups',
    'unavailable',
    false,
    'Private groups are not scraped. No authorized Groups API access configured.'
  ),
  (
    'manual_url',
    'Manual URL submission',
    'available',
    true,
    'Admin-submitted public URLs with SSRF checks. Extraction from permitted text only.'
  )
on conflict (source_key) do nothing;

drop trigger if exists ai_discovery_sources_set_updated_at on public.ai_discovery_sources;
create trigger ai_discovery_sources_set_updated_at
  before update on public.ai_discovery_sources
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Discovery runs
-- ---------------------------------------------------------------------------
create table if not exists public.ai_discovery_runs (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references public.ai_markets (id),
  triggered_by uuid references public.profiles (id) on delete set null,
  trigger_type text not null,
  status text not null default 'queued',
  source_keys text[] not null default '{}',
  query text,
  candidates_found integer not null default 0,
  leads_created integer not null default 0,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ai_discovery_runs_trigger_type_check check (
    trigger_type in ('manual_search', 'manual_url', 'cron')
  ),
  constraint ai_discovery_runs_status_check check (
    status in ('queued', 'running', 'succeeded', 'failed', 'skipped')
  ),
  constraint ai_discovery_runs_counts_nonneg check (
    candidates_found >= 0 and leads_created >= 0
  ),
  constraint ai_discovery_runs_metadata_object check (jsonb_typeof(metadata) = 'object')
);

comment on table public.ai_discovery_runs is
  'Admin/cron discovery run history. Internal only.';

create index if not exists ai_discovery_runs_started_idx
  on public.ai_discovery_runs (started_at desc);

create index if not exists ai_discovery_runs_market_idx
  on public.ai_discovery_runs (market_id, started_at desc);

-- ---------------------------------------------------------------------------
-- Internal discovery leads (never auto-public)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_discovery_leads (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references public.ai_markets (id),
  run_id uuid references public.ai_discovery_runs (id) on delete set null,
  source_key text not null references public.ai_discovery_sources (source_key),
  source_url text not null,
  source_url_normalized text not null,
  source_platform text not null,
  discovered_at timestamptz not null default now(),
  status text not null default 'pending_review',
  seller_permission text not null default 'unknown',
  title text,
  business_name text,
  normalized_name text,
  locality_name text,
  city text,
  state text,
  category_guess text,
  asking_price numeric(14, 2),
  annual_revenue numeric(14, 2),
  annual_profit numeric(14, 2),
  description text,
  extracted jsonb not null default '{}'::jsonb,
  field_provenance jsonb not null default '{}'::jsonb,
  confidence numeric(4, 3),
  evidence jsonb not null default '{}'::jsonb,
  admin_notes text,
  manual_corrections jsonb not null default '{}'::jsonb,
  converted_business_id uuid references public.businesses (id) on delete set null,
  converted_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_discovery_leads_status_check check (
    status in (
      'pending_review',
      'approved_for_conversion',
      'rejected',
      'duplicate',
      'permission_required',
      'archived'
    )
  ),
  constraint ai_discovery_leads_seller_permission_check check (
    seller_permission in ('unknown', 'granted', 'denied', 'not_applicable')
  ),
  constraint ai_discovery_leads_confidence_range check (
    confidence is null or (confidence >= 0 and confidence <= 1)
  ),
  constraint ai_discovery_leads_extracted_object check (jsonb_typeof(extracted) = 'object'),
  constraint ai_discovery_leads_provenance_object check (jsonb_typeof(field_provenance) = 'object'),
  constraint ai_discovery_leads_evidence_object check (jsonb_typeof(evidence) = 'object'),
  constraint ai_discovery_leads_corrections_object check (jsonb_typeof(manual_corrections) = 'object')
);

comment on table public.ai_discovery_leads is
  'Internal AI discovery leads. Never publicly listed automatically.';
comment on column public.ai_discovery_leads.seller_permission is
  'Independent of discovery status. Public source content does not grant republish rights.';
comment on column public.ai_discovery_leads.field_provenance is
  'Per-field markers: stated | inferred | unverified | unknown.';

create index if not exists ai_discovery_leads_status_idx
  on public.ai_discovery_leads (status, discovered_at desc);

create index if not exists ai_discovery_leads_market_idx
  on public.ai_discovery_leads (market_id, discovered_at desc);

create index if not exists ai_discovery_leads_source_url_norm_idx
  on public.ai_discovery_leads (source_url_normalized);

create index if not exists ai_discovery_leads_normalized_name_idx
  on public.ai_discovery_leads (normalized_name)
  where normalized_name is not null;

create unique index if not exists ai_discovery_leads_active_source_url_uidx
  on public.ai_discovery_leads (source_url_normalized)
  where status not in ('rejected', 'archived');

drop trigger if exists ai_discovery_leads_set_updated_at on public.ai_discovery_leads;
create trigger ai_discovery_leads_set_updated_at
  before update on public.ai_discovery_leads
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Private lead contacts (mirror listing_seller_contacts approach)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_discovery_lead_contacts (
  lead_id uuid primary key references public.ai_discovery_leads (id) on delete cascade,
  contact_name text,
  mobile_e164 text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.ai_discovery_lead_contacts is
  'Private contact details for discovery leads. Admin-only; never public.';

drop trigger if exists ai_discovery_lead_contacts_set_updated_at
  on public.ai_discovery_lead_contacts;
create trigger ai_discovery_lead_contacts_set_updated_at
  before update on public.ai_discovery_lead_contacts
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Possible duplicate matches (suggestions only — never auto-merge)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_discovery_duplicate_matches (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.ai_discovery_leads (id) on delete cascade,
  match_kind text not null,
  matched_lead_id uuid references public.ai_discovery_leads (id) on delete cascade,
  matched_business_id uuid references public.businesses (id) on delete cascade,
  score numeric(5, 4) not null default 0,
  reasons jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint ai_discovery_dup_match_kind_check check (
    match_kind in ('discovery_lead', 'business', 'commercial_space')
  ),
  constraint ai_discovery_dup_score_range check (score >= 0 and score <= 1),
  constraint ai_discovery_dup_reasons_array check (jsonb_typeof(reasons) = 'array'),
  constraint ai_discovery_dup_target_present check (
    matched_lead_id is not null or matched_business_id is not null
  ),
  constraint ai_discovery_dup_not_self check (
    matched_lead_id is null or matched_lead_id <> lead_id
  )
);

create index if not exists ai_discovery_dup_lead_idx
  on public.ai_discovery_duplicate_matches (lead_id, score desc);

-- ---------------------------------------------------------------------------
-- RLS — admin only (internal workflow)
-- ---------------------------------------------------------------------------
alter table public.ai_discovery_sources enable row level security;
alter table public.ai_discovery_runs enable row level security;
alter table public.ai_discovery_leads enable row level security;
alter table public.ai_discovery_lead_contacts enable row level security;
alter table public.ai_discovery_duplicate_matches enable row level security;

drop policy if exists "Admins manage ai_discovery_sources" on public.ai_discovery_sources;
create policy "Admins manage ai_discovery_sources"
  on public.ai_discovery_sources
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_discovery_runs" on public.ai_discovery_runs;
create policy "Admins manage ai_discovery_runs"
  on public.ai_discovery_runs
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_discovery_leads" on public.ai_discovery_leads;
create policy "Admins manage ai_discovery_leads"
  on public.ai_discovery_leads
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_discovery_lead_contacts"
  on public.ai_discovery_lead_contacts;
create policy "Admins manage ai_discovery_lead_contacts"
  on public.ai_discovery_lead_contacts
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_discovery_duplicate_matches"
  on public.ai_discovery_duplicate_matches;
create policy "Admins manage ai_discovery_duplicate_matches"
  on public.ai_discovery_duplicate_matches
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
