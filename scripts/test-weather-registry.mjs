// Automatic weather registration (weather-registry.mjs + supabase/functions/weather-hourly/worker.mjs). Offline: every
// request goes to a stub, state lives in memory, files in the OS temp directory.
// Optional real ski data of Tomamu: TOMAMU_GEOJSON=<file> node scripts/test-weather-registry.mjs
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, readFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as R from './weather-registry.mjs';
import {createMemoryStore, createFileRawStore, createFilePublicStore, MANIFEST_PATH, evaluateAlerts} from './weather-model-watch.mjs';
import {createMemoryOps} from './weather-model-watch-run.mjs';
import {weatherRegionById, weatherRegionIds, expectedPoints} from './weather-regions.mjs';
import {validateWeather} from './weather-pipeline.mjs';
import {CURRENT_VARS, HOURLY_VARS, DAILY_VARS} from './weather-collect.mjs';

const results = [];
const test = async (name, fn) => { try { await fn(); results.push(true); console.log(`PASS ${name}`); } catch (e) { results.push(false); console.log(`FAIL ${name} -> ${e.stack?.split('\n').slice(0, 6).join(' | ')}`); } };
const HOUR = 3600e3, iso = ms => new Date(ms).toISOString();

// ---- offline network ----
const calls = [];
const RUN_AVAILABLE = Math.floor((Date.now() - 2 * HOUR) / 1000); // one fixed model run for the whole test
let failForecast = false;
const pad = n => String(n).padStart(2, '0');
globalThis.fetch = async (input) => {
  const url = new URL(String(input));
  if (url.hostname !== 'api.open-meteo.com') throw new Error(`unexpected request ${url.hostname}`);
  if (url.pathname.startsWith('/data/')) {
    const avail = RUN_AVAILABLE;
    return Response.json({last_run_initialisation_time: avail - 2 * 3600, last_run_availability_time: avail, update_interval_seconds: url.pathname.includes('jma') ? 10800 : 21600});
  }
  const q = k => url.searchParams.get(k);
  calls.push({model: q('models'), lat: q('latitude'), lng: q('longitude'), elevation: q('elevation'), days: q('forecast_days'), past: q('past_days'), tz: q('timezone')});
  if (failForecast) return Response.json({error: true, reason: 'bad request'}, {status: 400});
  const off = q('timezone') === 'UTC' ? 0 : 32400;
  const local = ms => { const d = new Date(ms + off * 1000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const day0 = Math.floor((Date.now() + off * 1000) / 86400e3) * 86400e3 - off * 1000 - Number(q('past_days') || 0) * 86400e3;
  const days = Number(q('forecast_days')) + Number(q('past_days') || 0);
  const time = Array.from({length: days * 24}, (_, i) => local(day0 + i * HOUR));
  const val = {temperature_2m: -3, apparent_temperature: -6, relative_humidity_2m: 80, precipitation: 0.5, rain: 0, showers: 0, snowfall: 0.35, snow_depth: 1,
    wind_speed_10m: 3, wind_gusts_10m: 6, wind_direction_10m: 270, shortwave_radiation: 10, weather_code: 71};
  const unit = {temperature_2m: '°C', apparent_temperature: '°C', relative_humidity_2m: '%', precipitation: 'mm', rain: 'mm', showers: 'mm', snowfall: 'cm', snow_depth: 'm',
    wind_speed_10m: 'm/s', wind_gusts_10m: 'm/s', wind_direction_10m: '°', shortwave_radiation: 'W/m²', weather_code: 'wmo code'};
  const body = {latitude: Number(q('latitude')), longitude: Number(q('longitude')), elevation: Number(q('elevation')), utc_offset_seconds: off, timezone: q('timezone'),
    hourly_units: unit, current_units: unit, daily_units: {}, hourly: {time, ...Object.fromEntries(q('hourly').split(',').map(v => [v, time.map(() => val[v])]))}};
  if (q('current')) body.current = {time: local(Math.floor(Date.now() / 900e3) * 900e3), interval: 900, ...Object.fromEntries(CURRENT_VARS.map(v => [v, val[v]]))};
  if (q('daily')) body.daily = {time: Array.from({length: days}, (_, i) => local(day0 + i * 86400e3).slice(0, 10)), ...Object.fromEntries(DAILY_VARS.map(v => [v, Array(days).fill(1)]))};
  return Response.json(body);
};
assert.ok(HOURLY_VARS.length);
const worker = await import('../supabase/functions/weather-hourly/worker.mjs');

// ---- fixtures ----
const NOW = Date.parse('2026-12-01T06:30:00Z');
const statics = () => weatherRegionIds.map(id => ({id, label: id, is_active: true, center_lat: 43, center_lng: 142, ski_data_status: 'ready', created_at: '2026-11-09'}));
const region = (id, o = {}) => ({id, label: id, is_active: true, center_lat: 43.064754, center_lng: 142.613618, bbox: [142.587069, 43.053664, 142.642541, 43.082357],
  ski_data_status: 'ready', ski_data_completed_at: '2026-11-25T09:00:25Z', ski_data_requested_at: '2026-11-25T08:54:38Z', created_at: '2026-11-25T08:54:38Z', updated_at: '2026-11-25T09:00:25Z', ...o});
const TOMAMU = region('region_31fehpsg');
const DONGTAN = region('region_5n0cllub', {center_lat: 37.180727, center_lng: 127.091648, bbox: [127.087393, 37.17769, 127.094026, 37.184017], ski_data_status: 'empty', created_at: '2026-11-14T12:34:27Z'});
const area = name => ({properties: {name}});
const line = (type, coords, o = {}) => ({type: 'Feature', geometry: {type: 'LineString', coordinates: coords},
  properties: {id: `${type}-${coords[0][2]}`, type, status: 'operating', skiAreas: [area('Tomamu Ski Resort')], ...(type === 'run' ? {uses: ['downhill']} : {}), ...o}});
const geo = () => ({features: [
  line('lift', [[142.6232633, 43.0650021, 586.3], [142.6073, 43.0749, 1080]]), line('lift', [[142.61, 43.07, 700], [142.5973342, 43.0782225, 1171.6]]),
  line('run', [[142.5973342, 43.0782225, 1170], [142.6131803, 43.0783501, 879], [142.62, 43.066, 590]])]});
const DEM = {'43.064754': 590, '37.180727': 48.2};
let demCalls = 0, demFail = false;
const fetchDem = async coords => { demCalls++; if (demFail) throw new Error('down');
  return coords.map(([lng, lat]) => DEM[String(lat)] ?? (Math.abs(lat - 43.078223) < 1e-5 ? 1165 : Math.abs(lat - 43.07835) < 1e-5 ? 870 : Math.abs(lat - 43.065002) < 1e-5 ? 590 : 100)); };

// In-memory weather_regions with the client interface of createRegistryClient.
function db(extra = [TOMAMU, DONGTAN], {only = null, geojson = {region_31fehpsg: geo()}} = {}) {
  const d = {settings: {enabled: true, only_regions: only}, catalog: [...statics(), ...structuredClone(extra)], registry: [], geojson, used: 0, now: NOW};
  const row = id => d.registry.find(r => r.region_id === id);
  d.row = row;
  d.reg = id => d.catalog.find(r => r.id === id);
  d.client = {load: async () => structuredClone({settings: d.settings, catalog: d.catalog, registry: d.registry}),
    claim: async id => { let r = row(id); if (r && Date.parse(r.claimed_until || '') > d.now) return false;
      if (!r) d.registry.push(r = {region_id: id, status: 'pending', reason: null, points: [], attempts: 0}); r.claimed_until = iso(d.now + 180e3); return true; },
    save: async ({region_id, ...f}) => { Object.assign(row(region_id), f); }, sync: async c => { const r = row(c.region_id); if (r.status === c.from) Object.assign(r, c.patch); },
    usedToday: async () => d.used, geojson: async id => { const g = d.geojson[id]; if (g === 'down') throw new Error('503'); return g ?? null; }};
  d.ctx = async () => ({...R.buildContext(await d.client.load()), client: d.client});
  d.store = createMemoryStore();
  let n = 0;
  d.tick = async () => { d.now += 60e3; return R.maintainRegistry({ctx: await d.ctx(), client: d.client, store: d.store, fetchDem, holder: `t${++n}-${Math.random()}`, now: d.now}); };
  d.settle = async (max = 60) => { for (let i = 0; i < max; i++) { const r = await d.tick(); if (!r.synced.length && !r.registered) return i; } throw new Error('registry does not settle'); };
  return d;
}
const types = r => r.points.map(p => p.point_type).join('|');

// ---- registration ----
await test('Tomamu -> JP, three ski points; Dongtan -> KR, one centre point; both collected after the 15 regions', async () => {
  const d = db(); await d.settle();
  const t = d.row('region_31fehpsg'), k = d.row('region_5n0cllub');
  assert.deepEqual([t.status, t.country, t.timezone, t.point_mode, types(t)], ['ready', 'JP', 'Asia/Tokyo', 'ski', 'summit|mid|base']);
  assert.deepEqual(t.points.map(p => p.elevation), [1171.6, 879, 586.3]);
  assert.deepEqual([k.status, k.country, k.timezone, k.point_mode, types(k), k.reason], ['ready', 'KR', 'Asia/Seoul', 'center', 'summit', 'ski_data_empty']);
  assert.deepEqual([k.points[0].latitude, k.points[0].longitude, k.points[0].elevation], [37.180727, 127.091648, 48.2]);
  const ids = (await d.ctx()).ids;
  assert.deepEqual(ids.slice(0, 15), weatherRegionIds);
  assert.deepEqual([...ids.slice(15)].sort(), ['region_31fehpsg', 'region_5n0cllub']);
});
await test('any other new region follows the same steps (no id in code); a settled registry makes no DEM request', async () => {
  const d = db([]); d.catalog.push(region('region_new1', {center_lat: 36.7, center_lng: 137.8, bbox: null, ski_data_status: 'not_requested'}));
  await d.settle(); assert.equal(d.row('region_new1').status, 'ready'); assert.equal(d.row('region_new1').point_mode, 'center');
  const before = demCalls; for (let i = 0; i < 5; i++) await d.tick(); assert.equal(demCalls, before);
});
await test('the 15 regions are never registered; label / view edits cause no new registration', async () => {
  const d = db(); await d.settle(); assert.ok(d.registry.every(r => !weatherRegionIds.includes(r.region_id)));
  const before = demCalls; d.reg('region_31fehpsg').label = 'x'; d.reg('region_31fehpsg').updated_at = iso(d.now); await d.settle(); assert.equal(demCalls, before);
});
await test('switch off / tables missing = exactly the 15 regions, also when one is inactive', async () => {
  for (const data of [null, {settings: {enabled: false}, catalog: [], registry: []}]) {
    const c = R.buildContext(data); assert.deepEqual(c.ids, weatherRegionIds); assert.equal(c.enabled, false); assert.equal(c.dynamic.size, 0);
  }
  const d = db(); d.settings.enabled = false; assert.equal(await d.settle(), 0); assert.equal(d.registry.length, 0);
});
await test('only_regions: staged rollout registers the listed region only', async () => {
  const d = db(undefined, {only: ['region_31fehpsg']}); await d.settle();
  assert.deepEqual(d.registry.map(r => r.region_id), ['region_31fehpsg']);
  d.settings.only_regions = null; await d.settle(); assert.equal(d.row('region_5n0cllub').status, 'ready');
});
await test('concurrent registration: claim lets one worker through (one DEM request)', async () => {
  const d = db([DONGTAN]); const ctx = await d.ctx(), before = demCalls;
  const run = h => R.maintainRegistry({ctx, client: d.client, store: d.store, fetchDem, holder: h, now: d.now});
  await Promise.all([run('a'), run('b')]); assert.equal(demCalls - before, 1);
});
await test('a worker that died after the claim is taken over when the claim expires', async () => {
  const d = db([DONGTAN]); await d.client.claim('region_5n0cllub'); await d.tick(); assert.equal(d.row('region_5n0cllub').status, 'pending');
  d.now += 4 * 60e3; await d.settle(); assert.equal(d.row('region_5n0cllub').status, 'ready');
});

// ---- fallbacks and automatic change of mode ----
for (const [name, make, reason] of [
  ['no operating lift', () => ({features: [line('run', [[142.6, 43.07, 900], [142.61, 43.07, 700]])]}), 'no_operating_lift'],
  ['two equal ski areas', () => { const g = geo(); g.features[0].properties.skiAreas = [area('Other')]; return g; }, 'ski_area_ambiguous'],
  ['lifts without ski area', () => { const g = geo(); g.features.forEach(f => { f.properties.skiAreas = []; }); return g; }, 'ski_area_ambiguous'],
  ['no run near the middle', () => { const g = geo(); g.features[2].geometry.coordinates.splice(1, 1); return g; }, 'mid_not_confirmed'],
  ['no run at all', () => { const g = geo(); g.features.pop(); return g; }, 'points_incomplete'],
  ['DEM differs by more than 50 m', () => { const g = geo(); g.features[1].geometry.coordinates[1][2] = 1271.6; g.features[2].geometry.coordinates[1][2] = 929; return g; }, 'dem_mismatch'],
  ['broken GeoJSON', () => ({features: 'x'}), 'no_operating_lift']
]) await test(`ski derivation fails (${name}) -> centre point, looked at again after 24 h, changes to ski by itself`, async () => {
  const d = db([TOMAMU], {geojson: {region_31fehpsg: make()}}); await d.settle();
  const r = d.row('region_31fehpsg'); assert.deepEqual([r.status, r.point_mode, r.reason], ['ready', 'center', reason]);
  d.geojson.region_31fehpsg = geo(); await d.settle(); assert.equal(r.point_mode, 'center');
  d.now += 25 * HOUR; await d.settle(); assert.deepEqual([r.status, r.point_mode, r.reason], ['ready', 'ski', null]);
});
await test('ski data becomes ready later (new version) -> ski at once; GeoJSON unavailable -> centre, retried after 1 h', async () => {
  const d = db([region('region_31fehpsg', {ski_data_status: 'failed'})]); await d.settle();
  const r = d.row('region_31fehpsg'); assert.equal(r.point_mode, 'center');
  d.geojson.region_31fehpsg = 'down'; Object.assign(d.reg('region_31fehpsg'), {ski_data_status: 'ready', ski_data_completed_at: iso(d.now)});
  await d.settle(); assert.deepEqual([r.point_mode, r.reason], ['center', 'ski_geojson_unavailable']);
  d.geojson.region_31fehpsg = geo(); d.now += HOUR; await d.settle(); assert.equal(r.point_mode, 'ski');
});
await test('ski data pending: waits up to 3 h, then the centre point; ready afterwards -> ski', async () => {
  const d = db([region('region_31fehpsg', {ski_data_status: 'pending', ski_data_requested_at: iso(NOW)})]);
  await d.settle(); assert.equal(d.registry.length, 0);
  d.now += 3 * HOUR; await d.settle(); assert.equal(d.row('region_31fehpsg').point_mode, 'center');
  Object.assign(d.reg('region_31fehpsg'), {ski_data_status: 'ready', ski_data_completed_at: iso(d.now)}); await d.settle(); assert.equal(d.row('region_31fehpsg').point_mode, 'ski');
});
await test('DEM down: nothing collected, backoff 1 h, no request in between, then registered', async () => {
  const d = db([DONGTAN]); demFail = true; await d.tick(); const r = d.row('region_5n0cllub');
  assert.deepEqual([r.status, r.reason, r.attempts], ['needs_review', 'dem_unavailable', 1]);
  const before = demCalls; for (let i = 0; i < 10; i++) await d.tick(); assert.equal(demCalls, before);
  demFail = false; d.now += HOUR; await d.settle(); assert.equal(r.status, 'ready'); assert.equal(r.attempts, 0);
});
await test('country outside KR / JP -> needs_review, no request', async () => {
  const before = demCalls, d = db([region('region_us', {center_lat: 39.6, center_lng: -106.3, bbox: null, ski_data_status: 'empty'})]); await d.settle();
  assert.deepEqual([d.row('region_us').status, d.row('region_us').reason], ['needs_review', 'country_undetermined']); assert.equal(demCalls, before);
});
await test('DEM requests are counted in the daily usage; none when the daily reserve is used up', async () => {
  const d = db(); await d.settle(); assert.equal(Object.values(d.store.db.usage)[0].forecast_weighted, 5); // 4 + 1 coordinates
  const e = db([DONGTAN]); e.used = 6999; const before = demCalls; await e.tick(); assert.equal(demCalls, before); assert.equal(e.row('region_5n0cllub').reason, 'api_budget');
});

// ---- coordinates, activation, duplicates ----
await test('centre moved -> new point and points_changed_at; ski region with moved view centre keeps its points', async () => {
  const d = db(); await d.settle(); const k = d.row('region_5n0cllub'), t = d.row('region_31fehpsg'), k0 = k.points_changed_at, t0 = t.points_changed_at;
  Object.assign(d.reg('region_5n0cllub'), {center_lat: 37.181}); Object.assign(d.reg('region_31fehpsg'), {center_lat: 43.065}); await d.settle();
  assert.equal(k.points[0].latitude, 37.181); assert.ok(k.points_changed_at > k0); assert.equal(t.points_changed_at, t0);
});
await test('bbox moved while ski data is pending: old ski points outside the new bbox are dropped at once', async () => {
  const d = db([TOMAMU]); await d.settle();
  Object.assign(d.reg('region_31fehpsg'), {center_lat: 43.2, center_lng: 142.9, bbox: [142.8, 43.1, 143, 43.3], ski_data_status: 'pending', ski_data_requested_at: iso(d.now)});
  await d.settle(); const r = d.row('region_31fehpsg'); assert.deepEqual([r.point_mode, r.points[0].latitude], ['center', 43.2]);
});
await test('bbox slightly changed while pending: the points stay until the new data is ready', async () => {
  const d = db([TOMAMU]); await d.settle(); Object.assign(d.reg('region_31fehpsg'), {bbox: [142.58, 43.05, 142.65, 43.09], ski_data_status: 'pending', ski_data_requested_at: iso(d.now)});
  await d.settle(); assert.equal(d.row('region_31fehpsg').point_mode, 'ski');
});
await test('inactive: not in the list at once; reactivated: ready again with fresh points_changed_at', async () => {
  const d = db(); await d.settle(); const k = d.row('region_5n0cllub'), k0 = k.points_changed_at;
  d.reg('region_5n0cllub').is_active = false; assert.ok(!(await d.ctx()).ids.includes('region_5n0cllub'));
  await d.settle(); assert.equal(k.status, 'inactive');
  d.reg('region_5n0cllub').is_active = true; await d.settle(); assert.equal(k.status, 'ready'); assert.ok(k.points_changed_at > k0); assert.ok((await d.ctx()).ids.includes('region_5n0cllub'));
});
await test('one of the 15 inactive / deleted -> not collected; reactivated -> back at its place', async () => {
  const d = db([]); d.reg('phoenix').is_active = false; d.catalog = d.catalog.filter(r => r.id !== 'abcdef');
  assert.deepEqual((await d.ctx()).ids, weatherRegionIds.filter(id => !['phoenix', 'abcdef'].includes(id)));
  d.reg('phoenix').is_active = true; assert.deepEqual((await d.ctx()).ids, weatherRegionIds.filter(id => id !== 'abcdef'));
});
await test('same point in a second region -> needs_review (no request); free again -> collected automatically', async () => {
  const d = db([DONGTAN, {...DONGTAN, id: 'region_copy', created_at: '2026-11-30T00:00:00Z'}]); await d.settle();
  assert.deepEqual([d.row('region_copy').status, d.row('region_copy').reason], ['needs_review', 'duplicate_point']);
  assert.ok(!(await d.ctx()).ids.includes('region_copy'));
  d.reg('region_5n0cllub').is_active = false; await d.settle(); assert.deepEqual([d.row('region_copy').status, d.row('region_copy').reason], ['ready', null]);
  d.reg('region_5n0cllub').is_active = true; await d.settle(); assert.equal(d.row('region_5n0cllub').reason, 'duplicate_point');
  assert.equal((await d.ctx()).ids.length, 16);
});
await test('a point identical to one of the 15 regions is refused', () => {
  const p = weatherRegionById.kiroro.points[0];
  const a = R.admit({settings: {}, catalog: [region('region_x')], registry: [{region_id: 'region_x', status: 'pending', country: 'JP', point_mode: 'center', points: [{...p, point_type: 'summit'}]}]});
  assert.equal(a.status.get('region_x').reason, 'duplicate_point');
});
await test('catalogue unreadable / empty -> error (tick skipped), never a guessed list', async () => {
  assert.throws(() => R.buildContext({settings: {enabled: true}, catalog: [], registry: []}));
  const c = s => R.createRegistryClient({url: 'https://db', serviceKey: 'k', fetchImpl: async () => new Response(s[1], {status: s[0]})});
  await assert.rejects(c([500, 'x']).load()); assert.equal(await c([404, '{"code":"PGRST205"}']).load(), null); await assert.rejects(c([404, 'x']).load());
});

// ---- coordinates changed, DEM verification fails: held ----
const moved = {center_lat: 37.181};
await test('centre moved: the old coordinate is out of the list at once, before any registration step', async () => {
  const d = db(); await d.settle(); Object.assign(d.reg('region_5n0cllub'), moved);
  const ctx = await d.ctx(); assert.ok(!ctx.ids.includes('region_5n0cllub')); assert.ok(ctx.ids.includes('region_31fehpsg')); assert.equal(ctx.ids.length, 16);
});
for (const [name, fail] of [['DEM down', async () => { throw new Error('x'); }], ['DEM without a value', async c => c.map(() => NaN)], ['DEM answer too short', async () => []]])
  await test(`centre moved + ${name}: held, retried every hour, resumed by itself at the NEW coordinate`, async () => {
    const d = db([DONGTAN]); await d.settle(); const r = d.row('region_5n0cllub'); Object.assign(d.reg('region_5n0cllub'), moved);
    let dem = 0; const failing = async c => { dem++; return fail(c); };
    const step = async () => { d.now += 60e3; return R.maintainRegistry({ctx: await d.ctx(), client: d.client, store: d.store, fetchDem: failing, holder: String(Math.random()), now: d.now}); };
    for (let h = 1; h <= 8; h++) {
      await step(); assert.deepEqual([r.status, r.reason, dem], ['needs_review', 'coordinates_unverified', h]);
      for (let i = 0; i < 5; i++) await step();
      assert.equal(dem, h, 'one request per hour'); assert.ok(!(await d.ctx()).ids.includes('region_5n0cllub')); d.now += HOUR;
    }
    const before = r.points_changed_at; await d.settle();
    assert.deepEqual([r.status, r.reason, r.points[0].latitude, r.attempts], ['ready', 'ski_data_empty', 37.181, 0]); assert.ok(r.points_changed_at > before);
    assert.ok((await d.ctx()).ids.includes('region_5n0cllub'));
  });
await test('held: off and on again stays held; coordinates set back are verified again before collection', async () => {
  const d = db([DONGTAN]); await d.settle(); const r = d.row('region_5n0cllub'), g = d.reg('region_5n0cllub'); Object.assign(g, moved); demFail = true; await d.tick();
  g.is_active = false; await d.settle(); assert.equal(r.status, 'inactive');
  g.is_active = true; await d.settle(); assert.deepEqual([r.status, r.reason], ['needs_review', 'coordinates_unverified']);
  g.center_lat = DONGTAN.center_lat; assert.ok(!(await d.ctx()).ids.includes('region_5n0cllub'));
  demFail = false; d.now += HOUR; await d.settle(); assert.equal(r.status, 'ready'); assert.ok((await d.ctx()).ids.includes('region_5n0cllub'));
});
await test('ski region: changed bbox / centre inside the old area + DEM down -> held, resumed with three points', async () => {
  for (const change of [{center_lat: 43.065}, {bbox: [142.58, 43.05, 142.65, 43.09]}]) {
    const d = db([TOMAMU]); await d.settle(); const r = d.row('region_31fehpsg'); Object.assign(d.reg('region_31fehpsg'), change); demFail = true; await d.tick(); demFail = false;
    assert.deepEqual([r.status, r.reason], ['needs_review', 'coordinates_unverified']); assert.ok(!(await d.ctx()).ids.includes('region_31fehpsg'));
    d.now += HOUR; await d.settle(); assert.deepEqual([r.status, r.point_mode, r.reason], ['ready', 'ski', null]);
  }
});
await test('lift beyond the bbox: collected as long as the coordinates do not change (never held by mistake)', async () => {
  const d = db([region('region_31fehpsg', {bbox: [142.6, 43.06, 142.63, 43.08]})]); await d.settle(); const r = d.row('region_31fehpsg');
  assert.equal(r.point_mode, 'ski'); assert.ok(r.points.some(p => p.longitude < 142.6)); assert.ok((await d.ctx()).ids.includes('region_31fehpsg'));
  d.reg('region_31fehpsg').bbox = [142.6, 43.06, 142.63, 43.0801]; assert.ok(!(await d.ctx()).ids.includes('region_31fehpsg'));
});
await test('API budget used up after a coordinate change -> held as well (nothing verified)', async () => {
  const d = db([DONGTAN]); await d.settle(); Object.assign(d.reg('region_5n0cllub'), moved); d.used = 6999; await d.tick();
  assert.equal(d.row('region_5n0cllub').reason, 'coordinates_unverified');
});
await test('new ski data version WITHOUT a coordinate change + DEM down: collection goes on', async () => {
  const d = db([TOMAMU]); await d.settle(); d.reg('region_31fehpsg').ski_data_completed_at = iso(d.now); demFail = true; await d.tick(); demFail = false;
  assert.equal(d.row('region_31fehpsg').status, 'ready'); assert.ok((await d.ctx()).ids.includes('region_31fehpsg'));
});
await test('a held region keeps its capacity; after verification it is ready again, not waiting', async () => {
  const mk = (i, id, o = {}) => ({region_id: id, status: 'ready', country: 'JP', point_mode: 'center', registered_at: iso(NOW + i), points_changed_at: iso(NOW), attempts: 0,
    points: [{point_type: 'summit', latitude: 43 + i / 100, longitude: 142, elevation: 1}], ...o});
  const rows = Array.from({length: 13}, (_, i) => mk(i, `region_c${pad(i)}`)); // 13 x 124 = 1,617 of 1,651
  const held = mk(30, 'region_c00', {status: 'needs_review', reason: R.HOLD_REASON}); rows[0] = held;
  const waiting = mk(1, 'region_w', {status: 'capacity_wait', points: [{point_type: 'summit', latitude: 44, longitude: 142, elevation: 1}]});
  const catalog = [...rows, waiting].map(r => region(r.region_id, {center_lat: r.points[0].latitude, center_lng: 142, bbox: null, ski_data_status: 'empty'}));
  const data = {settings: {enabled: true}, catalog: [...statics(), ...catalog], registry: [...rows, waiting]}, ctx = R.buildContext(data);
  assert.equal(ctx.admission.status.get('region_w').status, 'capacity_wait'); assert.equal(ctx.ids.length, 15 + 12);
  const r = await R.deriveRegistration({region: {...catalog[0], center_lat: 43.5}, row: held, ctx, now: NOW, fetchGeojson: async () => null, fetchDem: async c => c.map(() => 100)});
  assert.deepEqual([r.status, r.points[0].latitude], ['ready', 43.5]);
});

// ---- capacity (Best Match 24 / day) ----
const skiRow = (i, o = {}) => ({region_id: `region_s${pad(i)}`, status: 'pending', country: 'JP', point_mode: 'ski', registered_at: iso(NOW + i), points_changed_at: iso(NOW),
  points: ['summit', 'mid', 'base'].map((point_type, k) => ({point_type, latitude: 43 + i / 100, longitude: 142 + k / 100, elevation: 1000 - k * 100})), ...o});
const many = n => ({settings: {}, catalog: Array.from({length: n}, (_, i) => region(`region_s${pad(i)}`)), registry: Array.from({length: n}, (_, i) => skiRow(i))});
await test('reserve of the 15 regions at 24 Best Match / day: 5,349; registered regions share the rest', () => {
  assert.equal(Math.round(R.staticReserve()), 5349); assert.equal(Math.round(R.dynamicCapacity()), 1651);
  assert.deepEqual([['JP', 3], ['JP', 1], ['KR', 3], ['KR', 1]].map(([c, n]) => Math.round(R.dailyMax(c, n))), [373, 124, 332, 111]);
});
await test('four JP three-point regions fit, the fifth waits; never above 7,000 in total', () => {
  const a = R.admit(many(6)); assert.deepEqual([...a.status.values()].map(s => s.status), ['ready', 'ready', 'ready', 'ready', 'capacity_wait', 'capacity_wait']);
  assert.ok(R.staticReserve() + a.used <= 7000);
});
await test('capacity_wait is looked at again by itself when a region is switched off; nobody is displaced by a return', () => {
  const m = many(5); m.registry.slice(0, 4).forEach(r => { r.status = 'ready'; }); m.registry[4].status = 'capacity_wait'; m.settings.enabled = true;
  const ctx = () => R.buildContext({...m, catalog: [...statics(), ...m.catalog]});
  const apply = () => R.syncChanges(ctx(), NOW).forEach(c => Object.assign(m.registry.find(r => r.region_id === c.region_id), c.patch));
  m.catalog[0].is_active = false; apply(); assert.deepEqual(m.registry.map(r => r.status), ['inactive', 'ready', 'ready', 'ready', 'ready']);
  m.catalog[0].is_active = true; apply(); assert.deepEqual(m.registry.map(r => r.status), ['capacity_wait', 'ready', 'ready', 'ready', 'ready']);
  assert.ok(!ctx().ids.includes('region_s00'));
});
await test('centre -> ski without room: stays collected with the centre point, changes when room is free', async () => {
  const d = db([region('region_31fehpsg', {ski_data_status: 'empty'}), ...many(4).catalog.map(r => ({...r, ski_data_status: 'empty', bbox: null}))]);
  d.registry.push(...many(4).registry.map(r => ({...r, status: 'ready', source_key: R.sourceKey(region(r.region_id, {ski_data_status: 'empty', bbox: null}))})));
  await d.settle(); const r = d.row('region_31fehpsg'); assert.deepEqual([r.status, r.point_mode], ['ready', 'center']);
  Object.assign(d.reg('region_31fehpsg'), {ski_data_status: 'ready', ski_data_completed_at: iso(d.now)}); await d.settle();
  assert.deepEqual([r.status, r.point_mode, r.reason], ['ready', 'center', 'ski_capacity_wait']);
  assert.equal((await d.ctx()).ids.length, 20);
  d.reg('region_s00').is_active = false; d.now += HOUR; await d.settle(); assert.deepEqual([r.status, r.point_mode, r.reason], ['ready', 'ski', null]);
});
await test('run-time budget: registered regions never use the rest-of-day reserve of the 15; the 15 keep 7,000', () => {
  const at = h => Date.parse(`2026-12-01T${pad(h)}:30:00Z`);
  for (let h = 0; h < 24; h++) {
    const lim = worker.budget({dynamic: true, now: at(h)})().limit_weighted;
    assert.ok(lim + R.staticReserve() * (23 - h) / 24 <= 7000 + 1e-6, `hour ${h}`);
  }
  assert.equal(worker.budget({})().limit_weighted, 7000);
  assert.equal(worker.budget({monthUsedBeforeToday: worker.MONTHLY_CAP_WEIGHTED, dynamic: true, now: at(23)})().limit_weighted, 0);
});
await test('never more than 40 regions in one hourly run', () => {
  const m = many(40); const a = R.admit({...m, capacity: 1e9}); assert.equal(a.count, 40); assert.equal([...a.status.values()].filter(s => s.status === 'ready').length, 25);
});

// ---- collection / publication with the real pipeline ----
const dirs = [];
function stores() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'pl-reg-')); dirs.push(dir);
  const store = createMemoryStore();
  return {store, ops: createMemoryOps(store), rawStore: createFileRawStore(path.join(dir, 'raw')), publicStore: createFilePublicStore(path.join(dir, 'public'))};
}
const context = async d => { const ctx = await d.ctx(); const {registerRuntimeRegion} = await import('./weather-regions.mjs'); for (const r of ctx.dynamic.values()) registerRuntimeRegion(r); return ctx; };
// "now" of the stores is real time: registration happened an hour ago.
const live = async (extra, o) => { const d = db(extra, o); d.now = Date.now() - HOUR; await d.settle(); return d; };
const collect = async (d, s, id) => { calls.length = 0; const out = await worker.runRegion(id, {stores: s, ctx: await context(d)}); return {out, calls: [...calls]}; };
// Daily limits of registered regions depend on the UTC hour; the offline runs start with an empty usage table.
await test('Dongtan end to end: 3 requests at ONE coordinate, KR models, 16 days, 48 h past, published with one point', async () => {
  const d = await live(), s = stores(), {out, calls: c} = await collect(d, s, 'region_5n0cllub');
  assert.equal(out.status, 'committed', JSON.stringify(out)); assert.equal(out.published.length, 1, JSON.stringify(out));
  assert.deepEqual(c.map(x => x.model).sort(), ['best_match', 'ecmwf_ifs025', 'gfs_seamless']);
  assert.ok(c.every(x => x.lat === '37.180727' && x.lng === '127.091648' && x.elevation === '48.2'));
  const bmCall = c.find(x => x.model === 'best_match'); assert.deepEqual([bmCall.days, bmCall.past, bmCall.tz], ['16', '2', 'Asia/Seoul']);
  const mm = JSON.parse(await s.publicStore.getText('weather-multimodel/region_5n0cllub.json')), bm = JSON.parse(await s.publicStore.getText('weather/region_5n0cllub.json'));
  assert.equal(mm.multimodel.validation.ok, true); assert.equal(mm.multimodel.country, 'KR');
  assert.deepEqual(Object.keys(mm.hourly), ['time', 'summit']); assert.equal(mm.points[0].point_mode, 'center'); assert.equal(mm.daily.time.length, 18);
  assert.deepEqual(validateWeather(bm, {region: 'region_5n0cllub', notBeforeMs: 0, nowMs: Date.now()}), []);
  const man = JSON.parse(await s.publicStore.getText(MANIFEST_PATH)); assert.deepEqual(Object.keys(man.files).sort(), ['weather-multimodel/region_5n0cllub.json', 'weather/region_5n0cllub.json']);
  assert.equal((await collect(d, s, 'region_5n0cllub')).calls.length, 0, 'second run in the same hour requests nothing');
});
await test('Tomamu end to end: JP, 12 requests (4 models × 3 points), 72 h past, three points published', async () => {
  const d = await live(), s = stores(), {out, calls: c} = await collect(d, s, 'region_31fehpsg');
  assert.equal(out.status, 'committed'); assert.equal(out.published.length, 1, JSON.stringify(out)); assert.equal(c.length, 12);
  assert.equal(new Set(c.map(x => `${x.model}|${x.lat}|${x.lng}|${x.elevation}`)).size, 12);
  const mm = JSON.parse(await s.publicStore.getText('weather-multimodel/region_31fehpsg.json'));
  assert.deepEqual(Object.keys(mm.hourly), ['time', 'summit', 'mid', 'base']); assert.equal(mm.multimodel.country, 'JP'); assert.ok(!('point_mode' in mm.points[0]));
  assert.equal(c.find(x => x.model === 'best_match').past, '3');
});
await test('inactive region inside a run: 0 API requests, result skipped', async () => {
  const d = await live(), s = stores(); d.reg('region_5n0cllub').is_active = false;
  const r = await collect(d, s, 'region_5n0cllub'); assert.equal(r.out.status, 'skipped'); assert.equal(r.calls.length, 0);
  d.reg('phoenix').is_active = false; const p = await collect(d, s, 'phoenix'); assert.equal(p.out.status, 'skipped'); assert.equal(p.calls.length, 0);
});
await test('held region inside a run: 0 API requests; after verification only the new coordinate is requested', async () => {
  const d = await live(), s = stores(); await collect(d, s, 'region_5n0cllub'); Object.assign(d.reg('region_5n0cllub'), moved);
  const now = await collect(d, s, 'region_5n0cllub'); assert.deepEqual([now.out.status, now.calls.length], ['skipped', 0]);
  demFail = true; await d.tick(); demFail = false;
  const held = await collect(d, s, 'region_5n0cllub'); assert.deepEqual([held.out.status, held.calls.length], ['skipped', 0]);
  await new Promise(r => setTimeout(r, 15)); d.row('region_5n0cllub').next_check_at = iso(0); await d.settle();
  d.row('region_5n0cllub').points_changed_at = iso(Date.now()); await new Promise(r => setTimeout(r, 15));
  const after = await collect(d, s, 'region_5n0cllub'); assert.equal(after.calls.length, 3); assert.ok(after.calls.every(c => c.lat === '37.181')); assert.equal(after.out.published.length, 1);
});
await test('centre moved: originals of the old coordinate are not used, every model is requested again', async () => {
  const d = await live(), s = stores(); await collect(d, s, 'region_5n0cllub'); await new Promise(r => setTimeout(r, 15));
  Object.assign(d.reg('region_5n0cllub'), {center_lat: 37.181}); d.now = Date.now(); const r0 = d.row('region_5n0cllub');
  await d.tick().then(() => { r0.points_changed_at = iso(Date.now()); }); await new Promise(r => setTimeout(r, 15));
  const {out, calls: c} = await collect(d, s, 'region_5n0cllub'); assert.equal(c.length, 3); assert.ok(c.every(x => x.lat === '37.181')); assert.equal(out.published.length, 1);
});
await test('centre -> ski and back: only originals of the current points are used, no false 24 h alert', async () => {
  const d = await live([TOMAMU], {geojson: {}}), s = stores(); assert.equal(d.row('region_31fehpsg').point_mode, 'center');
  assert.equal((await collect(d, s, 'region_31fehpsg')).calls.length, 4);
  const change = async (g, mode) => { await new Promise(r => setTimeout(r, 15)); d.geojson = g; d.row('region_31fehpsg').next_check_at = iso(0); await d.tick();
    const r = d.row('region_31fehpsg'); assert.equal(r.point_mode, mode); r.points_changed_at = iso(Date.now()); await new Promise(x => setTimeout(x, 15)); };
  await change({region_31fehpsg: geo()}, 'ski'); const up = await collect(d, s, 'region_31fehpsg'); assert.equal(up.calls.length, 12); assert.equal(up.out.published.length, 1);
  d.row('region_31fehpsg').next_check_at = iso(0); await change({region_31fehpsg: {features: []}}, 'center');
  const down = await collect(d, s, 'region_31fehpsg'); assert.equal(down.calls.length, 4); assert.equal(down.out.published.length, 1);
  const ctx = await context(d), state = R.hideOldOriginals(await s.store.load(), ctx.dynamic);
  assert.equal(evaluateAlerts({state, targets: worker.targetsFor(['region_31fehpsg']), now: Date.now()}).stale.length, 0);
});
await test('hidden originals: other regions untouched, stored state not modified', () => {
  const it = t => ({raw: {collected_at_utc: iso(t)}, last_attempt_utc: iso(t)});
  const state = {targets: {a: {m: {summit: it(1000), mid: it(9000)}}, kiroro: {m: {summit: it(1000)}}}}, copy = structuredClone(state);
  const out = R.hideOldOriginals(state, new Map([['a', {points_changed_at: iso(5000), points: [{point_type: 'summit'}, {point_type: 'mid'}]}]]));
  assert.deepEqual(out.targets.a, {m: {mid: it(9000)}}); assert.deepEqual(out.targets.kiroro, state.targets.kiroro); assert.deepEqual(state, copy);
});
await test('failed requests of a registered region keep the last publication and count as failed', async () => {
  const d = await live(), s = stores(); await collect(d, s, 'region_5n0cllub'); const before = await s.publicStore.getText('weather-multimodel/region_5n0cllub.json');
  s.store.db.state.targets.region_5n0cllub.best_match.summit.raw.run_available_utc = iso(Date.now() - 3 * HOUR);
  failForecast = true; const r = await collect(d, s, 'region_5n0cllub'); failForecast = false;
  assert.equal(r.out.best_match.failed, 1); assert.equal(await s.publicStore.getText('weather-multimodel/region_5n0cllub.json'), before);
});

