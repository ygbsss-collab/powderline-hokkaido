// Powder alerts: server step (supabase/functions/weather-hourly/powder-alerts.mjs) and the device setting module
// (dist/powder-alerts.js). No network, no Supabase: fetch / client are mocks. Run: node scripts/test-powder-alerts.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {pickPublished, seriesOf, windowSums, deliverBatch, runPowderAlerts, deliverPendingPowderAlerts, restClient, powderData, STALE_MS} from '../supabase/functions/weather-hourly/powder-alerts.mjs';

let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log('ok -', name); } catch (e) { failures++; console.error('FAIL -', name, '\n ', e?.stack || e); }
}
const HOUR = 3600e3;
const T0 = Date.parse('2026-12-03T03:00:00Z'); // 12:00 KST

function file(id, {snowPerHour = 1, fetchedAt = new Date(T0 - HOUR).toISOString(), gapAt = -1, kind = 'multimodel'} = {}) {
  const time = [], snow = [];
  for (let i = -24; i < 100; i++) { time.push(new Date(T0 + i * HOUR).toISOString().replace('.000Z', '+00:00')); snow.push(i === gapAt ? null : snowPerHour); }
  const hourly = {time, summit: {snowfall: snow, rain: snow.map(() => 0)}, base: {snowfall: snow.map(() => 0)}};
  return {region_id: id, fetched_at: fetchedAt, hourly, current: {summit: {}},
    ...(kind === 'multimodel' ? {data_kind: 'powderline_multimodel_service', multimodel: {validation: {ok: true}}} : {})};
}

await test('24 / 48 / 72 h sums from the current hour; stale file and gaps are left out', () => {
  const s = seriesOf(file('niseko', {snowPerHour: 0.5}));
  assert.equal(s.point, 'summit');
  assert.deepEqual(windowSums(s, T0 + 20 * 60e3), {24: 12, 48: 24, 72: 36});
  const gap = seriesOf(file('niseko', {gapAt: 30}));
  assert.deepEqual(windowSums(gap, T0), {24: 24});                           // gap inside 48 / 72 h only
  const stale = seriesOf(file('niseko', {fetchedAt: new Date(T0 - STALE_MS - 1).toISOString()}));
  assert.deepEqual(windowSums(stale, T0), {});
});

await test('same file choice as the app: validated multi-model, else Best Match', () => {
  const bm = file('kiroro', {kind: 'bm'}), mm = file('kiroro');
  assert.equal(pickPublished(bm, mm, 'kiroro').source, 'multimodel');
  assert.equal(pickPublished(bm, {...mm, multimodel: {validation: {ok: false}}}, 'kiroro').source, 'best_match');
  assert.equal(pickPublished(null, null, 'kiroro'), null);
});

