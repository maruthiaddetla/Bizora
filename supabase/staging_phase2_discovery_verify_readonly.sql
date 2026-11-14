-- READ-ONLY Phase 2 discovery verification for Bizora-staging.
-- Project: https://doloaqhdplyrndyebwvu.supabase.co
-- Do NOT run against production. No writes.

select
  to_regclass('public.ai_discovery_sources') is not null as has_sources,
  to_regclass('public.ai_discovery_runs') is not null as has_runs,
  to_regclass('public.ai_discovery_leads') is not null as has_leads,
  to_regclass('public.ai_discovery_lead_contacts') is not null as has_lead_contacts,
  to_regclass('public.ai_discovery_duplicate_matches') is not null as has_dup_matches;

select source_key, display_name, availability, is_enabled
from public.ai_discovery_sources
order by source_key;

select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'ai_discovery_sources',
    'ai_discovery_runs',
    'ai_discovery_leads',
    'ai_discovery_lead_contacts',
    'ai_discovery_duplicate_matches'
  )
order by 1;

select pol.polname as policy_name, c.relname as table_name
from pg_policy pol
join pg_class c on c.oid = pol.polrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname like 'ai_discovery%'
order by 2, 1;

select
  exists (
    select 1 from public.ai_markets
    where slug = 'hyderabad-telangana' and is_active and discovery_enabled
  ) as hyderabad_discovery_ready;
