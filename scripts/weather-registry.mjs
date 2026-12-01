// Automatic weather registration of regions added in the admin UI (public.powderline_regions -> public.weather_regions).
// Pure decisions + a small Supabase client; used by supabase/functions/weather-hourly. The 15 regions of
// weather-regions.mjs stay code-defined and are never registered here: their capacity is always reserved first.
//   ski    = summit / mid / base from the region's ski GeoJSON (operating lifts / runs), DEM-checked
//   center = ONE point (key "summit") at the region centre with its DEM elevation: no ski data, or derivation failed
import {loadConfig, countryOf} from './weather-multimodel-engine.mjs';
import {collectorRequest} from './weather-api-usage.mjs';
import {regionTargets, watchExpectedDaily} from './weather-model-watch.mjs';
import {weatherRegionById, weatherRegionIds} from './weather-regions.mjs';
import {derivePointsFromFeatures, DEM_MAX_DIFF_M} from './weather-points.mjs';

const HOUR = 3600e3;
export const DAILY_LIMIT = 7000;            // weighted calls / day (same internal target as the worker)
export const BEST_MATCH_PER_DAY_MAX = 24;   // capacity is admitted for Best Match every hour
export const MAX_REGIONS = 40;              // 50 one-minute ticks per hour: regions + finalize + registration
export const SKI_WAIT_MS = 3 * HOUR;        // ski data still pending / processing after this -> centre point
export const MAIN_AREA_MIN_SHARE = 0.6;     // share of operating lifts that must belong to the main ski area
export const TIMEZONES = {JP: 'Asia/Tokyo', KR: 'Asia/Seoul'};
const ORDER = ['summit', 'mid', 'base'];
const iso = ms => new Date(ms).toISOString();
const fin = v => typeof v === 'number' && Number.isFinite(v);
const isStatic = id => weatherRegionIds.includes(id);

// ---- capacity ----
export function dailyMax(country, pointCount, cfg = loadConfig()) {
  const at = country === 'KR' ? [37.5, 128] : [43, 142];
  const points = ORDER.slice(0, pointCount).map(point_type => ({point_type, latitude: at[0], longitude: at[1]}));
  return watchExpectedDaily(regionTargets(['__cost'], {readBm: () => ({points}), cfg}), cfg)
    + pointCount * collectorRequest(country).weight * BEST_MATCH_PER_DAY_MAX;
}
// All 15 code-defined regions, also the currently inactive ones: reactivating one never needs capacity.
export const staticReserve = () => weatherRegionIds.reduce((a, id) => a + dailyMax(weatherRegionById[id].country, weatherRegionById[id].points.length), 0);
export const dynamicCapacity = () => Math.max(0, DAILY_LIMIT - staticReserve());
// Daily limit for a registered region at this moment: what the 15 regions may still need in the remaining hours of the
// UTC day stays untouched (within an hour the 15 regions run first).
export function dynamicLimit(dailyLimit, now = Date.now()) {
  return Math.max(0, Math.floor(dailyLimit - staticReserve() * (23 - new Date(now).getUTCHours()) / 24));
}

// ---- points ----
export const pointKey = p => `${Number(p.latitude).toFixed(6)},${Number(p.longitude).toFixed(6)},${Number(p.elevation).toFixed(1)}`;
export const pointKeys = points => (points || []).map(pointKey);
const staticKeys = () => new Set(weatherRegionIds.flatMap(id => pointKeys(weatherRegionById[id].points)));
const samePoints = (a, b) => JSON.stringify(a.map(p => [p.point_type, pointKey(p)])) === JSON.stringify(b.map(p => [p.point_type, pointKey(p)]));
const pointsValid = row => {
  if (!['ski', 'center'].includes(row?.point_mode) || !TIMEZONES[row.country]) return false;
  return row.points.map(p => p.point_type).join('|') === (row.point_mode === 'ski' ? ORDER.join('|') : 'summit')
    && row.points.every(p => fin(p.latitude) && fin(p.longitude) && fin(p.elevation));
};

