-- Bizora-staging READ-ONLY inventory
-- Project: https://doloaqhdplyrndyebwvu.supabase.co
-- Run in: Supabase Dashboard → Bizora-staging → SQL Editor
-- Do NOT run against production.
--
-- Rules:
-- - Read-only: no CREATE / ALTER / DROP / INSERT / UPDATE / DELETE
-- - Does not create schemas, tables, functions, or extensions
-- - Missing or unexpected optional objects are reported; later sections still run
-- - Optional relations are never referenced in static SQL (dynamic SQL only after existence checks)

-- =============================================================================
-- 1) Extensions
-- =============================================================================
select extname, extversion
from pg_extension
order by 1;

-- =============================================================================
-- 2a) Migration history status (safe — catalog only)
-- =============================================================================
select
  exists(
    select 1
    from information_schema.schemata
    where schema_name = 'supabase_migrations'
  ) as has_supabase_migrations_schema,
  (to_regclass('supabase_migrations.schema_migrations') is not null)
    as has_schema_migrations_table,
  case
    when not exists(
      select 1
      from information_schema.schemata
      where schema_name = 'supabase_migrations'
    ) then 'migration history is not initialised (schema supabase_migrations missing)'
    when to_regclass('supabase_migrations.schema_migrations') is null
      then 'migration history is not initialised (table schema_migrations missing)'
    else 'migration history table is present — see 2b/Notices for columns and rows'
  end as migration_history_status;

-- =============================================================================
-- 2b) Migration history columns + rows
--     - Lists actual columns via information_schema.columns
--     - Dynamically SELECTs only columns that exist
--     - Unexpected structure is reported via NOTICE; does not abort
-- =============================================================================
select
  column_name,
  data_type,
  is_nullable,
  ordinal_position
from information_schema.columns
where table_schema = 'supabase_migrations'
  and table_name = 'schema_migrations'
order by ordinal_position;

do $inventory$
declare
  col_names text[];
  col_list text;
  sql_text text;
  rec record;
  row_count integer := 0;
  has_version boolean := false;
begin
  if not exists(
    select 1
    from information_schema.schemata
    where schema_name = 'supabase_migrations'
  ) then
    raise notice
      'migration history is not initialised: schema supabase_migrations does not exist';
    return;
  end if;

  if to_regclass('supabase_migrations.schema_migrations') is null then
    raise notice
      'migration history is not initialised: table supabase_migrations.schema_migrations does not exist';
    return;
  end if;

  select coalesce(array_agg(column_name::text order by ordinal_position), array[]::text[])
  into col_names
  from information_schema.columns
  where table_schema = 'supabase_migrations'
    and table_name = 'schema_migrations';

  if col_names is null or cardinality(col_names) = 0 then
    raise notice
      'migration history table exists but has no columns visible in information_schema (unexpected structure).';
    return;
  end if;

  raise notice 'migration history available columns: %', array_to_string(col_names, ', ');

  -- Prefer a stable key column for ordering when present; otherwise unordered select *.
  has_version := 'version' = any (col_names);

  select string_agg(format('%I::text as %I', c, c), ', ' order by ord)
  into col_list
  from unnest(col_names) with ordinality as t(c, ord);

  if col_list is null or length(col_list) = 0 then
    raise notice
      'migration history table structure is unexpected: could not build a column list.';
    return;
  end if;

  begin
    if has_version then
      sql_text := format(
        'select %s from supabase_migrations.schema_migrations order by version',
        col_list
      );
    else
      raise notice
        'migration history table has unexpected structure: no version column; selecting available columns without ORDER BY.';
      sql_text := format(
        'select %s from supabase_migrations.schema_migrations',
        col_list
      );
    end if;

    raise notice 'migration history rows (dynamic columns):';
    for rec in execute sql_text
    loop
      row_count := row_count + 1;
      raise notice 'row %: %', row_count, rec;
    end loop;

    if row_count = 0 then
      raise notice 'migration history table exists but contains no rows (No migrations).';
    else
      raise notice 'migration history row count: %', row_count;
    end if;
  exception
    when others then
      raise notice
        'migration history query failed without aborting inventory: % (SQLSTATE %)',
        sqlerrm,
        sqlstate;
  end;
end;
$inventory$;

-- =============================================================================
-- 3) Public + storage base tables
-- =============================================================================
select table_schema, table_name
from information_schema.tables
where table_schema in ('public', 'storage')
  and table_type = 'BASE TABLE'
order by 1, 2;

-- =============================================================================
-- 4) Functions required by / related to 022–023
-- =============================================================================
select n.nspname as schema, p.proname as function_name
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'is_admin',
    'set_updated_at',
    'enforce_business_image_count',
    'ai_claim_budget_usage',
    'ai_finalize_budget_usage',
    'ai_release_budget_usage',
    'ai_recover_stale_job_runs'
  )
