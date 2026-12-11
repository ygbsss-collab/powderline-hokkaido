import {getRideActivity, rideSportKind, saveRideActivityAnalysis} from './ride-activity-store.mjs';

export const RIDE_ANALYSIS_VERSION = 6; // 3: time-window smoothing, merged segments, explicit pauses only
// 4: runs split only by a lift ride / hike-up / interruption, hike-up moving vs rest time, run-only statistics
// 5: lift data of every map region (map's region list + data sources), lift rides inferred across GPS gaps from stations
// 6: lift rides estimated from GPS where no lift line matched (steep, steady, straight climb at lift speed); per-run
//    statistics stored with the summary (computed with the analysis, not on the screen)
export const GPS_LIFT_METHOD = 'lift_gps_estimate_v6';
const RAD = Math.PI / 180;
const EARTH_M = 6371000;
const MAX_GAP_MS = 120000;
const MAX_ACCURACY_M = 60;
const MAX_SPEED_MPS = 45;

const finite = value => value == null ? null : Number.isFinite(Number(value)) ? Number(value) : null;
const meters = (a, b) => {
  const x = (b.lng - a.lng) * RAD * Math.cos((a.lat + b.lat) * RAD / 2);
  const y = (b.lat - a.lat) * RAD;
  return EARTH_M * Math.hypot(x, y);
};
const pointFromCoordinate = coordinate => ({lng: coordinate[0], lat: coordinate[1]});

export function prepareLiftLines(geojson) {
  const lifts = [];
  for (const feature of geojson?.features || []) {
    if (feature.properties?.powderlineType !== 'lift') continue;
    const geometry = feature.geometry;
    const lines = geometry?.type === 'LineString' ? [geometry.coordinates]
      : geometry?.type === 'MultiLineString' ? geometry.coordinates : [];
    const segments = [];
    for (const line of lines) for (let index = 1; index < line.length; index++) {
      const a = pointFromCoordinate(line[index - 1]);
      const b = pointFromCoordinate(line[index]);
      if (![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) continue;
      segments.push({a, b, minLat: Math.min(a.lat, b.lat), maxLat: Math.max(a.lat, b.lat),
        minLng: Math.min(a.lng, b.lng), maxLng: Math.max(a.lng, b.lng)});
    }
    if (!segments.length) continue;
    // Stations = the two ends of the longest line (z from the data when present: decides bottom / top).
    const longest = lines.reduce((best, line) => line.length > (best?.length || 0) ? line : best, null);
    const end = coordinate => ({lng: coordinate[0], lat: coordinate[1], z: Number.isFinite(coordinate[2]) ? coordinate[2] : null});
    const lengthM = segments.reduce((sum, segment) => sum + meters(segment.a, segment.b), 0);
    lifts.push({id: String(feature.properties?.id || lifts.length), name: feature.properties?.name || null, segments,
      ends: [end(longest[0]), end(longest.at(-1))], lengthM});
  }
  return lifts;
}

// ---- regions: the map's own region list, matched by GPS (registered area box, else 40 km around the centre) ----
const REGION_BOX_MARGIN_DEG = 0.005; // ~500 m around the registered area
const REGION_CENTER_RADIUS_M = 40000; // regions without an area box (built-in list before the catalog loads)
export function matchRegions(points, catalog = []) {
  const valid = points.filter(point => Number.isFinite(point?.lat) && Number.isFinite(point?.lng));
  if (!valid.length || !catalog?.length) return [];
  const stride = Math.max(1, Math.ceil(valid.length / 2000));
  const sample = valid.filter((_, index) => index % stride === 0);
  const scored = [];
  for (const region of catalog) {
    let count = 0;
    if (Array.isArray(region.bbox) && region.bbox.length === 4) {
      const [w, so, e, n] = region.bbox.map(Number);
      for (const q of sample) if (q.lng >= w - REGION_BOX_MARGIN_DEG && q.lng <= e + REGION_BOX_MARGIN_DEG
        && q.lat >= so - REGION_BOX_MARGIN_DEG && q.lat <= n + REGION_BOX_MARGIN_DEG) count++;
    } else if (Array.isArray(region.center)) {
      const center = {lng: Number(region.center[0]), lat: Number(region.center[1])};
      for (const q of sample) if (meters(q, center) <= REGION_CENTER_RADIUS_M) count++;
    }
    if (count) scored.push({region, count});
  }
  return scored.sort((a, b) => b.count - a.count).map(entry => ({...entry.region, share: entry.count / sample.length}));
}

// Cosine of the angle between the directions a->b and c->d (1 = same way); 0 when either has no length.
function headingCos(a, b, c, d) {
  const cos = Math.cos(((a.lat + d.lat) / 2) * RAD);
  const x1 = (b.lng - a.lng) * cos, y1 = b.lat - a.lat, x2 = (d.lng - c.lng) * cos, y2 = d.lat - c.lat;
  const l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2);
  return l1 && l2 ? (x1 * x2 + y1 * y2) / (l1 * l2) : 0;
}

function distanceToLineSegment(point, segment) {
  const cos = Math.cos(point.lat * RAD);
  const scaleX = EARTH_M * RAD * cos;
  const scaleY = EARTH_M * RAD;
  const ax = (segment.a.lng - point.lng) * scaleX;
  const ay = (segment.a.lat - point.lat) * scaleY;
  const bx = (segment.b.lng - point.lng) * scaleX;
  const by = (segment.b.lat - point.lat) * scaleY;
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(ax + t * vx, ay + t * vy);
}

function matchingLift(a, b, lifts) {
  const mid = {lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2};
  const motionX = (b.lng - a.lng) * Math.cos(mid.lat * RAD);
  const motionY = b.lat - a.lat;
  const motionLength = Math.hypot(motionX, motionY);
  if (!motionLength) return null;
  let winner = null;
  for (const lift of lifts) {
    let distanceA = Infinity, distanceB = Infinity, nearestMid = Infinity, alignment = 0;
    for (const segment of lift.segments) {
      if (mid.lat < segment.minLat - 0.001 || mid.lat > segment.maxLat + 0.001
        || mid.lng < segment.minLng - 0.0015 || mid.lng > segment.maxLng + 0.0015) continue;
      distanceA = Math.min(distanceA, distanceToLineSegment(a, segment));
      distanceB = Math.min(distanceB, distanceToLineSegment(b, segment));
      const distanceMid = distanceToLineSegment(mid, segment);
      if (distanceMid < nearestMid) {
        nearestMid = distanceMid;
        const lineX = (segment.b.lng - segment.a.lng) * Math.cos(mid.lat * RAD);
        const lineY = segment.b.lat - segment.a.lat;
        alignment = Math.abs((motionX * lineX + motionY * lineY) / (motionLength * Math.hypot(lineX, lineY) || 1));
      }
    }
    if (distanceA <= 40 && distanceB <= 40 && alignment >= 0.72) {
      const distance = Math.max(distanceA, distanceB);
      if (!winner || distance < winner.distance) winner = {id: lift.id, distance, alignment};
    }
  }
  return winner;
}

