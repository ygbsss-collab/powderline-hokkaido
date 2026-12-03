// Offline tests for supabase/functions/dispatch-weather-admin-alert/handler.ts (real code, fake DB / FCM with the same
// conditional-update semantics as the PostgREST calls in index.ts) + static checks of index.ts and the Cron migration.
// No network, no real push.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = await import(pathToFileURL(path.join(ROOT, 'supabase/functions/dispatch-weather-admin-alert/handler.ts')).href);
const {runDispatch, createHandler, policyOf, MAX_ATTEMPTS, PUBLISH_WAIT_MS} = H;
const results = [];
const test = async (name, fn) => { try { await fn(); results.push({name, pass: true}); } catch (e) { results.push({name, pass: false, error: e.stack?.split('\n').slice(0, 3).join(' | ')}); } };
const MIN = 60e3, HOUR = 3600e3;
const T0 = Date.parse('2026-12-03T03:23:03Z');
const iso = ms => new Date(ms).toISOString();

const jmaItems = [{region: 'kiroro', model: 'jma_msm', point: 'summit'}, {region: 'kiroro', model: 'jma_msm', point: 'base'}, {region: 'niseko', model: 'gfs_seamless', point: 'mid'}];
const alert = (over = {}) => ({alert_key: 'inc:recovered', kind: 'recovered', title: '날씨 데이터 갱신 정상화', body: '복구', items: jmaItems,
  status: 'pending', attempts: 0, created_at: iso(T0), next_attempt_at: null, ...over});

function world({alerts = [alert()], devices = [{id: 'd1', token: 't1'}], fcm = true, deliver = () => true,
  recovery = [{region: 'kiroro', model: 'jma_msm', point: 'summit', last_success_at: iso(T0 - 15 * MIN), published_at: iso(T0 - 12 * MIN)},
    {region: 'kiroro', model: 'jma_msm', point: 'base', last_success_at: iso(T0 - 15 * MIN), published_at: iso(T0 - 12 * MIN)}]} = {}) {
  const db = new Map(alerts.map(a => [a.alert_key, structuredClone(a)]));
  const sends = [];
  const deps = {
    authorize: async req => req.headers.get('x-scheduler-token') === 'ok',
    candidates: async (nowIso, limit) => [...db.values()].filter(a => a.status === 'pending'
      || (a.status === 'failed' && a.attempts < MAX_ATTEMPTS && a.next_attempt_at && Date.parse(a.next_attempt_at) <= Date.parse(nowIso)))
      .sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(0, limit).map(a => structuredClone(a)),
    update: async (k, where, patch) => {
      await null; // yield like a real request, so concurrent runs interleave
      const a = db.get(k);
      if (!a || a.status !== where.status || (where.attempts !== undefined && a.attempts !== where.attempts)) return false;
      Object.assign(a, patch); return true;
    },
    recoveryState: async () => structuredClone(recovery),
    adminDevices: async () => devices,
    fcmReady: () => fcm,
    send: async (d, a) => { await null; sends.push({device: d.id, key: a.alert_key}); return deliver(d, a, sends.length); },
  };
  return {db, sends, deps};
}

