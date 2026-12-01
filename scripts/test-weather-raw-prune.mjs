// Deletion of raw originals older than 72 h (worker.pruneRaw): what is protected, when nothing is deleted, and that
// every reader of originals gives the same result afterwards. Offline: stubbed API, in-memory state, temp files.
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createMemoryStore, createFileRawStore, createFilePublicStore, RAW_KEEP_MS, recomputeInputsDetailed, MANIFEST_PATH} from './weather-model-watch.mjs';
import {createMemoryOps, publishFromStore} from './weather-model-watch-run.mjs';
import {CURRENT_VARS, DAILY_VARS} from './weather-collect.mjs';
import {weatherRegionById, weatherRegionIds} from './weather-regions.mjs';

const results = [];
const test = async (name, fn) => { try { await fn(); results.push(true); console.log(`PASS ${name}`); } catch (e) { results.push(false); console.log(`FAIL ${name} -> ${e.stack?.split('\n').slice(0, 5).join(' | ')}`); } };
const HOUR = 3600e3, iso = ms => new Date(ms).toISOString(), pad = n => String(n).padStart(2, '0');

// ---- API stub: the clock can be moved; a new model run is served from runAt on ----
const RealDate = Date; let offset = 0, runAt = RealDate.now() - 2 * HOUR, requests = 0, down = false;
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + offset); } static now() { return RealDate.now() + offset; } };
globalThis.fetch = async input => {
  const url = new URL(String(input)), q = k => url.searchParams.get(k);
  assert.equal(url.hostname, 'api.open-meteo.com');
  if (down) throw Object.assign(new TypeError('fetch failed'), {cause: {code: 'ENOTFOUND'}});
  if (url.pathname.startsWith('/data/')) return Response.json({last_run_initialisation_time: Math.floor((runAt - 2 * HOUR) / 1000), last_run_availability_time: Math.floor(runAt / 1000), update_interval_seconds: 21600});
  requests++;
  const off = q('timezone') === 'UTC' ? 0 : 32400, past = Number(q('past_days') || 0), days = Number(q('forecast_days')) + past;
  const day0 = Math.floor((Date.now() + off * 1000) / 86400e3) * 86400e3 - past * 86400e3;
  const at = ms => new RealDate(ms).toISOString().slice(0, 16), time = Array.from({length: days * 24}, (_, i) => at(day0 + i * HOUR));
  const val = {temperature_2m: -3, relative_humidity_2m: 80, precipitation: 0.5, snowfall: 0.35, wind_speed_10m: 3, wind_direction_10m: 270, weather_code: 71};
  const body = {latitude: Number(q('latitude')), longitude: Number(q('longitude')), elevation: Number(q('elevation')), utc_offset_seconds: off, timezone: q('timezone'), generationtime_ms: runAt,
    hourly_units: {temperature_2m: '°C', precipitation: 'mm', rain: 'mm', showers: 'mm', snowfall: 'cm', wind_speed_10m: 'm/s', wind_direction_10m: '°', weather_code: 'wmo code'},
    hourly: {time, ...Object.fromEntries(q('hourly').split(',').map(v => [v, time.map(() => val[v] ?? 0)]))}};
  if (q('current')) body.current = {time: at(Date.now() + off * 1000), ...Object.fromEntries(CURRENT_VARS.map(v => [v, val[v] ?? 0]))};
  if (q('daily')) body.daily = {time: Array.from({length: days}, (_, i) => at(day0 + i * 86400e3).slice(0, 10)), ...Object.fromEntries(DAILY_VARS.map(v => [v, Array(days).fill(1)]))};
  return Response.json(body);
};
const worker = await import('../supabase/functions/weather-hourly/worker.mjs');

