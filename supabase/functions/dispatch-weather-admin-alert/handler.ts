// Delivery of queued weather admin alerts (public.weather_admin_alerts). Pure logic with injected dependencies, so it
// runs in Deno (index.ts) and in the Node tests (scripts/test-weather-admin-alert-dispatch.mjs).
//
// Operating policy (2026-12-03):
//   * Only a 'recovered' alert whose items include a short-range model (JMA / KMA) is sent, once, and only after every
//     recovered short-range item is published again (region published_at >= the item's new last_success_at).
//   * 24 h / 48 h stale alerts and recoveries without JMA / KMA items are never sent: status 'skipped' + reason. The row
//     stays (history is never deleted); the admin console still lists it.
//   * Duplicate protection: a send needs a conditional claim (same status AND same attempts -> 'processing'); only the
//     claimer sends. Android collapses repeats with tag = alert_key. A row left in 'processing' (crash after the claim)
//     is never re-sent automatically.
//   * Retry: when no device accepted the message, the row becomes 'failed' with next_attempt_at; at most MAX_ATTEMPTS
//     sends in total. A partial delivery (>= 1 device) counts as sent and is not repeated.
// Runs from its own Cron job; weather collection never waits for or depends on it.

export const SHORT_RANGE_MODEL = /^(jma_|kma)/
export const MAX_ATTEMPTS = 3
export const RETRY_DELAY_MS = [10 * 60e3, 30 * 60e3] // after the 1st and the 2nd failed send
export const PUBLISH_WAIT_MS = 6 * 3600e3 // a recovery not confirmed as published within 6 h is skipped, not sent late
export const BATCH = 20

export type AlertItem = { region?: string; model?: string; point?: string }
export type AlertRow = {
  alert_key: string; kind: string; title: string; body: string; items: AlertItem[]
  status: string; attempts: number; created_at: string; next_attempt_at?: string | null
}
export type RecoveryRow = { region: string; model: string; point: string; last_success_at: string | null; published_at: string | null }
export type Device = { id: string; token: string }
export type Patch = Record<string, unknown>

export interface Deps {
  authorize(request: Request): Promise<boolean>
  // status 'pending', or 'failed' with attempts < MAX_ATTEMPTS and next_attempt_at <= now; oldest first
  candidates(nowIso: string, limit: number): Promise<AlertRow[]>
  // conditional update: applied only while the row still has `where.status` (and `where.attempts` when given);
  // returns true when a row was changed
  update(alertKey: string, where: { status: string; attempts?: number }, patch: Patch): Promise<boolean>
  recoveryState(items: AlertItem[]): Promise<RecoveryRow[]>
  adminDevices(): Promise<Device[]>
  fcmReady(): boolean
  send(device: Device, alert: AlertRow): Promise<boolean>
}

const shortRangeItems = (a: AlertRow) => (Array.isArray(a.items) ? a.items : []).filter(i => SHORT_RANGE_MODEL.test(String(i?.model || '')))

export function policyOf(a: AlertRow): { send: true } | { skip: string } {
  if (a.kind !== 'recovered') return { skip: `policy: ${a.kind} alerts are not sent` }
  if (!shortRangeItems(a).length) return { skip: 'policy: recovery without JMA/KMA items is not sent' }
  return { send: true }
}

// Every short-range item of the alert must have a confirmed new original that a later publication of its region used.
export function publicationCheck(a: AlertRow, rows: RecoveryRow[]): { ok: boolean; missing: string[] } {
  const missing: string[] = []
  for (const it of shortRangeItems(a)) {
    const r = rows.find(x => x.region === it.region && x.model === it.model && x.point === it.point)
    const got = Date.parse(r?.last_success_at || ''), pub = Date.parse(r?.published_at || '')
    if (!Number.isFinite(got) || !Number.isFinite(pub) || pub < got) missing.push(`${it.region}/${it.model}/${it.point}`)
  }
  return { ok: missing.length === 0, missing }
}

export async function runDispatch(deps: Deps, now: number = Date.now()): Promise<{ status: number; body: Record<string, unknown> }> {
  const nowIso = new Date(now).toISOString()
  const rows = await deps.candidates(nowIso, BATCH)
  const results: Record<string, string> = {}
  let devices: Device[] | null = null

  for (const a of rows) {
    if (a.status === 'pending') {
      const p = policyOf(a)
      if ('skip' in p) {
        results[a.alert_key] = (await deps.update(a.alert_key, { status: 'pending', attempts: a.attempts }, { status: 'skipped', last_error: p.skip }))
          ? 'skipped' : 'not_claimed'
        continue
      }
      const check = publicationCheck(a, await deps.recoveryState(shortRangeItems(a)))
      if (!check.ok) {
        if (now - Date.parse(a.created_at) > PUBLISH_WAIT_MS) {
          const reason = `publication not confirmed within 6 h: ${check.missing.slice(0, 5).join(', ')}`.slice(0, 300)
          results[a.alert_key] = (await deps.update(a.alert_key, { status: 'pending', attempts: a.attempts }, { status: 'skipped', last_error: reason }))
            ? 'skipped' : 'not_claimed'
        } else results[a.alert_key] = 'waiting_publication' // no attempt used; the next run checks again
        continue
      }
    } else if (a.status !== 'failed' || a.attempts >= MAX_ATTEMPTS || Date.parse(a.next_attempt_at || '') > now) {
      results[a.alert_key] = 'not_due'
      continue
    }

    if (!deps.fcmReady()) return { status: 500, body: { ok: false, error: 'FIREBASE_SERVICE_ACCOUNT_JSON unavailable', results } }
    const attempt = a.attempts + 1
    const claimed = await deps.update(a.alert_key, { status: a.status, attempts: a.attempts },
      { status: 'processing', attempts: attempt, last_attempt_at: nowIso, next_attempt_at: null })
    if (!claimed) { results[a.alert_key] = 'not_claimed'; continue }

    devices ??= await deps.adminDevices()
    if (!devices.length) {
      await deps.update(a.alert_key, { status: 'processing' }, { status: 'skipped', last_error: 'No admin push device' })
      results[a.alert_key] = 'skipped'; continue
    }
    let sent = 0, failed = 0
    for (const d of devices) {
      try { if (await deps.send(d, a)) sent++; else failed++ } catch { failed++ }
    }
    if (sent) {
      await deps.update(a.alert_key, { status: 'processing' }, { status: 'sent', sent_at: nowIso, last_error: failed ? `${failed} device delivery failed` : null })
      results[a.alert_key] = 'sent'
    } else {
      const final = attempt >= MAX_ATTEMPTS
      await deps.update(a.alert_key, { status: 'processing' }, { status: 'failed',
        last_error: `${failed} device delivery failed (attempt ${attempt}/${MAX_ATTEMPTS}${final ? ', final' : ''})`,
        next_attempt_at: final ? null : new Date(now + RETRY_DELAY_MS[attempt - 1]).toISOString() })
      results[a.alert_key] = final ? 'failed_final' : 'failed_retry'
    }
  }
  return { status: 200, body: { ok: true, checked: rows.length, results } }
}

export function createHandler(deps: Deps, clock: () => number = Date.now) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return Response.json({ ok: false, error: 'POST required' }, { status: 405 })
    if (!(await deps.authorize(request))) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 })
    try {
      const r = await runDispatch(deps, clock())
      return Response.json(r.body, { status: r.status })
    } catch (e) {
      return Response.json({ ok: false, error: String((e as Error)?.message || e).slice(0, 200) }, { status: 500 })
    }
  }
}
