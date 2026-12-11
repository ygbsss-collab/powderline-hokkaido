// MY RIDE view model: pure read-only helpers that turn a stored RideActivity (GPS + ④ analysis) into screen values.
// Nothing here writes to IndexedDB or changes an activity; missing data becomes null (shown as "—"), never invented.
import {matchRegions, runSegmentStats} from './ride-activity-analysis.mjs';
import {rideSportKind} from './ride-activity-store.mjs';

// One colour per activity type for the map, both charts, the activity timeline and the time ratio; all solid lines,
// recorded and estimated alike (estimated is said in words, not by a dashed line).
export const SEGMENT_STYLE = Object.freeze({
  RUN: {label: '활강', color: '#38BDF8', dash: null},
  LIFT: {label: '리프트', color: '#F59E0B', dash: null},
  ASCENT: {label: '하이크업', color: '#10B981', dash: null},
  STOP: {label: '휴식', color: '#A78BFA', dash: null},
  UNKNOWN: {label: '미확인', color: '#94A3B8', dash: null},
  // not segment types: time the recording was paused / had no GPS fix (analysis v2), shown in the time ratio only
  PAUSE: {label: '일시정지', color: '#94A3B8', dash: null},
  // shown as 기록 공백 (time without stored GPS fixes: rest, waiting, recording off ...), neutral grey, not an error red
  GPS_GAP: {label: '기록 공백', color: '#94A3B8', dash: null} // unanalysed time without GPS = 미확인 grey everywhere
});
export const SEGMENT_ORDER = ['RUN', 'LIFT', 'ASCENT', 'STOP', 'UNKNOWN'];
export const TIME_ORDER = [...SEGMENT_ORDER, 'PAUSE', 'GPS_GAP'];
const isGap = segment => typeof segment.method === 'string' && segment.method.startsWith('gps_gap');

// Ski areas with lift data in this app (same centres as ride-activity-analysis.mjs) plus their display names.
const SOURCE_LABEL = {RIDE_ON: 'RIDE ON', FIT: '외부 GPS · FIT', TCX: '외부 GPS · TCX', GPX: '외부 GPS · GPX', GARMIN: 'Garmin'};
const GARMIN_SOURCE_LABEL = {FIT: 'Garmin · FIT', TCX: 'Garmin · TCX', GPX: 'Garmin · GPX', GARMIN: 'Garmin'};