function pointOutliers(points, boundaries) {
  const badPosition = new Set(), badElevation = new Set();
  for (let index = 1; index + 1 < points.length; index++) {
    if (boundaries.has(index - 1) || boundaries.has(index)) continue;
    const previous = points[index - 1], current = points[index], next = points[index + 1];
    const outer = meters(previous, next);
    if (outer < 30 && meters(previous, current) > 80 && meters(current, next) > 80) badPosition.add(index);
    const z0 = finite(previous.elevationM), z1 = finite(current.elevationM), z2 = finite(next.elevationM);
    if (z0 !== null && z1 !== null && z2 !== null && Math.abs(z0 - z2) < 8
      && Math.abs(z1 - (z0 + z2) / 2) > 18) badElevation.add(index);
  }
  const last = points.length - 1;
  if (last > 0 && !boundaries.has(last - 1)) {
    const previous = points[last - 1], current = points[last];
    const before = finite(previous.elevationM), after = finite(current.elevationM);
    const durationMs = previous.time && current.time ? Date.parse(current.time) - Date.parse(previous.time) : null;
    if (before !== null && after !== null && durationMs > 0
      && Math.abs(after - before) > Math.max(20, durationMs / 1000 * 5)) badElevation.add(last);
  }
  return {badPosition, badElevation};
}

// ---- v3: classification on time-window motion features ----
// Every decision uses movement over a time window (not a single GPS edge), so the result does not depend on
// whether the device recorded every 1, 5 or 10 seconds. The original points are only read, never modified.
const FEATURE_HALF_WINDOW_MS = 15000; // ±15 s, widened for sparser recordings
const PEAK_HALF_WINDOW_MS = 5000;     // shorter window for the peak speed statistic
const STATIONARY_MPS = 0.4;           // window displacement speed below this = not moving
const LIFT_MIN_CLIMB_MPS = 0.15, LIFT_MIN_MPS = 1.2, LIFT_MAX_MPS = 13;
const HIKE_MIN_CLIMB_MPS = 0.05, HIKE_MAX_MPS = 1.8;
const HIKE_STEEP_CLIMB_MPS = 0.1, HIKE_STEEP_MIN_MPS = 0.15; // steep bootpack: slow over the ground but clearly climbing
const RUN_MIN_DROP_MPS = 0.15, RUN_MIN_MPS = 1.2, RUN_FAST_MPS = 4, RUN_NO_ELEVATION_MPS = 4.5;
const RUN_STEEP_DROP_MPS = 0.3;      // clearly descending: riding even when slow across the slope
const RUN_MIN_GRADE = 0.02; // gliding on snow needs a slope: a 'descent' flatter than 2 % overall is not counted as a run
const RUN_FAST_MIN_DROP_MPS = 0.03; // fast on a cat track still descends a little; fast on the level is not riding on snow
const LIFT_CORRIDOR_M = 80;           // a stopped / swaying lift ride stays this close to its line
// 2nd-stage lift (no lift line matched / no lift data): faster than any hike-up, slower than road traffic, steep and
// straight. Decided on the whole ride, not on single points: a point is only a candidate (gentle 8 % is enough, real
// lifts flatten near stations and mid-line); the ride is confirmed on its overall climb (15 %), straightness, speed,
// duration and distance (GPS_LIFT_* below in PASSES).
const GPS_LIFT_MIN_MPS = HIKE_MAX_MPS, GPS_LIFT_MAX_MPS = 6.5;
const GPS_LIFT_POINT_MIN_GRADE = 0.08, GPS_LIFT_MIN_GRADE = 0.15;
const GPS_LIFT_MIN_STRAIGHTNESS = 0.92, GPS_LIFT_SEGMENT_STRAIGHTNESS = 0.9;
const GPS_LIFT_MIN_DURATION_S = 90, GPS_LIFT_MIN_CLIMB_M = 40, GPS_LIFT_MIN_DISTANCE_M = 150, GPS_LIFT_MAX_GAP_MS = 3 * 60000;
// Joining two climbing parts of one ride: either the rider barely moved (a stopped lift), or the stretch between them
// (a gentler / level part of the line) carries on the same way: same direction, straight, at lift speed close to the
// ride's own speed, and not going down. Getting off (descent, walking at the station, turning, slowing) breaks the ride.
const GPS_LIFT_STOP_MOVE_M = 30, GPS_LIFT_MIN_HEADING_COS = 0.9;
const GPS_LIFT_GAP_SPEED_RATIO = 0.6; // the stretch moves at >= 60 % of the ride's moving speed (and above walking pace)
// A lift that slowed / stopped with the rider on it: same direction before and after, and what it moved climbs at
// (nearly) the ride's own grade, because only the lift moved the rider; a level walk at the station halves it.
const GPS_LIFT_STOPPED_MIN_GRADE = GPS_LIFT_MIN_GRADE / 2, GPS_LIFT_STOPPED_GRADE_RATIO = 0.75;
// A "hike-up" made mostly of lift-speed climbing is not a hike-up (left for the lift passes / UNKNOWN).
const HIKE_MAX_LIFT_SHARE = 0.5;
const LIFT_RIDE_MAX_GAP_MS = 15 * 60000, LIFT_SWITCH_MAX_GAP_MS = 30000, LIFT_MAX_DROP_M = 15;
const HIKE_MAX_GAP_MS = Infinity, HIKE_MAX_DROP_M = 15; // rests of any length stay inside the hike-up unless it descends
// A run ends only at a lift ride, a hike-up, a real climb or an interruption (pause / GPS gap): stops of any length stay inside it.
const RUN_MAX_GAP_MS = Infinity, RUN_MAX_CLIMB_M = 10;
// Distance covered without descending (walking around the base, transport, ...) is not a stop: more than this ends the
// run, unless that stretch itself keeps going down. The same applies to hike-ups with "climbing".
const MAX_MOVING_GAP_M = 1000, GAP_CONTINUES_M = 10;
const MIN_TAIL_CHANGE_M = 10, TAIL_STOP_MS = 60000; // a tail after a stop adding less than this is not part of the run / hike-up
const FILLER_MIN_MS = 30000;
const ELEVATION_HYSTERESIS_M = 3;
// Only explicit recorder pauses count as pause: RIDE ON pause/resume and FIT timer stop events.
// GPX <trkseg> splits and TCX / FIT laps are kept in the data but are not pauses.
const isExplicitPause = kind => /^(RECORDING_PAUSE|TIMER_STOP)/.test(kind || '');

