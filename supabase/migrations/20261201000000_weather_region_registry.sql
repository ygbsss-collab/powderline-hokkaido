-- POWDERLINE weather registry: regions added in the admin UI are registered for weather collection automatically by the
-- Edge Function `weather-hourly` (idle ticks; scripts/weather-registry.mjs). The 15 code-defined regions have no row here.
-- Additive: no existing table, queue RPC or Cron job changes. OFF by default (enabled = false = previous behaviour).
-- only_regions: null = every region; an array limits registration to these ids (staged rollout).

create table public.weather_registry_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  only_regions text[]
);
insert into public.weather_registry_settings (id) values (true);

create table public.weather_regions (
  region_id text primary key references public.powderline_regions(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'ready', 'capacity_wait', 'needs_review', 'inactive')),
  reason text,
  country text check (country in ('JP', 'KR')),
  timezone text,
  point_mode text check (point_mode in ('ski', 'center')),
  points jsonb not null default '[]'::jsonb check (jsonb_typeof(points) = 'array'),
  points_changed_at timestamptz,               -- originals collected before this are not used
  source_key text,                             -- inputs of the point decision (coordinates, bbox, ski data version)
  registered_at timestamptz,
  checked_at timestamptz,
  next_check_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  claimed_until timestamptz,
  check (status <> 'ready' or (country is not null and timezone is not null and point_mode is not null and points_changed_at is not null
    and jsonb_array_length(points) = case point_mode when 'ski' then 3 else 1 end))
);

alter table public.weather_registry_settings enable row level security;
alter table public.weather_regions enable row level security;
revoke all on public.weather_registry_settings, public.weather_regions from public, anon, authenticated, service_role;
grant select on public.weather_registry_settings to service_role;
grant select, insert, update on public.weather_regions to service_role;

-- One worker at a time registers a region (no second DEM request for the same region).
create function public.weather_region_claim(p_region_id text, p_seconds integer default 180)
returns boolean language plpgsql volatile security definer set search_path to '' as $$
begin
  insert into public.weather_regions as w (region_id, claimed_until)
  values (p_region_id, clock_timestamp() + make_interval(secs => p_seconds))
  on conflict (region_id) do update set claimed_until = excluded.claimed_until
  where w.claimed_until is null or w.claimed_until < clock_timestamp();
  return found;
end;
$$;
revoke all on function public.weather_region_claim(text, integer) from public, anon, authenticated;
grant execute on function public.weather_region_claim(text, integer) to service_role;

-- Same output as 20261120080000. With the registry on: items / publications of inactive regions and of points that are
-- not collected any more are left out (they would show as delayed for ever); 'registry' lists the registered regions.
create or replace function public.weather_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_on boolean := coalesce((select s.enabled from public.weather_registry_settings s), false);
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
        where not v_on or (coalesce(r.is_active, false)
          and (w.region_id is null or (w.status = 'ready' and w.points @> jsonb_build_array(jsonb_build_object('point_type', i.point)))))), '[]'::jsonb),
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
