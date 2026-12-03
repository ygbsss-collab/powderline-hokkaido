// MY RIDE view model: pure read-only helpers that turn a stored RideActivity (GPS + ④ analysis) into screen values.
// Nothing here writes to IndexedDB or changes an activity; missing data becomes null (shown as "—"), never invented.

export const SEGMENT_STYLE = Object.freeze({
  RUN: {label: '활주', color: '#38BDF8', dash: null},
  LIFT: {label: '리프트', color: '#F59E0B', dash: '6 4'},
  ASCENT: {label: '하이크업', color: '#10B981', dash: '2 3'},
  STOP: {label: '정지', color: '#87929A', dash: null},
  UNKNOWN: {label: '미분류', color: '#A78BFA', dash: '1 4'},
  // not segment types: time the recording was paused / had no GPS fix (analysis v2), shown in the time ratio only
  PAUSE: {label: '일시정지', color: '#475569', dash: null},
  GPS_GAP: {label: 'GPS 단절', color: '#F87171', dash: null}
});
export const SEGMENT_ORDER = ['RUN', 'LIFT', 'ASCENT', 'STOP', 'UNKNOWN'];
export const TIME_ORDER = [...SEGMENT_ORDER, 'PAUSE', 'GPS_GAP'];
const isGap = segment => typeof segment.method === 'string' && segment.method.startsWith('gps_gap');

// Ski areas with lift data in this app (same centres as ride-activity-analysis.mjs) plus their display names.
const AREAS = [
  {id: 'kiroro', name: '키로로', lng: 140.99, lat: 43.07},
  {id: 'niseko', name: '니세코', lng: 140.69, lat: 42.86},
  {id: 'rusutsu', name: '루스츠', lng: 140.88, lat: 42.74},
  {id: 'furano', name: '후라노', lng: 142.355, lat: 43.325},
  {id: 'kamui', name: '카무이 스키 링크스', lng: 142.19, lat: 43.70},
  {id: 'asahidake', name: '아사히다케', lng: 142.854, lat: 43.663}
];
const AREA_RADIUS_M = 40000;
const SOURCE_LABEL = {RIDE_ON: 'RIDE ON', FIT: '외부 GPS · FIT', TCX: '외부 GPS · TCX', GPX: '외부 GPS · GPX'};

export function meters(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const allPoints = activity => activity.tracks.flatMap(track => track.points);
export const pointCount = activity => activity.tracks.reduce((sum, track) => sum + track.points.length, 0);
export const sourceLabel = activity => SOURCE_LABEL[activity.source?.format] || activity.source?.format || '';
export const isExternal = activity => activity.source?.format !== 'RIDE_ON';
export const hasTime = activity => activity.analysisState === 'READY';

export function resortOf(activity) {
  const points = allPoints(activity);
  if (!points.length) return null;
  const mid = points[Math.floor(points.length / 2)];
  let best = null;
  for (const area of AREAS) {
    const d = meters(mid, area);
    if (d <= AREA_RADIUS_M && (!best || d < best.d)) best = {area, d};
  }
  return best ? {id: best.area.id, name: best.area.name} : null;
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

export function filterActivities(activities, {season = 'all', resort = 'all', query = '', order = 'desc'} = {}) {
  const q = query.trim().toLowerCase();
  const out = activities.filter(a => {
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
  for (let i = 0; i < raw.length; i += stride) {
    const bucket = raw.slice(i, i + stride);
    const vals = key => bucket.map(b => b[key]).filter(v => v != null && Number.isFinite(v));
    const el = vals('elevation'), sp = vals('speed');
    out.push({x: bucket[0].x, gapBefore: bucket.some(b => b.gapBefore),
      elevation: el.length ? el.reduce((s, v) => s + v, 0) / el.length : null, speed: sp.length ? Math.max(...sp) : null});
  }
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

// Every analysed RUN with its own distance, vertical drop, duration and top speed (from the stored GPS points).
export function runList(activity) {
  const out = [];
  for (const s of activity.segments) {
    if (s.type !== 'RUN') continue;
    const track = activity.tracks[s.trackIndex];
    if (!track) continue;
    const cuts = new Set(track.breaks.map(b => b.afterPointIndex));
    let distanceM = 0, maxSpeed = null, top = null, bottom = null;
    for (let e = s.startPoint; e < s.endPoint; e++) {
      const a = track.points[e], b = track.points[e + 1];
      if (!a || !b || cuts.has(e)) continue;
      const d = meters(a, b), dt = (Date.parse(b.time) - Date.parse(a.time)) / 1000;
      distanceM += d;
      const v = b.speedMps ?? (dt > 0 ? d / dt : null);
      if (v != null && v <= 45) maxSpeed = Math.max(maxSpeed ?? 0, v);
    }
    for (let i = s.startPoint; i <= s.endPoint; i++) {
      const z = track.points[i]?.elevationM;
      if (z == null) continue;
      top = top == null ? z : Math.max(top, z); bottom = bottom == null ? z : Math.min(bottom, z);
    }
    const t0 = Date.parse(track.points[s.startPoint]?.time), t1 = Date.parse(track.points[Math.min(s.endPoint, track.points.length - 1)]?.time);
    out.push({index: out.length + 1, startedAt: Number.isFinite(t0) ? new Date(t0).toISOString() : null,
      distanceM, dropM: top != null ? top - bottom : null, durationMs: Number.isFinite(t0) && Number.isFinite(t1) ? t1 - t0 : null, maxSpeedMps: maxSpeed});
  }
  return out;
}

export function segmentCounts(activity) {
  const counts = Object.fromEntries(SEGMENT_ORDER.map(t => [t, 0]));
  for (const s of activity.segments) counts[s.type] = (counts[s.type] || 0) + 1;
  return counts;
}

export function approxBytes(activity) {
  try { return new Blob([JSON.stringify(activity)]).size; } catch { return null; }
}
