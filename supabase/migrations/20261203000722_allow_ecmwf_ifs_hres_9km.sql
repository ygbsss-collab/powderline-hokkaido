-- Accept the 9 km ECMWF model alongside existing 25 km rows. No data is rewritten or deleted.
alter table public.weather_model_runs_latest
  drop constraint weather_model_runs_latest_model_check,
  add constraint weather_model_runs_latest_model_check
    check (model in ('jma_msm', 'ecmwf_ifs025', 'ecmwf_ifs', 'gfs_seamless'));

alter table public.weather_collect_items
  drop constraint weather_collect_items_model_check,
  add constraint weather_collect_items_model_check
    check (model in ('jma_msm', 'ecmwf_ifs025', 'ecmwf_ifs', 'gfs_seamless', 'best_match'));

-- Exclude retained 25 km originals before LIMIT, so they cannot crowd out prune candidates.
create or replace function public.weather_raw_prune_candidates(p_older_than timestamptz, p_limit integer default 1000)
returns table (name text, created_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select o.name, o.created_at
  from storage.objects o
  where o.bucket_id = 'weather-raw'
    and o.name like 'model-raw/%'
    and o.name not like 'model-raw/%/ecmwf_ifs025/%'
    and o.created_at is not null
    and o.created_at < p_older_than
  order by o.created_at, o.name
  limit greatest(1, least(coalesce(p_limit, 1000), 5000));
$$;
