import {getRideActivity, saveRideActivityAnalysis} from './ride-activity-store.mjs';

export const RIDE_ANALYSIS_VERSION = 2; // 2: recording pauses / GPS gaps counted apart from UNKNOWN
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
    if (segments.length) lifts.push({id: String(feature.properties?.id || lifts.length), segments});
  }
  return lifts;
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

function candidateFor(edge, lifts) {
  if (edge.invalid || edge.durationMs === null) return {type: 'UNKNOWN'};
  if (edge.speedMps <= 0.6) return {type: 'STOP'};
  if (edge.elevationDelta !== null && edge.elevationDelta >= -1 && edge.speedMps >= 1.8 && edge.speedMps <= 13) {
    const lift = matchingLift(edge.a, edge.b, lifts);
    if (lift) return {type: 'LIFT', liftId: lift.id};
  }
  if (edge.elevationDelta !== null && edge.elevationDelta >= -0.5 && edge.speedMps >= 0.35 && edge.speedMps <= 2.5) {
    return {type: 'ASCENT'};
  }
  if (edge.elevationDelta === null && matchingLift(edge.a, edge.b, lifts)) return {type: 'UNKNOWN'};
  if (edge.speedMps >= 2.2 && (edge.elevationDelta !== null && edge.elevationDelta <= 0.5
    || edge.elevationDelta === null && edge.speedMps >= 4.5)) return {type: 'RUN'};
  return {type: 'UNKNOWN'};
}

function confirmCandidate(type, edges) {
  if (type === 'UNKNOWN') return false;
  const durationMs = edges.reduce((sum, edge) => sum + (edge.durationMs || 0), 0);
  const distanceM = edges.reduce((sum, edge) => sum + edge.distanceM, 0);
  const elevation = edges.map(edge => edge.elevationDelta).filter(value => value !== null);
  const netElevation = elevation.reduce((sum, value) => sum + value, 0);
  if (type === 'LIFT') return durationMs >= 15000 && distanceM >= 25 && elevation.length === edges.length && netElevation >= 6;
  if (type === 'ASCENT') return durationMs >= 20000 && distanceM >= 15 && elevation.length === edges.length && netElevation >= 4;
  if (type === 'RUN') return durationMs >= 5000 && distanceM >= 20 && (elevation.length === edges.length ? netElevation <= -3 : durationMs >= 10000 && distanceM >= 40);
  if (type === 'STOP') return durationMs >= 10000;
  return false;
}