export function meters(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const allPoints = activity => activity.tracks.flatMap(track => track.points);
export const pointCount = activity => activity.tracks.reduce((sum, track) => sum + track.points.length, 0);
export const sourceLabel = activity => (activity.source?.provider === 'garmin' ? GARMIN_SOURCE_LABEL : SOURCE_LABEL)[activity.source?.format] || activity.source?.format || '';
export const isExternal = activity => activity.source?.format !== 'RIDE_ON';
export const hasTime = activity => activity.analysisState === 'READY';
// Garmin activity of a non-winter type: shown with route / distance / time / speed / elevation, never lifts or runs.
export const isGeneralSport = activity => rideSportKind(activity) === 'general';
// No GPS route at all (Garmin manual / indoor activity): no map, route or replay; Garmin statistics only.
export const hasRoute = activity => activity.analysisState !== 'NO_GPS' && activity.tracks.some(track => track.points.length);

// ---- activity types (list dropdown, card tag, share card) ----
// Records without a Garmin type (RIDE ON, chosen files) are 'RIDE'. Korean labels are translated by the app's i18n.
const ACTIVITY_TYPES = [
  [/^RIDE$/, '스키·스노보드 라이딩', 'downhill_skiing'],
  [/SKIING_SNOWBOARDING/, '스키·스노보드', 'downhill_skiing'],
  [/SNOWBOARD/, '스노보드', 'snowboarding'],
  [/BACKCOUNTRY/, '백컨트리 스키', 'downhill_skiing'],
  [/CROSS_COUNTRY_SKI|SKATE_SKI|NORDIC/, '크로스컨트리 스키', 'nordic_walking'],
  [/SNOW_?SHOE/, '스노슈잉', 'hiking'],
  [/SKI/, '스키', 'downhill_skiing'],
  [/WINTER/, '겨울 스포츠', 'ac_unit'],
  [/TRAIL_RUN/, '트레일 러닝', 'directions_run'],
  [/TREADMILL|INDOOR_RUN/, '실내 러닝', 'directions_run'],
  [/RUN/, '러닝', 'directions_run'],
  [/HIK|MOUNTAINEER/, '하이킹·등산', 'hiking'],
  [/WALK/, '걷기', 'directions_walk'],
  [/INDOOR_CYCL|VIRTUAL_RIDE/, '실내 자전거', 'directions_bike'],
  [/MOUNTAIN_BIK/, '산악자전거', 'directions_bike'],
  [/CYCL|BIK|RIDE/, '자전거', 'directions_bike'],
  [/SWIM/, '수영', 'pool'],
  [/STRENGTH|FITNESS|CARDIO|HIIT/, '근력·피트니스', 'fitness_center'],
  [/YOGA|PILATES|BREATH/, '요가·필라테스', 'self_improvement'],
  [/ROW|PADDL|KAYAK|SURF/, '수상 스포츠', 'rowing'],
];
export function activityTypeKey(activity) {
  const type = activity?.source?.activityType;
  return typeof type === 'string' && type.trim() ? type.trim().toUpperCase() : 'RIDE';
}
function typeEntry(key) { return ACTIVITY_TYPES.find(([pattern]) => pattern.test(key)) || null; }
// Known types get a Korean label (i18n translates it); any other Garmin type shows its own name, e.g. "Indoor Rowing".
export function activityTypeLabel(key) {
  const entry = typeEntry(key);
  if (entry) return entry[1];
  return key.replace(/_WS$/, '').toLowerCase().split('_').filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join(' ') || key;
}
export const activityTypeIcon = key => typeEntry(key)?.[2] || 'sports';
// Dropdown options from the stored records: one per actual type, most used first.
export function activityTypeOptions(activities) {
  const counts = new Map();
  for (const activity of activities) { const key = activityTypeKey(activity); counts.set(key, (counts.get(key) || 0) + 1); }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key, count]) => ({key, count, label: activityTypeLabel(key), icon: activityTypeIcon(key)}));
}

// Resort = the map's own region (built-in + server catalog, incl. regions added later) that holds most of the GPS points.
// MY RIDE keeps no region list of its own; without the map's list the name stays unknown ("위치 미확인").
export function resortOf(activity, catalog = globalThis.PowderlineMapEngine?.regions?.() || []) {
  const best = matchRegions(allPoints(activity), catalog)[0];
  return best ? {id: best.id, name: best.label} : null;
}

const pad = n => String(n).padStart(2, '0');
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
export const activityDate = activity => activity.startedAt || activity.importedAt;
// Date shown for a record: its own start time, else the import day (labelled so it is not taken for the ride day).
export const dateLabel = (activity, opts) => activity.startedAt ? formatDate(activity.startedAt, opts) : `가져온 날 ${formatDate(activity.importedAt)}`;
export function formatDate(iso, {weekday = false} = {}) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}${weekday ? ` (${DAYS[d.getDay()]})` : ''}`;
}
export function formatDuration(ms) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const s = Math.round(ms / 1000);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}
export function formatShortDuration(ms) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}
const num = (value, digits = 0) => value == null || !Number.isFinite(value) ? null
  : value.toLocaleString('ko-KR', {minimumFractionDigits: digits, maximumFractionDigits: digits});
export const km = m => num(m == null ? null : m / 1000, 1);
export const kmh = mps => num(mps == null ? null : mps * 3.6, 1);
export const whole = value => num(value == null ? null : Math.round(value));
export function formatBytes(value) {
  if (value == null) return '—';
  return value < 1024 ? `${value} B` : value < 1048576 ? `${(value / 1024).toFixed(1)} KB` : `${(value / 1048576).toFixed(1)} MB`;
}

// Season = 1 July .. 30 June (northern hemisphere ski season), e.g. 2026-02-14 -> "25/26".
export function seasonOf(iso) {
  if (!iso) return null;
  const d = new Date(iso), start = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${String(start % 100).padStart(2, '0')}/${String((start + 1) % 100).padStart(2, '0')}`;
}
// Calendar year (local time) of a record's date; the years that have records, newest first.
export const yearOf = iso => iso ? new Date(iso).getFullYear() : null;
export function yearsOf(activities) {
  return [...new Set(activities.map(a => yearOf(activityDate(a))).filter(Number.isFinite))].sort((a, b) => b - a);
}
export function seasonsOf(activities) {
  return [...new Set(activities.map(a => seasonOf(activityDate(a))).filter(Boolean))].sort().reverse();
}