// Minimal PostgREST double for deliveries: unique (outbox_id, push_device_id).
function fakeDb() {
  const db = {deliveries: [], outbox: new Map(), devices: [], disabled: new Set(), fetches: [], files: {}, series: new Map(), claimQueue: [], evaluateArgs: null};
  const json = (status, body) => new Response(body === undefined || status === 204 ? null : JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
  db.fetch = async (url, init = {}) => {
    const u = new URL(url), path = u.pathname, method = init.method || 'GET';
    db.fetches.push(`${method} ${path}`);
    const body = init.body ? JSON.parse(init.body) : null;
    if (path.startsWith('/storage/v1/object/public/weather-public/')) {
      const rel = path.slice('/storage/v1/object/public/weather-public/'.length);
      return rel in db.files ? json(200, db.files[rel]) : json(404, {});
    }
    if (path === '/rest/v1/rpc/powder_alert_active_regions') return json(200, ['niseko', 'kiroro']);
    if (path === '/rest/v1/rpc/powder_alert_evaluate') { db.evaluateArgs = body; return json(200, {status: 'ok', events: 1}); }
    if (path === '/rest/v1/rpc/expire_powder_alerts') return json(200, 0);
    if (path === '/rest/v1/rpc/claim_powder_alert_batch') { db.claims = (db.claims || 0) + 1; return json(200, db.claimQueue.shift() || []); }
    if (path === '/rest/v1/rpc/release_powder_alerts') { db.released = (db.released || []).concat(body.p_ids); return json(200, body.p_ids.length); }
    if (path === '/rest/v1/powder_alert_series') {
      if (method === 'GET') return json(200, [...db.series.values()]);
      for (const row of body) db.series.set(row.region_id, row);
      return json(201);
    }
    if (path === '/rest/v1/push_devices') {
      if (method === 'PATCH') { db.disabled.add(u.searchParams.get('id').slice(3)); return json(204); }
      return json(200, db.devices.filter(d => !db.disabled.has(d.id)));
    }
    if (path === '/rest/v1/fcm_notification_deliveries') {
      if (method === 'POST') {
        if (db.deliveries.some(d => d.outbox_id === body.outbox_id && d.push_device_id === body.push_device_id)) return json(409, {code: '23505'});
        const row = {id: `d${db.deliveries.length + 1}`, ...body};
        db.deliveries.push(row);
        return json(201, [row]);
      }
      if (method === 'PATCH') { const id = u.searchParams.get('id').slice(3); Object.assign(db.deliveries.find(d => d.id === id), body); return json(204); }
      const o = u.searchParams.get('outbox_id').slice(3), p = u.searchParams.get('push_device_id').slice(3);
      return json(200, db.deliveries.filter(d => d.outbox_id === o && d.push_device_id === p));
    }
    if (path === '/rest/v1/fcm_notification_outbox') { const id = u.searchParams.get('id').slice(3); db.outbox.set(id, body); return json(204); }
    return json(404, {message: `unexpected ${method} ${path}`});
  };
  return db;
}

await test('delivery: one row per device claimed before sending; a repeated batch never sends twice; dead token disabled', async () => {
  const db = fakeDb();
  db.devices = [{id: 'p1', user_id: 'A', token: 'tok-A1'}, {id: 'p2', user_id: 'A', token: 'tok-A2'}, {id: 'p3', user_id: 'B', token: 'tok-B1'}];
  const sent = [];
  const send = async (token) => { sent.push(token); return token === 'tok-B1' ? new Response('UNREGISTERED', {status: 404}) : new Response('{}', {status: 200}); };
  const rest = restClient({url: 'https://x.supabase.co', serviceKey: 'k', fetchImpl: db.fetch});
  const events = [{id: 'e1', recipient_id: 'A', title: 't', body: 'b'}, {id: 'e2', recipient_id: 'B', title: 't', body: 'b'}, {id: 'e3', recipient_id: 'C', title: 't', body: 'b'}];
  const s1 = await deliverBatch(rest, events, send);
  assert.deepEqual(sent, ['tok-A1', 'tok-A2', 'tok-B1']);
  assert.deepEqual(s1, {sent: 2, failed: 1, skipped: 1, duplicates: 0, unknown: 0, released: 0});
  // e2: the only device's token is dead (404) -> final, not retried; e3: no device.
  assert.equal(db.outbox.get('e1').status, 'sent'); assert.equal(db.outbox.get('e2').status, 'skipped'); assert.equal(db.outbox.get('e3').status, 'skipped');
  assert.ok(db.disabled.has('p3'));
  // Same event handed out again (e.g. reclaimed after a timeout): devices already sent are not sent again.
  const s2 = await deliverBatch(rest, [events[0]], send);
  assert.equal(sent.length, 3);
  assert.equal(s2.duplicates, 2);
});

await test('hourly step: sums -> evaluate -> batches; files downloaded only when the manifest sha256 changes', async () => {
  const db = fakeDb();
  db.files['manifest.json'] = {files: {'weather/niseko.json': {sha256: 'a'}, 'weather-multimodel/niseko.json': {sha256: 'b'}, 'weather/kiroro.json': {sha256: 'c'}}};
  db.files['weather/niseko.json'] = file('niseko', {kind: 'bm', snowPerHour: 0.2});
  db.files['weather-multimodel/niseko.json'] = file('niseko', {snowPerHour: 1});
  db.files['weather/kiroro.json'] = file('kiroro', {kind: 'bm', snowPerHour: 0.5, fetchedAt: new Date(T0 - 7 * HOUR).toISOString()}); // stale
  db.devices = [{id: 'p1', user_id: 'A', token: 'tok-A1'}];
  db.claimQueue = [[{id: 'e1', recipient_id: 'A', title: 'POWDERLINE 파우더 알림', body: '니세코 24cm'}]];
  let senders = 0;
  const makeSender = async () => { senders++; return async () => new Response('{}', {status: 200}); };
  const r1 = await runPowderAlerts({url: 'https://x.supabase.co', serviceKey: 'k', runHour: '2026-12-03T03:00:00Z', fetchImpl: db.fetch, makeSender, now: () => T0 + 10 * 60e3});
  assert.deepEqual(db.evaluateArgs.p_snow, {niseko: {24: 24, 48: 48, 72: 72}}); // multimodel chosen; kiroro stale -> not judged
  assert.equal('p_quiet' in db.evaluateArgs, false); // checked around the clock
  assert.equal(r1.downloaded, 3); assert.equal(r1.delivery.sent, 1); assert.equal(senders, 1);
  const downloadsBefore = db.fetches.filter(f => f.includes('/weather-public/weather')).length;
  db.claimQueue = [];
  const r2 = await runPowderAlerts({url: 'https://x.supabase.co', serviceKey: 'k', runHour: '2026-12-03T04:00:00Z', fetchImpl: db.fetch, makeSender, now: () => T0 + HOUR});
  // Same sha256 for both regions: the cached series are used, no forecast file is downloaded again.
  assert.equal(db.fetches.filter(f => f.includes('/weather-public/weather')).length - downloadsBefore, 0);
  assert.deepEqual(db.evaluateArgs.p_snow, {niseko: {24: 24, 48: 48, 72: 72}}); // kiroro still stale -> not judged
  assert.equal(r2.delivery.batches, 0); assert.equal(senders, 1); // no rows: FCM credentials never touched
});

await test('FCM failure kinds: network error retried (once, same device row); timeout / 4xx never repeated', async () => {
  const db = fakeDb();
  db.devices = [{id: 'p1', user_id: 'A', token: 'net'}, {id: 'p2', user_id: 'A', token: 'slow'}, {id: 'p3', user_id: 'A', token: 'bad'}];
  const rest = restClient({url: 'https://x.supabase.co', serviceKey: 'k', fetchImpl: db.fetch});
  const calls = [];
  let netDown = true;
  const send = async token => {
    calls.push(token);
    if (token === 'net') { if (netDown) throw new TypeError('fetch failed'); return new Response('{}', {status: 200}); }
    if (token === 'slow') return new Promise(() => {});                       // never answers
    return new Response('INVALID_ARGUMENT', {status: 400});
  };
  const event = {id: 'e1', recipient_id: 'A', title: 't', body: 'b'};
  const s1 = await deliverBatch(rest, [event], send, {timeoutMs: 50});
  assert.equal(db.outbox.get('e1').status, 'failed');                         // retryable (network) -> claimed again later
  assert.match(db.outbox.get('e1').last_error, /1 retryable, 1 rejected, 1 outcome unknown/);
  assert.equal(s1.unknown, 1);
  netDown = false;
  const s2 = await deliverBatch(rest, [event], send, {timeoutMs: 50});        // the retry
  assert.deepEqual(calls, ['net', 'slow', 'bad', 'net']);                     // only the network failure is sent again
  assert.equal(s2.sent, 1); assert.equal(db.outbox.get('e1').status, 'sent');
  assert.equal(db.deliveries.length, 3);                                      // one row per device, reused
  const s3 = await deliverBatch(rest, [event], send, {timeoutMs: 50});        // a third pass changes nothing
  assert.equal(calls.length, 4); assert.equal(s3.duplicates, 1);
});

await test('sender died after claiming a device: that device is not re-sent (no duplicate); fresh in-flight waits', async () => {
  const db = fakeDb();
  db.devices = [{id: 'p1', user_id: 'A', token: 'tok'}];
  db.deliveries.push({id: 'd1', outbox_id: 'e1', push_device_id: 'p1', status: 'failed', error_message: 'FCM response not received', attempted_at: new Date(Date.now() - 10 * 60e3).toISOString()});
  const rest = restClient({url: 'https://x.supabase.co', serviceKey: 'k', fetchImpl: db.fetch});
  const calls = [];
  const s = await deliverBatch(rest, [{id: 'e1', recipient_id: 'A', title: 't', body: 'b'}], async t => { calls.push(t); return new Response('{}'); });
  assert.equal(calls.length, 0); assert.equal(s.unknown, 1); assert.equal(db.outbox.get('e1').status, 'skipped');
  db.deliveries[0].attempted_at = new Date().toISOString();                   // a live sender is on it right now
  await deliverBatch(rest, [{id: 'e1', recipient_id: 'A', title: 't', body: 'b'}], async t => { calls.push(t); return new Response('{}'); });
  assert.equal(calls.length, 0); assert.equal(db.outbox.get('e1').status, 'failed'); // looked at again later, still not sent twice
});

await test('30 s budget: events not started go back to the queue; the idle follow-up sends them; idle with nothing = 1 RPC', async () => {
  const db = fakeDb();
  db.devices = [{id: 'p1', user_id: 'A', token: 'tA'}, {id: 'p2', user_id: 'B', token: 'tB'}];
  const rest = restClient({url: 'https://x.supabase.co', serviceKey: 'k', fetchImpl: db.fetch});
  let clock = 0;
  const events = [{id: 'e1', recipient_id: 'A', title: 't', body: 'b'}, {id: 'e2', recipient_id: 'B', title: 't', body: 'b'}];
  const s = await deliverBatch(rest, events, async () => { clock += 40000; return new Response('{}'); }, {deadline: 30000, now: () => clock});
  assert.equal(s.sent, 1); assert.deepEqual(db.released, ['e2']);
  db.claimQueue = [[events[1]]];
  let senders = 0;
  const r = await deliverPendingPowderAlerts({url: 'https://x.supabase.co', serviceKey: 'k', fetchImpl: db.fetch, makeSender: async () => { senders++; return async () => new Response('{}'); }});
  assert.equal(r.sent, 1); assert.equal(db.outbox.get('e2').status, 'sent');
  const claimsBefore = db.claims, fetchesBefore = db.fetches.length;
  const idle = await deliverPendingPowderAlerts({url: 'https://x.supabase.co', serviceKey: 'k', fetchImpl: db.fetch, makeSender: async () => { senders++; return null; }});
  assert.equal(idle.batches, 0); assert.equal(db.claims - claimsBefore, 1); assert.equal(db.fetches.length - fetchesBefore, 1);
  assert.equal(senders, 1);                                                   // FCM credentials only when there is work
});

// ---- device setting module (dist/powder-alerts.js) ----
const plain = v => JSON.parse(JSON.stringify(v)); // objects from the vm sandbox (other realm)
function device(storage = new Map()) {
  const localStorage = {getItem: k => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k)};
  const ctx = {localStorage, navigator: {onLine: true}, console, addEventListener() {}};
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(new URL('../dist/powder-alerts.js', import.meta.url), 'utf8'), ctx);
  return {api: ctx.PowderlinePowderAlerts, storage};
}
function fakeClient(server, uid, {missing = false} = {}) {
  return {
    rpc: async (fn, a) => {
      if (missing) return {data: null, error: {code: 'PGRST202'}};
      const rows = server.get(uid) || new Map();
      rows.set(a.p_region_id, {region_id: a.p_region_id, enabled: a.p_enabled, threshold_cm: a.p_threshold_cm, window_hours: a.p_window_hours});
      server.set(uid, rows);
      return {data: [...rows.values()], error: null};
    },
    from: () => ({select: async () => (missing ? {data: null, error: {code: '42P01'}} : {data: [...(server.get(uid) || new Map()).values()], error: null})})
  };
}

