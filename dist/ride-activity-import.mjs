import FitParser from 'fit-file-parser';
import {
  RIDE_ACTIVITY_SCHEMA_VERSION, fingerprintFile, getRideActivityByFingerprint,
  normalizeRideActivity, saveRideActivity
} from './ride-activity-store.mjs';

const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MAX_POINTS = 250_000;
const SUPPORTED = new Set(['FIT', 'TCX', 'GPX']);

export class RideImportError extends Error {
  constructor(code, message, cause) {
    super(message, {cause});
    this.name = 'RideImportError';
    this.code = code;
  }
}

const localName = node => node?.localName || node?.nodeName?.split(':').at(-1);
const children = (node, name) => Array.from(node?.childNodes || []).filter(child => child.nodeType === 1 && localName(child) === name);
const child = (node, name) => children(node, name)[0] || null;
const descendants = (node, name) => Array.from(node?.getElementsByTagName('*') || []).filter(item => localName(item) === name);
const firstText = (node, name) => child(node, name)?.textContent?.trim() || null;
const nestedText = (node, names) => names.reduce((current, name) => current && child(current, name), node)?.textContent?.trim() || null;
const metric = value => value == null || value === '' ? null : Number(value);
const extensionMetric = (node, names) => {
  const wanted = new Set(names.map(name => name.toLowerCase()));
  const field = Array.from(node?.getElementsByTagName('*') || [])
    .find(item => wanted.has(localName(item)?.toLowerCase()));
  return metric(field?.textContent?.trim());
};

function xmlDocument(text, expectedRoot, DOMParserCtor) {
  if (!DOMParserCtor) throw new RideImportError('UNAVAILABLE', 'XML parser is unavailable');
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new RideImportError('INVALID_XML', 'XML entities and DTDs are unsupported');
  const errors = [];
  let document;
  try {
    document = new DOMParserCtor({onError: (level, message) => {
      if (level !== 'warning') errors.push(message);
    }}).parseFromString(text, 'application/xml');
  } catch (error) {
    throw new RideImportError('INVALID_XML', `Invalid ${expectedRoot} XML`, error);
  }
  if (errors.length || !document?.documentElement || localName(document.documentElement) !== expectedRoot || descendants(document, 'parsererror').length) {
    throw new RideImportError('INVALID_XML', `Invalid ${expectedRoot} XML`);
  }
  return document.documentElement;
}

function validPoint(point) {
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng) || Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) {
    throw new RideImportError('INVALID_POINT', 'The file contains an invalid GPS coordinate');
  }
  return point;
}

function addBoundary(track, kind, time = null) {
  if (track.points.length) track.breaks.push({afterPointIndex: track.points.length - 1, kind, time});
}

export function parseGpx(text, DOMParserCtor = globalThis.DOMParser) {
  const root = xmlDocument(text, 'gpx', DOMParserCtor);
  const tracks = [];
  let total = 0;
  for (const [trackIndex, trk] of children(root, 'trk').entries()) {
    const track = {sourceTrackIndex: trackIndex, points: [], breaks: []};
    for (const [segmentIndex, segment] of children(trk, 'trkseg').entries()) {
      const segmentPoints = children(segment, 'trkpt');
      if (segmentIndex && segmentPoints.length) addBoundary(track, 'TRACK_SEGMENT');
      for (const pointNode of segmentPoints) {
        if (++total > MAX_POINTS) throw new RideImportError('TOO_MANY_POINTS', 'Track contains too many points');
        const extensions = child(pointNode, 'extensions');
        track.points.push(validPoint({
          sourceIndex: track.points.length, sourceSegmentIndex: segmentIndex,
          lat: metric(pointNode.getAttribute('lat')), lng: metric(pointNode.getAttribute('lon')),
          time: firstText(pointNode, 'time'), elevationM: metric(firstText(pointNode, 'ele')),
          speedMps: metric(firstText(pointNode, 'speed')) ?? extensionMetric(extensions, ['speed']),
          heartRateBpm: extensionMetric(extensions, ['hr', 'heartrate', 'HeartRateBpm'])
        }));
      }
    }
    if (track.points.length) tracks.push(track);
  }
  if (!tracks.length) {
    // A <rte> (or a waypoint list) is a planned course, not a recording: no ride statistics are made from it.
    const planned = children(root, 'rte').some(route => children(route, 'rtept').length);
    throw new RideImportError('NO_TRACK', planned ? 'GPX contains only a planned route, not a recorded track' : 'GPX has no track points');
  }
  return {name: firstText(children(root, 'trk')[0], 'name') || nestedText(root, ['metadata', 'name']), tracks};
}