// Season totals from stored analysis only; days = distinct local dates with a record.
export function seasonStats(activities) {
  const days = new Set(activities.map(a => formatDate(activityDate(a))));
  const sum = key => {
    const values = activities.map(a => a.summary?.[key]).filter(v => v != null && Number.isFinite(v));
    return values.length ? values.reduce((s, v) => s + v, 0) : null;
  };
  return {days: activities.length ? days.size : 0, runDistanceM: sum('runDistanceM'), descentM: sum('descentM'), rideCount: sum('rideCount')};
}

export function filterActivities(activities, {season = 'all', resort = 'all', year = 'all', type = 'all', query = '', order = 'desc'} = {}) {
  const q = query.trim().toLowerCase();
  const out = activities.filter(a => {
    if (type !== 'all' && activityTypeKey(a) !== type) return false;
    if (year !== 'all' && yearOf(activityDate(a)) !== Number(year)) return false;
    if (season !== 'all' && seasonOf(activityDate(a)) !== season) return false;
    const r = resortOf(a);
    if (resort !== 'all' && (r?.id || 'unknown') !== resort) return false;
    if (!q) return true;
    const seasonLabel = seasonOf(activityDate(a));
    return [a.name, r?.name, formatDate(activityDate(a)), a.source?.fileName, seasonLabel && `${seasonLabel} 시즌`].some(v => v && String(v).toLowerCase().includes(q));
  });
  out.sort((a, b) => String(activityDate(a)).localeCompare(String(activityDate(b))));
  return order === 'desc' ? out.reverse() : out;
}

export function resortChips(activities) {
  const counts = new Map();
  for (const a of activities) {
    const r = resortOf(a) || {id: 'unknown', name: '위치 미확인'};
    counts.set(r.id, {...r, count: (counts.get(r.id)?.count || 0) + 1});
  }
  return [...counts.values()].sort((a, b) => b.count - a.count);
}

// Point ranges of one track that carry a segment type; gaps / pauses (track.breaks) split every drawn line.
export function typedRuns(activity) {
  const runs = [];
  activity.tracks.forEach((track, trackIndex) => {
    const segs = activity.segments.filter(s => s.trackIndex === trackIndex);
    const typeAt = new Array(Math.max(0, track.points.length - 1)).fill(null);
    for (const s of segs) for (let e = s.startPoint; e < s.endPoint && e < typeAt.length; e++) typeAt[e] = s.type;
    const cuts = new Set(track.breaks.map(b => b.afterPointIndex));
    for (const s of segs) if (isGap(s)) for (let e = s.startPoint; e < s.endPoint; e++) cuts.add(e); // no line across a GPS gap
    // nor across any step longer than the analysis GPS-gap limit (e.g. a lift ride inferred over a gap: no line is made up)
    for (let e = 0; e + 1 < track.points.length; e++) {
      const t0 = Date.parse(track.points[e].time), t1 = Date.parse(track.points[e + 1].time);
      if (t1 - t0 > 120000) cuts.add(e);
    }
    let cur = null;
    for (let e = 0; e < typeAt.length; e++) {
      if (cuts.has(e)) { cur = null; continue; }
      const type = typeAt[e] || (segs.length ? 'UNKNOWN' : null);
      if (!cur || cur.type !== type) { cur = {trackIndex, type, start: e, end: e + 1}; runs.push(cur); }
      else cur.end = e + 1;
    }
  });
  return runs;
}