function makeEdges(track, totals) {
  const points = track.points;
  const boundaries = new Set(track.breaks.map(entry => entry.afterPointIndex));
  const pauseKinds = new Map(track.breaks.filter(entry => isExplicitPause(entry.kind)).map(entry => [entry.afterPointIndex, entry.kind]));
  const boundaryKinds = new Map(track.breaks.map(entry => [entry.afterPointIndex, entry.kind]));
  const {badPosition, badElevation} = pointOutliers(points, boundaries);
  const edges = [];
  for (let index = 0; index + 1 < points.length; index++) {
    const a = points[index], b = points[index + 1];
    const paused = pauseKinds.has(index);
    const timeA = a.time == null ? null : Date.parse(a.time);
    const timeB = b.time == null ? null : Date.parse(b.time);
    const durationMs = timeA === null || timeB === null || timeB <= timeA ? null : timeB - timeA;
    if (durationMs === null) totals.completeTime = false;
    else totals.totalElapsedMs += durationMs;
    const distanceM = meters(a, b);
    const poorAccuracy = [a.accuracyM, b.accuracyM].some(value => value !== null && value > MAX_ACCURACY_M);
    const gap = durationMs !== null && durationMs > MAX_GAP_MS;
    const invalid = paused || gap || badPosition.has(index) || badPosition.has(index + 1) || poorAccuracy
      || durationMs !== null && distanceM / (durationMs / 1000) > MAX_SPEED_MPS
      || durationMs === null && distanceM > 2000;
    const zA = badElevation.has(index) ? null : finite(a.elevationM);
    const zB = badElevation.has(index + 1) ? null : finite(b.elevationM);
    let elevationDelta = zA === null || zB === null ? null : zB - zA;
    if (elevationDelta !== null && durationMs !== null && Math.abs(elevationDelta) > Math.max(20, durationMs / 1000 * 5)) elevationDelta = null;
    if (!invalid) {
      totals.hasDistance = true;
      if (elevationDelta !== null) totals.hasElevationChange = true;
    }
    edges.push({index, distanceM: invalid ? 0 : distanceM, durationMs, elevationDelta, invalid,
      // An interruption is not riding time: an explicit recorder pause, or a GPS gap (> MAX_GAP_MS without a pause marker).
      interruption: paused ? 'PAUSE' : gap ? 'GPS_GAP' : null,
      boundaryKind: pauseKinds.get(index) ?? boundaryKinds.get(index) ?? null});
  }
  // Ascent / descent with a hysteresis so that 1 s altitude noise is not summed up.
  let reference = null;
  for (const [index, point] of points.entries()) {
    const elevation = badElevation.has(index) ? null : finite(point.elevationM);
    if (elevation === null) continue;
    const edge = edges[index - 1];
    if (reference === null || edge && (edge.invalid || edge.elevationDelta === null)) { reference = elevation; continue; }
    const change = elevation - reference;
    if (change >= ELEVATION_HYSTERESIS_M) { totals.ascentM += change; reference = elevation; }
    else if (change <= -ELEVATION_HYSTERESIS_M) { totals.descentM -= change; reference = elevation; }
  }
  for (const [index, point] of points.entries()) {
    if (badPosition.has(index) || point.accuracyM > MAX_ACCURACY_M) continue;
    const sensorSpeed = finite(point.speedMps);
    if (sensorSpeed !== null && sensorSpeed >= 0 && sensorSpeed <= MAX_SPEED_MPS) {
      totals.maxSensorSpeedMps = Math.max(totals.maxSensorSpeedMps ?? -Infinity, sensorSpeed);
    }
    if (badElevation.has(index)) continue;
    const elevation = finite(point.elevationM);
    if (elevation !== null) totals.highestElevationM = Math.max(totals.highestElevationM ?? -Infinity, elevation);
  }
  return {edges, badElevation, badPosition};
}

function medianEdgeSpeed(edges, fromPoint, toPoint) {
  const speeds = [];
  for (let k = fromPoint; k < toPoint; k++) if (edges[k].durationMs) speeds.push(edges[k].distanceM / (edges[k].durationMs / 1000));
  if (!speeds.length) return null;
  speeds.sort((a, b) => a - b);
  const middle = speeds.length >> 1;
  return speeds.length % 2 ? speeds[middle] : (speeds[middle - 1] + speeds[middle]) / 2;
}

function pointFeatures(points, edges, badElevation, liftLines) {
  const count = points.length;
  const times = points.map(point => point.time == null ? null : Date.parse(point.time));
  const z = points.map((point, index) => badElevation.has(index) ? null : finite(point.elevationM));
  const chunkOf = new Int32Array(count); // points joined by valid timed edges share a chunk; windows never cross chunks
  for (let index = 1; index < count; index++) {
    const edge = edges[index - 1];
    chunkOf[index] = chunkOf[index - 1] + (edge.invalid || edge.durationMs === null ? 1 : 0);
  }
  const intervals = edges.filter(edge => !edge.invalid && edge.durationMs).map(edge => edge.durationMs).sort((a, b) => a - b);
  const medianMs = intervals.length ? intervals[Math.floor(intervals.length / 2)] : 1000;
  const half = Math.max(FEATURE_HALF_WINDOW_MS, medianMs * 1.5);
  const peakHalf = Math.max(PEAK_HALF_WINDOW_MS, medianMs);
  const cumulative = new Float64Array(count);
  for (let index = 1; index < count; index++) cumulative[index] = cumulative[index - 1] + edges[index - 1].distanceM;
  const windowOf = (index, halfMs) => {
    let lo = index, hi = index;
    while (lo > 0 && chunkOf[lo - 1] === chunkOf[index] && times[index] - times[lo - 1] <= halfMs) lo--;
    while (hi + 1 < count && chunkOf[hi + 1] === chunkOf[index] && times[hi + 1] - times[index] <= halfMs) hi++;
    return [lo, hi];
  };
  const features = new Array(count).fill(null);
  for (let index = 0; index < count; index++) {
    if (times[index] === null) continue;
    const [lo, hi] = windowOf(index, half);
    // Least-squares altitude trend over the window (robust to per-second altitude noise).
    let n = 0, st = 0, sz = 0;
    for (let k = lo; k <= hi; k++) if (z[k] !== null) { n++; st += (times[k] - times[index]) / 1000; sz += z[k]; }
    let climbMps = null;
    const zMean = n ? sz / n : null;
    if (n >= 2) {
      const tMean = st / n;
      let stt = 0, stz = 0;
      for (let k = lo; k <= hi; k++) if (z[k] !== null) {
        const dt = (times[k] - times[index]) / 1000 - tMean;
        stt += dt * dt; stz += dt * (z[k] - zMean);
      }
      climbMps = stt > 0 ? stz / stt : null;
    }
    const spanS = (times[hi] - times[lo]) / 1000;
    const [peakLo, peakHi] = windowOf(index, peakHalf);
    const peakSpanS = (times[peakHi] - times[peakLo]) / 1000;
    // Peak speed = median edge speed in a short window, so a single GPS jump cannot set it.
    const peakMps = peakSpanS > 0 ? medianEdgeSpeed(edges, peakLo, peakHi) : null;
    const feature = {zMean, climbMps, speedMps: null, peakMps, peakLo, peakHi,
      label: 'UNKNOWN', liftId: null};
    features[index] = feature;
    if (!(spanS > 0)) continue;
    const displacementM = meters(points[lo], points[hi]);
    const speedMps = displacementM / spanS;
    feature.speedMps = speedMps;
    if (climbMps !== null && climbMps >= HIKE_STEEP_CLIMB_MPS && speedMps >= HIKE_STEEP_MIN_MPS && speedMps < STATIONARY_MPS) { feature.label = 'ASCENT'; continue; }
    if (speedMps < STATIONARY_MPS) { feature.label = 'STOP'; continue; }
    if (climbMps !== null && climbMps >= LIFT_MIN_CLIMB_MPS && speedMps >= LIFT_MIN_MPS && speedMps <= LIFT_MAX_MPS && displacementM >= 10) {
      const lift = matchingLift(points[lo], points[hi], liftLines);
      if (lift) { feature.label = 'LIFT'; feature.liftId = lift.id; continue; }
      // 2nd stage: no lift line matched. Steep, steady, straight climb at lift speed = lift candidate (GPS estimate);
      // a road (faster, flatter, curving) or a hike (slower) does not qualify.
      const pathM = cumulative[hi] - cumulative[lo];
      if (speedMps > GPS_LIFT_MIN_MPS && speedMps <= GPS_LIFT_MAX_MPS && climbMps >= GPS_LIFT_POINT_MIN_GRADE * speedMps
        && pathM > 0 && displacementM / pathM >= GPS_LIFT_MIN_STRAIGHTNESS) { feature.label = 'LIFT_GPS'; continue; }
    }
    if (climbMps !== null && climbMps >= HIKE_MIN_CLIMB_MPS && speedMps <= HIKE_MAX_MPS) feature.label = 'ASCENT';
    else if (climbMps !== null ? climbMps <= -RUN_MIN_DROP_MPS && speedMps >= RUN_MIN_MPS || climbMps <= -RUN_STEEP_DROP_MPS
      || speedMps >= RUN_FAST_MPS && climbMps <= -RUN_FAST_MIN_DROP_MPS
      : speedMps >= RUN_NO_ELEVATION_MPS) feature.label = 'RUN';
  }
  return {features, times};
}