export function bboxOf(region) {
  let b = region.bbox;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  return Array.isArray(b) && b.length === 4 && b.every(v => Number.isFinite(Number(v))) ? b.map(Number) : null;
}
// The region's inputs of the point decision. Label / view / sort order changes never change it.
export function sourceKey(region) {
  return JSON.stringify([Number(region.center_lat).toFixed(6), Number(region.center_lng).toFixed(6), bboxOf(region),
    region.ski_data_status === 'ready' ? region.ski_data_completed_at || region.offline_data_version || 'ready' : 'none']);
}
const inBbox = (p, b) => !b || (p.longitude >= b[0] && p.longitude <= b[2] && p.latitude >= b[1] && p.latitude <= b[3]);

// Main ski area = the one most operating lifts belong to; unclear (< 60 % or a tie) -> no automatic ski points.
export function mainSkiArea(features) {
  const lifts = features.filter(f => f?.geometry?.type === 'LineString' && f.properties?.type === 'lift' && f.properties?.status === 'operating');
  if (!lifts.length) return {name: null, reason: 'no_operating_lift'};
  const count = new Map();
  for (const f of lifts) for (const name of new Set((f.properties?.skiAreas || []).map(a => a?.properties?.name).filter(Boolean))) count.set(name, (count.get(name) || 0) + 1);
  const [top, second] = [...count].sort((a, b) => b[1] - a[1]);
  if (!top || top[1] / lifts.length < MAIN_AREA_MIN_SHARE || second?.[1] === top[1]) return {name: null, reason: 'ski_area_ambiguous'};
  return {name: top[0], reason: null};
}
export function skiPoints(regionId, geojson) {
  const features = Array.isArray(geojson?.features) ? geojson.features : [];
  const area = mainSkiArea(features);
  if (!area.name) return {points: null, reason: area.reason};
  const r = derivePointsFromFeatures(regionId, features, f => (f.properties?.skiAreas || []).some(a => a?.properties?.name === area.name));
  const pts = ORDER.map(t => r.points.find(p => p.point_type === t));
  if (pts.some(p => !p)) return {points: null, reason: 'points_incomplete'};
  if (pts.some(p => p.issues.length || !fin(p.elevation))) return {points: null, reason: 'mid_not_confirmed'};
  if (!(pts[0].elevation > pts[1].elevation && pts[1].elevation > pts[2].elevation)) return {points: null, reason: 'elevation_order'};
  return {points: pts, reason: null, area: area.name};
}

// ---- which regions are collected / waiting ----
// Coordinates changed and not verified yet (DEM failed): the region keeps its place in the capacity but nothing is
// collected, until a verification succeeds. The old points are never used in the meantime.
export const HOLD_REASON = 'coordinates_unverified';
const isHeld = row => row?.reason === HOLD_REASON;
export const isAllowed = (settings, id) => !Array.isArray(settings?.only_regions) || settings.only_regions.includes(id);
// Admission: regions already collected keep their place, then the oldest registration. Deterministic, so a freed
// capacity (deactivated region) re-admits capacity_wait regions without any manual step.
export function admit({settings, catalog, registry, capacity = dynamicCapacity(), maxRegions = MAX_REGIONS}) {
  const byId = new Map(catalog.map(r => [r.id, r]));
  const taken = staticKeys(), status = new Map();
  let used = 0, count = weatherRegionIds.length;
  const rows = registry.filter(r => !isStatic(r.region_id)).sort((a, b) => (a.status === 'ready' || isHeld(a) ? 0 : 1) - (b.status === 'ready' || isHeld(b) ? 0 : 1)
    || String(a.registered_at || '9').localeCompare(String(b.registered_at || '9')) || a.region_id.localeCompare(b.region_id));
  for (const row of rows) {
    const set = (s, reason = null) => status.set(row.region_id, {status: s, reason});
    if (byId.get(row.region_id)?.is_active !== true || !isAllowed(settings, row.region_id)) { set('inactive'); continue; }
    if (!pointsValid(row)) { set(row.status === 'pending' ? 'pending' : 'needs_review', row.reason); continue; }
    const cost = dailyMax(row.country, row.points.length);
    if (isHeld(row)) { used += cost; count++; set('needs_review', HOLD_REASON); continue; }
    const keys = pointKeys(row.points);
    if (keys.some(k => taken.has(k)) || new Set(keys).size !== keys.length) { set('needs_review', 'duplicate_point'); continue; }
    if (used + cost > capacity + 1e-6 || count >= maxRegions) { set('capacity_wait'); continue; }
    used += cost; count++;
    for (const k of keys) taken.add(k);
    set('ready');
  }
  return {status, used, free: capacity - used, count};
}