// Lines for the 3D map: one LineString per typed run, never across a GPS gap or a recorder pause (typedRuns).
// range = {trackIndex, start, end} keeps only that point range (one RUN segment), drawn as RUN. Coordinates are
// thinned evenly to at most maxCoords for mobile rendering; every line keeps its first and last point.
export function routeFeatures(activity, {range = null, maxCoords = 8000} = {}) {
  const parts = [];
  for (const run of typedRuns(activity)) {
    let {trackIndex, type, start, end} = run;
    if (range) {
      if (trackIndex !== range.trackIndex) continue;
      start = Math.max(start, range.start); end = Math.min(end, range.end);
      if (end <= start) continue;
      type = 'RUN';
    }
    parts.push({trackIndex, type: type || 'UNKNOWN', start, end});
  }
  const total = parts.reduce((sum, part) => sum + part.end - part.start + 1, 0);
  const stride = Math.max(1, Math.ceil(total / maxCoords));
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  const lines = [];
  for (const part of parts) {
    const points = activity.tracks[part.trackIndex].points;
    const coords = [];
    for (let i = part.start; i <= part.end; i += stride) coords.push(points[i]);
    if (coords.at(-1) !== points[part.end]) coords.push(points[part.end]);
    const lngLat = coords.filter(Boolean).map(q => [q.lng, q.lat]);
    if (lngLat.length < 2) continue;
    for (const [lng, lat] of lngLat) { west = Math.min(west, lng); east = Math.max(east, lng); south = Math.min(south, lat); north = Math.max(north, lat); }
    lines.push({type: part.type, coords: lngLat, t0: Date.parse(points[part.start]?.time) || null, t1: Date.parse(points[part.end]?.time) || null});
  }
  // Display-only connectors for intervals without a fix. Inferred lifts are supplied from their registered route.
  if (!range && hasTime(activity)) {
    const connected = new Set();
    const inferredLifts = new Set(activityTimeline(activity).filter(e => e.estimated).map(e => `${e.t0}/${e.t1}`));
    const connector = (a, b) => {
      if (!a || !b || ![a.lng, a.lat, b.lng, b.lat].every(Number.isFinite)) return;
      const t0 = Date.parse(a.time), t1 = Date.parse(b.time);
      if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 <= t0) return;
      const key = `${t0}/${t1}`;
      if (connected.has(key) || inferredLifts.has(key)) return;
      connected.add(key);
      const coords = [[a.lng, a.lat], [b.lng, b.lat]];
      lines.push({type: 'UNKNOWN', coords, t0, t1, estimated: true});
      for (const [lng, lat] of coords) { west = Math.min(west, lng); east = Math.max(east, lng); south = Math.min(south, lat); north = Math.max(north, lat); }
    };
    for (const gap of activityTimeline(activity)) {
      if (!gap.gap || gap.estimated || gap.trackIndex == null) continue;
      const points = activity.tracks[gap.trackIndex]?.points;
      connector(points?.[gap.startPoint], points?.[gap.endPoint]);
    }
    activity.tracks.forEach((track, index) => {
      const cuts = new Set((track.breaks || []).map(b => b.afterPointIndex));
      for (let i = 0; i < track.points.length - 1; i++) {
        const a = track.points[i], b = track.points[i + 1];
        if (cuts.has(i) || Date.parse(b.time) - Date.parse(a.time) > 120000) connector(a, b);
      }
      const next = activity.tracks[index + 1]?.points?.[0];
      if (next) connector(track.points.at(-1), next);
    });
  }
  if (!lines.length) return null;
  const first = range ? lines[0]?.coords[0] : activity.tracks.find(track => track.points.length)?.points[0];
  const last = range ? lines.at(-1)?.coords.at(-1) : [...activity.tracks].reverse().find(track => track.points.length)?.points.at(-1);
  return {lines, start: Array.isArray(first) ? first : [first.lng, first.lat],
    end: Array.isArray(last) ? last : [last.lng, last.lat], bounds: [[west, south], [east, north]]};
}

