-- POWDERLINE powder alerts (파우더 알림). NOT applied to production yet: review first, then `supabase db push`.
-- Per account and favourite region: on/off, threshold (10/20/30/50 cm) and forecast window (24/48/72 h).
-- The hourly weather-hourly finalize step reads the already published forecasts (no extra weather API call), sends the
-- per-region sums to powder_alert_evaluate(), which in ONE transaction updates the duplicate-prevention state and queues
-- at most one notification per account in the existing FCM outbox (event_type 'powder_alert', status 'scheduled').
-- The same finalize step (and, for leftovers, the idle ticks of weather-hourly) delivers those rows in batches of 50
-- (claim_powder_alert_batch). Checked and sent every hour, day and night (no quiet hours).
-- General notifications (party / account) keep their webhook path: the existing Database Webhook trigger on the outbox
-- is re-created from its own definition with one WHEN filter, so a powder alert never starts the dispatch Edge Function.

-- ---------------------------------------------------------------------------------------------------------------
-- 0. Release switch for the automatic alerts (single row). Starts OFF: after this migration only the admin test send
--    works; users can already save settings. Turn on / off without a deploy:
--      update public.powder_alert_control set auto_enabled = true,  updated_at = now();   -- start automatic alerts
--      update public.powder_alert_control set auto_enabled = false, updated_at = now();   -- pause them again
--    While OFF: no forecast download, no evaluation (states untouched), nothing claimed for delivery.
create table public.powder_alert_control (
  id boolean primary key default true check (id),
  auto_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.powder_alert_control (id, auto_enabled) values (true, false);
alter table public.powder_alert_control enable row level security;
revoke all on public.powder_alert_control from public, anon, authenticated;
grant select, update on public.powder_alert_control to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 1. Settings (synced across devices; written by the owner only)
create table public.powder_alert_preferences (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  region_id text not null references public.powderline_regions(id) on delete cascade,
  enabled boolean not null default false,
  threshold_cm smallint not null default 20 check (threshold_cm in (10, 20, 30, 50)),
  window_hours smallint not null default 24 check (window_hours in (24, 48, 72)),
  -- Server time of the last change: the hourly check only uses rows changed BEFORE its run hour began
  -- ("설정 변경 직후에는 다음 정기 검사부터 적용").
  updated_at timestamptz not null default now(),
  primary key (user_id, region_id)
);
create index powder_alert_preferences_enabled_idx on public.powder_alert_preferences (region_id) where enabled;

create function public.powder_alert_preferences_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger powder_alert_preferences_touch before insert or update on public.powder_alert_preferences
  for each row execute function public.powder_alert_preferences_touch();

alter table public.powder_alert_preferences enable row level security;
create policy "powder_alert_preferences_select_own" on public.powder_alert_preferences for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "powder_alert_preferences_insert_own" on public.powder_alert_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "powder_alert_preferences_update_own" on public.powder_alert_preferences for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "powder_alert_preferences_delete_own" on public.powder_alert_preferences for delete to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.powder_alert_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.powder_alert_preferences to authenticated;
grant select on public.powder_alert_preferences to service_role;

-- Stores one region's setting and returns every setting of the account (security invoker: RLS applies).
create function public.set_powder_alert_preference(p_region_id text, p_enabled boolean, p_threshold_cm integer, p_window_hours integer)
returns setof public.powder_alert_preferences language plpgsql volatile security invoker set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'sign-in required' using errcode = '42501'; end if;
  if p_enabled is null or p_threshold_cm not in (10, 20, 30, 50) or p_window_hours not in (24, 48, 72) then
    raise exception 'invalid setting' using errcode = '22023';
  end if;
  insert into public.powder_alert_preferences as p (user_id, region_id, enabled, threshold_cm, window_hours)
  select (select auth.uid()), r.id, p_enabled, p_threshold_cm, p_window_hours
  from public.powderline_regions r where r.id = p_region_id
  on conflict (user_id, region_id) do update
    set enabled = excluded.enabled, threshold_cm = excluded.threshold_cm, window_hours = excluded.window_hours
    where (p.enabled, p.threshold_cm, p.window_hours) is distinct from (excluded.enabled, excluded.threshold_cm, excluded.window_hours);
  return query select * from public.powder_alert_preferences p where p.user_id = (select auth.uid());
end;
$$;
revoke execute on function public.set_powder_alert_preference(text, boolean, integer, integer) from public, anon;
grant execute on function public.set_powder_alert_preference(text, boolean, integer, integer) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 2. Duplicate-prevention state (server writes only; the owner may read it)
create table public.powder_alert_states (
  user_id uuid not null references auth.users(id) on delete cascade,
  region_id text not null references public.powderline_regions(id) on delete cascade,
  threshold_cm smallint not null,
  window_hours smallint not null,
  last_sent_at timestamptz,          -- run hour of the last queued alert
  last_sent_snow numeric(6, 1),      -- forecast sum (cm) at that alert
  below_since timestamptz,           -- first run hour of the current streak below 50 % of the threshold
  last_snow numeric(6, 1),
  last_checked_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, region_id)
);
alter table public.powder_alert_states enable row level security;
create policy "powder_alert_states_select_own" on public.powder_alert_states for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.powder_alert_states from public, anon, authenticated;
grant select on public.powder_alert_states to authenticated;
grant select, insert, update, delete on public.powder_alert_states to service_role;