function distanceToLift(point, lift) {
  let best = Infinity;
  for (const segment of lift.segments) {
    if (point.lat < segment.minLat - 0.002 || point.lat > segment.maxLat + 0.002
      || point.lng < segment.minLng - 0.003 || point.lng > segment.maxLng + 0.003) continue;
    best = Math.min(best, distanceToLineSegment(point, segment));
  }
  return best;
}

function trackContext(track, edges, features, times, liftLines) {
  const liftById = new Map(liftLines.map(lift => [lift.id, lift]));
  const context = {
    points: track.points, edges, features, liftById,
    duration: (startPoint, endPoint) => {
      let sum = 0;
      for (let index = startPoint; index < endPoint; index++) sum += edges[index].durationMs || 0;
      return sum;
    },
    distance: (startPoint, endPoint) => {
      let sum = 0;
      for (let index = startPoint; index < endPoint; index++) sum += edges[index].distanceM;
      return sum;
    },
    z: index => features[index]?.zMean ?? null,
    movedM: (startPoint, endPoint) => { // distance covered while not stationary
      let sum = 0;
      for (let index = startPoint; index < endPoint; index++) if (features[index]?.label !== 'STOP') sum += edges[index].distanceM;
      return sum;
    },
    stopped: (startPoint, endPoint) => { // time inside the range where the rider was not moving
      let sum = 0;
      for (let index = startPoint; index < endPoint; index++) if (features[index]?.label === 'STOP') sum += edges[index].durationMs || 0;
      return sum;
    },
    zRange: (startPoint, endPoint) => {
      let min = Infinity, max = -Infinity;
      for (let index = startPoint; index <= endPoint; index++) {
        const value = features[index]?.zMean;
        if (value != null) { min = Math.min(min, value); max = Math.max(max, value); }
      }
      return min <= max ? {min, max} : null;
    },
    inCorridor: (startPoint, endPoint, liftId) => {
      const lift = liftById.get(liftId);
      if (!lift) return false;
      for (let index = startPoint; index <= endPoint; index++) {
        if (edges[index - 1]?.invalid && edges[index]?.invalid) continue; // isolated bad fix
        if (distanceToLift(track.points[index], lift) > LIFT_CORRIDOR_M) return false;
      }
      return true;
    }
  };
  return context;
}

const round = (value, digits = 0) => value == null ? null : Number(value.toFixed(digits));

function clusterEvidence(context, cluster, type) {
  const absorbedS = {};
  for (const group of cluster) if (group.raw !== type || group.invalid) {
    const key = group.invalid ? 'INVALID_GPS' : group.raw;
    absorbedS[key] = (absorbedS[key] || 0) + context.duration(group.start, group.end) / 1000;
  }
  for (const key of Object.keys(absorbedS)) absorbedS[key] = round(absorbedS[key]);
  let maxGapS = 0;
  for (let index = 1, last = cluster[0]; index < cluster.length; index++) {
    if (cluster[index].raw !== type) continue;
    maxGapS = Math.max(maxGapS, context.duration(last.end, cluster[index].start) / 1000);
    last = cluster[index];
  }
  const start = cluster[0].start, end = cluster.at(-1).end;
  const zStart = context.z(start), zEnd = context.z(end);
  return {parts: cluster.filter(group => group.raw === type).length, absorbedS, maxGapS: round(maxGapS),
    durationS: round(context.duration(start, end) / 1000), movingS: round((context.duration(start, end) - context.stopped(start, end)) / 1000),
    restS: round(context.stopped(start, end) / 1000), distanceM: round(context.distance(start, end)),
    elevationChangeM: zStart === null || zEnd === null ? null : round(zEnd - zStart)};
}

const PASSES = {
  LIFT: {
    method: 'lift_corridor_climb_v4',
    maxGapMs: LIFT_RIDE_MAX_GAP_MS,
    join(context, cluster, next) {
      const last = cluster.at(-1), first = cluster[0];
      const zRef = context.z(last.end);
      const range = context.zRange(last.end, next.start);
      if (zRef === null || !range || range.min < zRef - LIFT_MAX_DROP_M) return false; // got off and went down: a new ride
      if (next.liftId === first.liftId) return context.inCorridor(last.end, next.start, first.liftId);
      // a flip between two neighbouring lift lines inside one ride, never a transfer to another lift
      return context.duration(last.end, next.start) <= LIFT_SWITCH_MAX_GAP_MS
        && context.inCorridor(last.end, next.start, first.liftId) && context.inCorridor(last.end, next.start, next.liftId);
    },
    confirm(context, cluster) {
      const evidence = clusterEvidence(context, cluster, 'LIFT');
      if (!(evidence.durationS >= 60 && evidence.distanceM >= 100 && evidence.elevationChangeM >= 15)) return null;
      const byLift = new Map();
      for (const group of cluster) if (group.raw === 'LIFT') byLift.set(group.liftId, (byLift.get(group.liftId) || 0) + context.duration(group.start, group.end));
      const liftId = [...byLift].sort((a, b) => b[1] - a[1])[0][0];
      return {liftId, evidence: {...evidence, liftId, reason: 'climb along the lift line in its direction; short stops / noise on the line absorbed'}};
    }
  },
  // GPS-estimated lift ride (stored as LIFT without liftId, method GPS_LIFT_METHOD); runs after the line-matched pass,
  // so a ride on a known line always wins. Uncertain candidates are left for the later passes / UNKNOWN.
  LIFT_GPS: {
    method: GPS_LIFT_METHOD,
    finalType: 'LIFT',
    direction: 1,
    maxGapMs: GPS_LIFT_MAX_GAP_MS,
    join(context, cluster, next) {
      const from = cluster.at(-1).end, to = next.start;
      const zRef = context.z(from);
      const range = context.zRange(from, to);
      if (zRef === null || range === null || range.min < zRef - LIFT_MAX_DROP_M) return false; // went down: got off
      if (context.movedM(from, to) <= GPS_LIFT_STOP_MOVE_M) return true; // a stopped lift (long stops end at maxGapMs)
      const p = context.points;
      // same direction before, through and after the stretch (a turn at the station breaks the ride)
      const ride = headingCos(p[cluster[0].start], p[from], p[from], p[to]);
      const ahead = headingCos(p[from], p[to], p[next.start], p[Math.min(next.end, p.length - 1)]);
      if (!(ride >= GPS_LIFT_MIN_HEADING_COS && ahead >= GPS_LIFT_MIN_HEADING_COS)) return false;
      const gapM = meters(p[from], p[to]), durationMs = context.duration(from, to), zEnd = context.z(to);
      if (!(gapM > 0 && durationMs > 0 && zEnd !== null)) return false;
      // net movement (straight-line distance over time): GPS jitter while standing still does not count as moving
      const netSpeed = gapM / (durationMs / 1000);
      const rideMovingMs = context.duration(cluster[0].start, from) - context.stopped(cluster[0].start, from);
      const rideSpeed = rideMovingMs > 0 ? context.movedM(cluster[0].start, from) / (rideMovingMs / 1000) : 0;
      // carries on at lift speed (close to the ride's own) through a gentler / level part, not going down
      if (netSpeed > GPS_LIFT_MIN_MPS && netSpeed >= GPS_LIFT_GAP_SPEED_RATIO * rideSpeed && netSpeed <= GPS_LIFT_MAX_MPS
        && zEnd >= zRef - ELEVATION_HYSTERESIS_M) return true;
      // slowed down or stopped with the rider on: what it moved climbs at the ride's own grade (a level walk does not)
      const z0 = context.z(cluster[0].start), rideM = meters(p[cluster[0].start], p[from]);
      const rideGrade = z0 !== null && rideM > 0 ? (zRef - z0) / rideM : 0;
      return zEnd - zRef >= Math.max(GPS_LIFT_STOPPED_MIN_GRADE, GPS_LIFT_STOPPED_GRADE_RATIO * rideGrade) * gapM;
    },
    confirm(context, cluster) {
      const evidence = clusterEvidence(context, cluster, 'LIFT_GPS');
      const start = cluster[0].start, end = cluster.at(-1).end;
      const straightM = meters(context.points[start], context.points[end]);
      const movedM = context.movedM(start, end); // moving part only: jitter during a lift stop is not a path
      const movingSpeed = evidence.movingS > 0 ? movedM / evidence.movingS : null;
      if (!(evidence.durationS >= GPS_LIFT_MIN_DURATION_S && movedM >= GPS_LIFT_MIN_DISTANCE_M
        && evidence.elevationChangeM >= GPS_LIFT_MIN_CLIMB_M && straightM >= GPS_LIFT_SEGMENT_STRAIGHTNESS * movedM
        && evidence.elevationChangeM >= GPS_LIFT_MIN_GRADE * straightM && movingSpeed !== null && movingSpeed <= GPS_LIFT_MAX_MPS)) return null;
      return {evidence: {...evidence, straightM: round(straightM),
        reason: 'no lift line matched: steep, steady, straight climb at lift speed (GPS estimate)'}};
    }
  },
  ASCENT: {
    method: 'hike_climb_v4',
    direction: 1,
    maxGapMs: HIKE_MAX_GAP_MS,
    join(context, cluster, next) {
      const zRef = context.z(cluster.at(-1).end);
      const range = context.zRange(cluster.at(-1).end, next.start);
      if (zRef === null || range === null || range.min < zRef - HIKE_MAX_DROP_M) return false;
      return context.movedM(cluster.at(-1).end, next.start) <= MAX_MOVING_GAP_M || context.z(next.start) >= zRef + GAP_CONTINUES_M;
    },
    confirm(context, cluster) {
      const evidence = clusterEvidence(context, cluster, 'ASCENT');
      if (!(evidence.movingS >= 60 && evidence.elevationChangeM >= 10)) return null;
      const liftLikeS = (evidence.absorbedS.LIFT_GPS || 0);
      if (evidence.durationS > 0 && liftLikeS / evidence.durationS > HIKE_MAX_LIFT_SHARE) return null; // lift-speed climb, not a hike
      return {evidence: {...evidence, reason: 'slow sustained climb off any lift line; rests without descent absorbed'}};
    }
  },
  RUN: {
    method: 'descent_merge_v4',
    direction: -1,
    maxGapMs: RUN_MAX_GAP_MS,
    join(context, cluster, next) {
      const zRef = context.z(cluster.at(-1).end);
      const range = context.zRange(cluster.at(-1).end, next.start);
      if (zRef === null || range === null) return context.duration(cluster.at(-1).end, next.start) <= 60000;
      if (range.max > zRef + RUN_MAX_CLIMB_M) return false; // climbed in between: a new descent
      return context.movedM(cluster.at(-1).end, next.start) <= MAX_MOVING_GAP_M || context.z(next.start) <= zRef - GAP_CONTINUES_M;
    },
    confirm(context, cluster) {
      const evidence = clusterEvidence(context, cluster, 'RUN');
      const ok = evidence.elevationChangeM === null
        ? evidence.durationS >= 30 && evidence.distanceM >= 200
        : evidence.durationS >= 30 && evidence.distanceM >= 100 && evidence.elevationChangeM <= -20
          && -evidence.elevationChangeM >= RUN_MIN_GRADE * evidence.distanceM;
      return ok ? {evidence: {...evidence, reason: 'continuous descent; stops without climbing absorbed until a lift, hike-up or interruption'}} : null;
    }
  }
};