function makeEdges(track, liftLines, totals) {
  const points = track.points;
  const boundaries = new Set(track.breaks.map(entry => entry.afterPointIndex));
  const boundaryKinds = new Map(track.breaks.map(entry => [entry.afterPointIndex, entry.kind]));
  const {badPosition, badElevation} = pointOutliers(points, boundaries);
  const edges = [];
  for (let index = 0; index + 1 < points.length; index++) {
    const a = points[index], b = points[index + 1];
    const broken = boundaries.has(index);
    const timeA = a.time == null ? null : Date.parse(a.time);
    const timeB = b.time == null ? null : Date.parse(b.time);
    const durationMs = timeA === null || timeB === null || timeB <= timeA ? null : timeB - timeA;
    if (durationMs === null) totals.completeTime = false;
    else totals.totalElapsedMs += durationMs;
    const distanceM = meters(a, b);
    const poorAccuracy = [a.accuracyM, b.accuracyM].some(value => value !== null && value > MAX_ACCURACY_M);
    const invalid = broken || badPosition.has(index) || badPosition.has(index + 1) || poorAccuracy
      || durationMs !== null && (durationMs > MAX_GAP_MS || distanceM / (durationMs / 1000) > MAX_SPEED_MPS)
      || durationMs === null && distanceM > 2000;
    const zA = badElevation.has(index) ? null : finite(a.elevationM);
    const zB = badElevation.has(index + 1) ? null : finite(b.elevationM);
    let elevationDelta = zA === null || zB === null ? null : zB - zA;
    if (elevationDelta !== null && durationMs !== null && Math.abs(elevationDelta) > Math.max(20, durationMs / 1000 * 5)) elevationDelta = null;
    if (!invalid) {
      totals.hasDistance = true;
      if (distanceM > 2) totals.totalDistanceM += distanceM;
      if (elevationDelta !== null) {
        totals.hasElevationChange = true;
        if (elevationDelta > 1) totals.ascentM += elevationDelta;
        else if (elevationDelta < -1) totals.descentM -= elevationDelta;
      }
    }
    const speedMps = durationMs === null ? null : distanceM / (durationMs / 1000);
    const edge = {index, a, b, distanceM: invalid ? 0 : distanceM, durationMs, speedMps, elevationDelta, invalid,
      // An interruption is not riding time: an explicit pause / segment split marked by the recorder or file, or a plain
      // GPS gap (no marker, > MAX_GAP_MS between two fixes of the same segment).
      interruption: broken ? 'PAUSE' : durationMs !== null && durationMs > MAX_GAP_MS ? 'GPS_GAP' : null,
      boundaryKind: boundaryKinds.get(index) ?? null};
    const candidate = candidateFor(edge, liftLines);
    edge.type = candidate.type;
    edge.liftId = candidate.liftId || null;
    edges.push(edge);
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
  return edges;
}

export function analyzeRideActivity(activity, {liftGeojson = null, liftReferenceStatus = liftGeojson ? 'available' : 'unavailable'} = {}) {
  const liftLines = prepareLiftLines(liftGeojson);
  const totals = {totalDistanceM: 0, ascentM: 0, descentM: 0, highestElevationM: null,
    totalElapsedMs: 0, completeTime: true, hasDistance: false, hasElevationChange: false, maxSensorSpeedMps: null};
  const segments = [];
  const classified = [];
  for (const [trackIndex, track] of activity.tracks.entries()) {
    const edges = makeEdges(track, liftLines, totals);
    let cursor = 0;
    while (cursor < edges.length) {
      let end = cursor + 1;
      while (end < edges.length && edges[end].type === edges[cursor].type
        && edges[end].liftId === edges[cursor].liftId && !edges[end - 1].invalid && !edges[end].invalid) end++;
      const group = edges.slice(cursor, end);
      const type = confirmCandidate(group[0].type, group) ? group[0].type : 'UNKNOWN';
      const durationMs = group.reduce((sum, edge) => sum + (edge.durationMs || 0), 0);
      const distanceM = group.reduce((sum, edge) => sum + edge.distanceM, 0);
      const interruption = group.length === 1 ? group[0].interruption : null; // invalid edges always stand alone
      classified.push({type, durationMs, distanceM, edges: group, interruption});
      segments.push({type, trackIndex, startPoint: cursor, endPoint: end,
        confidence: {LIFT: 0.85, RUN: 0.75, ASCENT: 0.7, STOP: 0.7, UNKNOWN: 0.1}[type],
        method: interruption === 'PAUSE' ? `recording_pause_v2:${group[0].boundaryKind}` : interruption === 'GPS_GAP' ? 'gps_gap_v2'
          : type === 'LIFT' ? 'lift_geometry_direction_speed_ascent_v1' : 'gps_motion_elevation_v1'});
      cursor = end;
    }
  }
  const runGroups = classified.filter(group => group.type === 'RUN');
  const liftGroups = classified.filter(group => group.type === 'LIFT');
  const ascentGroups = classified.filter(group => group.type === 'ASCENT');
  const stopGroups = classified.filter(group => group.type === 'STOP');
  const runDistanceM = runGroups.reduce((sum, group) => sum + group.distanceM, 0);
  const runDurationMs = runGroups.reduce((sum, group) => sum + group.durationMs, 0);
  const computedMaxSpeedMps = classified.flatMap(group => group.type === 'UNKNOWN' ? [] : group.edges)
    .reduce((max, edge) => edge.speedMps === null ? max : Math.max(max ?? -Infinity, edge.speedMps), null);
  const maxSpeedMps = totals.maxSensorSpeedMps === null ? computedMaxSpeedMps
    : computedMaxSpeedMps === null ? totals.maxSensorSpeedMps : Math.max(totals.maxSensorSpeedMps, computedMaxSpeedMps);
  const hasTimedEdges = classified.some(group => group.edges.some(edge => edge.durationMs !== null));
  const summary = {
    analysisVersion: RIDE_ANALYSIS_VERSION,
    liftReferenceStatus,
    totalDistanceM: totals.hasDistance ? totals.totalDistanceM : null,
    runDistanceM: hasTimedEdges ? runDistanceM : null,
    maxSpeedMps,
    averageRunSpeedMps: runDurationMs > 0 ? runDistanceM / (runDurationMs / 1000) : null,
    descentM: totals.hasElevationChange ? totals.descentM : null,
    ascentM: totals.hasElevationChange ? totals.ascentM : null,
    highestElevationM: totals.highestElevationM,
    rideCount: hasTimedEdges ? runGroups.length : null,
    liftCount: hasTimedEdges ? liftGroups.length : null,
    totalElapsedMs: totals.completeTime && hasTimedEdges ? totals.totalElapsedMs : null,
    runDurationMs: hasTimedEdges ? runDurationMs : null,
    liftDurationMs: hasTimedEdges ? liftGroups.reduce((sum, group) => sum + group.durationMs, 0) : null,
    ascentDurationMs: hasTimedEdges ? ascentGroups.reduce((sum, group) => sum + group.durationMs, 0) : null,
    stopDurationMs: hasTimedEdges ? stopGroups.reduce((sum, group) => sum + group.durationMs, 0) : null,
    unknownDurationMs: hasTimedEdges ? classified.filter(group => group.type === 'UNKNOWN' && !group.interruption).reduce((sum, group) => sum + group.durationMs, 0) : null,
    pauseDurationMs: hasTimedEdges ? classified.filter(group => group.interruption === 'PAUSE').reduce((sum, group) => sum + group.durationMs, 0) : null,
    gpsGapDurationMs: hasTimedEdges ? classified.filter(group => group.interruption === 'GPS_GAP').reduce((sum, group) => sum + group.durationMs, 0) : null
  };
  return {segments, summary};
}

const REGION_CENTERS = {
  asahidake: [142.854, 43.663], rusutsu: [140.88, 42.74], furano: [142.355, 43.325],
  niseko: [140.69, 42.86], kamui: [142.19, 43.70], kiroro: [140.99, 43.07]
};
const liftCache = new Map();

function relevantRegion(activity) {
  const points = activity.tracks.flatMap(track => track.points);
  if (!points.length) return null;
  const midpoint = points[Math.floor(points.length / 2)];
  let nearest = null;
  for (const [region, [lng, lat]] of Object.entries(REGION_CENTERS)) {
    const distance = meters(midpoint, {lng, lat});
    if (!nearest || distance < nearest.distance) nearest = {region, distance};
  }
  return nearest?.distance <= 40000 ? nearest.region : null;
}

export async function loadLiftReference(activity, fetchFn = globalThis.fetch) {
  const region = relevantRegion(activity);
  if (!region) return {liftGeojson: null, liftReferenceStatus: 'outside_known_regions'};
  if (!liftCache.has(region)) liftCache.set(region, (async () => {
    const response = await fetchFn(new URL(`./data/ski/${region}.geojson`, globalThis.document?.baseURI || 'http://localhost/'));
    if (!response.ok) throw new Error(`Lift reference unavailable: ${response.status}`);
    return response.json();
  })().catch(error => { liftCache.delete(region); throw error; }));
  try { return {liftGeojson: await liftCache.get(region), liftReferenceStatus: 'available'}; }
  catch { return {liftGeojson: null, liftReferenceStatus: 'unavailable'}; }
}

export async function analyzeAndSaveRideActivity(id, {indexedDb = globalThis.indexedDB, fetchFn = globalThis.fetch} = {}) {
  const activity = await getRideActivity(id, indexedDb);
  if (!activity) throw new Error(`RideActivity ${id} was not found`);
  const reference = await loadLiftReference(activity, fetchFn);
  const result = analyzeRideActivity(activity, reference);
  return saveRideActivityAnalysis(id, result, indexedDb);
}