-- One row per evaluated run hour: a second (concurrent or repeated) finalize of the same hour does nothing.
create table public.powder_alert_runs (
  run_hour timestamptz primary key,
  evaluated_at timestamptz not null default now(),
  result jsonb not null default '{}'::jsonb
);
alter table public.powder_alert_runs enable row level security;
revoke all on public.powder_alert_runs from public, anon, authenticated;
grant select, insert, update, delete on public.powder_alert_runs to service_role;

-- Compact snowfall series per region, refreshed only when the published file changes (manifest sha256): the hourly
-- check does not download every forecast file every hour.
create table public.powder_alert_series (
  region_id text primary key references public.powderline_regions(id) on delete cascade,
  source_path text not null,
  sha256 text not null,
  fetched_at timestamptz not null,
  point text not null,
  times_ms bigint[] not null,
  snowfall real[] not null,
  updated_at timestamptz not null default now()
);
alter table public.powder_alert_series enable row level security;
revoke all on public.powder_alert_series from public, anon, authenticated;
grant select, insert, update, delete on public.powder_alert_series to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Existing FCM outbox: one more event type, one more status. 'scheduled' rows are delivered by the batch claim below
--    only; claim_fcm_notification (webhook path) keeps claiming 'pending' / 'failed' rows of the other types.
alter table public.fcm_notification_outbox drop constraint fcm_notification_outbox_event_type_check;
alter table public.fcm_notification_outbox add constraint fcm_notification_outbox_event_type_check check (event_type in (
  'party_invited', 'party_joined', 'party_left', 'party_disbanded',
  'party_kicked', 'signup_requested', 'account_suspended', 'powder_alert'
));
alter table public.fcm_notification_outbox drop constraint fcm_notification_outbox_status_check;
alter table public.fcm_notification_outbox add constraint fcm_notification_outbox_status_check
  check (status in ('pending', 'scheduled', 'processing', 'sent', 'failed', 'skipped'));
-- Notification payload of rows that carry one (powder_alert: {"regions": [...]}); the webhook path ignores it.
alter table public.fcm_notification_outbox add column data jsonb;
create index fcm_notification_outbox_powder_idx on public.fcm_notification_outbox (created_at)
  where event_type = 'powder_alert' and status in ('scheduled', 'failed', 'processing');