function mergePass(groups, type, context) {
  const rules = PASSES[type];
  const out = [];
  for (let index = 0; index < groups.length;) {
    const group = groups[index];
    if (group.final || group.raw !== type || group.invalid) { out.push(group); index++; continue; }
    const cluster = [group];
    let last = index;
    for (let next = index + 1; next < groups.length; next++) {
      const candidate = groups[next];
      if (candidate.interruption || candidate.final) break;
      if (context.duration(groups[last].end, candidate.start) > rules.maxGapMs) break;
      if (candidate.raw !== type || candidate.invalid) continue;
      if (!rules.join(context, cluster, candidate)) break;
      for (let k = last + 1; k <= next; k++) cluster.push(groups[k]);
      last = next;
    }
    // Trim a tail that follows a real stop and adds almost no height (e.g. a long stop, then a few metres of noise).
    while (rules.direction) {
      const parts = cluster.map((item, position) => item.raw === type && !item.invalid ? position : -1).filter(position => position >= 0);
      let cut = -1;
      for (let k = parts.length - 1; k >= 1 && cut < 0; k--) {
        if (context.stopped(cluster[parts[k - 1]].end, cluster[parts[k]].start) >= TAIL_STOP_MS) cut = parts[k - 1];
      }
      if (cut < 0) break;
      const before = context.z(cluster[cut].end), after = context.z(cluster.at(-1).end);
      if (before === null || after === null || (after - before) * rules.direction >= MIN_TAIL_CHANGE_M) break;
      cluster.length = cut + 1;
      last = index + cluster.length - 1;
    }
    const verdict = rules.confirm(context, cluster);
    if (verdict) out.push({final: rules.finalType || type, start: group.start, end: groups[last].end, liftId: verdict.liftId ?? null,
      method: rules.method, evidence: verdict.evidence});
    else out.push(...cluster);
    index = last + 1;
  }
  return out;
}

// Time that is neither a confirmed lift ride, hike-up nor run: stationary → STOP, anything else → UNKNOWN.
// Fragments shorter than FILLER_MIN_MS take the label of their longer neighbour so noise does not split it.
function settleFiller(groups, context) {
  const out = [];
  let span = [];
  const flush = () => {
    let items = span.map(group => ({label: group.raw === 'STOP' && !group.invalid ? 'STOP' : 'UNKNOWN', start: group.start, end: group.end, parts: 1}));
    const coalesce = () => {
      const merged = [];
      for (const item of items) {
        const last = merged.at(-1);
        if (last && last.label === item.label) { last.end = item.end; last.parts += item.parts; } else merged.push({...item});
      }
      items = merged;
    };
    coalesce();
    for (;;) {
      let shortest = -1;
      for (let index = 0; index < items.length; index++) {
        const length = context.duration(items[index].start, items[index].end);
        if (items.length > 1 && length < FILLER_MIN_MS && (shortest < 0 || length < context.duration(items[shortest].start, items[shortest].end))) shortest = index;
      }
      if (shortest < 0) break;
      const before = items[shortest - 1], after = items[shortest + 1];
      const target = !before ? after : !after ? before
        : context.duration(before.start, before.end) >= context.duration(after.start, after.end) ? before : after;
      items[shortest].label = target.label;
      coalesce();
    }
    for (const item of items) {
      const durationS = context.duration(item.start, item.end) / 1000;
      const type = item.label === 'STOP' && durationS >= 10 ? 'STOP' : 'UNKNOWN';
      out.push({final: type, start: item.start, end: item.end, liftId: null,
        method: type === 'STOP' ? 'stationary_v4' : 'unclassified_v4',
        evidence: {parts: item.parts, durationS: round(durationS), distanceM: round(context.distance(item.start, item.end)),
          reason: type === 'STOP' ? 'not moving over the time window' : 'movement without enough evidence for lift, hike-up or run'}});
    }
    span = [];
  };
  for (const group of groups) {
    if (group.final) { flush(); out.push(group); }
    else if (group.interruption) {
      flush();
      out.push({final: 'UNKNOWN', start: group.start, end: group.end, liftId: null, interruption: group.interruption,
        method: group.interruption === 'PAUSE' ? `recording_pause_v4:${group.boundaryKind}` : 'gps_gap_v4',
        evidence: {durationS: round(context.duration(group.start, group.end) / 1000),
          reason: group.interruption === 'PAUSE' ? 'explicit recorder pause' : `no GPS fix for more than ${MAX_GAP_MS / 1000} s`}});
    } else span.push(group);
  }
  flush();
  return out;
}