// ---- the 15 regions ----
await test('expected points come from the registration: the 15 regions always need all three', () => {
  for (const id of weatherRegionIds) assert.deepEqual(expectedPoints(id), ['summit', 'mid', 'base']);
  assert.deepEqual(expectedPoints('unknown'), ['summit', 'mid', 'base']);
  const bm = JSON.parse(readFileSync(new URL('../dist/data/weather/kiroro.json', import.meta.url)));
  delete bm.hourly.mid; delete bm.current.mid; bm.points = bm.points.filter(p => p.point_type !== 'mid');
  const issues = validateWeather(bm, {region: 'kiroro', notBeforeMs: 0, nowMs: Date.now()});
  assert.ok(issues.includes('hourly.mid missing') && issues.includes('points.mid missing'));
});
await test('each of the 15 regions: 3 points × its models at the configured coordinates, with and without the registry', async () => {
  const d = await live();
  for (const id of ['kiroro', 'phoenix']) for (const ctx of [null, await context(d)]) {
    calls.length = 0; const out = await worker.runRegion(id, {stores: stores(), ctx});
    assert.equal(out.published.length, 1, JSON.stringify(out)); assert.equal(calls.length, weatherRegionById[id].country === 'JP' ? 12 : 9);
    const want = new Set(weatherRegionById[id].points.map(p => `${p.latitude},${p.longitude},${p.elevation}`));
    assert.ok(calls.every(c => want.has(`${c.lat},${c.lng},${c.elevation}`)));
  }
});

if (process.env.TOMAMU_GEOJSON) await test('real Tomamu ski data', () => {
  const r = R.skiPoints('region_31fehpsg', JSON.parse(readFileSync(process.env.TOMAMU_GEOJSON, 'utf8')));
  console.log(JSON.stringify({area: r.area, reason: r.reason, points: r.points?.map(p => [p.point_type, p.latitude, p.longitude, p.elevation, p.derivation.name])}));
  assert.ok(r.points);
});

for (const dir of dirs) rmSync(dir, {recursive: true, force: true});
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
if (results.some(r => !r)) process.exitCode = 1;