await test('settings: default OFF 20 cm / 24 h; saved per account; another account never sees them', async () => {
  const server = new Map(), storage = new Map();
  const {api} = device(storage);
  api.setAccount('A', () => fakeClient(server, 'A'));
  assert.deepEqual(plain(api.get('niseko')), {enabled: false, threshold_cm: 20, window_hours: 24, pending: false});
  assert.equal(api.set('niseko', {enabled: true}), true);
  assert.equal(api.set('niseko', {threshold_cm: 15}), false); // only 10 / 20 / 30 / 50
  api.set('niseko', {threshold_cm: 30, window_hours: 72});
  await api.sync();
  assert.deepEqual(server.get('A').get('niseko'), {region_id: 'niseko', enabled: true, threshold_cm: 30, window_hours: 72});
  assert.equal(api.get('niseko').pending, false);
  api.setAccount('B', () => fakeClient(server, 'B'));
  await api.sync();
  assert.equal(api.get('niseko').enabled, false);
  // Second device of A: the server copy arrives.
  const other = device();
  other.api.setAccount('A', () => fakeClient(server, 'A'));
  await other.api.sync();
  assert.deepEqual(plain(other.api.get('niseko')), {enabled: true, threshold_cm: 30, window_hours: 72, pending: false});
});

await test('settings: server tables not installed -> kept on the device as pending, sent after the next login', async () => {
  const server = new Map(), storage = new Map();
  const {api} = device(storage);
  api.setAccount('A', () => fakeClient(server, 'A', {missing: true}));
  api.set('kiroro', {enabled: true, threshold_cm: 10});
  await api.sync();
  assert.equal(api.get('kiroro').pending, true);
  api.forget('A');
  assert.equal(api.get('kiroro').enabled, false);              // signed out: nothing shown
  const again = device(storage);
  again.api.setAccount('A', () => fakeClient(server, 'A'));
  await again.api.sync();
  assert.equal(server.get('A').get('kiroro').threshold_cm, 10); // unsent change delivered at the next login
});