export function runtimeRegion(row, region) {
  return {id: row.region_id, label: region?.label || row.region_id, country: row.country, timezone: TIMEZONES[row.country],
    terrain_source: row.point_mode === 'ski' ? `supabase://ski-data/${row.region_id}.geojson` : 'region centre',
    point_mode: row.point_mode, points_changed_at: row.points_changed_at,
    points: row.points.map(p => ({...p, point_mode: row.point_mode, status: 'confirmed', issues: []}))};
}
// data = {settings, catalog, registry} | null (registry not installed). Switch off = exactly the previous behaviour.
export function buildContext(data) {
  if (!data?.settings?.enabled) return {enabled: false, ids: [...weatherRegionIds], dynamic: new Map(), admission: null, data: data || null};
  const {catalog, registry} = data;
  if (!catalog.length) throw new Error('region catalogue is empty');
  const byId = new Map(catalog.map(r => [r.id, r]));
  const admission = admit(data);
  const dynamic = new Map();
  for (const row of [...registry].sort((a, b) => String(a.registered_at).localeCompare(String(b.registered_at)) || a.region_id.localeCompare(b.region_id))) {
    // A region that became admissible is first marked ready (syncChanges), then collected from the next run on.
    // Points that do not describe the region any more are not collected, also before the next registration step.
    if (row.status === 'ready' && admission.status.get(row.region_id)?.status === 'ready' && stillDescribes(byId.get(row.region_id), row)) dynamic.set(row.region_id, runtimeRegion(row, byId.get(row.region_id)));
  }
  return {enabled: true, ids: [...weatherRegionIds.filter(id => byId.get(id)?.is_active === true), ...dynamic.keys()], dynamic, admission, data};
}
// Rows whose stored status differs from the admission. Back to ready: originals from before are not used any more.
export function syncChanges(ctx, now = Date.now()) {
  if (!ctx.enabled) return [];
  return ctx.data.registry.flatMap(row => {
    const next = ctx.admission.status.get(row.region_id);
    if (!next || next.status === row.status) return [];
    return [{region_id: row.region_id, from: row.status, patch: {status: next.status,
      reason: next.reason ?? (row.reason === 'duplicate_point' ? null : row.reason ?? null),
      ...(next.status === 'ready' ? {points_changed_at: iso(now)} : {})}}];
  });
}