function trackAnalysis(track, liftLines, totals) {
  const {edges, badElevation, badPosition} = makeEdges(track, totals);
  const {features, times} = pointFeatures(track.points, edges, badElevation, liftLines);
  const context = trackContext(track, edges, features, times, liftLines);
  context.badElevation = badElevation;
  context.badPosition = badPosition;
  // Whole-record distance: movement only, so GPS jitter while standing still is not counted at any recording interval.
  for (const [index, edge] of edges.entries()) if (!edge.invalid && features[index]?.label !== 'STOP') totals.totalDistanceM += edge.distanceM;
  return context;
}

const emptyTotals = () => ({totalDistanceM: 0, ascentM: 0, descentM: 0, highestElevationM: null,
  totalElapsedMs: 0, completeTime: true, hasDistance: false, hasElevationChange: false, maxSensorSpeedMps: null});

// Run-only statistics of one point range: the same numbers for the summary and for the per-run list.
function rangeStats(context, startPoint, endPoint) {
  const {points, features, badElevation, badPosition} = context;
  let maxSpeedMps = null, descentM = 0, reference = null, top = null, bottom = null;
  for (let index = startPoint; index <= endPoint; index++) {
    const point = points[index];
    if (!badPosition.has(index) && !(point.accuracyM > MAX_ACCURACY_M)) {
      const sensor = finite(point.speedMps);
      const feature = features[index];
      // peak window clipped to the segment: speeds just outside a run never count for it
      const peak = feature && index < endPoint ? medianEdgeSpeed(context.edges, Math.max(feature.peakLo, startPoint), Math.min(feature.peakHi, endPoint)) : null;
      for (const speed of [sensor, peak]) if (speed != null && speed >= 0 && speed <= MAX_SPEED_MPS) maxSpeedMps = Math.max(maxSpeedMps ?? 0, speed);
    }
    const elevation = badElevation.has(index) ? null : finite(point.elevationM);
    if (elevation === null) continue;
    top = top === null ? elevation : Math.max(top, elevation);
    bottom = bottom === null ? elevation : Math.min(bottom, elevation);
    const edge = context.edges[index - 1];
    if (reference === null || index > startPoint && edge && (edge.invalid || edge.elevationDelta === null)) { reference = elevation; continue; }
    const change = elevation - reference;
    if (change <= -ELEVATION_HYSTERESIS_M) { descentM -= change; reference = elevation; }
    else if (change >= ELEVATION_HYSTERESIS_M) reference = elevation;
  }
  const durationMs = context.duration(startPoint, endPoint);
  const stoppedMs = context.stopped(startPoint, endPoint);
  return {distanceM: context.distance(startPoint, endPoint), durationMs, movingMs: durationMs - stoppedMs, stoppedMs,
    maxSpeedMps, descentM: top === null ? null : descentM, dropM: top === null ? null : top - bottom};
}

// Per-RUN-segment statistics for a stored activity (used by the run list so it matches the summary).
export function runSegmentStats(activity) {
  const contexts = new Map();
  const out = [];
  for (const segment of activity.segments || []) {
    if (segment.type !== 'RUN') continue;
    const track = activity.tracks[segment.trackIndex];
    if (!track || segment.endPoint >= track.points.length) continue;
    if (!contexts.has(segment.trackIndex)) contexts.set(segment.trackIndex, trackAnalysis(track, [], emptyTotals()));
    out.push({segment, ...rangeStats(contexts.get(segment.trackIndex), segment.startPoint, segment.endPoint)});
  }
  return out;
}

// ---- lift rides across GPS gaps (no points recorded on the lift, e.g. watches that sleep on lifts) ----
// Accepted only with station evidence: the last fix before the ride is at one lift's bottom station, the first fix
// after it at the same lift's top station, everything in between stays in that lift's corridor and does not descend,
// the climb fits the lift's height and the elapsed time fits its length. No coordinates are added: the gap stays a gap
// in lines and distance; only its time is counted as an (estimated) lift ride, and only when it is short enough.
const STATION_RADIUS_M = 60, GAP_LIFT_CORRIDOR_M = 80, BOARDING_WINDOW_MS = 5 * 60000;
const GAP_LIFT_MIN_SPEED_MPS = 0.8, GAP_LIFT_MAX_SPEED_MPS = 12, GAP_LIFT_BOARDING_MS = 3 * 60000;
function inferGapLifts(points, edges, badElevation, liftLines) {
  if (!liftLines.length) return [];
  const time = index => points[index]?.time ? Date.parse(points[index].time) : null;
  const z = index => badElevation.has(index) ? null : finite(points[index].elevationM);
  const ranges = [];
  const taken = index => ranges.some(range => index >= range.start && index < range.end);
  for (const [g, edge] of edges.entries()) {
    if (edge.interruption !== 'GPS_GAP' || taken(g)) continue;
    const a = points[g], b = points[g + 1];
    let best = null;
    for (const lift of liftLines) {
      if (distanceToLift(a, lift) > GAP_LIFT_CORRIDOR_M || distanceToLift(b, lift) > GAP_LIFT_CORRIDOR_M) continue;
      const [e0, e1] = lift.ends;
      const known = e0.z !== null && e1.z !== null && Math.abs(e0.z - e1.z) >= 10;
      const bottom = known ? (e0.z < e1.z ? e0 : e1) : meters(a, e0) <= meters(a, e1) ? e0 : e1;
      const top = bottom === e0 ? e1 : e0;
      const za = z(g), zb = z(g + 1);
      // the gap itself must carry the rider up the lift (a rest at the station before boarding is not a ride)
      if (!(za !== null && zb !== null && zb - za >= 15 || meters(b, bottom) - meters(a, bottom) >= 50)) continue;
      // boarding: back from the gap, staying on the lift, to the last fix at the bottom station
      let start = -1;
      for (let k = g; k >= 0; k--) {
        if (k < g && (edges[k].invalid || time(g) - time(k) > BOARDING_WINDOW_MS)) break;
        if (distanceToLift(points[k], lift) > GAP_LIFT_CORRIDOR_M || za !== null && z(k) !== null && z(k) > za + 10) break;
        if (meters(points[k], bottom) <= STATION_RADIUS_M) { start = k; break; }
      }
      if (start < 0) continue;
      // forward through further gaps, staying on the lift and not descending, to the first fix at the top station
      let end = -1, low = za ?? -Infinity;
      for (let k = g + 1; k < points.length; k++) {
        if (k > g + 1 && edges[k - 1].interruption === 'PAUSE') break;
        if (distanceToLift(points[k], lift) > GAP_LIFT_CORRIDOR_M) break;
        const zk = z(k);
        if (zk !== null && zk < low - 10) break;
        if (zk !== null) low = Math.max(low, zk);
        if (meters(points[k], top) <= STATION_RADIUS_M) { end = k; break; }
      }
      if (end < 0) continue;
      const zs = z(start), ze = z(end);
      const liftRise = known ? top.z - bottom.z : null;
      if (zs === null || ze === null || ze - zs < Math.max(15, liftRise ? liftRise * 0.5 : 0)) continue;
      const elapsedMs = time(end) - time(start);
      if (!(elapsedMs >= lift.lengthM / GAP_LIFT_MAX_SPEED_MPS * 1000
        && elapsedMs <= lift.lengthM / GAP_LIFT_MIN_SPEED_MPS * 1000 + GAP_LIFT_BOARDING_MS)) continue; // too fast, or a long gap
      const fit = meters(points[start], bottom) + meters(points[end], top);
      if (!best || fit < best.fit) best = {start, end, liftId: lift.id, liftName: lift.name, fit,
        evidence: {liftId: lift.id, liftName: lift.name, bottomStationM: Math.round(meters(points[start], bottom)),
          topStationM: Math.round(meters(points[end], top)), elevationChangeM: Math.round(ze - zs), liftRiseM: liftRise === null ? null : Math.round(liftRise),
          liftLengthM: Math.round(lift.lengthM), durationS: Math.round(elapsedMs / 1000),
          gapsS: edges.slice(start, end).filter(e => e.interruption === 'GPS_GAP').map(e => Math.round(e.durationMs / 1000)),
          reason: 'no GPS fixes on the lift: last fix at its bottom station, first fix at its top station, climb and time fit the lift'}};
    }
    if (best) ranges.push(best);
  }
  return ranges.sort((x, y) => x.start - y.start);
}

