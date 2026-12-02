import { withSupabase } from 'npm:@supabase/server@1.9.2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

const fail = (status: number, code: string, error: string) =>
  Response.json({ ok: false, code, error }, { status })

export default {
  fetch: withSupabase(
    { auth: 'user', cors: { headers: corsHeaders } },
    async (request, { supabase, supabaseAdmin }) => {
      if (request.method !== 'POST') {
        return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } })
      }

      const { data: userData, error: userError } = await supabase.auth.getUser()
      const userId = userData?.user?.id
      if (userError || !userId) return fail(401, 'UNAUTHORIZED', 'Authentication required')

      let token = ''
      let platform = ''
      let action = 'register'
      let deviceKey = ''
      try {
        const body = await request.json()
        token = typeof body?.token === 'string' ? body.token.trim() : ''
        platform = typeof body?.platform === 'string' ? body.platform.trim().toLowerCase() : ''
        action = body?.action === 'unregister' ? 'unregister' : 'register'
        deviceKey = typeof body?.deviceKey === 'string' ? body.deviceKey.trim() : ''
      } catch {
        return fail(400, 'BAD_REQUEST', 'Invalid JSON body')
      }

      if (token.length < 20 || token.length > 4096 || /\s/.test(token)) {
        return fail(400, 'INVALID_TOKEN', 'Invalid push token')
      }
      if (deviceKey && !/^[A-Za-z0-9_-]{16,64}$/.test(deviceKey)) {
        return fail(400, 'INVALID_DEVICE_KEY', 'Invalid device key')
      }

      // Logout: this device stops receiving this account's notifications (only the caller's own token row).
      if (action === 'unregister') {
        const { error } = await supabaseAdmin.from('push_devices')
          .update({ disabled_at: new Date().toISOString() })
          .eq('token', token).eq('user_id', userId).is('disabled_at', null)
        if (error) {
          console.error('Push token unregister failed', { code: error.code })
          return fail(500, 'TOKEN_UNREGISTER_FAILED', 'Push token could not be released')
        }
        return Response.json({ ok: true, unregistered: true })
      }
      if (!['android', 'ios', 'web'].includes(platform)) {
        return fail(400, 'INVALID_PLATFORM', 'Invalid push platform')
      }

      const now = new Date().toISOString()
      // The token row moves to the signed-in account (a previous account on this device stops receiving).
      const row: Record<string, unknown> = { user_id: userId, token, platform, last_registered_at: now, disabled_at: null }
      if (deviceKey) row.device_key = deviceKey
      const { error } = await supabaseAdmin.from('push_devices').upsert(row, { onConflict: 'token' })
      if (error) {
        console.error('Push token registration failed', { code: error.code })
        return fail(500, 'TOKEN_SAVE_FAILED', 'Push token could not be saved')
      }

      // Same app install, new token (FCM refresh / re-subscribe): the older token of this install is disabled, so one
      // phone never gets the same notification twice.
      if (deviceKey) {
        const { error: oldError } = await supabaseAdmin.from('push_devices')
          .update({ disabled_at: now }).eq('device_key', deviceKey).neq('token', token).is('disabled_at', null)
        if (oldError) console.error('Old device token cleanup failed', { code: oldError.code })
      }

      // Never return or log the registration token.
      return Response.json({ ok: true, registeredAt: now })
    },
  ),
}