// ---- registration ----
function skiWaiting(region, now) {
  const since = Date.parse(region.ski_data_requested_at || region.updated_at || '');
  return ['pending', 'processing'].includes(region.ski_data_status) && Number.isFinite(since) && now - since < SKI_WAIT_MS;
}
// Centre + bbox the points were verified for (a new ski data version alone is not a coordinate change).
const coordinateKey = key => { try { return JSON.stringify(JSON.parse(key).slice(0, 3)); } catch { return null; } };
const sameCoordinates = (region, row) => coordinateKey(row.source_key) === coordinateKey(sourceKey(region));
// Do the stored points still describe the region? Centre point: centre unchanged. Ski points: coordinates unchanged (a
// lift may reach beyond the bbox), or changed but every point lies inside the new bbox.
function stillDescribes(region, row) {
  if (row.point_mode === 'center') {
    return Number(row.points[0].latitude).toFixed(6) === Number(region.center_lat).toFixed(6)
      && Number(row.points[0].longitude).toFixed(6) === Number(region.center_lng).toFixed(6);
  }
  return sameCoordinates(region, row) || row.points.every(p => inBbox(p, bboxOf(region)));
}
// Were the stored points verified for other coordinates?
function coordinatesChanged(region, row) {
  if (!stillDescribes(region, row)) return true;
  return row.point_mode === 'ski' && !sameCoordinates(region, row);
}
export function needsRegistration(region, row, now = Date.now()) {
  if (isStatic(region.id) || region.is_active !== true) return false;
  if (row && Date.parse(row.claimed_until || '') > now) return false;
  const next = Date.parse(row?.next_check_at || '');
  if (row?.attempts > 0 && next > now) return false; // backoff after an API failure
  // New ski data is being prepared: wait for it, unless the stored points belong to another place by now.
  if (skiWaiting(region, now) && (!row || !pointsValid(row) || stillDescribes(region, row))) return false;
  return !row || row.source_key !== sourceKey(region) || next <= now;
}
export function pickCandidate(ctx, now = Date.now()) {
  if (!ctx.enabled) return null;
  const rows = new Map(ctx.data.registry.map(r => [r.region_id, r]));
  return ctx.data.catalog.filter(r => isAllowed(ctx.data.settings, r.id) && needsRegistration(r, rows.get(r.id), now))
    .sort((a, b) => String(rows.get(a.id)?.checked_at || '').localeCompare(String(rows.get(b.id)?.checked_at || ''))
      || String(a.created_at).localeCompare(String(b.created_at)))[0] || null;
}

const centerPoint = (region, elevation) => ({point_type: 'summit', latitude: Number(Number(region.center_lat).toFixed(6)),
  longitude: Number(Number(region.center_lng).toFixed(6)), elevation, elevation_source: 'open-meteo elevation (Copernicus GLO-90)',
  dem_elevation: elevation, dem_diff: 0, derivation: {method: 'region centre', name: 'region centre', feature_id: null}});