// ---- one continuous activity timeline (display only; built from the stored analysis, nothing re-analysed) ----
// Every analysed segment with its real start / end time, from the first to the last fix: GPS-gap and pause time keeps
// its analysed type (an estimated lift ride is LIFT; an unexplained gap is UNKNOWN). measured = GPS fixes inside;
// estimated = a lift ride inferred over a gap from its stations; gap = time without fixes and without an explanation.
export function activityTimeline(activity) {
  const out = [];
  activity.segments.forEach((segment, index) => {
    const points = activity.tracks[segment.trackIndex]?.points;
    const t0 = Date.parse(points?.[segment.startPoint]?.time), t1 = Date.parse(points?.[segment.endPoint]?.time);
    if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 < t0) return;
    const method = segment.method || '';
    const estimated = method.startsWith('lift_gap');
    const gap = method.startsWith('gps_gap') || method.startsWith('recording_pause');
    out.push({index, type: SEGMENT_STYLE[segment.type] ? segment.type : 'UNKNOWN', t0, t1, trackIndex: segment.trackIndex,
      startPoint: segment.startPoint, endPoint: segment.endPoint, liftId: segment.liftId || null, estimated, gap,
      measured: !estimated && !gap, pause: method.startsWith('recording_pause')});
  });
  out.sort((a, b) => a.t0 - b.t0);
  // time between tracks (a file with several tracks) is unknown time too: it stays on the timeline
  for (let i = out.length - 1; i > 0; i--) if (out[i].t0 > out[i - 1].t1) {
    out.splice(i, 0, {index: -1, type: 'UNKNOWN', t0: out[i - 1].t1, t1: out[i].t0, estimated: false, gap: true, measured: false, pause: false});
  }
  return out;
}
export function timelineAt(timeline, t) {
  let lo = 0, hi = timeline.length - 1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (timeline[mid].t1 < t) lo = mid + 1; else if (timeline[mid].t0 > t) hi = mid - 1; else return timeline[mid]; }
  return null;
}

// The registered lift line between where the rider boarded and got off (projections of the two station fixes), so an
// estimated ride follows the real lift instead of a straight line through the gap. coordinates: [[lng, lat, z?], ...].
export function clipLiftLine(coordinates, from, to) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const kx = Math.cos(((from.lat + to.lat) / 2) * Math.PI / 180);
  const along = [0];
  for (let i = 1; i < coordinates.length; i++) along.push(along[i - 1] + Math.hypot((coordinates[i][0] - coordinates[i - 1][0]) * kx, coordinates[i][1] - coordinates[i - 1][1]));
  const project = q => {
    let best = {d: Infinity, s: 0, at: coordinates[0]};
    for (let i = 1; i < coordinates.length; i++) {
      const a = coordinates[i - 1], b = coordinates[i], vx = (b[0] - a[0]) * kx, vy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, (((q.lng - a[0]) * kx) * vx + (q.lat - a[1]) * vy) / (vx * vx + vy * vy || 1)));
      const px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, d = Math.hypot((q.lng - px) * kx, q.lat - py);
      if (d < best.d) best = {d, s: along[i - 1] + t * (along[i] - along[i - 1]), at: [px, py]};
    }
    return best;
  };
  const p0 = project(from), p1 = project(to);
  const [lo, hi] = p0.s <= p1.s ? [p0, p1] : [p1, p0];
  const middle = coordinates.filter((_, i) => along[i] > lo.s && along[i] < hi.s).map(c => [c[0], c[1]]);
  const line = [lo.at, ...middle, hi.at];
  return p0.s <= p1.s ? line : line.reverse(); // in riding direction: boarding -> getting off
}

// The recorded sample under time t for the synced charts: the nearest sample, never a value made up between two
// samples. Inside a GPS gap / pause (between two samples split by gapBefore) there is no value: {gap: true}.
export function sampleAt(series, t) {
  if (!series?.length || !Number.isFinite(t)) return null;
  let lo = 0, hi = series.length - 1;
  if (t <= series[0].x) return {sample: series[0], gap: false};
  if (t >= series[hi].x) return {sample: series[hi], gap: false};
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (series[mid].x <= t) lo = mid; else hi = mid; }
  if (series[hi].gapBefore) return {sample: null, gap: true};
  return {sample: t - series[lo].x <= series[hi].x - t ? series[lo] : series[hi], gap: false};
}

