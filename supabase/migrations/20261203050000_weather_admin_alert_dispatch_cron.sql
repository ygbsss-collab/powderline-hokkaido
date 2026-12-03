-- Weather admin alert delivery, restored on Supabase (the only caller of dispatch-weather-admin-alert was the GitHub
-- weather-model-watch workflow, removed in the Supabase cutover e5ea2b8; since then alerts stayed 'pending').
-- Operating policy is enforced in supabase/functions/dispatch-weather-admin-alert/handler.ts:
--   only JMA / KMA recovery notices are sent, once; 24 h / 48 h alerts are recorded and marked 'skipped'.
-- 1. Retry bookkeeping columns (additive; existing rows unchanged).
-- 2. The two alerts queued during the outage are NOT re-sent: marked 'skipped' with a reason. No row is deleted;
--    incidents and alert history stay as they are.
-- 3. Own Cron job (every 10 min) -> Edge dispatch-weather-admin-alert, same Vault scheduler token as weather-hourly.
--    Separate from the weather collection: a failing dispatch never touches powderline-weather-hourly.
-- Rollback: select cron.unschedule('powderline-weather-admin-alert-dispatch'); (columns may stay).
begin;

alter table public.weather_admin_alerts
  add column if not exists last_attempt_at timestamptz,
  add column if not exists next_attempt_at timestamptz;

update public.weather_admin_alerts
   set status = 'skipped', last_error = 'policy: queued before alert delivery was restored, not re-sent'
 where alert_key in ('2026-12-02T19:23:02.712Z:stale_24h', '2026-12-02T19:23:02.712Z:recovered')
   and status = 'pending';

select cron.unschedule(jobid) from cron.job where jobname = 'powderline-weather-admin-alert-dispatch';
select cron.schedule('powderline-weather-admin-alert-dispatch', '*/10 * * * *', $cmd$
  select net.http_post(
    url := 'https://lxfsvhwibiaspnaduhri.supabase.co/functions/v1/dispatch-weather-admin-alert',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-scheduler-token', (select decrypted_secret from vault.decrypted_secrets where name = 'powderline_weather_watch_scheduler_token')),
    body := '{"source":"supabase-cron"}'::jsonb,
    timeout_milliseconds := 30000);
$cmd$);

commit;
