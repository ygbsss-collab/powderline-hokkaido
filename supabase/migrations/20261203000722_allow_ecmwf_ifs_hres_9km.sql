-- Accept the 9 km ECMWF model alongside existing 25 km rows. No data is rewritten or deleted.
-- One transaction: either every change below is applied or none (same pattern as 20261121070100).
begin;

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

-- Admin console: same output as 20261201000000, except that items of the retired ECMWF variant are left out
-- (they would show as delayed for ever). The rows stay in the table; a rollback to the 25 km collector makes
-- ecmwf_ifs025 the most recently checked variant again, so it is shown again without another migration.
create or replace function public.weather_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_on boolean := coalesce((select s.enabled from public.weather_registry_settings s), false);
  -- ECMWF variant the watch checks now: the most recently checked one (the retired variant's row is kept as it was).
  v_ecmwf text := (select m.model from public.weather_model_runs_latest m where m.model in ('ecmwf_ifs025', 'ecmwf_ifs')
    order by m.checked_at desc limit 1);
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'generated_at', now(),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'region_id', i.region_id, 'model', i.model, 'point', i.point, 'status', i.status,
        'last_success_at', i.last_success_at, 'run_available_at', i.raw_run_available_at, 'last_attempt_at', i.last_attempt_at,
        'attempts', i.attempts, 'next_attempt_at', i.next_attempt_at, 'last_error', left(i.last_error, 200))
        order by i.region_id, i.model, i.point) from public.weather_collect_items i
        left join public.powderline_regions r on r.id = i.region_id
        left join public.weather_regions w on w.region_id = i.region_id
        where (not v_on or (coalesce(r.is_active, false)
          and (w.region_id is null or (w.status = 'ready' and w.points @> jsonb_build_array(jsonb_build_object('point_type', i.point))))))
          and (i.model not in ('ecmwf_ifs025', 'ecmwf_ifs') or i.model = coalesce(v_ecmwf, i.model))), '[]'::jsonb),
    'publish', coalesce((select jsonb_agg(jsonb_build_object('region_id', p.region_id, 'published_at', p.published_at) order by p.region_id)
        from public.weather_region_publish p
        left join public.powderline_regions r on r.id = p.region_id
        left join public.weather_regions w on w.region_id = p.region_id
        where not v_on or (coalesce(r.is_active, false) and (w.region_id is null or w.status = 'ready'))), '[]'::jsonb),
    'registry', case when v_on then coalesce((select jsonb_agg(jsonb_build_object('region_id', w.region_id, 'status', w.status, 'reason', w.reason,
        'point_mode', w.point_mode, 'checked_at', w.checked_at) order by w.region_id) from public.weather_regions w), '[]'::jsonb) else '[]'::jsonb end,
    'alerts', coalesce((select jsonb_agg(jsonb_build_object(
        'alert_key', a.alert_key, 'kind', a.kind, 'title', a.title, 'body', a.body, 'items', a.items, 'status', a.status,
        'created_at', a.created_at, 'sent_at', a.sent_at, 'acknowledged_at', a.acknowledged_at,
        'acknowledged_by', (select nickname from public.profiles where id = a.acknowledged_by)) order by a.created_at desc)
        from (select * from public.weather_admin_alerts w
               where not exists (select 1 from public.weather_admin_alert_hides h where h.admin_id = auth.uid() and h.alert_key = w.alert_key)
               order by created_at desc limit 100) a), '[]'::jsonb),
    'unacknowledged', (select count(*) from public.weather_admin_alerts w where w.acknowledged_at is null
        and not exists (select 1 from public.weather_admin_alert_hides h where h.admin_id = auth.uid() and h.alert_key = w.alert_key)),
    'hidden', (select count(*) from public.weather_admin_alert_hides h where h.admin_id = auth.uid()),
    'open_incident', (select to_jsonb(x) from (select incident_key, opened_at, alerted_24h_at, alerted_48h_at, jsonb_array_length(items) as stale_items
        from public.weather_admin_incidents where closed_at is null limit 1) x)
  );
end;
$$;

commit;