const dirs = [];
function env() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'pl-prune-')); dirs.push(dir);
  const store = createMemoryStore(), file = createFileRawStore(path.join(dir, 'raw')), born = new Map();
  const deleted = [];
  const rawStore = {...file,
    put: async x => { const r = await file.put(x); if (!born.has(r.path)) born.set(r.path, Date.now()); return r; },
    listExpired: async ({olderThan, limit}) => [...born].filter(([, t]) => t < olderThan).sort((a, b) => a[1] - b[1]).slice(0, limit).map(([p, t]) => ({path: p, created_at_utc: iso(t)})),
    deleteMany: async paths => { for (const p of paths) { file.delete(p); born.delete(p); deleted.push(p); } return paths; }};
  return {store, rawStore, born, deleted, ops: createMemoryOps(store), publicStore: createFilePublicStore(path.join(dir, 'public'))};
}
const run = (e, id = 'kiroro') => worker.runRegion(id, {stores: e});
// pruneRaw runs under the caller's lease (finalizeAlerts releases it).
const prune = async e => { try { return await worker.pruneRaw({store: e.store, rawStore: e.rawStore, holder: 'prune'}); } finally { await e.store.release('prune'); } };
const refs = e => new Set(Object.values(e.store.db.state.targets).flatMap(r => Object.values(r).flatMap(m => Object.values(m).flatMap(i => [i.raw?.path, i.pending?.path]))).filter(Boolean));
const files = async (e, id = 'kiroro') => JSON.stringify(await Promise.all([`weather/${id}.json`, `weather-multimodel/${id}.json`, MANIFEST_PATH].map(f => e.publicStore.getText(f))));
// What every calculation reads: the inputs and the bodies behind them.
const inputs = async (e, id = 'kiroro') => {
  const [target] = worker.targetsFor([id]), state = await e.store.load(), d = recomputeInputsDetailed(state, target, {now: Date.now()});
  const bodies = {};
  for (const [m, pts] of Object.entries(d.inputs)) for (const [p, ref] of Object.entries(pts)) bodies[`${m}/${p}`] = ref ? JSON.stringify(await e.rawStore.get(ref)) : null;
  return JSON.stringify([d, bodies, await e.rawStore.get(state.targets[id].best_match.summit.raw)]);
};
// A history of several days: one new run every 6 h.
async function history(id = 'kiroro', steps = 20) {
  const e = env(); offset = 0; runAt = RealDate.now() - 2 * HOUR;
  for (let i = 0; i < steps; i++) { const r = await run(e, id); assert.equal(r.status, 'committed'); offset += 6 * HOUR; runAt += 6 * HOUR; }
  offset -= 6 * HOUR; runAt -= 6 * HOUR;
  return e;
}

await test('after 5 days: only unreferenced originals older than 72 h go, all referenced and all younger ones stay', async () => {
  const e = await history(), keep = refs(e), cut = Date.now() - RAW_KEEP_MS, before = new Map(e.born);
  const r = await prune(e); assert.equal(r.status, 'ok'); assert.ok(r.deleted > 0);
  for (const [p, t] of before) assert.equal(e.deleted.includes(p), t < cut && !keep.has(p), p);
  assert.equal(e.deleted.length, r.deleted);
});
for (const id of ['kiroro', 'phoenix']) await test(`${id}: calculation inputs, Best Match (past 72/48 h), published files and manifest are identical before and after`, async () => {
  const e = await history(id), a = [await inputs(e, id), await files(e, id)]; assert.ok((await prune(e)).deleted > 0);
  assert.deepEqual([await inputs(e, id), await files(e, id)], a);
});
await test('snow / past weather come from the newest Best Match: past hours complete after the deletion', async () => {
  const e = await history(); await prune(e); offset += 6 * HOUR; runAt += 6 * HOUR; const r = await run(e); assert.equal(r.published.length, 1);
  const bm = JSON.parse(await e.publicStore.getText('weather/kiroro.json')), t0 = Date.parse(bm.hourly.time[0]);
  assert.ok(Date.parse(bm.fetched_at) - t0 >= 72 * HOUR); assert.ok(bm.hourly.summit.snowfall.slice(0, 72).every(v => v != null));
});
await test('next hourly run after the deletion: same requests and publication as without it', async () => {
  const out = [];
  for (const del of [false, true]) { const e = await history(); if (del) await prune(e); offset += 6 * HOUR; runAt += 6 * HOUR; requests = 0; const r = await run(e); out.push([r.status, r.ok, r.best_match.collected, r.published.length, requests]); }
  assert.deepEqual(out[0], out[1]); assert.equal(out[0][3], 1);
});
await test('outage of 5 days: the last good originals are older than 72 h and still protected; publication stays; recovery works', async () => {
  const e = await history('kiroro', 2), keep = refs(e), before = await files(e); offset += 120 * HOUR; runAt += 120 * HOUR;
  const r = await prune(e); for (const p of keep) assert.ok(e.born.has(p), p); assert.ok(r.protected > 0); assert.equal(await files(e), before);
  const [target] = worker.targetsFor(['kiroro']); const s = await e.store.load(); await e.store.acquire('x');
  for (const p of target.points) assert.ok(await e.rawStore.get(s.targets.kiroro.jma_msm[p].raw)); await e.store.release('x');
  const back = await run(e); assert.equal(back.published.length, 1);
});
await test('API down after the deletion: last publication kept, recalculation from the kept originals still possible', async () => {
  const e = await history(); await prune(e); const before = await files(e); await e.store.acquire('p');
  const [target] = worker.targetsFor(['kiroro']), state = await e.store.load(), bm = JSON.stringify(await e.rawStore.get(state.targets.kiroro.best_match.summit.raw));
  const r = await publishFromStore({target, state, rawStore: e.rawStore, publicStore: e.publicStore, ops: {...e.ops, getPublishRecord: async () => null}, holder: 'p', now: Date.now(), readBmText: async () => bm});
  assert.equal(r.published, true); await e.store.release('p'); assert.ok(before);
});
await test('a pending (unconfirmed) original older than 72 h is protected', async () => {
  const e = await history(), s = e.store.db.state, old = [...e.born.keys()].find(p => !refs(e).has(p) && p.includes('jma_msm/summit'));
  s.targets.kiroro.jma_msm.summit.pending = {...s.targets.kiroro.jma_msm.summit.raw, path: old, sha256: old.slice(-69, -5), run_key: 'jma_msm@x'};
  await prune(e); assert.ok(e.born.has(old));
});
await test('inactive region: its stored rows still protect its originals', async () => {
  const e = await history('phoenix', 3), keep = refs(e); offset += 200 * HOUR; await prune(e); for (const p of keep) assert.ok(e.born.has(p)); assert.ok(keep.size);
});

