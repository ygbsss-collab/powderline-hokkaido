// POWDERLINE admin-only powder alert test: sends ONE "[TEST]" powder alert to one of the signed-in admin's own devices
// through the real FCM path (Android token or PWA web token), with the same data (regions) as a real alert so the tap
// opens the same screen. Never touches the outbox, deliveries, alert settings, states or weather data; history lives in
// powder_alert_test_sends (7 days). Server checks: signed-in admin (is_admin), device owned by that admin and active,
// one send in flight per admin (unique index) and 10 s between sends.
import { withSupabase } from 'npm:@supabase/server@1.9.2'
import { getFcmAccessToken, parseServiceAccount, sendFcmMessage } from '../_shared/fcm.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}
const fail = (status: number, code: string, error: string) => Response.json({ ok: false, code, error }, { status })
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COOLDOWN_MS = 10_000
const FCM_TIMEOUT_MS = 10_000

export default {
  fetch: withSupabase(
    { auth: 'user', cors: { headers: corsHeaders } },
    async (request, { supabase, supabaseAdmin }) => {
      if (request.method !== 'POST') return fail(405, 'METHOD', 'POST required')
      const { data: userData, error: userError } = await supabase.auth.getUser()
      const adminId = userData?.user?.id
      if (userError || !adminId) return fail(401, 'UNAUTHORIZED', 'Authentication required')
      // Admin check on the server with the caller's own JWT (profiles.role = admin and approved).
      const { data: isAdmin, error: adminError } = await supabase.rpc('is_admin')
      if (adminError || isAdmin !== true) return fail(403, 'FORBIDDEN', 'Admin required')

      let body: Record<string, unknown>
      try { body = await request.json() } catch { return fail(400, 'BAD_REQUEST', 'Invalid JSON') }
      const deviceId = typeof body.deviceId === 'string' ? body.deviceId : ''
      const regions = Array.isArray(body.regions) ? [...new Set(body.regions.filter(r => typeof r === 'string' && /^[a-z][a-z0-9_]{0,49}$/.test(r)))] : []
      const snow = Number(body.snowCm)
      const hours = Number(body.windowHours)
      if (!uuid.test(deviceId)) return fail(400, 'DEVICE', 'Choose one of your devices')
      if (regions.length < 1 || regions.length > 5) return fail(400, 'REGIONS', 'Choose 1-5 regions')
      if (!Number.isFinite(snow) || snow < 1 || snow > 200) return fail(400, 'SNOW', 'Snow must be 1-200 cm')
      if (![24, 48, 72].includes(hours)) return fail(400, 'WINDOW', 'Window must be 24 / 48 / 72 h')

      // Only the admin's own, active device (never another account's token).
      const { data: device, error: deviceError } = await supabaseAdmin.from('push_devices')
        .select('id,token,platform').eq('id', deviceId).eq('user_id', adminId).is('disabled_at', null).maybeSingle()
      if (deviceError) return fail(500, 'DEVICE_LOOKUP', 'Device lookup failed')
      if (!device) return fail(404, 'DEVICE', 'Device not found among your active devices')

      const { data: regionRows, error: regionError } = await supabaseAdmin.from('powderline_regions').select('id,label').in('id', regions)
      if (regionError) return fail(500, 'REGION_LOOKUP', 'Region lookup failed')
      const labels = new Map((regionRows || []).map(r => [r.id, r.label]))
      const known = regions.filter(id => labels.has(id))
      if (!known.length) return fail(400, 'REGIONS', 'Unknown regions')

      // Same wording as the real alert (powder_alert_evaluate), with [TEST].
      const amount = Math.round(snow)
      const first = `${labels.get(known[0])} 향후 ${hours}시간 예상 강설 ${amount}cm`
      const text = known.length === 1 ? first
        : known.length === 2 ? `${first}, ${labels.get(known[1])} ${amount}cm` : `${first} 외 ${known.length - 1}곳`
      const title = '[TEST] POWDERLINE 파우더 알림'

      const { data: recent } = await supabaseAdmin.from('powder_alert_test_sends').select('created_at')
        .eq('admin_id', adminId).order('created_at', { ascending: false }).limit(1)
      if (recent?.[0] && Date.now() - Date.parse(recent[0].created_at) < COOLDOWN_MS) return fail(429, 'COOLDOWN', 'Wait 10 seconds between test sends')
      // The unique "one in flight" index refuses a second concurrent send (double click / second tab).
      const { data: row, error: insertError } = await supabaseAdmin.from('powder_alert_test_sends').insert({
        admin_id: adminId, push_device_id: device.id, platform: device.platform, regions: known, snow_cm: snow, window_hours: hours,
        title, body: text,
      }).select('id').single()
      if (insertError?.code === '23505') return fail(409, 'BUSY', 'A test send is already running')
      if (insertError || !row) return fail(500, 'RECORD', 'Test record could not be created')

      const finish = (status: 'sent' | 'failed', responseCode: number | null, message: string | null) =>
        supabaseAdmin.from('powder_alert_test_sends').update({ status, response_code: responseCode, error_message: message, completed_at: new Date().toISOString() }).eq('id', row.id)
      try {
        const account = parseServiceAccount()
        if (!account) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON unavailable')
        const accessToken = await getFcmAccessToken(account)
        const data = { type: 'powder_alert', event_type: 'powder_alert', notification_id: `test_${row.id}`, party_id: '', regions: known.join(','), title, body: text, test: '1' }
        let timer: ReturnType<typeof setTimeout> | undefined
        const response = await Promise.race([
          sendFcmMessage(account, accessToken, device.token, title, text, data, { tag: `powder_test_${row.id}` }),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('FCM timeout')), FCM_TIMEOUT_MS) }),
        ]).finally(() => clearTimeout(timer))
        if (response.ok) {
          await finish('sent', response.status, null)
          return Response.json({ ok: true, status: 'sent', platform: device.platform, title, body: text })
        }
        const responseText = await response.text().catch(() => '')
        const unregistered = response.status === 404 || /UNREGISTERED/i.test(responseText)
        if (unregistered) await supabaseAdmin.from('push_devices').update({ disabled_at: new Date().toISOString() }).eq('id', device.id)
        const message = unregistered ? 'FCM token unregistered (device disabled)' : `FCM HTTP ${response.status}`
        await finish('failed', response.status, message)
        return Response.json({ ok: false, status: 'failed', code: 'FCM', error: message })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Test send failed'
        await finish('failed', null, message.slice(0, 300))
        return Response.json({ ok: false, status: 'failed', code: 'SEND', error: message })
      } finally {
        // Test history: 7 days.
        await supabaseAdmin.from('powder_alert_test_sends').delete().lt('created_at', new Date(Date.now() - 7 * 86400_000).toISOString())
      }
    },
  ),
}