-- The webhook path must never pick up a powder alert (its retry is the batch claim, within 3 hours).
create or replace function public.claim_fcm_notification(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_event public.fcm_notification_outbox%rowtype;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  update public.fcm_notification_outbox
  set status = 'processing', attempts = attempts + 1, locked_at = now()
  where id = p_id and attempts < 3 and event_type <> 'powder_alert'
    and (status in ('pending', 'failed')
      or (status = 'processing' and locked_at < now() - interval '5 minutes'))
  returning * into v_event;
  if not found then return null; end if;
  return to_jsonb(v_event);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 4a. One hourly decision for one (account, region) state: the ONLY place of the alert rule. Used by the hourly
--     evaluation and by the admin simulation (powder_alert_simulate), so both always follow the same policy:
--     first match >= threshold; again only at >= last alert + 10 cm (no minimum interval); below 50 % of the threshold
--     for 6 consecutive hours resets (the next match is a first match again).
create function public.powder_alert_step(
  p_snow numeric, p_threshold integer, p_run timestamptz,
  p_last_sent_at timestamptz, p_last_sent_snow numeric, p_below_since timestamptz,
  out due boolean, out reset boolean, out last_sent_at timestamptz, out last_sent_snow numeric, out below_since timestamptz)
language plpgsql immutable set search_path = '' as $$
begin
  last_sent_at := p_last_sent_at; last_sent_snow := p_last_sent_snow; below_since := p_below_since; reset := false;
  if p_snow < p_threshold * 0.5 then
    if below_since is null then
      below_since := p_run;
    elsif p_run - below_since >= interval '6 hours' and last_sent_at is not null then
      last_sent_at := null; last_sent_snow := null; reset := true;
    end if;
  else
    below_since := null;
  end if;
  due := p_snow >= p_threshold and (last_sent_at is null or p_snow >= last_sent_snow + 10);
  if due then last_sent_at := p_run; last_sent_snow := p_snow; end if;
end;
$$;
revoke execute on function public.powder_alert_step(numeric, integer, timestamptz, timestamptz, numeric, timestamptz) from public, anon, authenticated;
grant execute on function public.powder_alert_step(numeric, integer, timestamptz, timestamptz, numeric, timestamptz) to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Hourly evaluation (service role), every hour of the day. p_snow = {"<region_id>": {"24": cm, "48": cm, "72": cm}};
--    a region or a window missing from p_snow (no data / stale file / a gap in the hours) is not judged this hour
--    (state unchanged).
create function public.powder_alert_evaluate(p_run_hour timestamptz, p_snow jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_run timestamptz := date_trunc('hour', p_run_hour);
  r record;
  v_state public.powder_alert_states%rowtype;
  v_snow numeric;
  v_due boolean;
  v_judged integer := 0; v_due_count integer := 0; v_events integer := 0; v_reset integer := 0; v_missing integer := 0;
  v_title text; v_body text; v_items jsonb; v_step record;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_run_hour is null or jsonb_typeof(coalesce(p_snow, 'null'::jsonb)) is distinct from 'object' then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  -- Release switch OFF: nothing is judged, no run row is written (states stay as they are).
  if not exists (select 1 from public.powder_alert_control where auto_enabled) then
    return jsonb_build_object('status', 'paused', 'run_hour', v_run);
  end if;
  -- Concurrent finalize calls of the same hour wait here; the second one finds the run row and stops.
  perform pg_advisory_xact_lock(hashtext('powder_alert_evaluate'));
  insert into public.powder_alert_runs (run_hour) values (v_run) on conflict (run_hour) do nothing;
  if not found then return jsonb_build_object('status', 'duplicate', 'run_hour', v_run); end if;

  -- Alerts stop for disabled settings and removed favourites: their state is dropped (re-enabling starts fresh).
  delete from public.powder_alert_states s
  where not exists (
    select 1 from public.powder_alert_preferences p
    join public.user_favorite_regions f on f.user_id = p.user_id and f.region_id = p.region_id and f.is_favorite
    where p.user_id = s.user_id and p.region_id = s.region_id and p.enabled);

  create temporary table powder_due (user_id uuid, region_id text, label text, snow numeric, threshold_cm smallint, window_hours smallint)
    on commit drop;

  for r in
    select p.user_id, p.region_id, p.threshold_cm, p.window_hours, coalesce(g.label, p.region_id) as label
    from public.powder_alert_preferences p
    join public.user_favorite_regions f on f.user_id = p.user_id and f.region_id = p.region_id and f.is_favorite
    join public.profiles pr on pr.id = p.user_id and pr.status = 'approved'
    left join public.powderline_regions g on g.id = p.region_id
    where p.enabled and p.updated_at < v_run           -- changed during this hour: next regular check
    order by p.user_id, p.region_id
  loop
    v_snow := (p_snow -> r.region_id ->> r.window_hours::text)::numeric;
    if v_snow is null or v_snow < 0 then v_missing := v_missing + 1; continue; end if; -- missing / stale: not judged
    v_judged := v_judged + 1;

    select * into v_state from public.powder_alert_states
    where user_id = r.user_id and region_id = r.region_id for update;
    if not found or v_state.threshold_cm <> r.threshold_cm or v_state.window_hours <> r.window_hours then
      -- New setting (or threshold / window changed): first match alerts again.
      insert into public.powder_alert_states (user_id, region_id, threshold_cm, window_hours)
      values (r.user_id, r.region_id, r.threshold_cm, r.window_hours)
      on conflict (user_id, region_id) do update
        set threshold_cm = excluded.threshold_cm, window_hours = excluded.window_hours,
            last_sent_at = null, last_sent_snow = null, below_since = null
      returning * into v_state;
    end if;

    select * into v_step from public.powder_alert_step(v_snow, r.threshold_cm, v_run,
      v_state.last_sent_at, v_state.last_sent_snow, v_state.below_since);
    v_state.last_sent_at := v_step.last_sent_at; v_state.last_sent_snow := v_step.last_sent_snow;
    v_state.below_since := v_step.below_since;
    if v_step.reset then v_reset := v_reset + 1; end if;
    if v_step.due then
      v_due_count := v_due_count + 1;
      insert into powder_due values (r.user_id, r.region_id, r.label, v_snow, r.threshold_cm, r.window_hours);
    end if;

    update public.powder_alert_states
    set last_sent_at = v_state.last_sent_at, last_sent_snow = v_state.last_sent_snow, below_since = v_state.below_since,
        last_snow = v_snow, last_checked_at = v_run, updated_at = now()
    where user_id = r.user_id and region_id = r.region_id;
  end loop;

  -- One notification per account (all regions due this hour); event key = run hour -> unique per account and hour.
  for r in
    select user_id, count(*) as n,
           jsonb_agg(jsonb_build_object('region', region_id, 'label', label, 'snow', round(snow), 'hours', window_hours)
                     order by snow desc, region_id) as items
    from powder_due group by user_id
  loop
    v_items := r.items;
    v_title := 'POWDERLINE 파우더 알림';
    v_body := (v_items -> 0 ->> 'label') || ' 향후 ' || (v_items -> 0 ->> 'hours') || '시간 예상 강설 ' || (v_items -> 0 ->> 'snow') || 'cm';
    if r.n = 2 then v_body := v_body || ', ' || (v_items -> 1 ->> 'label') || ' ' || (v_items -> 1 ->> 'snow') || 'cm';
    elsif r.n > 2 then v_body := v_body || ' 외 ' || (r.n - 1) || '곳';
    end if;
    -- data.regions: the tap target (one region -> its weather detail, several -> the favourites weather list).
    insert into public.fcm_notification_outbox (event_type, event_key, recipient_id, title, body, status, data)
    values ('powder_alert', to_char(v_run at time zone 'UTC', 'YYYY-MM-DD"T"HH24"Z"'), r.user_id, v_title, v_body, 'scheduled',
      jsonb_build_object('regions', (select jsonb_agg(x ->> 'region') from jsonb_array_elements(v_items) x)))
    on conflict (event_type, event_key, recipient_id) do nothing;
    if found then v_events := v_events + 1; end if;
  end loop;

  -- History: finished powder alerts (and their device rows) after 7 days; run rows after 7 days.
  delete from public.fcm_notification_deliveries d using public.fcm_notification_outbox o
  where d.outbox_id = o.id and o.event_type = 'powder_alert' and o.created_at < now() - interval '7 days'
    and o.status in ('sent', 'failed', 'skipped', 'scheduled');
  delete from public.fcm_notification_outbox o
  where o.event_type = 'powder_alert' and o.created_at < now() - interval '7 days'
    and o.status in ('sent', 'failed', 'skipped', 'scheduled');
  delete from public.powder_alert_runs where run_hour < now() - interval '7 days';

  update public.powder_alert_runs set result = jsonb_build_object('judged', v_judged, 'due', v_due_count, 'events', v_events,
    'reset', v_reset, 'missing', v_missing) where run_hour = v_run;
  return jsonb_build_object('status', 'ok', 'run_hour', v_run, 'judged', v_judged, 'due', v_due_count, 'events', v_events,
    'reset', v_reset, 'missing', v_missing);
end;
$$;
revoke execute on function public.powder_alert_evaluate(timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.powder_alert_evaluate(timestamptz, jsonb) to service_role;

-- Regions that need a forecast sum this hour (at least one enabled favourite setting).
create function public.powder_alert_active_regions()
returns setof text language sql stable security definer set search_path = '' as $$
  select distinct p.region_id from public.powder_alert_preferences p
  join public.user_favorite_regions f on f.user_id = p.user_id and f.region_id = p.region_id and f.is_favorite
  where p.enabled and auth.role() = 'service_role'
    and exists (select 1 from public.powder_alert_control c where c.auto_enabled); -- switch OFF: nothing downloaded
$$;
revoke execute on function public.powder_alert_active_regions() from public, anon, authenticated;
grant execute on function public.powder_alert_active_regions() to service_role;

-- Batch claim (<= 100 rows) for the finalize sender. Retries only within 3 hours of queuing (a late powder alert is
-- dropped, not sent). skip locked: two senders never take the same row.
create function public.claim_powder_alert_batch(p_limit integer default 50)
returns setof public.fcm_notification_outbox language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.powder_alert_control where auto_enabled) then return; end if; -- paused: no delivery
  return query
  with picked as (
    select o.id from public.fcm_notification_outbox o
    where o.event_type = 'powder_alert' and o.attempts < 3 and o.created_at > now() - interval '3 hours'
      and (o.status in ('scheduled', 'failed') or (o.status = 'processing' and o.locked_at < now() - interval '5 minutes'))
    order by o.created_at, o.id
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
    for update skip locked
  )
  update public.fcm_notification_outbox o
  set status = 'processing', attempts = o.attempts + 1, locked_at = now()
  from picked where o.id = picked.id
  returning o.*;
end;
$$;
revoke execute on function public.claim_powder_alert_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_powder_alert_batch(integer) to service_role;

-- Claimed rows the sender did not start before its time budget ran out go back to the queue without using up a retry.
create function public.release_powder_alerts(p_ids uuid[])
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  update public.fcm_notification_outbox
  set status = 'scheduled', attempts = greatest(attempts - 1, 0), locked_at = null
  where id = any(coalesce(p_ids, '{}')) and event_type = 'powder_alert' and status = 'processing';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.release_powder_alerts(uuid[]) from public, anon, authenticated;
grant execute on function public.release_powder_alerts(uuid[]) to service_role;

-- Powder alerts older than 3 hours that never got through are closed (no late alerts).
create function public.expire_powder_alerts()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  update public.fcm_notification_outbox
  set status = 'skipped', last_error = 'Expired (not delivered within 3 hours)', completed_at = now(), locked_at = null
  where event_type = 'powder_alert' and created_at <= now() - interval '3 hours'
    and status in ('scheduled', 'failed', 'processing');
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.expire_powder_alerts() from public, anon, authenticated;
grant execute on function public.expire_powder_alerts() to service_role;

-- ---------------------------------------------------------------------------------------------------------------
-- 5. Existing Database Webhook (production: trigger fcm_outbox_dispatch -> supabase_functions.http_request ->
--    dispatch-fcm-notification). Re-created from its own definition with one WHEN filter: party / account rows still
--    start the Edge Function exactly as before (same URL, headers, timeout); powder_alert rows do not. A trigger that
--    already has a WHEN clause is left untouched (reported as a notice). The definition (it contains the webhook
--    headers) is never printed.
do $$
declare
  t record;
  v_def text;
begin
  for t in
    select tr.oid, tr.tgname from pg_trigger tr
    join pg_proc p on p.oid = tr.tgfoid join pg_namespace n on n.oid = p.pronamespace
    where tr.tgrelid = 'public.fcm_notification_outbox'::regclass and not tr.tgisinternal
      and n.nspname = 'supabase_functions' and p.proname = 'http_request'
  loop
    v_def := pg_get_triggerdef(t.oid);
    if v_def ~* '\sWHEN\s*\(' then
      raise notice 'trigger % already has a WHEN clause: not changed', t.tgname;
      continue;
    end if;
    v_def := regexp_replace(v_def, '\sFOR EACH ROW\s+EXECUTE\s',
      ' FOR EACH ROW WHEN (new.event_type IS DISTINCT FROM ''powder_alert'') EXECUTE ', 'i');
    if v_def !~* 'powder_alert' then raise exception 'unexpected webhook trigger definition: %', t.tgname; end if;
    execute format('drop trigger %I on public.fcm_notification_outbox', t.tgname);
    execute v_def;
    raise notice 'trigger % now skips powder_alert rows', t.tgname;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- 6. Mobile devices: one active token per app install. register-push-token sends a random per-install key; a new token
--    of the same install disables the old one (no duplicate delivery to one phone). Logout disables the token there.
alter table public.push_devices add column device_key text check (device_key is null or device_key ~ '^[A-Za-z0-9_-]{16,64}$');
create index push_devices_device_key_idx on public.push_devices (device_key) where device_key is not null and disabled_at is null;

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Admin test tools. Test sends never touch the outbox, deliveries, settings or states (separate history, 7 days).
create table public.powder_alert_test_sends (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete cascade,
  push_device_id uuid references public.push_devices(id) on delete set null,
  platform text,
  regions text[] not null check (cardinality(regions) between 1 and 5),
  snow_cm numeric(6, 1) not null,
  window_hours smallint not null check (window_hours in (24, 48, 72)),
  title text not null,
  body text not null,
  status text not null default 'processing' check (status in ('processing', 'sent', 'failed')),
  response_code integer,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
-- One test send in flight per admin (a double click / second tab gets 23505 and is refused).
create unique index powder_alert_test_sends_one_in_flight on public.powder_alert_test_sends (admin_id) where status = 'processing';
create index powder_alert_test_sends_admin_idx on public.powder_alert_test_sends (admin_id, created_at desc);
alter table public.powder_alert_test_sends enable row level security;
create policy "powder_alert_test_sends_select_own_admin" on public.powder_alert_test_sends for select to authenticated
  using ((select auth.uid()) = admin_id and (select public.is_admin()));
revoke all on public.powder_alert_test_sends from public, anon, authenticated;
grant select on public.powder_alert_test_sends to authenticated;
grant select, insert, update, delete on public.powder_alert_test_sends to service_role;

-- The admin's own active devices (no token returned).
create function public.powder_alert_test_devices()
returns table (id uuid, platform text, last_registered_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin required' using errcode = '42501'; end if;
  return query select d.id, d.platform, d.last_registered_at from public.push_devices d
    where d.user_id = (select auth.uid()) and d.disabled_at is null order by d.last_registered_at desc;
end;
$$;
revoke execute on function public.powder_alert_test_devices() from public, anon;
grant execute on function public.powder_alert_test_devices() to authenticated;

-- Server decision dry run on virtual snow amounts (one value per hourly check). No table is read or written: the same
-- powder_alert_step as the hourly evaluation, on an in-memory state. Admin only.
create function public.powder_alert_simulate(p_threshold integer, p_snows numeric[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_out jsonb := '[]'::jsonb;
  v_last_at timestamptz; v_last_snow numeric; v_below timestamptz;
  v_step record; v_run timestamptz;
begin
  if not public.is_admin() then raise exception 'Admin required' using errcode = '42501'; end if;
  if p_threshold not in (10, 20, 30, 50) or p_snows is null or cardinality(p_snows) not between 1 and 48
     or exists (select 1 from unnest(p_snows) v where v is null or v < 0 or v > 1000) then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  for i in 1 .. cardinality(p_snows) loop
    v_run := timestamptz '2000-01-01 00:00+00' + make_interval(hours => i);
    select * into v_step from public.powder_alert_step(p_snows[i], p_threshold, v_run, v_last_at, v_last_snow, v_below);
    v_last_at := v_step.last_sent_at; v_last_snow := v_step.last_sent_snow; v_below := v_step.below_since;
    v_out := v_out || jsonb_build_object('check', i, 'snow', p_snows[i], 'sent', v_step.due, 'reset', v_step.reset,
      'last_sent_snow', v_step.last_sent_snow);
  end loop;
  return v_out;
end;
$$;
revoke execute on function public.powder_alert_simulate(integer, numeric[]) from public, anon;
grant execute on function public.powder_alert_simulate(integer, numeric[]) to authenticated;
