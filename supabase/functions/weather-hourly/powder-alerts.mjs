// POWDERLINE powder alerts — hourly step of the weather-hourly finalize (runs once per completed hourly run).
// 1. Regions with at least one enabled favourite setting (powder_alert_active_regions).
// 2. Their published forecasts (weather-public bucket, the files the app shows; no weather API call). A file is downloaded
//    only when its manifest sha256 changed: the compact snowfall series is kept in powder_alert_series.
// 3. Snowfall sums over the next 24 / 48 / 72 h from the current hour; a stale file (> 6 h) or a gap in the window is
//    left out (not judged).
// 4. powder_alert_evaluate(): state + outbox rows in ONE transaction, one notification per account, unique per hour.
// 5. Delivery of the queued rows in batches (claim_powder_alert_batch, 50 per batch) through the existing outbox /
//    delivery tables (one delivery row per device, claimed before the FCM call, never sent twice). Rows left over by the
//    time budget, a crash or a retryable FCM error are picked up by the idle ticks (deliverPendingPowderAlerts) within 3 hours.
// Checked and sent around the clock (no quiet hours).
// Pure JavaScript with injected fetch / sender, so it can be checked with Node (scripts/test-powder-alerts.mjs).

export const WINDOWS = [24, 48, 72];
export const STALE_MS = 6 * 3600 * 1000;      // same freshness rule as the app (weather.js STALE_MS)
export const BATCH_SIZE = 50;
export const SEND_BUDGET_MS = 30000;          // inside the Edge wall clock of one finalize invocation
export const IDLE_BUDGET_MS = 20000;          // follow-up delivery on an idle tick
export const FCM_TIMEOUT_MS = 10000;          // one FCM request
const HOUR_MS = 3600 * 1000;
const IN_FLIGHT = 'FCM response not received';
const TIMEOUT = 'FCM timeout (outcome unknown)';
const STUCK_MS = 5 * 60 * 1000;               // an in-flight device row older than this: the sender died mid-request
const POINT_ORDER = ['summit', 'mid', 'base'];

// Same file choice as the app (weather.js loadFrom): validated multi-model first, else Best Match.
const usable = (json, id) => Boolean(json && json.region_id === id && json.hourly && json.current);
export function pickPublished(bm, mm, id) {
  const bmOk = usable(bm, id);
  const mmOk = usable(mm, id) && mm.data_kind === 'powderline_multimodel_service' && mm.multimodel?.validation?.ok === true
    && JSON.stringify(Object.keys(mm.hourly.summit || {})) === JSON.stringify(Object.keys((bmOk ? bm : mm).hourly.summit || {}))
    && (!bmOk || Date.parse(mm.fetched_at) >= Date.parse(bm.fetched_at) - 3600e3);
  if (mmOk) return {json: mm, source: 'multimodel'};
  if (bmOk) return {json: bm, source: 'best_match'};
  return null;
}

// Snowfall (cm per hour) of the summit point (else the first point the file has), with absolute times.
export function seriesOf(json) {
  const hourly = json?.hourly || {};
  const point = POINT_ORDER.find(p => Array.isArray(hourly[p]?.snowfall)) || Object.keys(hourly).find(k => k !== 'time' && Array.isArray(hourly[k]?.snowfall));
  if (!point || !Array.isArray(hourly.time)) return null;
  const times = hourly.time.map(t => Date.parse(t));
  const snow = hourly[point].snowfall.map(v => (typeof v === 'number' && Number.isFinite(v) ? v : null));
  if (times.some(t => !Number.isFinite(t))) return null;
  return {point, times_ms: times, snowfall: snow, fetched_at: json.fetched_at};
}

// Sum over (anchor, anchor + h] for each window; null when the file is stale or any hour in the window is missing.
export function windowSums(series, nowMs) {
  const out = {};
  if (!series) return out;
  const fetched = Date.parse(series.fetched_at || '');
  if (!Number.isFinite(fetched) || nowMs - fetched > STALE_MS) return out;
  const anchor = Math.floor(nowMs / HOUR_MS) * HOUR_MS;
  for (const h of WINDOWS) {
    let sum = 0, hours = 0, gap = false;
    for (let i = 0; i < series.times_ms.length; i++) {
      const t = Number(series.times_ms[i]);
      if (!(t > anchor && t <= anchor + h * HOUR_MS)) continue;
      const v = series.snowfall[i];
      if (v == null || !Number.isFinite(Number(v))) { gap = true; break; }
      sum += Number(v); hours++;
    }
    if (!gap && hours === h) out[h] = Math.round(sum * 10) / 10;
  }
  return out;
}