// Stage 1 (lift-line matching when there are lift lines): point features and lift rides across GPS gaps.
function prepareTrack(track, liftLines, totals) {
  const context = trackAnalysis(track, liftLines, totals);
  return {context, gapLifts: inferGapLifts(track.points, context.edges, context.badElevation, liftLines)};
}

// Stage 2 (GPS segment analysis): groups, merge passes, filler. classify = false (general sports): no lift / hike-up /
// run passes, only rest, movement and recording interruptions (used for times, never stored as segments).
function groupTrack({context, gapLifts}, classify = true) {
  const {edges, features} = context;
  const edgeFeature = index => features[index]?.label ? features[index] : features[index + 1];
  let groups = [];
  for (const [index, edge] of edges.entries()) {
    const inferred = gapLifts.find(range => range.start <= index && index < range.end);
    if (inferred) {
      if (index === inferred.start) groups.push({final: 'LIFT', estimated: true, start: inferred.start, end: inferred.end, liftId: inferred.liftId,
        method: 'lift_gap_stations_v5', evidence: inferred.evidence});
      continue;
    }
    const feature = edge.invalid ? null : edgeFeature(index);
    const raw = feature?.label || 'UNKNOWN';
    const liftId = raw === 'LIFT' ? feature.liftId : null;
    const last = groups.at(-1);
    if (last && !edge.invalid && !last.invalid && last.raw === raw && last.liftId === liftId) last.end = index + 1;
    else groups.push({raw, liftId, start: index, end: index + 1, invalid: edge.invalid, interruption: edge.interruption, boundaryKind: edge.boundaryKind});
  }
  // Order matters: line-matched lift rides first, then GPS-estimated lift rides, hike-ups, runs; a confirmed segment is
  // never absorbed by a later pass.
  if (classify) for (const type of ['LIFT', 'LIFT_GPS', 'ASCENT', 'RUN']) groups = mergePass(groups, type, context);
  return {groups: settleFiller(groups, context), context};
}

// onStage(name) is called at each stage boundary ('lift-match' only when there are lift lines, then 'gps', 'stats'):
// the Web Worker reports it so the app can enforce the time limit of each stage.
// General sports (rideSportKind 'general': running, hiking, cycling ...) get the same engine without lift lines and
// without the lift / hike-up / run passes: route totals, moving time, average and top speed, elevation. No segments are
// stored for them, so no lift or run is ever shown.
export function analyzeRideActivity(activity, {liftGeojson = null, liftReferenceStatus = liftGeojson ? 'available' : 'unavailable', liftReference = null,
  onStage = null} = {}) {
  const general = rideSportKind(activity) === 'general';
  if (general) { liftGeojson = null; liftReferenceStatus = 'not_applicable'; liftReference = null; }
  const liftLines = prepareLiftLines(liftGeojson);
  const totals = emptyTotals();
  const segments = [];
  const classified = [];
  const runStats = [];
  let hasTimedEdges = false;
  let totalPeakMps = null;
  onStage?.(liftLines.length ? 'lift-match' : 'gps');
  const prepared = activity.tracks.map(track => prepareTrack(track, liftLines, totals));
  if (liftLines.length) onStage?.('gps');
  const grouped = prepared.map(item => groupTrack(item, !general));
  onStage?.('stats');
  for (const [trackIndex] of activity.tracks.entries()) {
    const {groups, context} = grouped[trackIndex];
    if (context.edges.some(edge => edge.durationMs !== null)) hasTimedEdges = true;
    for (const feature of context.features) {
      if (feature?.peakMps != null && feature.peakMps <= MAX_SPEED_MPS) totalPeakMps = Math.max(totalPeakMps ?? 0, feature.peakMps);
    }
    for (const group of groups) {
      const durationMs = context.duration(group.start, group.end);
      const distanceM = context.distance(group.start, group.end);
      const stats = group.final === 'RUN' ? rangeStats(context, group.start, group.end) : null;
      if (stats) runStats.push({distanceM: stats.distanceM, dropM: stats.dropM, descentM: stats.descentM, durationMs: stats.durationMs,
        movingMs: stats.movingMs, maxSpeedMps: stats.maxSpeedMps});
      classified.push({type: group.final, method: group.method || null, durationMs, distanceM, interruption: group.interruption || null, estimated: Boolean(group.estimated),
        stoppedMs: ['RUN', 'ASCENT'].includes(group.final) ? context.stopped(group.start, group.end) : 0,
        maxSpeedMps: stats?.maxSpeedMps ?? null, descentM: stats?.descentM ?? null});
      if (!general) segments.push({type: group.final, trackIndex, startPoint: group.start, endPoint: group.end,
        confidence: group.interruption ? 0.1 : group.estimated ? 0.6 : {LIFT: 0.85, RUN: 0.8, ASCENT: 0.7, STOP: 0.7, UNKNOWN: 0.1}[group.final],
        method: group.method, liftId: group.liftId || null, evidence: group.evidence});
    }
  }
  const of = type => classified.filter(group => group.type === type);
  const sum = (groups, field = 'durationMs') => groups.reduce((total, group) => total + (group[field] || 0), 0);
  const runGroups = of('RUN');
  const ascentGroups = of('ASCENT');
  const runDistanceM = sum(runGroups, 'distanceM');
  const runDurationMs = sum(runGroups);
  const runMovingMs = runDurationMs - sum(runGroups, 'stoppedMs');
  const runMaxSpeedMps = runGroups.reduce((max, group) => group.maxSpeedMps == null ? max : Math.max(max ?? 0, group.maxSpeedMps), null);
  const runDescentM = runGroups.some(group => group.descentM != null) ? sum(runGroups, 'descentM') : null;
  const totalMaxSpeedMps = totals.maxSensorSpeedMps === null ? totalPeakMps
    : totalPeakMps === null ? totals.maxSensorSpeedMps : Math.max(totals.maxSensorSpeedMps, totalPeakMps);
  const timed = value => hasTimedEdges ? value : null;
  // Moving time of the whole record: elapsed minus rest, recorder pauses and GPS gaps (general-sport statistics).
  const elapsedMs = totals.completeTime && hasTimedEdges ? totals.totalElapsedMs : null;
  const movingMs = elapsedMs === null ? null : Math.max(0, elapsedMs - sum(of('STOP'))
    - sum(classified.filter(group => group.interruption)));
  const summary = {
    analysisVersion: RIDE_ANALYSIS_VERSION,
    sportKind: general ? 'general' : 'winter',
    liftReferenceStatus,
    liftReference, // which map regions / data sources the lifts came from
    // Whole recording (every valid point, including time that is not riding: walking, unknown movement, transport).
    totalDistanceM: totals.hasDistance ? totals.totalDistanceM : null,
    totalAscentM: totals.hasElevationChange ? totals.ascentM : null,
    totalDescentM: totals.hasElevationChange ? totals.descentM : null,
    totalMaxSpeedMps,
    highestElevationM: totals.highestElevationM,
    totalElapsedMs: totals.completeTime && hasTimedEdges ? totals.totalElapsedMs : null,
    // Riding only (confirmed RUN segments). maxSpeedMps / descentM are the run-only values shown as ride statistics.
    runDistanceM: timed(runDistanceM),
    runDurationMs: timed(runDurationMs),
    runMovingMs: timed(runMovingMs),
    averageRunSpeedMps: runMovingMs > 0 ? runDistanceM / (runMovingMs / 1000) : null,
    runMaxSpeedMps: timed(runMaxSpeedMps),
    runDescentM: timed(runDescentM),
    maxSpeedMps: timed(runMaxSpeedMps),
    descentM: timed(runDescentM),
    ascentM: totals.hasElevationChange ? totals.ascentM : null,
    rideCount: timed(runGroups.length),
    liftCount: timed(of('LIFT').length),
    // recorded = GPS fixes along the lift; estimated = across a GPS gap from station evidence (no fixes on the lift)
    liftCountRecorded: timed(of('LIFT').filter(group => !group.estimated).length),
    liftCountEstimated: timed(of('LIFT').filter(group => group.estimated).length),
    liftDurationMs: timed(sum(of('LIFT'))),
    liftEstimatedDurationMs: timed(sum(of('LIFT').filter(group => group.estimated))),
    // lift rides with no lift line (GPS estimate); the rest of liftCount matched a registered lift line
    liftCountGpsEstimated: timed(of('LIFT').filter(group => group.method === GPS_LIFT_METHOD).length),
    // Hike-up: total time, of which moving and resting.
    ascentDurationMs: timed(sum(ascentGroups)),
    ascentMovingMs: timed(sum(ascentGroups) - sum(ascentGroups, 'stoppedMs')),
    ascentRestMs: timed(sum(ascentGroups, 'stoppedMs')),
    stopDurationMs: timed(sum(of('STOP'))),
    unknownDurationMs: timed(sum(of('UNKNOWN').filter(group => !group.interruption))),
    pauseDurationMs: timed(sum(classified.filter(group => group.interruption === 'PAUSE'))),
    gpsGapDurationMs: timed(sum(classified.filter(group => group.interruption === 'GPS_GAP'))),
    runStats, // per RUN segment, in segment order (the run list reads these instead of computing them on screen)
    movingMs,
    averageSpeedMps: movingMs > 0 && totals.hasDistance ? totals.totalDistanceM / (movingMs / 1000) : null
  };
  return {segments, summary};
}

