export const RIDE_ACTIVITY_SCHEMA_VERSION = 1;

const DATABASE_NAME = 'powderline.rideActivity';
const DATABASE_VERSION = 1;
const STORE_NAME = 'activities';
const FORMATS = new Set(['RIDE_ON', 'FIT', 'TCX', 'GPX']);
const SEGMENT_TYPES = new Set(['LIFT', 'RUN', 'STOP', 'ASCENT', 'UNKNOWN']);

function requiredText(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${field} is required`);
  return value.trim();
}

function optionalText(value) {
  return value == null || value === '' ? null : String(value);
}

function numberOrNull(value, field, {min = -Infinity, max = Infinity} = {}) {
  if (value == null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw new TypeError(`${field} is invalid`);
  return number;
}

function isoOrNull(value, field) {
  if (value == null || value === '') return null;
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) throw new TypeError(`${field} is invalid`);
  return time.toISOString();
}

function indexOrNull(value, field) {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 0) throw new TypeError(`${field} is invalid`);
  return value;
}

function normalizePoint(point, index) {
  if (!point || typeof point !== 'object') throw new TypeError('point is invalid');
  const lat = numberOrNull(point.lat, 'point.lat', {min: -90, max: 90});
  const lng = numberOrNull(point.lng, 'point.lng', {min: -180, max: 180});
  if (lat === null || lng === null) throw new TypeError('point coordinates are required');
  return {
    sourceIndex: indexOrNull(point.sourceIndex ?? index, 'point.sourceIndex'),
    sourceSegmentIndex: indexOrNull(point.sourceSegmentIndex, 'point.sourceSegmentIndex'),
    time: isoOrNull(point.time, 'point.time'),
    lat, lng,
    elevationM: numberOrNull(point.elevationM, 'point.elevationM'),
    accuracyM: numberOrNull(point.accuracyM, 'point.accuracyM', {min: 0}),
    speedMps: numberOrNull(point.speedMps, 'point.speedMps', {min: 0}),
    heartRateBpm: numberOrNull(point.heartRateBpm, 'point.heartRateBpm', {min: 0}),
    distanceM: numberOrNull(point.distanceM, 'point.distanceM', {min: 0})
  };
}

function normalizeTrack(track, trackIndex) {
  if (!track || !Array.isArray(track.points)) throw new TypeError('track.points must be an array');
  const points = track.points.map(normalizePoint);
  const breaks = (track.breaks ?? []).map(entry => {
    const afterPointIndex = indexOrNull(entry?.afterPointIndex, 'break.afterPointIndex');
    if (afterPointIndex === null || afterPointIndex >= points.length) throw new TypeError('break.afterPointIndex is invalid');
    return {
      afterPointIndex,
      kind: requiredText(entry.kind, 'break.kind'),
      time: isoOrNull(entry.time, 'break.time')
    };
  });
  return {sourceTrackIndex: indexOrNull(track.sourceTrackIndex ?? trackIndex, 'track.sourceTrackIndex'), points, breaks};
}

export function normalizeRideActivity(input) {
  if (!input || typeof input !== 'object') throw new TypeError('RideActivity is required');
  if (input.schemaVersion !== RIDE_ACTIVITY_SCHEMA_VERSION) throw new TypeError('Unsupported RideActivity schemaVersion');
  const format = requiredText(input.source?.format, 'source.format').toUpperCase();
  if (!FORMATS.has(format)) throw new TypeError('Unsupported source format');
  const tracks = (input.tracks ?? []).map(normalizeTrack);
  if (!tracks.length || !tracks.some(track => track.points.length)) throw new TypeError('At least one point is required');
  const fingerprint = requiredText(input.source?.fingerprint, 'source.fingerprint');
  const segments = (input.segments ?? []).map(segment => {
    if (!SEGMENT_TYPES.has(segment?.type)) throw new TypeError('Unsupported segment type');
    return {
      type: segment.type,
      trackIndex: indexOrNull(segment.trackIndex, 'segment.trackIndex'),
      startPoint: indexOrNull(segment.startPoint, 'segment.startPoint'),
      endPoint: indexOrNull(segment.endPoint, 'segment.endPoint'),
      confidence: numberOrNull(segment.confidence, 'segment.confidence', {min: 0, max: 1}),
      method: optionalText(segment.method)
    };
  });
  const pointCount = tracks.reduce((sum, track) => sum + track.points.length, 0);
  const timedCount = tracks.reduce((sum, track) => sum + track.points.filter(point => point.time !== null).length, 0);
  return {
    schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
    id: requiredText(input.id, 'id'),
    ownerId: optionalText(input.ownerId),
    name: requiredText(input.name, 'name'),
    source: {format, fingerprint, fileName: optionalText(input.source.fileName)},
    importedAt: isoOrNull(input.importedAt, 'importedAt') ?? new Date().toISOString(),
    startedAt: isoOrNull(input.startedAt, 'startedAt'),
    endedAt: isoOrNull(input.endedAt, 'endedAt'),
    timezone: optionalText(input.timezone),
    regionId: optionalText(input.regionId),
    linkedRouteId: optionalText(input.linkedRouteId),
    tracks,
    segments,
    analysisState: pointCount < 2 ? 'INSUFFICIENT_POINTS' : timedCount !== pointCount ? 'MISSING_TIME' : 'READY',
    summary: input.summary ?? null
  };
}

export async function fingerprintFile(format, file, cryptoApi = globalThis.crypto) {
  const normalizedFormat = requiredText(format, 'format').toUpperCase();
  if (!FORMATS.has(normalizedFormat) || normalizedFormat === 'RIDE_ON') throw new TypeError('Unsupported file format');
  if (!file || typeof file.arrayBuffer !== 'function') throw new TypeError('A file or Blob is required');
  if (!cryptoApi?.subtle?.digest) throw new Error('Web Crypto is unavailable');
  const hash = await cryptoApi.subtle.digest('SHA-256', await file.arrayBuffer());
  return `${normalizedFormat}:${Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function rideOnFingerprint(recordingId) {
  return `RIDE_ON:${requiredText(recordingId, 'recordingId')}`;
}

export function openRideActivityDatabase(indexedDb = globalThis.indexedDB) {
  if (!indexedDb?.open) return Promise.reject(new Error('IndexedDB is unavailable'));
  return new Promise((resolve, reject) => {
    const request = indexedDb.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (db.objectStoreNames.contains(STORE_NAME)) return;
      const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
      store.createIndex('sourceFingerprint', 'source.fingerprint', {unique: true});
      store.createIndex('startedAt', 'startedAt');
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('IndexedDB upgrade is blocked by another tab'));
  });
}

async function runTransaction(indexedDb, mode, operation) {
  const db = await openRideActivityDatabase(indexedDb);
  return new Promise((resolve, reject) => {
    let result;
    let tx;
    try {
      tx = db.transaction(STORE_NAME, mode);
      const request = operation(tx.objectStore(STORE_NAME));
      request.onsuccess = () => { result = request.result; };
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onabort = () => { db.close(); reject(tx.error || request.error || new Error('IndexedDB transaction aborted')); };
    } catch (error) {
      db.close();
      reject(error);
    }
  });
}

export function getRideActivity(id, indexedDb = globalThis.indexedDB) {
  return runTransaction(indexedDb, 'readonly', store => store.get(id));
}

export function getRideActivityByFingerprint(fingerprint, indexedDb = globalThis.indexedDB) {
  return runTransaction(indexedDb, 'readonly', store => store.index('sourceFingerprint').get(fingerprint));
}

export async function saveRideActivity(input, indexedDb = globalThis.indexedDB) {
  const activity = normalizeRideActivity(input);
  const existing = await getRideActivityByFingerprint(activity.source.fingerprint, indexedDb);
  if (existing) return {status: 'duplicate', activity: existing};
  try {
    await runTransaction(indexedDb, 'readwrite', store => store.add(activity));
    return {status: 'saved', activity};
  } catch (error) {
    if (error?.name !== 'ConstraintError') throw error;
    const duplicate = await getRideActivityByFingerprint(activity.source.fingerprint, indexedDb);
    if (duplicate) return {status: 'duplicate', activity: duplicate};
    throw error;
  }
}

export function listRideActivities(indexedDb = globalThis.indexedDB) {
  return runTransaction(indexedDb, 'readonly', store => store.getAll()).then(activities =>
    activities.sort((a, b) => (b.startedAt ?? b.importedAt).localeCompare(a.startedAt ?? a.importedAt)));
}

export function deleteRideActivity(id, indexedDb = globalThis.indexedDB) {
  return runTransaction(indexedDb, 'readwrite', store => store.delete(id));
}

export async function saveRideActivityAnalysis(id, {segments, summary}, indexedDb = globalThis.indexedDB) {
  const db = await openRideActivityDatabase(indexedDb);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    let updated;
    request.onsuccess = () => {
      if (!request.result) { tx.abort(); return; }
      try {
        updated = normalizeRideActivity({...request.result, segments, summary});
        store.put(updated);
      } catch (error) { tx.abort(); reject(error); }
    };
    tx.oncomplete = () => { db.close(); resolve(updated); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error(`RideActivity ${id} was not found or analysis could not be saved`)); };
  });
}
