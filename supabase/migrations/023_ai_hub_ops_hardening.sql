-- Bizora Phase 1 ops hardening: budget reservation lifecycle + cron execution leases.
-- Additive. Does not mutate listings or delete historical usage/job rows.

-- ---------------------------------------------------------------------------
-- A. Budget reservation columns + reconciliation RPCs
-- ---------------------------------------------------------------------------
alter table public.ai_usage_events
  add column if not exists reservation_status text not null default 'final',
  add column if not exists reserved_cost_usd numeric(12, 6),
  add column if not exists expires_at timestamptz,
  add column if not exists finalized_at timestamptz;

alter table public.ai_usage_events
  drop constraint if exists ai_usage_events_reservation_status_check;

alter table public.ai_usage_events
  add constraint ai_usage_events_reservation_status_check
  check (reservation_status in ('reserved', 'final', 'released', 'expired'));

comment on column public.ai_usage_events.reservation_status is
  'reserved counts toward budget; final is settled; released/expired no longer commit spend (row retained).';

create index if not exists ai_usage_events_reserved_open_idx
  on public.ai_usage_events (expires_at)
  where reservation_status = 'reserved';

-- Atomic claim: outstanding reserved + final committed spend count toward budget.
create or replace function public.ai_claim_budget_usage(
  p_module text,
  p_provider_key text,
  p_operation text,
  p_actor_user_id uuid,
  p_estimated_cost_usd numeric,
  p_budget_usd numeric,
  p_metadata jsonb default '{}'::jsonb,
  p_ttl_seconds integer default 900
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  spent numeric;
  new_id uuid;
  ttl integer;
begin
  if p_budget_usd is null or p_budget_usd < 0 then
    raise exception 'invalid_budget';
  end if;
  if p_estimated_cost_usd is null or p_estimated_cost_usd < 0 then
    raise exception 'invalid_estimate';
  end if;

  ttl := greatest(coalesce(p_ttl_seconds, 900), 60);

  perform pg_advisory_xact_lock(hashtext('bizora_ai_budget'));

  -- Expire abandoned reservations before measuring spend.
  update public.ai_usage_events
  set
    reservation_status = 'expired',
    estimated_cost_usd = 0,
    finalized_at = timezone('utc', now()),
    metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('expired', true)
  where reservation_status = 'reserved'
    and expires_at is not null
    and expires_at < timezone('utc', now());

  select coalesce(sum(estimated_cost_usd), 0) into spent
  from public.ai_usage_events
  where created_at >= date_trunc('month', timezone('utc', now()))
    and reservation_status in ('reserved', 'final');

  if spent + p_estimated_cost_usd > p_budget_usd then
    raise exception 'budget_exceeded';
  end if;

  insert into public.ai_usage_events (
    module,
    provider_key,
    operation,
    actor_user_id,
    estimated_cost_usd,
    reserved_cost_usd,
    reservation_status,
    expires_at,
    metadata
  )
  values (
    p_module,
    p_provider_key,
    p_operation,
    p_actor_user_id,
    p_estimated_cost_usd,
    p_estimated_cost_usd,
    'reserved',
    timezone('utc', now()) + make_interval(secs => ttl),
    coalesce(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'hold', true,
      'reserved_usd', p_estimated_cost_usd
    )
  )
  returning id into new_id;

  return new_id;
end;
$$;

-- Idempotent finalize: reserved -> final. Already-final is a no-op success.
create or replace function public.ai_finalize_budget_usage(
  p_usage_id uuid,
  p_provider_key text,
  p_estimated_cost_usd numeric,
  p_prompt_tokens integer default null,
  p_completion_tokens integer default null,
  p_total_tokens integer default null,
  p_metadata jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  row_status text;
  reserved numeric;
  committed numeric;
begin
  perform pg_advisory_xact_lock(hashtext('bizora_ai_budget'));

  select reservation_status, coalesce(reserved_cost_usd, estimated_cost_usd, 0)
  into row_status, reserved
  from public.ai_usage_events
  where id = p_usage_id
  for update;

  if row_status is null then
    raise exception 'reservation_not_found';
  end if;

  if row_status = 'final' then
    return 'idempotent';
  end if;

  if row_status in ('released', 'expired') then
    raise exception 'reservation_terminal';
  end if;

  committed := greatest(coalesce(p_estimated_cost_usd, reserved), 0);

  update public.ai_usage_events
  set
    reservation_status = 'final',
    provider_key = coalesce(p_provider_key, provider_key),
    prompt_tokens = p_prompt_tokens,
    completion_tokens = p_completion_tokens,
    total_tokens = p_total_tokens,
    estimated_cost_usd = committed,
    finalized_at = timezone('utc', now()),
    metadata = coalesce(metadata, '{}'::jsonb)
      || coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object('hold', false)
  where id = p_usage_id;

  return 'finalized';
end;
$$;

-- Release unused reservation (no provider cost). Retains the row.
create or replace function public.ai_release_budget_usage(
  p_usage_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  row_status text;
begin
  perform pg_advisory_xact_lock(hashtext('bizora_ai_budget'));

  select reservation_status into row_status
  from public.ai_usage_events
  where id = p_usage_id
  for update;

  if row_status is null then
    raise exception 'reservation_not_found';
  end if;

  if row_status in ('released', 'expired') then
    return 'idempotent';
  end if;

  if row_status = 'final' then
    raise exception 'reservation_terminal';
  end if;

  update public.ai_usage_events
  set
    reservation_status = 'released',
    estimated_cost_usd = 0,
    finalized_at = timezone('utc', now()),
    metadata = coalesce(metadata, '{}'::jsonb)
      || coalesce(p_metadata, '{}'::jsonb)
      || jsonb_build_object('hold', false, 'released', true)
  where id = p_usage_id;

  return 'released';
end;
$$;

revoke all on function public.ai_claim_budget_usage(
  text, text, text, uuid, numeric, numeric, jsonb, integer
) from public;
grant execute on function public.ai_claim_budget_usage(
  text, text, text, uuid, numeric, numeric, jsonb, integer
) to service_role;

-- Keep prior 7-arg signature working by replacing it to call through with default TTL.
drop function if exists public.ai_claim_budget_usage(
  text, text, text, uuid, numeric, numeric, jsonb
);

revoke all on function public.ai_finalize_budget_usage(
  uuid, text, numeric, integer, integer, integer, jsonb
) from public;
grant execute on function public.ai_finalize_budget_usage(
  uuid, text, numeric, integer, integer, integer, jsonb
) to service_role;

revoke all on function public.ai_release_budget_usage(uuid, jsonb) from public;
grant execute on function public.ai_release_budget_usage(uuid, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- B. Cron execution lease (heartbeat + stale recovery)
-- ---------------------------------------------------------------------------
alter table public.ai_job_runs
  add column if not exists heartbeat_at timestamptz not null default now();

comment on column public.ai_job_runs.heartbeat_at is
  'Last lease heartbeat. Running jobs with heartbeat older than AI_CRON_MAX_DURATION_MS are recoverable.';

create index if not exists ai_job_runs_running_heartbeat_idx
  on public.ai_job_runs (heartbeat_at)
  where status = 'running';

create or replace function public.ai_recover_stale_job_runs(
  p_max_age_seconds integer default 900
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  cutoff timestamptz;
  recovered integer;
begin
  if p_max_age_seconds is null or p_max_age_seconds < 60 then
    raise exception 'invalid_max_age';
  end if;

  cutoff := timezone('utc', now()) - make_interval(secs => p_max_age_seconds);

  with updated as (
    update public.ai_job_runs
    set
      status = 'failed',
      finished_at = timezone('utc', now()),
      error_message = 'stale_lease_expired',
      metadata = coalesce(metadata, '{}'::jsonb)
        || jsonb_build_object('stale_recovered', true, 'cutoff', cutoff)
    where status = 'running'
      and heartbeat_at < cutoff
    returning id
  )
  select count(*)::integer into recovered from updated;

  return coalesce(recovered, 0);
end;
$$;

comment on function public.ai_recover_stale_job_runs(integer) is
  'Marks running jobs failed only when heartbeat_at is strictly older than the lease cutoff.';

revoke all on function public.ai_recover_stale_job_runs(integer) from public;
grant execute on function public.ai_recover_stale_job_runs(integer) to service_role;