order by 2;

-- =============================================================================
-- 5) business_images triggers (empty result if table/triggers absent)
-- =============================================================================
select c.relname as table_name,
       t.tgname as trigger_name,
       pg_get_triggerdef(t.oid) as definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'business_images'
  and not t.tgisinternal
order by 2;

-- =============================================================================
-- 6) RLS flags on critical tables (only rows for tables that exist)
-- =============================================================================
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'businesses',
    'business_images',
    'profiles',
    'ai_markets',
    'ai_integrations',
    'ai_activity_logs',
    'ai_usage_events',
    'ai_job_runs'
  )
order by 1;

-- =============================================================================
-- 7) Storage buckets (optional — no static FROM storage.buckets)
-- =============================================================================
select
  exists(
    select 1
    from information_schema.schemata
    where schema_name = 'storage'
  ) as has_storage_schema,
  (to_regclass('storage.buckets') is not null) as has_storage_buckets,
  case
    when not exists(
      select 1
      from information_schema.schemata
      where schema_name = 'storage'
    ) then 'storage schema missing — bucket inventory skipped'
    when to_regclass('storage.buckets') is null
      then 'storage.buckets not found — bucket inventory skipped'
    else 'storage.buckets present — see Notices for discovered columns and rows'
  end as storage_buckets_status;

-- Report actual storage.buckets columns when the table exists (empty grid otherwise).
select
  column_name,
  data_type,
  is_nullable,
  ordinal_position
from information_schema.columns
where table_schema = 'storage'
  and table_name = 'buckets'
order by ordinal_position;

do $inventory$
declare
  col_names text[];
  col_list text;
  sql_text text;
  rec record;
  row_count integer := 0;
  has_name boolean := false;
begin
  if not exists(
    select 1
    from information_schema.schemata
    where schema_name = 'storage'
  ) then
    raise notice 'storage schema does not exist — skipping bucket inventory.';
    return;
  end if;

  if to_regclass('storage.buckets') is null then
    raise notice 'storage.buckets not found — skipping bucket inventory.';
    return;
  end if;

  select coalesce(array_agg(column_name::text order by ordinal_position), array[]::text[])
  into col_names
  from information_schema.columns
  where table_schema = 'storage'
    and table_name = 'buckets';

  if col_names is null or cardinality(col_names) = 0 then
    raise notice
      'storage.buckets exists but has no columns visible in information_schema (unexpected structure).';
    return;
  end if;

  raise notice 'storage.buckets available columns: %', array_to_string(col_names, ', ');

  select string_agg(format('%I::text as %I', c, c), ', ' order by ord)
  into col_list
  from unnest(col_names) with ordinality as t(c, ord);

  if col_list is null or length(col_list) = 0 then
    raise notice
      'storage.buckets structure is unexpected: could not build a column list.';
    return;
  end if;

  has_name := 'name' = any (col_names);

  begin
    if has_name then
      sql_text := format('select %s from storage.buckets order by name', col_list);
    else
      raise notice
        'storage.buckets has unexpected structure: no name column; selecting available columns without ORDER BY.';
      sql_text := format('select %s from storage.buckets', col_list);
    end if;

    raise notice 'storage bucket rows (dynamic columns):';
    for rec in execute sql_text
    loop
      row_count := row_count + 1;
      raise notice 'bucket row %: %', row_count, rec;
    end loop;

    if row_count = 0 then
      raise notice 'storage.buckets exists but contains no rows.';
    else
      raise notice 'storage.buckets row count: %', row_count;
    end if;
  exception
    when others then
      raise notice
        'storage.buckets query failed without aborting inventory: % (SQLSTATE %)',
        sqlerrm,
        sqlstate;
  end;
end;
$inventory$;

-- =============================================================================
-- 8) Quick existence checks for 022/023 hard deps (+ migration history flags)
-- =============================================================================
select
  to_regclass('public.business_images') is not null as has_business_images,
  to_regclass('public.profiles') is not null as has_profiles,
  to_regclass('public.ai_usage_events') is not null as has_ai_usage_events,
  to_regclass('public.ai_job_runs') is not null as has_ai_job_runs,
  exists(
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_admin'
  ) as has_is_admin,
  exists(
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'business_images'
      and t.tgname = 'business_images_count_guard'
  ) as has_image_count_trigger,
  exists(
    select 1
    from information_schema.schemata
    where schema_name = 'supabase_migrations'
  ) as has_supabase_migrations_schema,
  (to_regclass('supabase_migrations.schema_migrations') is not null)
    as has_schema_migrations_table,
  exists(
    select 1
    from information_schema.schemata
    where schema_name = 'storage'
  ) as has_storage_schema,
  (to_regclass('storage.buckets') is not null) as has_storage_buckets;