// A value used only by the map/chart cursor. Gaps interpolate between two measured anchors when both exist.
// This never changes telemetrySeries, the stored activity, or any summary statistic.
export function displayValueAt(series, key, t, {interpolate = false} = {}) {
  if (!Number.isFinite(t) || !series?.length) return null;
  let before = null, after = null;
  for (const point of series) {
    if (point[key] == null || !Number.isFinite(point[key])) continue;
    if (point.x <= t) before = point;
    if (point.x >= t) { after = point; break; }
  }
  if (interpolate) {
    if (!before || !after) return null;
    if (before.x === after.x) return before[key];
    return before[key] + (after[key] - before[key]) * (t - before.x) / (after.x - before.x);
  }
  if (!before) return after?.[key] ?? null;
  if (!after) return before[key];
  return t - before.x <= after.x - t ? before[key] : after[key];
}

// Equirectangular projection of every track into a w x h box (padding p); lines keep their segment type.
export function routeGeometry(activity, {w = 320, h = 180, p = 14, maxPoints = 1500} = {}) {
  const pts = allPoints(activity);
  if (!pts.length) return null;
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const q of pts) { west = Math.min(west, q.lng); east = Math.max(east, q.lng); south = Math.min(south, q.lat); north = Math.max(north, q.lat); }
  const kx = Math.cos(((north + south) / 2) * Math.PI / 180);
  const spanX = Math.max((east - west) * kx, 1e-6), spanY = Math.max(north - south, 1e-6);
  const scale = Math.min((w - 2 * p) / spanX, (h - 2 * p) / spanY);
  const ox = (w - spanX * scale) / 2, oy = (h - spanY * scale) / 2;
  const xy = q => [+(ox + (q.lng - west) * kx * scale).toFixed(1), +(h - oy - (q.lat - south) * scale).toFixed(1)];
  const stride = Math.max(1, Math.ceil(pts.length / maxPoints));
  const lines = [];
  const pieces = activity.segments.length && hasTime(activity) ? typedRuns(activity) // untimed: one neutral route, no types
    : activity.tracks.flatMap((track, trackIndex) => {
      const out = [], cuts = new Set(track.breaks.map(b => b.afterPointIndex));
      let start = 0;
      for (let e = 0; e < track.points.length - 1; e++) if (cuts.has(e)) { out.push({trackIndex, type: null, start, end: e}); start = e + 1; }
      out.push({trackIndex, type: null, start, end: track.points.length - 1});
      return out;
    });
  for (const piece of pieces) {
    const points = activity.tracks[piece.trackIndex].points;
    const coords = [];
    for (let i = piece.start; i <= piece.end; i++) if (i === piece.start || i === piece.end || i % stride === 0) coords.push(xy(points[i]));
    if (coords.length >= 2) lines.push({type: piece.type, coords});
  }
  const first = activity.tracks.find(t => t.points.length)?.points[0];
  const lastTrack = [...activity.tracks].reverse().find(t => t.points.length);
  return {w, h, lines, start: first ? xy(first) : null, end: lastTrack ? xy(lastTrack.points.at(-1)) : null};
}

// Elevation / speed series over time (or point order without time); a break inserts a null so charts show the gap.
export function telemetrySeries(activity, {maxPoints = 300} = {}) {
  const timed = hasTime(activity);
  const raw = [];
  for (const track of activity.tracks) {
    const cuts = new Set(track.breaks.map(b => b.afterPointIndex));
    track.points.forEach((q, i) => {
      const prev = i && !cuts.has(i - 1) ? track.points[i - 1] : null;
      let speed = q.speedMps;
      if (speed == null && prev && timed) {
        const dt = (Date.parse(q.time) - Date.parse(prev.time)) / 1000;
        speed = dt > 0 && dt <= 120 ? meters(prev, q) / dt : null;
      }
      if (speed != null && speed > 45) speed = null; // >162 km/h = GPS spike, not drawn
      const gap = Boolean(prev && timed && Date.parse(q.time) - Date.parse(prev.time) > 120000); // same rule as the analysis GPS gap
      raw.push({x: timed ? Date.parse(q.time) : raw.length, elevation: q.elevationM, speed, gapBefore: i === 0 ? raw.length > 0 : cuts.has(i - 1) || gap});
    });
  }
  const stride = Math.max(1, Math.ceil(raw.length / maxPoints));
  const out = [];
  // A bucket never spans a GPS gap / pause: a point with gapBefore always starts a new bucket, so no line joins the two sides.
  let bucket = [];
  const flush = () => {
    if (!bucket.length) return;
    const vals = key => bucket.map(b => b[key]).filter(v => v != null && Number.isFinite(v));
    const el = vals('elevation'), sp = vals('speed');
    out.push({x: bucket[0].x, gapBefore: bucket[0].gapBefore,
      elevation: el.length ? el.reduce((s, v) => s + v, 0) / el.length : null, speed: sp.length ? Math.max(...sp) : null});
    bucket = [];
  };
  for (const point of raw) {
    if (point.gapBefore || bucket.length >= stride) flush();
    bucket.push(point);
  }
  flush();
  return out;
}