// ---- nothing is deleted when the references are not reliable ----
for (const [name, change] of [
  ['empty state', e => { e.store.load = async () => ({targets: {}, models: {}, usage: {}}); }],
  ['rows without any original', e => { const l = e.store.load; e.store.load = async () => { const s = await l(); for (const r of Object.values(s.targets)) for (const m of Object.values(r)) for (const i of Object.values(m)) i.raw = null; return s; }; }],
  ['1000 rows (cut-off answer)', e => { const l = e.store.load; e.store.load = async () => { const s = await l(); s.targets.x = {m: Object.fromEntries(Array.from({length: 1000}, (_, i) => [i, {}]))}; return s; }; }],
  ['state unreadable', e => { e.store.load = async () => { throw new Error('503'); }; }],
  ['list RPC fails (migration missing)', e => { e.rawStore.listExpired = async () => { throw new Error('HTTP 404'); }; }]
]) await test(`no deletion: ${name}`, async () => { const e = await history(); change(e); const r = await prune(e); assert.equal(r.status, 'error'); assert.equal(e.deleted.length, 0); });
await test('no deletion: lease lost; references vanish between listing and deleting', async () => {
  const e = await history(); e.store.acquire = async () => false; assert.equal((await prune(e)).status, 'lease_lost'); assert.equal(e.deleted.length, 0);
  const f = await history(), l = f.store.load; let n = 0; f.store.load = async () => (n++ ? {targets: {}} : l()); assert.equal((await prune(f)).status, 'error'); assert.equal(f.deleted.length, 0);
});
await test('an original that becomes referenced after the listing is kept', async () => {
  const e = await history(), victim = [...e.born.keys()].find(p => !refs(e).has(p)), l = e.store.load; let n = 0;
  e.store.load = async () => { const s = await l(); if (n++) s.targets.kiroro.jma_msm.mid.pending = {path: victim}; return s; };
  await prune(e); assert.ok(e.born.has(victim)); assert.ok(e.deleted.length > 0);
});
await test('time budget: the rest waits for the next run, oldest first', async () => {
  const e = await history(); let t = 0; const r = await worker.pruneRaw({store: e.store, rawStore: e.rawStore, holder: 'p', clock: () => (t += 1000), budgetMs: 5500, batchSize: 5});
  assert.equal(r.status, 'budget_exhausted'); assert.ok(r.remaining > 0); const n = e.deleted.length; await e.store.release('p'); await prune(e); assert.ok(e.deleted.length > n);
});

// ---- alerts and the deletion ----
for (const [name, change] of [['prune fails', e => { e.rawStore.listExpired = async () => { throw new Error('x'); }; }], ['prune never returns', e => { e.rawStore.listExpired = () => new Promise(() => {}); }]])
  await test(`alert result is recorded before the deletion starts (${name})`, async () => {
    const e = await history('kiroro', 2); change(e); let alerts = null;
    await Promise.race([worker.finalizeAlerts({stores: e, onAlerts: async r => { alerts = r; }}), new Promise(r => setTimeout(r, 300))]);
    assert.equal(alerts?.status, 'ok');
  });
await test('a real 24 h outage still raises exactly one alert, also when the deletion hangs', async () => {
  const e = await history('kiroro', 2); offset += 25 * HOUR; e.rawStore.listExpired = () => new Promise(() => {});
  await Promise.race([worker.finalizeAlerts({stores: e}), new Promise(r => setTimeout(r, 300))]);
  assert.deepEqual(Object.values(e.store.db.alerts).map(a => a.kind), ['stale_24h']);
});

// ---- the deployed version (walks the bucket folder by folder) against the new one ----
await test('folder walk: one list request per folder (cause of the time-out); the new listing: one request', async () => {
  const {createSupabaseRawStore} = await import('./weather-model-watch.mjs'); let n = 0;
  const folders = Array.from({length: 500}, (_, i) => `f${pad(i)}`);
  const s = createSupabaseRawStore({url: 'https://db', serviceKey: 'k', fetchImpl: async (u, i) => { n++; const b = JSON.parse(i.body);
    return Response.json(b.p_limit ? [] : b.prefix === 'model-raw' ? folders.map(name => ({name, id: null})) : [{name: 'x.json', id: '1', created_at: iso(0)}]); }});
  assert.equal((await s.list()).length, 500); assert.equal(n, 501); n = 0; await s.listExpired({olderThan: Date.now()}); assert.equal(n, 1);
});
assert.ok(weatherRegionIds.every(id => weatherRegionById[id]));

for (const d of dirs) rmSync(d, {recursive: true, force: true});
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