await test('FCM data: regions for the tap target, same keys for Android and the PWA; Android tag per alert', async () => {
  assert.deepEqual(powderData({id: 'e9', title: 'T', body: 'B', data: {regions: ['niseko', 'kiroro']}}),
    {type: 'powder_alert', event_type: 'powder_alert', notification_id: 'e9', party_id: '', regions: 'niseko,kiroro', title: 'T', body: 'B'});
  const db = fakeDb();
  db.devices = [{id: 'p1', user_id: 'A', token: 'tok'}];
  const rest = restClient({url: 'https://x.supabase.co', serviceKey: 'k', fetchImpl: db.fetch});
  const seen = [];
  await deliverBatch(rest, [{id: 'e9', recipient_id: 'A', title: 'T', body: 'B', data: {regions: ['niseko']}}], async (token, title, body, data, options) => { seen.push({data, options}); return new Response('{}'); });
  assert.equal(seen[0].data.regions, 'niseko'); assert.equal(seen[0].options.tag, 'powder_e9');
});

// ---- service worker: Web Push display + tap ----
function loadSw() {
  const handlers = {}, shown = [], opened = [], posted = [];
  const windows = [];
  const self = {
    registration: {scope: 'https://app.example/powderline/', showNotification: async (title, options) => { shown.push({title, options}); }},
    clients: {matchAll: async () => windows, openWindow: async url => { opened.push(url); }, claim: async () => {}},
    addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, location: {origin: 'https://app.example'}
  };
  const ctx = {self, caches: {open: async () => ({addAll: async () => {}, put: async () => {}, match: async () => null}), keys: async () => [], delete: async () => true, has: async () => false, match: async () => null},
    fetch: async () => new Response(''), URL, Response, Request, console, setTimeout, clearTimeout, Promise};
  vm.runInNewContext(fs.readFileSync(new URL('../dist/sw.js', import.meta.url), 'utf8'), ctx);
  const fire = async (type, event) => { let p; event.waitUntil = x => { p = x; }; handlers[type](event); await p; };
  return {fire, shown, opened, windows, posted};
}
await test('service worker: one notification per push (tag = alert id); tap opens the same screen (open app / closed app)', async () => {
  const sw = loadSw();
  const payload = {notification: {title: 'POWDERLINE 파우더 알림', body: '니세코 25cm'}, data: {type: 'powder_alert', notification_id: 'e1', regions: 'niseko'}};
  await sw.fire('push', {data: {json: () => payload}});
  await sw.fire('push', {data: {json: () => payload}});                       // same alert delivered twice
  assert.equal(sw.shown.length, 2); assert.equal(sw.shown[0].options.tag, 'powderline_e1'); assert.equal(sw.shown[1].options.tag, 'powderline_e1'); // replaces, not stacked
  // Closed app: opened with ?powder_alert=<regions>
  await sw.fire('notificationclick', {notification: {close() {}, data: payload.data}});
  assert.match(sw.opened[0], /\?powder_alert=niseko$/);
  // Open app: focused and told which alert was tapped
  const msgs = [];
  sw.windows.push({url: 'https://app.example/powderline/', focus: async () => {}, postMessage: m => msgs.push(m)});
  await sw.fire('notificationclick', {notification: {close() {}, data: {...payload.data, regions: 'niseko,kiroro'}}});
  assert.deepEqual(JSON.parse(JSON.stringify(msgs[0])), {type: 'powderline:notification-click', data: {type: 'powder_alert', notification_id: 'e1', regions: 'niseko,kiroro'}});
  // Local test notification (no data): focus only, as before
  await sw.fire('notificationclick', {notification: {close() {}, data: null}});
  assert.equal(msgs.length, 1);
});