export function parseTcx(text, DOMParserCtor = globalThis.DOMParser) {
  const root = xmlDocument(text, 'TrainingCenterDatabase', DOMParserCtor);
  const activities = children(child(root, 'Activities'), 'Activity');
  const tracks = [];
  let total = 0;
  for (const [activityIndex, activity] of activities.entries()) {
    const track = {sourceTrackIndex: activityIndex, points: [], breaks: []};
    let sourceSegmentIndex = 0;
    for (const [lapIndex, lap] of children(activity, 'Lap').entries()) {
      if (lapIndex) addBoundary(track, 'LAP', lap.getAttribute('StartTime'));
      for (const [partIndex, part] of children(lap, 'Track').entries()) {
        if (partIndex) addBoundary(track, 'TRACK_SEGMENT');
        const segmentIndex = sourceSegmentIndex++;
        for (const node of children(part, 'Trackpoint')) {
          const position = child(node, 'Position');
          if (!position) continue;
          if (++total > MAX_POINTS) throw new RideImportError('TOO_MANY_POINTS', 'Track contains too many points');
          const extension = child(node, 'Extensions');
          track.points.push(validPoint({
            sourceIndex: track.points.length, sourceSegmentIndex: segmentIndex,
            lat: metric(firstText(position, 'LatitudeDegrees')),
            lng: metric(firstText(position, 'LongitudeDegrees')),
            time: firstText(node, 'Time'), elevationM: metric(firstText(node, 'AltitudeMeters')),
            speedMps: extensionMetric(extension, ['Speed']),
            heartRateBpm: metric(nestedText(node, ['HeartRateBpm', 'Value'])),
            distanceM: metric(firstText(node, 'DistanceMeters'))
          }));
        }
      }
    }
    if (track.points.length) tracks.push(track);
  }
  if (!tracks.length) throw new RideImportError('NO_TRACK', 'TCX has no GPS track points');
  return {name: firstText(activities[0], 'Id'), tracks};
}

// Device statistics from the FIT session and laps, only the fields present in the file (no value is derived).
function fitStatValues(message) {
  const pick = (...keys) => { for (const key of keys) if (message?.[key] != null && Number.isFinite(Number(message[key]))) return Number(message[key]); return null; };
  const out = {durationS: pick('total_elapsed_time'), movingDurationS: pick('total_timer_time'), distanceM: pick('total_distance'),
    calories: pick('total_calories'), avgHeartRateBpm: pick('avg_heart_rate'), maxHeartRateBpm: pick('max_heart_rate'),
    avgSpeedMps: pick('enhanced_avg_speed', 'avg_speed'), maxSpeedMps: pick('enhanced_max_speed', 'max_speed'),
    ascentM: pick('total_ascent'), descentM: pick('total_descent')};
  return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== null));
}
function fitStats(parsed) {
  const session = (parsed.sessions || [])[0];
  const laps = (parsed.laps || []).map(lap => ({startTime: lap.start_time ?? null, ...fitStatValues(lap)}))
    .filter(lap => Object.keys(lap).length > 1);
  const stats = session ? fitStatValues(session) : {};
  if (!Object.keys(stats).length && !laps.length) return null;
  return {...stats, laps, sources: ['fit']};
}

// allowNoGps (Garmin automatic import): a FIT without GPS records (manual / indoor activity) is returned with no track
// instead of failing, so its device statistics can still be kept. Manual file import keeps requiring GPS.
export async function parseFit(arrayBuffer, {allowNoGps = false} = {}) {
  let parsed;
  try {
    parsed = await new FitParser({force: false, strict: true, mode: 'list', speedUnit: 'm/s', lengthUnit: 'm'}).parseAsync(arrayBuffer);
  } catch (error) {
    throw new RideImportError('INVALID_FIT', 'FIT file is damaged or invalid', error);
  }
  const records = parsed.records || [];
  const track = {sourceTrackIndex: 0, points: [], breaks: []};
  for (const [recordIndex, record] of records.entries()) {
    if (record.position_lat == null || record.position_long == null) continue;
    if (track.points.length >= MAX_POINTS) throw new RideImportError('TOO_MANY_POINTS', 'Track contains too many points');
    track.points.push(validPoint({
      sourceIndex: recordIndex, sourceSegmentIndex: null,
      lat: Number(record.position_lat), lng: Number(record.position_long),
      time: record.timestamp ?? null,
      elevationM: metric(record.enhanced_altitude ?? record.altitude),
      speedMps: metric(record.enhanced_speed ?? record.speed),
      heartRateBpm: metric(record.heart_rate ?? record['Heart Rate']),
      distanceM: metric(record.distance)
    }));
  }
  const stats = fitStats(parsed);
  const sessionStart = (parsed.sessions || [])[0]?.start_time ?? null;
  if (!track.points.length) {
    if (allowNoGps) return {name: null, tracks: [], stats, startTime: sessionStart};
    throw new RideImportError('NO_TRACK', 'FIT has no GPS track points');
  }
  const timedPoints = track.points.map((point, index) => ({time: point.time ? new Date(point.time).getTime() : null, index}));
  for (const event of parsed.events || []) {
    if (event.event !== 'timer' || !event.timestamp || event.event_type === 'start') continue;
    const time = new Date(event.timestamp).getTime();
    const preceding = timedPoints.filter(point => point.time !== null && point.time <= time).at(-1)?.index;
    if (preceding != null) addFitBoundary(track, preceding, `TIMER_${String(event.event_type).toUpperCase()}`, event.timestamp);
  }
  for (const lap of parsed.laps || []) {
    if (!lap.timestamp) continue;
    const time = new Date(lap.timestamp).getTime();
    const preceding = timedPoints.filter(point => point.time !== null && point.time <= time).at(-1)?.index;
    if (preceding != null) addFitBoundary(track, preceding, 'LAP', lap.timestamp);
  }
  return {name: null, tracks: [track], stats, startTime: sessionStart};
}