// Lift data comes from the map itself (window.PowderlineMapEngine in the app): its region list and its data sources in
// its order (stored offline pack -> server ski-data -> bundled file). Tests pass `catalog` / `loadSkiData` directly.
const liftCache = new Map();
const mapEngine = () => globalThis.PowderlineMapEngine || null;
export const LIFT_DATA_TOTAL_MS = 10000; // every region and attempt together
export const LIFT_DATA_ATTEMPTS = 2;
// One region's lift data, at most timeoutMs (offline store read and network alike). On timeout the request is aborted
// where it can be (loadSkiData gets {signal}) and this rejects; a response arriving later is ignored, because the race
// has already settled and the analysis went on without it.
function loadSkiDataWithin(loadSkiData, regionId, timeoutMs) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => { controller?.abort(); reject(new Error(`lift data timeout (${regionId})`)); }, timeoutMs);
  });
  const request = Promise.resolve().then(() => loadSkiData(regionId, {signal: controller?.signal}));
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
}
const withinMs = (promise, ms) => {
  let timer = null;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('lift data timeout')), ms); })])
    .finally(() => clearTimeout(timer));
};

// Lift data of the matched regions: regions in parallel, at most `attempts` tries per region (a region without data is
// not tried again), all within one deadline of totalMs (limits do not add up per region). A region without lift data
// (loadSkiData -> null) is cached as such: no_lift_data. A failed / timed-out request is not cached: unavailable, retried
// on a later analysis. Either way the GPS-based analysis runs at once without it.
export async function loadLiftData(regions, {loadSkiData = mapEngine()?.skiData, totalMs = LIFT_DATA_TOTAL_MS, attempts = LIFT_DATA_ATTEMPTS} = {}) {
  if (!regions?.length) return {liftGeojson: null, liftReferenceStatus: 'outside_known_regions', liftReference: null};
  if (typeof loadSkiData !== 'function') return {liftGeojson: null, liftReferenceStatus: 'unavailable', liftReference: null};
  const deadline = Date.now() + totalMs;
  const loadRegion = async region => {
    const key = `${region.id}:${region.skiDataVersion || ''}`;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      if (!liftCache.has(key)) {
        const entry = loadSkiDataWithin(loadSkiData, region.id, remaining)
          .then(result => result?.geojson ? result : null)
          .catch(error => { if (liftCache.get(key) === entry) liftCache.delete(key); throw error; });
        liftCache.set(key, entry);
      }
      try { return {region, result: await withinMs(liftCache.get(key), remaining)}; }
      catch { /* failed or timed out: another attempt if time is left */ }
    }
    return {region, failed: true};
  };
  const outcomes = await Promise.all(regions.map(loadRegion));
  const features = [], used = [];
  for (const {region, result} of outcomes) {
    if (!result) continue; // no lift data, or not loaded in time
    const lifts = (result.geojson.features || []).filter(feature => feature.properties?.powderlineType === 'lift');
    features.push(...lifts);
    used.push({id: region.id, label: region.label, source: result.source, liftCount: lifts.length});
  }
  const failed = outcomes.some(outcome => outcome.failed);
  if (!used.length) return {liftGeojson: null, liftReferenceStatus: failed ? 'unavailable' : 'no_lift_data', liftReference: {regions: regions.map(r => ({id: r.id, label: r.label}))}};
  return {liftGeojson: {type: 'FeatureCollection', features}, liftReferenceStatus: 'available', liftReference: {regions: used}};
}

// Map regions a recording passes through (best first, at most 3): what loadLiftData needs.
// General sports need no lift data: no region is matched, so nothing is downloaded for them.
export const matchedLiftRegions = (activity, catalog) => rideSportKind(activity) === 'general' ? [] : matchRegions(activity.tracks.flatMap(track => track.points), catalog).slice(0, 3)
  .map(region => ({id: region.id, label: region.label, skiDataVersion: region.skiDataVersion || ''}));

export async function loadLiftReference(activity, {catalog = mapEngine()?.regions?.() || [], loadSkiData = mapEngine()?.skiData, ...limits} = {}) {
  return loadLiftData(matchedLiftRegions(activity, catalog), {loadSkiData, ...limits});
}

export async function analyzeAndSaveRideActivity(id, {indexedDb = globalThis.indexedDB, ...source} = {}) {
  const activity = await getRideActivity(id, indexedDb);
  if (!activity) throw new Error(`RideActivity ${id} was not found`);
  const reference = await loadLiftReference(activity, source);
  const result = analyzeRideActivity(activity, reference);
  return saveRideActivityAnalysis(id, result, indexedDb);
}