// One region -> the fields to store. An API / storage failure keeps the row's points and retries later.
// fetchGeojson(id) -> object | null (not found), fetchDem([[lng, lat]]) -> metres; both may throw.
export async function deriveRegistration({region, row = null, ctx, now = Date.now(), fetchGeojson, fetchDem, canRequest = true, onDem = async () => {}}) {
  const cfg = loadConfig();
  const key = sourceKey(region);
  const base = {region_id: region.id, checked_at: iso(now), claimed_until: null};
  const valid = Boolean(row && pointsValid(row));
  const held = valid && isHeld(row);
  const retry = reason => {
    const attempts = (row?.attempts || 0) + 1;
    // Not verifiable now: changed coordinates are held (retried every hour), unchanged ones stay collected.
    if (valid && (held || (row.status === 'ready' && coordinatesChanged(region, row)))) {
      return {...base, attempts, status: 'needs_review', reason: HOLD_REASON, next_check_at: iso(now + HOUR)};
    }
    return {...base, attempts, next_check_at: iso(now + Math.min(6, attempts) * HOUR), reason, ...(valid ? {} : {status: 'needs_review'})};
  };
  const lat = Number(region.center_lat), lng = Number(region.center_lng);
  const country = countryOf(cfg, region.id, lat, lng);
  if (!TIMEZONES[country]) {
    return {...base, status: 'needs_review', reason: 'country_undetermined', country: null, timezone: null, point_mode: null, points: [],
      source_key: key, attempts: 0, next_check_at: null};
  }
  let ski = null, skiReason = `ski_data_${region.ski_data_status}`, recheckMs = null;
  if (region.ski_data_status === 'ready') {
    recheckMs = 24 * HOUR; // the same data may become derivable (code / DEM): looked at again once a day
    let geojson = null;
    try { geojson = await fetchGeojson(region.id); } catch { geojson = null; }
    if (geojson == null) { skiReason = 'ski_geojson_unavailable'; recheckMs = HOUR; }
    else {
      const r = skiPoints(region.id, geojson);
      if (!r.points) skiReason = r.reason;
      else if (countryOf(cfg, region.id, r.points[0].latitude, r.points[0].longitude) !== country) skiReason = 'ski_country_mismatch';
      else ski = r.points;
    }
  }
  // Collected with the centre point and three points do not fit yet: stay on the centre point, look again in 1 h.
  if (ski && valid && (row.status === 'ready' || held) && row.point_mode === 'center'
    && dailyMax(country, 3) - dailyMax(row.country, 1) > ctx.admission.free + 1e-6) {
    if (!held && stillDescribes(region, row)) return {...base, source_key: key, attempts: 0, reason: 'ski_capacity_wait', next_check_at: iso(now + HOUR)};
    ski = null; skiReason = 'ski_capacity_wait'; recheckMs = HOUR;
  }
  if (!canRequest) return retry('api_budget');
  const coords = [[lng, lat], ...(ski || []).map(p => [p.longitude, p.latitude])];
  let dem = null;
  try { dem = await fetchDem(coords); } catch { dem = null; }
  await onDem({coords: coords.length, failed: !dem});
  if (!Array.isArray(dem) || dem.length !== coords.length) return retry('dem_unavailable');
  let points = null;
  if (ski) {
    const checked = ski.map((p, i) => ({point_type: p.point_type, latitude: p.latitude, longitude: p.longitude, elevation: p.elevation,
      elevation_source: p.elevation_source, dem_elevation: fin(dem[i + 1]) ? Number(dem[i + 1].toFixed(1)) : null,
      dem_diff: fin(dem[i + 1]) ? Number((p.elevation - dem[i + 1]).toFixed(1)) : null,
      derivation: {method: p.derivation.method, name: p.derivation.name || null, feature_id: p.derivation.feature_id || null}}));
    if (checked.every(p => p.dem_diff != null && Math.abs(p.dem_diff) <= DEM_MAX_DIFF_M)) points = checked;
    else skiReason = 'dem_mismatch';
  }
  const mode = points ? 'ski' : 'center';
  if (!points) {
    if (!fin(dem[0]) || dem[0] < -100 || dem[0] > 4500) return retry('dem_unavailable');
    points = [centerPoint(region, Number(dem[0].toFixed(1)))];
  }
  const unchanged = valid && row.point_mode === mode && samePoints(row.points, points);
  const next = {...base, country, timezone: TIMEZONES[country], point_mode: mode, points, source_key: key, attempts: 0,
    reason: mode === 'ski' ? null : skiReason, next_check_at: mode === 'center' && recheckMs ? iso(now + recheckMs) : null,
    registered_at: row?.registered_at || iso(now), points_changed_at: unchanged && row.points_changed_at ? row.points_changed_at : iso(now)};
  const merged = {...row, ...next, status: held ? 'ready' : row?.status || 'pending'};
  const verdict = admit({...ctx.data, registry: [...ctx.data.registry.filter(r => r.region_id !== region.id), merged]}).status.get(region.id);
  return {...next, status: verdict.status, reason: verdict.reason ?? next.reason,
    ...(verdict.status === 'ready' && row?.status !== 'ready' ? {points_changed_at: iso(now)} : {})};
}

// Originals collected before the points changed (or before a reactivation) belong to other coordinates: never planned
// as up to date, never used for a calculation. Returns a filtered copy of the state; the stored rows stay.
export function hideOldOriginals(state, dynamic) {
  let out = state;
  for (const [id, region] of dynamic) {
    const since = Date.parse(region.points_changed_at || '');
    if (!state.targets?.[id] || !Number.isFinite(since)) continue;
    const keep = {};
    for (const [model, pts] of Object.entries(state.targets[id])) for (const [p, it] of Object.entries(pts)) {
      if (!region.points.some(x => x.point_type === p)) continue;
      // With an original: its collection time decides; without one: the last attempt (failure backoff of the new points).
      if (!(Date.parse((it.raw ? it.raw.collected_at_utc : it.last_attempt_utc) || '') >= since)) continue;
      (keep[model] ||= {})[p] = it.pending && !(Date.parse(it.pending.collected_at_utc || '') >= since) ? {...it, pending: null} : it;
    }
    out = {...out, targets: {...out.targets, [id]: keep}};
  }
  return out;
}