function addFitBoundary(track, afterPointIndex, kind, time) {
  if (!track.breaks.some(item => item.afterPointIndex === afterPointIndex && item.kind === kind)) {
    track.breaks.push({afterPointIndex, kind, time});
  }
}

function fileFormat(file) {
  const format = /\.([^.]+)$/.exec(file?.name || '')?.[1]?.toUpperCase();
  if (!SUPPORTED.has(format)) throw new RideImportError('UNSUPPORTED_FORMAT', 'Choose a FIT, TCX or GPX file');
  return format;
}

// garmin = {activityKey, activityType, activityName} (Garmin automatic import): no-GPS FIT accepted, the FIT session
// statistics kept as garminStats, the record keyed by the Garmin activity (source.fingerprint 'garmin:<key>').
export async function convertRideFile(file, {DOMParserCtor = globalThis.DOMParser, cryptoApi = globalThis.crypto, idFactory = () => cryptoApi.randomUUID(), fingerprint = null, garmin = null} = {}) {
  const format = fileFormat(file);
  if (!file?.size || file.size > MAX_FILE_BYTES) throw new RideImportError('INVALID_SIZE', 'File is empty or exceeds 100 MB');
  const sourceFingerprint = fingerprint ?? await fingerprintFile(format, file, cryptoApi);
  let parsed;
  try {
    if (format === 'FIT') parsed = await parseFit(await file.arrayBuffer(), {allowNoGps: Boolean(garmin)});
    else {
      const text = await file.text();
      parsed = format === 'GPX' ? parseGpx(text, DOMParserCtor) : parseTcx(text, DOMParserCtor);
    }
    const points = parsed.tracks.flatMap(track => track.points);
    const times = points.map(point => point.time).filter(Boolean);
    if (garmin) {
      return normalizeRideActivity({
        schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION, id: idFactory(),
        name: garmin.activityName || parsed.name || file.name.replace(/\.[^.]+$/, ''),
        source: {format, fingerprint: `garmin:${garmin.activityKey}`, fileName: file.name, provider: 'garmin',
          activityKey: garmin.activityKey, activityType: garmin.activityType, activityName: garmin.activityName,
          fileFingerprint: sourceFingerprint},
        startedAt: times[0] ?? parsed.startTime ?? garmin.startTime ?? null, endedAt: times.at(-1) ?? null,
        tracks: parsed.tracks, segments: [], garminStats: parsed.stats || null
      });
    }
    return normalizeRideActivity({
      schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION, id: idFactory(),
      name: parsed.name || file.name.replace(/\.[^.]+$/, ''),
      source: {format, fingerprint: sourceFingerprint, fileName: file.name},
      startedAt: times[0] ?? null, endedAt: times.at(-1) ?? null,
      tracks: parsed.tracks, segments: []
    });
  } catch (error) {
    if (error instanceof RideImportError) throw error;
    throw new RideImportError('INVALID_FILE', `${format} file could not be read`, error);
  }
}

export async function importRideFile(file, options = {}) {
  const started = performance.now();
  const format = fileFormat(file);
  if (!file?.size || file.size > MAX_FILE_BYTES) throw new RideImportError('INVALID_SIZE', 'File is empty or exceeds 100 MB');
  const fingerprint = await fingerprintFile(format, file, options.cryptoApi);
  // Account separation: the record belongs to options.ownerId (required); duplicates are judged within that account.
  const existing = await getRideActivityByFingerprint(fingerprint, options.ownerId, options.indexedDB);
  if (existing) return {status: 'duplicate', activity: existing, durationMs: performance.now() - started};
  const activity = await convertRideFile(file, {...options, fingerprint});
  const result = await saveRideActivity({...activity, ownerId: options.ownerId}, options.indexedDB);
  return {...result, durationMs: performance.now() - started,
    storedBytes: new Blob([JSON.stringify(result.activity)]).size, sourceBytes: file.size};
}
