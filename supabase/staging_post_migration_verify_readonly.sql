-- READ-ONLY staging post-migration verification. No writes.

select
  to_regclass('public.businesses') is not null as has_businesses,
  to_regclass('public.business_images') is not null as has_business_images,
  to_regclass('public.profiles') is not null as has_profiles,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'businesses' and column_name = 'listing_type'
  ) as has_listing_type_column,
  to_regclass('public.commercial_spaces') is not null as has_commercial_spaces_table,
  to_regclass('public.listing_seller_contacts') is not null as has_listing_seller_contacts,
  to_regclass('public.ai_markets') is not null as has_ai_markets,
  to_regclass('public.ai_integrations') is not null as has_ai_integrations,
  to_regclass('public.ai_activity_logs') is not null as has_ai_activity_logs,
  to_regclass('public.ai_usage_events') is not null as has_ai_usage_events,
  to_regclass('public.ai_job_runs') is not null as has_ai_job_runs,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'businesses' and column_name = 'supersedes_id'
  ) as has_supersedes_id,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_admin'
  ) as has_is_admin,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'enforce_business_image_count'
  ) as has_image_count_fn,
  exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'business_images'
      and t.tgname = 'business_images_count_guard'
      and not t.tgisinternal
  ) as has_image_count_trigger,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ai_claim_budget_usage'
  ) as has_ai_claim,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ai_finalize_budget_usage'
  ) as has_ai_finalize,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ai_release_budget_usage'
  ) as has_ai_release,
  exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'ai_recover_stale_job_runs'
  ) as has_ai_stale_recover;

select id, name, public, file_size_limit
from storage.buckets
where id in ('business-images', 'profile-avatars')
order by id;

select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'businesses', 'business_images', 'profiles',
    'ai_markets', 'ai_integrations', 'ai_activity_logs',
    'ai_usage_events', 'ai_job_runs', 'listing_seller_contacts'
  )
order by 1;

select pg_get_functiondef(p.oid) as enforce_business_image_count_def
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'enforce_business_image_count';

select slug, city, state, country, is_active, discovery_enabled, social_enabled
from public.ai_markets
where slug = 'hyderabad-telangana';

select tgname, pg_get_triggerdef(t.oid) as definition
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'business_images'
  and t.tgname = 'business_images_count_guard'
  and not t.tgisinternal;