export function heartRate(activity) {
  const hr = allPoints(activity).map(q => q.heartRateBpm).filter(v => v != null && v > 0);
  return hr.length ? {avg: Math.round(hr.reduce((s, v) => s + v, 0) / hr.length), max: Math.max(...hr)} : null;
}

export function elevationRange(activity) {
  const z = allPoints(activity).map(q => q.elevationM).filter(v => v != null && Number.isFinite(v));
  if (!z.length) return null;
  let min = Infinity, max = -Infinity;
  for (const v of z) { if (v < min) min = v; if (v > max) max = v; }
  return {min, max};
}

// Share of recorded time per segment type plus pause / GPS gap (zero entries are left out of the bar).
export function timeShares(summary) {
  if (!summary) return null;
  const ms = {RUN: summary.runDurationMs, LIFT: summary.liftDurationMs, ASCENT: summary.ascentDurationMs,
    STOP: summary.stopDurationMs, UNKNOWN: summary.unknownDurationMs, PAUSE: summary.pauseDurationMs, GPS_GAP: summary.gpsGapDurationMs};
  const total = Object.values(ms).reduce((s, v) => s + (v || 0), 0);
  if (!total) return null;
  return {total, items: TIME_ORDER.map(type => ({type, ms: ms[type] || 0, pct: Math.round((ms[type] || 0) / total * 1000) / 10}))};
}

// Every analysed RUN with its own distance, vertical drop, duration and top speed, computed by the analyzer's
// run-only statistics (median speed over a short window inside the run, so single GPS jumps cannot set it).
// Stored with the analysis (summary.runStats, analysis v6, computed in the Web Worker); records analysed before that are
// computed here until their re-analysis has run.
function storedRunStats(activity) {
  const stats = activity.summary?.runStats;
  const runs = (activity.segments || []).filter(segment => segment.type === 'RUN');
  if (!Array.isArray(stats) || stats.length !== runs.length) return null;
  return runs.map((segment, index) => ({segment, ...stats[index]}))
    .filter(({segment}) => activity.tracks[segment.trackIndex] && segment.endPoint < activity.tracks[segment.trackIndex].points.length);
}

export function runList(activity) {
  return (storedRunStats(activity) || runSegmentStats(activity)).map(({segment, distanceM, dropM, descentM, durationMs, movingMs, maxSpeedMps}, index) => {
    const t0 = Date.parse(activity.tracks[segment.trackIndex].points[segment.startPoint]?.time);
    const timed = Number.isFinite(t0);
    return {index: index + 1, startedAt: timed ? new Date(t0).toISOString() : null,
      range: {trackIndex: segment.trackIndex, start: segment.startPoint, end: segment.endPoint},
      distanceM, dropM, descentM, durationMs: timed ? durationMs : null, maxSpeedMps,
      averageSpeedMps: timed && movingMs > 0 ? distanceM / (movingMs / 1000) : null}; // moving time, as in the summary
  });
}

export function segmentCounts(activity) {
  const counts = Object.fromEntries(SEGMENT_ORDER.map(t => [t, 0]));
  for (const s of activity.segments) counts[s.type] = (counts[s.type] || 0) + 1;
  return counts;
}

export function approxBytes(activity) {
  try { return new Blob([JSON.stringify(activity)]).size; } catch { return null; }
}