export function restClient({url, serviceKey, fetchImpl = fetch}) {
  const headers = {apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json'};
  const call = async (path, init = {}) => {
    const res = await fetchImpl(`${url}${path}`, {...init, headers: {...headers, ...(init.headers || {})}});
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
    return {ok: res.ok, status: res.status, body};
  };
  const must = async (path, init) => {
    const r = await call(path, init);
    if (!r.ok) throw new Error(`${path.split('?')[0]}: HTTP ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    return r.body;
  };
  return {
    call,
    rpc: (fn, args = {}) => must(`/rest/v1/rpc/${fn}`, {method: 'POST', body: JSON.stringify(args)}),
    select: (table, query) => must(`/rest/v1/${table}?${query}`, {method: 'GET'}),
    upsert: (table, rows, onConflict) => must(`/rest/v1/${table}?on_conflict=${onConflict}`, {method: 'POST', headers: {prefer: 'resolution=merge-duplicates,return=minimal'}, body: JSON.stringify(rows)}),
    patch: (table, query, values) => must(`/rest/v1/${table}?${query}`, {method: 'PATCH', headers: {prefer: 'return=minimal'}, body: JSON.stringify(values)}),
    publicJson: async path => { const r = await call(`/storage/v1/object/public/weather-public/${path}`, {method: 'GET', headers: {'cache-control': 'no-cache'}}); return r.ok ? r.body : null; }
  };
}

const inList = ids => `(${ids.map(id => `"${String(id).replace(/"/g, '')}"`).join(',')})`;

// Snowfall sums per active region, refreshing the cached series only for changed files.
export async function regionSums(rest, regionIds, nowMs, log = () => {}) {
  const sums = {};
  if (!regionIds.length) return {sums, downloaded: 0};
  const manifest = await rest.publicJson('manifest.json');
  const files = manifest?.files || {};
  const cached = new Map((await rest.select('powder_alert_series', `select=*&region_id=in.${inList(regionIds)}`)).map(r => [r.region_id, r]));
  let downloaded = 0;
  for (const id of regionIds) {
    const bmPath = `weather/${id}.json`, mmPath = `weather-multimodel/${id}.json`;
    const sha = `${files[bmPath]?.sha256 || '-'}|${files[mmPath]?.sha256 || '-'}`;
    if (sha === '-|-') continue; // nothing published for this region
    let series = null;
    const row = cached.get(id);
    if (row && row.sha256 === sha) {
      series = {point: row.point, times_ms: row.times_ms.map(Number), snowfall: row.snowfall, fetched_at: row.fetched_at};
    } else {
      const [bm, mm] = await Promise.all([files[bmPath] ? rest.publicJson(bmPath) : null, files[mmPath] ? rest.publicJson(mmPath) : null]);
      downloaded += (bm ? 1 : 0) + (mm ? 1 : 0);
      const picked = pickPublished(bm, mm, id);
      series = picked ? seriesOf(picked.json) : null;
      if (series) {
        await rest.upsert('powder_alert_series', [{region_id: id, source_path: picked.source === 'multimodel' ? mmPath : bmPath, sha256: sha,
          fetched_at: series.fetched_at, point: series.point, times_ms: series.times_ms, snowfall: series.snowfall, updated_at: new Date(nowMs).toISOString()}], 'region_id');
      }
    }
    const s = windowSums(series, nowMs);
    if (Object.keys(s).length) sums[id] = s;
    else log({powder: 'region_skipped', region: id, reason: series ? 'stale_or_gap' : 'no_data'});
  }
  return {sums, downloaded};
}

// FCM data of a powder alert (strings only). regions: one id -> the app opens that region's weather detail,
// several -> the favourites weather list. Same keys for Android (Capacitor) and the PWA service worker.
export function powderData(event) {
  const regions = Array.isArray(event?.data?.regions) ? event.data.regions.filter(r => typeof r === 'string' && r) : [];
  return {type: 'powder_alert', event_type: 'powder_alert', notification_id: String(event.id), party_id: '', regions: regions.join(','),
    title: String(event.title || ''), body: String(event.body || '')};
}

// Delivers one claimed batch through the existing outbox / delivery tables. send(token, title, body, data) -> Response.
// Duplicate rule: a device is sent to only when it has no delivery row yet, or its earlier attempt failed in a way that
// certainly did not reach FCM (network error before a response, HTTP 429 / 5xx). An attempt whose outcome is unknown
// (timeout, or the sender died after claiming the device) is never repeated: no duplicate, at the cost of a possible miss.
// The outbox row ends 'failed' (retried by the next claim, max 3 attempts, within 3 hours) only for such retryable
// device errors; otherwise 'sent' (at least one device reached) or 'skipped' (nothing more can be done).
// deadline: events not started before it are handed back to the queue (release_powder_alerts) for the next pass.
export async function deliverBatch(rest, events, send, {deadline = Infinity, now = () => Date.now(), timeoutMs = FCM_TIMEOUT_MS} = {}) {
  const stats = {sent: 0, failed: 0, skipped: 0, duplicates: 0, unknown: 0, released: 0};
  const recipients = [...new Set(events.map(e => e.recipient_id).filter(Boolean))];
  const devices = recipients.length
    ? await rest.select('push_devices', `select=id,user_id,token&disabled_at=is.null&user_id=in.${inList(recipients)}`) : [];
  const byUser = new Map();
  for (const d of Array.isArray(devices) ? devices : []) { if (!byUser.has(d.user_id)) byUser.set(d.user_id, []); byUser.get(d.user_id).push(d); }
  const finish = (id, status, error = null) => rest.patch('fcm_notification_outbox', `id=eq.${id}`,
    {status, last_error: error ? String(error).slice(0, 500) : null, completed_at: new Date().toISOString(), locked_at: null});
  const markDelivery = (id, values) => rest.patch('fcm_notification_deliveries', `id=eq.${id}`, values);
  const timed = promise => {
    let timer;
    const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error(TIMEOUT), {timeout: true})), timeoutMs); });
    return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
  };
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (now() >= deadline) {
      const left = events.slice(i).map(e => e.id);
      stats.released += Number(await rest.rpc('release_powder_alerts', {p_ids: left}).catch(() => 0)) || 0;
      break;
    }
    const list = event.recipient_id ? byUser.get(event.recipient_id) || [] : [];
    if (!list.length) { await finish(event.id, 'skipped', event.recipient_id ? 'No registered push token' : 'Recipient account no longer exists'); stats.skipped++; continue; }
    let sent = 0, retryable = 0, final = 0, dup = 0, unknown = 0;
    for (const device of list) {
      // Claim the device row before the network call.
      const claim = await rest.call('/rest/v1/fcm_notification_deliveries', {method: 'POST', headers: {prefer: 'return=representation'},
        body: JSON.stringify({outbox_id: event.id, push_device_id: device.id, status: 'failed', error_message: IN_FLIGHT})});
      let deliveryId = claim.ok ? claim.body?.[0]?.id : null;
      if (!claim.ok && claim.status === 409) {
        const prior = (await rest.select('fcm_notification_deliveries', `select=id,status,error_message,response_code,attempted_at&outbox_id=eq.${event.id}&push_device_id=eq.${device.id}`))?.[0];
        if (prior?.status === 'sent') { dup++; continue; }
        if (!prior?.id || prior.error_message === IN_FLIGHT || prior.error_message === TIMEOUT) {
          // Unknown outcome (possibly delivered): never repeated. A fresh in-flight row belongs to a live sender.
          if (prior?.error_message === IN_FLIGHT && now() - Date.parse(prior.attempted_at || 0) < STUCK_MS) retryable++;
          else unknown++;
          continue;
        }
        const code = Number(prior.response_code) || 0;
        if (code >= 400 && code < 500 && code !== 429) { final++; continue; } // rejected by FCM: repeating cannot help
        await markDelivery(prior.id, {error_message: IN_FLIGHT, response_code: null, attempted_at: new Date().toISOString()});
        deliveryId = prior.id;
      }
      if (!deliveryId) { retryable++; continue; }
      let res;
      try {
        res = await timed(send(device.token, event.title, event.body, powderData(event), {tag: `powder_${event.id}`}));
      } catch (error) {
        if (error?.timeout) { await markDelivery(deliveryId, {error_message: TIMEOUT}); unknown++; }
        else { await markDelivery(deliveryId, {error_message: 'FCM network request failed'}); retryable++; }
        continue;
      }
      if (res.ok) {
        await markDelivery(deliveryId, {status: 'sent', response_code: res.status, error_message: null});
        sent++;
      } else {
        const text = await res.text().catch(() => '');
        const unregistered = res.status === 404 || /UNREGISTERED/i.test(text);
        await markDelivery(deliveryId, {response_code: res.status, error_message: unregistered ? 'FCM token unregistered' : `FCM HTTP ${res.status}`});
        if (unregistered) await rest.patch('push_devices', `id=eq.${device.id}`, {disabled_at: new Date().toISOString()});
        if (res.status === 429 || res.status >= 500) retryable++; else final++;
      }
    }
    const status = retryable ? 'failed' : (sent || dup) ? 'sent' : 'skipped';
    const note = [retryable && `${retryable} retryable`, final && `${final} rejected`, unknown && `${unknown} outcome unknown`].filter(Boolean).join(', ');
    await finish(event.id, status, note ? `device delivery: ${note}` : null);
    stats.sent += sent; stats.failed += retryable + final; stats.duplicates += dup; stats.unknown += unknown;
  }
  return stats;
}

// Claims and delivers batches of 50 until the queue is empty or the time budget is used. One cheap RPC when idle.
// makeSender() is called only when a batch has rows (FCM credentials stay untouched otherwise).
export async function deliverPowderAlerts({rest, makeSender, budgetMs = SEND_BUDGET_MS, now = () => Date.now(), timeoutMs}) {
  const t0 = now(), deadline = t0 + budgetMs;
  const delivery = {batches: 0, sent: 0, failed: 0, skipped: 0, duplicates: 0, unknown: 0, released: 0};
  let send = null;
  while (now() < deadline) {
    const events = (await rest.rpc('claim_powder_alert_batch', {p_limit: BATCH_SIZE})) || [];
    if (!events.length) break;
    try { send ||= await makeSender(); }
    catch (error) { await rest.rpc('release_powder_alerts', {p_ids: events.map(e => e.id)}).catch(() => 0); throw error; }
    const stats = await deliverBatch(rest, events, send, {deadline, now, timeoutMs});
    delivery.batches++;
    for (const k of Object.keys(stats)) delivery[k] += stats[k];
    if (events.length < BATCH_SIZE || stats.released) break;
  }
  return delivery;
}

// The whole hourly step (finalize).
export async function runPowderAlerts({url, serviceKey, runHour, fetchImpl = fetch, makeSender, now = () => Date.now(), log = () => {}, timeoutMs}) {
  const rest = restClient({url, serviceKey, fetchImpl});
  const t0 = now();
  const active = (await rest.rpc('powder_alert_active_regions')) || [];
  const regionIds = active.map(r => (typeof r === 'string' ? r : r?.powder_alert_active_regions)).filter(Boolean);
  const {sums, downloaded} = await regionSums(rest, regionIds, t0, log);
  const evaluation = await rest.rpc('powder_alert_evaluate', {p_run_hour: runHour, p_snow: sums});
  const expired = await rest.rpc('expire_powder_alerts').catch(() => 0);
  const delivery = await deliverPowderAlerts({rest, makeSender, budgetMs: Math.max(0, SEND_BUDGET_MS - (now() - t0)), now, timeoutMs});
  return {status: 'ok', regions: regionIds.length, judged_regions: Object.keys(sums).length, downloaded, evaluation, expired, delivery, ms: now() - t0};
}

// Idle tick: only the follow-up delivery (rows left by the budget, a crash or a retryable error). One RPC when empty.
export async function deliverPendingPowderAlerts({url, serviceKey, fetchImpl = fetch, makeSender, now = () => Date.now(), timeoutMs}) {
  return deliverPowderAlerts({rest: restClient({url, serviceKey, fetchImpl}), makeSender, budgetMs: IDLE_BUDGET_MS, now, timeoutMs});
}
