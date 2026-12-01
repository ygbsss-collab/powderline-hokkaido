-- POWDERLINE weather-raw housekeeping: one-call listing of expired originals + separate prune result record.
-- The hourly finalize step used to walk the private `weather-raw` bucket folder by folder through the Storage list API
-- (~3,500 sequential requests, one run_key folder per object), which no longer fits the Edge wall clock, so nothing
-- was deleted. This RPC returns the expired objects in ONE read-only call; deletion still goes through the Storage API
-- (never a DELETE on storage.objects) and the worker still applies the raw / pending reference protection.
-- Retention is unchanged: the caller passes now - 72 h. Additive only: no existing object is changed.

-- Oldest first, so unprocessed objects (time budget, failed batch) come back first on the next run. Read-only.
create or replace function public.weather_raw_prune_candidates(p_older_than timestamptz, p_limit integer default 1000)
returns table (name text, created_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select o.name, o.created_at
  from storage.objects o
  where o.bucket_id = 'weather-raw'
    and o.name like 'model-raw/%'
    and o.created_at is not null
    and o.created_at < p_older_than
  order by o.created_at, o.name
  limit greatest(1, least(coalesce(p_limit, 1000), 5000));
$$;

-- Prune outcome per hourly run, recorded apart from alerts_result (an interrupted prune never hides the alert result).
alter table weather_scheduler.hourly_runs add column if not exists prune_result jsonb;

create or replace function public.weather_hourly_record_prune(p_run_hour timestamptz, p_result jsonb)
returns void language sql volatile security definer set search_path to '' as $$
  update weather_scheduler.hourly_runs set prune_result = p_result where run_hour = p_run_hour;
$$;

revoke all on function public.weather_raw_prune_candidates(timestamptz, integer),
  public.weather_hourly_record_prune(timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.weather_raw_prune_candidates(timestamptz, integer),
  public.weather_hourly_record_prune(timestamptz, jsonb) to service_role;
