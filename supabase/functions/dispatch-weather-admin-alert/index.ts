// Sends queued weather admin alerts (public.weather_admin_alerts, written by the weather-hourly finalize step) to the
// devices of approved admins, following the operating policy in handler.ts (only JMA / KMA recovery notices are sent).
// Deployed with
//   supabase functions deploy dispatch-weather-admin-alert --use-api --no-verify-jwt
// and called by its own Cron job `powderline-weather-admin-alert-dispatch` (x-scheduler-token from Vault, checked by
// the service-role-only RPC weather_watch_validate_scheduler_token). A caller holding the SERVICE ROLE (new secret key
// or legacy service_role JWT, checked by the platform: it must be able to read weather_watch_lease) is accepted too,
// for manual runs. Nothing else is accepted. Never logs tokens or device tokens.
import { withSupabase } from 'npm:@supabase/server@1.9.2'
import { getFcmAccessToken, parseServiceAccount, sendFcmMessage } from '../_shared/fcm.ts'
import { createHandler, MAX_ATTEMPTS, type AlertItem, type Deps, type RecoveryRow } from './handler.ts'

async function callerHasServiceRole(request: Request): Promise<boolean> {
  const key = request.headers.get('apikey') || (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!key) return false
  const headers: Record<string, string> = { apikey: key }
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}` // legacy JWT key: PostgREST role from the token
  try {
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/weather_watch_lease?select=id&limit=1`, { headers })
    return r.ok
  } catch { return false }
}

export default {
  fetch: withSupabase(
    { auth: 'none' }, // authorization is deps.authorize() below
    async (request, { supabaseAdmin }) => {
      const table = () => supabaseAdmin.from('weather_admin_alerts')
      const account = parseServiceAccount()
      let accessToken: string | null = null
      const deps: Deps = {
        async authorize(req) {
          const candidate = req.headers.get('x-scheduler-token') || ''
          if (candidate) {
            const { data, error } = await supabaseAdmin.rpc('weather_watch_validate_scheduler_token', { candidate })
            if (!error && data === true) return true
          }
          return callerHasServiceRole(req)
        },
        async candidates(nowIso, limit) {
          const { data, error } = await table()
            .select('alert_key,kind,title,body,items,status,attempts,created_at,next_attempt_at')
            .or(`status.eq.pending,and(status.eq.failed,attempts.lt.${MAX_ATTEMPTS},next_attempt_at.lte."${nowIso}")`)
            .order('created_at').limit(limit)
          if (error) throw new Error('alert lookup failed')
          return data || []
        },
        async update(alertKey, where, patch) {
          let q = table().update(patch).eq('alert_key', alertKey).eq('status', where.status)
          if (where.attempts !== undefined) q = q.eq('attempts', where.attempts)
          const { data, error } = await q.select('alert_key')
          if (error) throw new Error('alert update failed')
          return Array.isArray(data) && data.length > 0
        },
        async recoveryState(items: AlertItem[]) {
          const regions = [...new Set(items.map(i => String(i.region)))], models = [...new Set(items.map(i => String(i.model)))]
          if (!regions.length) return []
          const [{ data: rows, error: e1 }, { data: pubs, error: e2 }] = await Promise.all([
            supabaseAdmin.from('weather_collect_items').select('region_id,model,point,last_success_at').in('region_id', regions).in('model', models),
            supabaseAdmin.from('weather_region_publish').select('region_id,published_at').in('region_id', regions),
          ])
          if (e1 || e2) throw new Error('recovery lookup failed')
          const pub = new Map((pubs || []).map((p: { region_id: string; published_at: string }) => [p.region_id, p.published_at]))
          return (rows || []).map((r: { region_id: string; model: string; point: string; last_success_at: string | null }): RecoveryRow =>
            ({ region: r.region_id, model: r.model, point: r.point, last_success_at: r.last_success_at, published_at: pub.get(r.region_id) ?? null }))
        },
        async adminDevices() {
          const { data: admins, error } = await supabaseAdmin.from('profiles').select('id').eq('role', 'admin').eq('status', 'approved')
          if (error) throw new Error('admin lookup failed')
          const ids = (admins || []).map((a: { id: string }) => a.id)
          if (!ids.length) return []
          const { data: devices, error: deviceError } = await supabaseAdmin.from('push_devices').select('id,token').in('user_id', ids).is('disabled_at', null)
          if (deviceError) throw new Error('push device lookup failed')
          return devices || []
        },
        fcmReady: () => Boolean(account),
        async send(device, alert) {
          accessToken ??= await getFcmAccessToken(account!)
          const r = await sendFcmMessage(account!, accessToken, device.token, alert.title, alert.body,
            { type: 'weather_admin_alert', alert_kind: alert.kind, alert_key: alert.alert_key }, { tag: alert.alert_key })
          return r.ok
        },
      }
      return createHandler(deps)(request)
    },
  ),
}