await test('policy: 24 h / 48 h alerts are recorded but never sent (skipped + reason)', async () => {
  const w = world({alerts: [alert({alert_key: 'i:stale_24h', kind: 'stale_24h'}), alert({alert_key: 'i:stale_48h', kind: 'stale_48h', created_at: iso(T0 + 1)})]});
  const r = await runDispatch(w.deps, T0 + MIN);
  assert.deepEqual(r.body.results, {'i:stale_24h': 'skipped', 'i:stale_48h': 'skipped'});
  assert.equal(w.sends.length, 0);
  assert.match(w.db.get('i:stale_24h').last_error, /policy: stale_24h/);
  assert.equal(w.db.get('i:stale_24h').attempts, 0);
});
await test('policy: recovery without JMA/KMA items (e.g. GFS / ECMWF only) is not sent', async () => {
  const w = world({alerts: [alert({items: [{region: 'kiroro', model: 'ecmwf_ifs', point: 'mid'}, {region: 'x', model: 'gfs_seamless', point: 'base'}]})]});
  await runDispatch(w.deps, T0 + MIN);
  assert.equal(w.sends.length, 0);
  assert.equal(w.db.get('inc:recovered').status, 'skipped');
  assert.match(w.db.get('inc:recovered').last_error, /without JMA\/KMA/);
});
await test('policy: KMA model ids count as short-range (kma*)', () => {
  assert.deepEqual(policyOf(alert({items: [{region: 'yongpyong', model: 'kma_vsrt', point: 'summit'}]})), {send: true});
});
await test('JMA recovery published -> sent once to every admin device; a second run sends nothing', async () => {
  const w = world({devices: [{id: 'd1', token: 't1'}, {id: 'd2', token: 't2'}]});
  const r1 = await runDispatch(w.deps, T0 + MIN);
  assert.equal(r1.body.results['inc:recovered'], 'sent');
  assert.equal(w.sends.length, 2);
  const a = w.db.get('inc:recovered');
  assert.equal(a.status, 'sent'); assert.equal(a.attempts, 1); assert.equal(a.last_error, null); assert(a.sent_at);
  await runDispatch(w.deps, T0 + 11 * MIN);
  assert.equal(w.sends.length, 2, 'not sent again');
});
await test('duplicate protection: two concurrent runs -> exactly one send', async () => {
  const w = world();
  const [r1, r2] = await Promise.all([runDispatch(w.deps, T0 + MIN), runDispatch(w.deps, T0 + MIN)]);
  assert.equal(w.sends.length, 1);
  assert.deepEqual([r1.body.results['inc:recovered'], r2.body.results['inc:recovered']].sort(), ['not_claimed', 'sent']);
});
await test('recovery not yet published -> waits without using an attempt; published later -> sent', async () => {
  const w = world({recovery: [{region: 'kiroro', model: 'jma_msm', point: 'summit', last_success_at: iso(T0 - 5 * MIN), published_at: iso(T0 - 60 * MIN)},
    {region: 'kiroro', model: 'jma_msm', point: 'base', last_success_at: iso(T0 - 5 * MIN), published_at: iso(T0 - 60 * MIN)}]});
  const r = await runDispatch(w.deps, T0 + MIN);
  assert.equal(r.body.results['inc:recovered'], 'waiting_publication');
  assert.equal(w.db.get('inc:recovered').attempts, 0); assert.equal(w.db.get('inc:recovered').status, 'pending');
  w.deps.recoveryState = async () => [{region: 'kiroro', model: 'jma_msm', point: 'summit', last_success_at: iso(T0 - 5 * MIN), published_at: iso(T0 + 30 * MIN)},
    {region: 'kiroro', model: 'jma_msm', point: 'base', last_success_at: iso(T0 - 5 * MIN), published_at: iso(T0 + 30 * MIN)}];
  await runDispatch(w.deps, T0 + 40 * MIN);
  assert.equal(w.sends.length, 1); assert.equal(w.db.get('inc:recovered').status, 'sent');
});
await test('recovery never confirmed as published within 6 h -> skipped, never sent late', async () => {
  const w = world({recovery: []});
  await runDispatch(w.deps, T0 + PUBLISH_WAIT_MS + MIN);
  assert.equal(w.sends.length, 0);
  assert.equal(w.db.get('inc:recovered').status, 'skipped');
  assert.match(w.db.get('inc:recovered').last_error, /publication not confirmed/);
});
await test('retry: all devices fail -> failed + next_attempt_at (+10 min, +30 min); max 3 sends; then final', async () => {
  const w = world({deliver: () => false});
  let r = await runDispatch(w.deps, T0 + MIN);
  assert.equal(r.body.results['inc:recovered'], 'failed_retry');
  let a = w.db.get('inc:recovered');
  assert.equal(a.status, 'failed'); assert.equal(a.attempts, 1); assert.equal(a.next_attempt_at, iso(T0 + MIN + 10 * MIN));
  r = await runDispatch(w.deps, T0 + 5 * MIN);                       // not due yet
  assert.equal(w.sends.length, 1, 'no send before next_attempt_at');
  r = await runDispatch(w.deps, T0 + 11 * MIN);                      // 2nd attempt
  a = w.db.get('inc:recovered'); assert.equal(a.attempts, 2); assert.equal(a.next_attempt_at, iso(T0 + 11 * MIN + 30 * MIN));
  r = await runDispatch(w.deps, T0 + 41 * MIN);                      // 3rd attempt = final
  assert.equal(r.body.results['inc:recovered'], 'failed_final');
  a = w.db.get('inc:recovered'); assert.equal(a.attempts, MAX_ATTEMPTS); assert.equal(a.next_attempt_at, null); assert.match(a.last_error, /final/);
  await runDispatch(w.deps, T0 + 10 * HOUR);
  assert.equal(w.sends.length, 3, 'never more than 3 sends');
});
await test('retry succeeds on the 2nd attempt -> sent, stops', async () => {
  const w = world({deliver: (d, a, n) => n > 1});
  await runDispatch(w.deps, T0 + MIN);
  await runDispatch(w.deps, T0 + 12 * MIN);
  assert.equal(w.db.get('inc:recovered').status, 'sent'); assert.equal(w.db.get('inc:recovered').attempts, 2);
  await runDispatch(w.deps, T0 + 2 * HOUR);
  assert.equal(w.sends.length, 2);
});
await test('partial delivery (1 of 2 devices) counts as sent, not repeated', async () => {
  const w = world({devices: [{id: 'd1', token: 't1'}, {id: 'd2', token: 't2'}], deliver: d => d.id === 'd1'});
  await runDispatch(w.deps, T0 + MIN);
  const a = w.db.get('inc:recovered');
  assert.equal(a.status, 'sent'); assert.match(a.last_error, /1 device delivery failed/);
  await runDispatch(w.deps, T0 + HOUR);
  assert.equal(w.sends.length, 2);
});
await test('no admin device -> skipped (recorded), nothing sent', async () => {
  const w = world({devices: []});
  await runDispatch(w.deps, T0 + MIN);
  assert.equal(w.db.get('inc:recovered').status, 'skipped'); assert.equal(w.db.get('inc:recovered').last_error, 'No admin push device');
});
await test('FCM not configured -> 500 before any claim (alert stays pending)', async () => {
  const w = world({fcm: false});
  const r = await runDispatch(w.deps, T0 + MIN);
  assert.equal(r.status, 500);
  assert.equal(w.db.get('inc:recovered').status, 'pending'); assert.equal(w.db.get('inc:recovered').attempts, 0);
});
await test('a row stuck in processing (crash after claim) is never re-sent automatically', async () => {
  const w = world({alerts: [alert({status: 'processing', attempts: 1})]});
  await runDispatch(w.deps, T0 + 5 * HOUR);
  assert.equal(w.sends.length, 0);
});
await test('handler: GET -> 405, missing / wrong token -> 401, valid token -> 200', async () => {
  const w = world();
  const h = createHandler(w.deps, () => T0 + MIN);
  assert.equal((await h(new Request('https://x/', {method: 'GET'}))).status, 405);
  assert.equal((await h(new Request('https://x/', {method: 'POST'}))).status, 401);
  assert.equal((await h(new Request('https://x/', {method: 'POST', headers: {'x-scheduler-token': 'bad'}}))).status, 401);
  const ok = await h(new Request('https://x/', {method: 'POST', headers: {'x-scheduler-token': 'ok'}}));
  assert.equal(ok.status, 200); assert.equal((await ok.json()).results['inc:recovered'], 'sent');
});
await test('index.ts: scheduler token via RPC, retry filter, Android tag = alert_key, no secrets logged', () => {
  const src = readFileSync(path.join(ROOT, 'supabase/functions/dispatch-weather-admin-alert/index.ts'), 'utf8');
  assert(src.includes("rpc('weather_watch_validate_scheduler_token'"));
  assert(/status\.eq\.pending,and\(status\.eq\.failed,attempts\.lt\.\$\{MAX_ATTEMPTS\},next_attempt_at\.lte\./.test(src));
  assert(src.includes('{ tag: alert.alert_key }'));
  assert(!/console\.(log|error)\([^)]*token/i.test(src));
});
await test('migration: 2 backlog alerts skipped (no delete), own Cron job with the Vault token, weather-hourly untouched', () => {
  const sql = readFileSync(path.join(ROOT, 'supabase/migrations/20261203050000_weather_admin_alert_dispatch_cron.sql'), 'utf8');
  const body = sql.replace(/--.*$/gm, '');
  assert(/^\s*begin;/m.test(body) && /^\s*commit;/m.test(body));
  assert(!/\bdelete\s+from\b|\btruncate\b|\bdrop\s+table\b/i.test(body));
  assert(body.includes("'2026-12-02T19:23:02.712Z:stale_24h', '2026-12-02T19:23:02.712Z:recovered'") && /status = 'skipped'/.test(body) && /and status = 'pending'/.test(body));
  assert(/cron\.schedule\('powderline-weather-admin-alert-dispatch', '\*\/10 \* \* \* \*'/.test(body));
  assert(body.includes('/functions/v1/dispatch-weather-admin-alert') && body.includes('powderline_weather_watch_scheduler_token'));
  assert(!/powderline-weather-hourly|alter_job/.test(body), 'weather collection job not changed');
  const worker = readFileSync(path.join(ROOT, 'supabase/functions/weather-hourly/worker.mjs'), 'utf8') + readFileSync(path.join(ROOT, 'supabase/functions/weather-hourly/index.ts'), 'utf8');
  assert(!worker.includes('dispatch-weather-admin-alert'), 'weather-hourly does not call the dispatcher');
});

for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.error ? ` -> ${r.error}` : ''}`);
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`);
process.exitCode = results.every(r => r.pass) ? 0 : 1;
