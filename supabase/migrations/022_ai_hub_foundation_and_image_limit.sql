-- Bizora Phase 1: AI Hub shared foundation + new-upload image limit (5)
-- Additive only. Does not delete existing images or mutate listing data.

-- ---------------------------------------------------------------------------
-- New uploads: max 5 images per business (existing >5 rows remain readable)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_business_image_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  image_count integer;
begin
  -- Serialize concurrent inserts for the same listing (BEFORE INSERT race).
  perform pg_advisory_xact_lock(
    hashtextextended(new.business_id::text, 0)
  );

  select count(*)::integer into image_count
  from public.business_images
  where business_id = new.business_id;

  -- Count is rows already present; block when at/above the new-upload limit.
  -- Existing listings with >5 images are never deleted by this trigger.
  if tg_op = 'INSERT' and image_count >= 5 then
    raise exception 'maximum of 5 images per business';
  end if;

  return new;
end;
$$;

comment on function public.enforce_business_image_count() is
  'BEFORE INSERT: advisory-locks per business_id, then blocks new uploads once a listing has 5 images. Existing >5 rows remain readable and editable (delete/reorder/cover) without deletion by this function.';

-- ---------------------------------------------------------------------------
-- Geographic markets (Hyderabad active for initial launch)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_markets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  city text not null,
  state text not null,
  country text not null default 'India',
  is_active boolean not null default false,
  discovery_enabled boolean not null default false,
  social_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.ai_markets is
  'Administrator-controlled geographic markets for AI Hub modules.';

create index if not exists ai_markets_active_idx
  on public.ai_markets (is_active);

insert into public.ai_markets (
  slug, city, state, country, is_active, discovery_enabled, social_enabled
)
values (
  'hyderabad-telangana',
  'Hyderabad',
  'Telangana',
  'India',
  true,
  true,
  true
)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- AI integration configuration (no raw API secrets — those stay in env)
-- ---------------------------------------------------------------------------
create table if not exists public.ai_integrations (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null unique,
  display_name text not null,
  is_enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_integrations_config_object check (jsonb_typeof(config) = 'object')
);

comment on table public.ai_integrations is
  'Non-secret AI provider configuration. API keys remain in server env vars.';

insert into public.ai_integrations (provider_key, display_name, is_enabled, config)
values
  ('none', 'No provider (disabled)', false, '{"note":"Configure a provider via env before enabling."}'::jsonb)
on conflict (provider_key) do nothing;

-- ---------------------------------------------------------------------------
-- Activity / audit logs
-- ---------------------------------------------------------------------------
create table if not exists public.ai_activity_logs (
  id uuid primary key default gen_random_uuid(),
  module text not null,
  action text not null,
  actor_user_id uuid references public.profiles (id) on delete set null,
  entity_type text,
  entity_id text,
  status text not null default 'ok',
  message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint ai_activity_logs_module_check check (
    module in ('shared', 'discovery', 'social', 'cron', 'settings')
  ),
  constraint ai_activity_logs_status_check check (
    status in ('ok', 'error', 'denied', 'skipped')
  ),
  constraint ai_activity_logs_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists ai_activity_logs_created_idx
  on public.ai_activity_logs (created_at desc);

create index if not exists ai_activity_logs_module_idx
  on public.ai_activity_logs (module, created_at desc);

-- ---------------------------------------------------------------------------
-- Usage / cost tracking
-- ---------------------------------------------------------------------------
create table if not exists public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  module text not null,
  provider_key text not null,
  operation text not null,
  actor_user_id uuid references public.profiles (id) on delete set null,
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  estimated_cost_usd numeric(12, 6),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint ai_usage_events_module_check check (
    module in ('shared', 'discovery', 'social', 'cron', 'settings')
  ),
  constraint ai_usage_events_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists ai_usage_events_created_idx
  on public.ai_usage_events (created_at desc);

-- ---------------------------------------------------------------------------
-- Cron / scheduled job execution history + concurrency lock
-- ---------------------------------------------------------------------------
create table if not exists public.ai_job_runs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null,
  status text not null,
  attempt integer not null default 1,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  constraint ai_job_runs_status_check check (
    status in ('running', 'succeeded', 'failed', 'skipped')
  ),
  constraint ai_job_runs_attempt_positive check (attempt >= 1),
  constraint ai_job_runs_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists ai_job_runs_job_started_idx
  on public.ai_job_runs (job_name, started_at desc);

-- At most one running execution per job name
create unique index if not exists ai_job_runs_one_running_per_job
  on public.ai_job_runs (job_name)
  where status = 'running';

-- ---------------------------------------------------------------------------
-- RLS: admin-only for all AI Hub tables
-- ---------------------------------------------------------------------------
alter table public.ai_markets enable row level security;
alter table public.ai_integrations enable row level security;
alter table public.ai_activity_logs enable row level security;
alter table public.ai_usage_events enable row level security;
alter table public.ai_job_runs enable row level security;

drop policy if exists "Admins manage ai_markets" on public.ai_markets;
create policy "Admins manage ai_markets"
  on public.ai_markets
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_integrations" on public.ai_integrations;
create policy "Admins manage ai_integrations"
  on public.ai_integrations
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_activity_logs" on public.ai_activity_logs;
create policy "Admins manage ai_activity_logs"
  on public.ai_activity_logs
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_usage_events" on public.ai_usage_events;
create policy "Admins manage ai_usage_events"
  on public.ai_usage_events
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins manage ai_job_runs" on public.ai_job_runs;
create policy "Admins manage ai_job_runs"
  on public.ai_job_runs
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Atomic monthly budget claim (serialize concurrent AI spend)
-- Server/service-role only — never expose to anon.
-- ---------------------------------------------------------------------------
create or replace function public.ai_claim_budget_usage(
  p_module text,
  p_provider_key text,
  p_operation text,
  p_actor_user_id uuid,
  p_estimated_cost_usd numeric,
  p_budget_usd numeric,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  spent numeric;
  new_id uuid;
begin
  if p_budget_usd is null or p_budget_usd < 0 then
    raise exception 'invalid_budget';
  end if;
  if p_estimated_cost_usd is null or p_estimated_cost_usd < 0 then
    raise exception 'invalid_estimate';
  end if;

  perform pg_advisory_xact_lock(hashtext('bizora_ai_budget'));

  select coalesce(sum(estimated_cost_usd), 0) into spent
  from public.ai_usage_events
  where created_at >= date_trunc('month', timezone('utc', now()));

  if spent + p_estimated_cost_usd > p_budget_usd then
    raise exception 'budget_exceeded';
  end if;

  insert into public.ai_usage_events (
    module,
    provider_key,
    operation,
    actor_user_id,
    estimated_cost_usd,
    metadata
  )
  values (
    p_module,
    p_provider_key,
    p_operation,
    p_actor_user_id,
    p_estimated_cost_usd,
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into new_id;

  return new_id;
end;
$$;

comment on function public.ai_claim_budget_usage is
  'Atomically reserves estimated AI spend against the monthly budget under an advisory lock.';

revoke all on function public.ai_claim_budget_usage(
  text, text, text, uuid, numeric, numeric, jsonb
) from public;
grant execute on function public.ai_claim_budget_usage(
  text, text, text, uuid, numeric, numeric, jsonb
) to service_role;