// ---- web-push.js: who may ask for permission / register ----
function webPush({ua, standalone = false, config = null, permission = 'default', pcWeb = false, capacitor = null}) {
  const events = [];
  const ctx = {navigator: {userAgent: ua, maxTouchPoints: 0, serviceWorker: {ready: Promise.resolve({})}, standalone},
    document: {body: {dataset: pcWeb ? {pcWeb: 'true'} : {}}, head: {appendChild() {}}, createElement: () => ({})},
    Notification: {permission, requestPermission: async () => { events.push('prompt'); return 'denied'; }}, PushManager: function () {},
    matchMedia: () => ({matches: standalone}), CustomEvent: class { constructor(n, o) { this.type = n; this.detail = o?.detail; } },
    setTimeout: () => 0, console, Capacitor: capacitor, POWDERLINE_WEB_PUSH: config};
  ctx.window = ctx;
  ctx.dispatchEvent = e => events.push(e.type);
  vm.runInNewContext(fs.readFileSync(new URL('../dist/web-push.js', import.meta.url), 'utf8'), ctx);
  return {api: ctx.PowderlineWebPush, events};
}
const CFG = {firebase: {apiKey: 'a', projectId: 'p', messagingSenderId: '1', appId: 'x'}, vapidKey: 'v'};
await test('web push: PC never prompts / registers; iPhone needs the home-screen app; missing config / denied reported', async () => {
  const pc = webPush({ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', config: CFG});
  assert.equal(pc.api.support(), 'pc');
  await pc.api.enable();
  assert.deepEqual(pc.events, []);                                            // no prompt, no token event
  assert.equal(webPush({ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile', config: CFG, pcWeb: true}).api.support(), 'pc');
  assert.equal(webPush({ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) Safari', config: CFG}).api.support(), 'ios_home_screen');
  assert.equal(webPush({ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) Safari', config: CFG, standalone: true}).api.support(), 'ok');
  assert.equal(webPush({ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile'}).api.support(), 'not_configured');
  assert.equal(webPush({ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile', config: CFG, capacitor: {getPlatform: () => 'android', isNativePlatform: () => true}}).api.support(), 'native');
  const denied = webPush({ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile', config: CFG});
  const st = await denied.api.enable();
  assert.deepEqual(denied.events, ['prompt']); assert.equal(st.status, 'denied');
  assert.equal(webPush({ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile', config: CFG, permission: 'denied'}).api.support(), 'denied');
});

if (failures) { console.error(`${failures} test(s) failed`); process.exit(1); }
console.log('all powder alert tests passed');