// ---- Supabase (service role) ----
export function createRegistryClient({url, serviceKey, fetchImpl = fetch}) {
  const headers = {apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json'};
  const call = async (p, init = {}) => {
    const r = await fetchImpl(`${url}/rest/v1/${p}`, {...init, headers: {...headers, ...init.headers}, signal: AbortSignal.timeout(15000)});
    const text = await r.text();
    if (r.ok) return text ? JSON.parse(text) : null;
    throw Object.assign(new Error(`${p.split('?')[0]}: HTTP ${r.status} ${text.slice(0, 200)}`), {missing: r.status === 404 && /PGRST205/.test(text)});
  };
  const rowPath = id => `weather_regions?region_id=eq.${encodeURIComponent(id)}`;
  const patch = (p, body) => call(p, {method: 'PATCH', headers: {prefer: 'return=minimal'}, body: JSON.stringify(body)});
  return {
    // null = registry tables not installed (previous behaviour); any other failure throws (the tick is skipped).
    async load() {
      let settings;
      try { settings = (await call('weather_registry_settings?select=enabled,only_regions&limit=1'))?.[0]; }
      catch (e) { if (e.missing) return null; throw e; }
      if (!settings?.enabled) return {settings: {enabled: false}, catalog: [], registry: []};
      const [catalog, registry] = await Promise.all([
        call('powderline_regions?select=id,label,center_lat,center_lng,bbox,is_active,ski_data_status,ski_data_requested_at,ski_data_completed_at,offline_data_version,created_at,updated_at&order=created_at'),
        call('weather_regions?select=*')]);
      return {settings, catalog, registry};
    },
    claim: (id, seconds = 180) => call('rpc/weather_region_claim', {method: 'POST', body: JSON.stringify({p_region_id: id, p_seconds: seconds})}),
    save: ({region_id, ...fields}) => patch(rowPath(region_id), fields),
    sync: ({region_id, from, patch: fields}) => patch(`${rowPath(region_id)}&status=eq.${from}`, fields),
    async usedToday(now = Date.now()) {
      const rows = await call(`weather_api_usage_daily?select=forecast_weighted&day=eq.${iso(now).slice(0, 10)}`);
      return Number(rows?.[0]?.forecast_weighted) || 0;
    },
    async geojson(id) {
      const r = await fetchImpl(`${url}/storage/v1/object/public/ski-data/${encodeURIComponent(id)}.geojson`, {signal: AbortSignal.timeout(20000)});
      if (r.status === 400 || r.status === 404) return null;
      if (!r.ok) throw new Error(`geojson: HTTP ${r.status}`);
      return r.json();
    }
  };
}

// Idle tick: store status changes, then register at most one region.
export async function maintainRegistry({ctx, client, store, fetchDem, dailyLimit = DAILY_LIMIT, holder, now = Date.now()}) {
  const out = {synced: [], registered: null};
  if (!ctx.enabled) return out;
  for (const change of syncChanges(ctx, now)) { await client.sync(change); out.synced.push({region: change.region_id, status: change.patch.status}); }
  if (out.synced.length) return out; // the next tick works on the stored result
  const region = pickCandidate(ctx, now);
  if (!region || (await client.claim(region.id)) !== true) return out;
  const row = ctx.data.registry.find(r => r.region_id === region.id) || null;
  const used = await client.usedToday(now);
  const result = await deriveRegistration({region, row, ctx, now, fetchGeojson: client.geojson, fetchDem,
    canRequest: used + 4 <= dynamicLimit(dailyLimit, now),
    onDem: ({coords, failed}) => store.usageAdd([{request_id: `${holder}:dem:${region.id}`, day: iso(now).slice(0, 10), kind: 'forecast', weighted: coords, failed, holder}])});
  await client.save(result);
  out.registered = {region: region.id, status: result.status ?? row?.status ?? null, point_mode: result.point_mode ?? row?.point_mode ?? null, reason: result.reason ?? null};
  return out;
}
