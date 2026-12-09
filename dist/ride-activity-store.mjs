export const RIDE_ACTIVITY_SCHEMA_VERSION = 1;

const DATABASE_NAME = 'powderline.rideActivity';
const DATABASE_VERSION = 2; // 2: + activityEdits (title / memo / one photo per activity; the activity record is untouched)
const STORE_NAME = 'activities';
const EDIT_STORE = 'activityEdits';
export const RIDE_ACTIVITY_EDIT_SCHEMA_VERSION = 1;
export const RIDE_EDIT_LIMITS = Object.freeze({title: 80, memo: 2000, photoBytes: 500 * 1024, photoLongSide: 1920});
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
      method: optionalText(segment.method),
      liftId: optionalText(segment.liftId) // which registered lift a LIFT segment rode (recorded or estimated); null otherwise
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
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('sourceFingerprint', 'source.fingerprint', {unique: true});
        store.createIndex('startedAt', 'startedAt');
      }
      // v1 -> v2 only adds the edit store: existing activities are not read or rewritten by the upgrade
      if (!db.objectStoreNames.contains(EDIT_STORE)) db.createObjectStore(EDIT_STORE, {keyPath: 'activityId'});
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

// Deleting an activity also deletes its edit record (title / memo / photo Blobs) in the same transaction.
export async function deleteRideActivity(id, indexedDb = globalThis.indexedDB) {
  const db = await openRideActivityDatabase(indexedDb);
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_NAME, EDIT_STORE], 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.objectStore(EDIT_STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(undefined); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('IndexedDB transaction aborted')); };
  });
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

// ---- activity edits (title / memo / one photo), local only ----
// Account rule: an activity with an ownerId is editable (and its edits readable) only by that signed-in user. An activity
// without ownerId (imported files, older records) stays unowned: its edit record also has ownerId null, so editing never
// assigns it to whoever is signed in. Account separation of those records is a separate task.
export function canEditRideActivity(activity, userId) {
  if (!activity) return false;
  return activity.ownerId == null || activity.ownerId === '' || (Boolean(userId) && activity.ownerId === userId);
}
const ownerKey = activity => (activity?.ownerId ? activity.ownerId : null);
export function rideEditVisible(activity, edit, userId) {
  return Boolean(edit && activity && edit.activityId === activity.id && (edit.ownerId ?? null) === ownerKey(activity) && canEditRideActivity(activity, userId));
}
const isBlob = value => typeof Blob !== 'undefined' && value instanceof Blob;
function normalizePhoto(photo) {
  if (photo == null) return null;
  if (!isBlob(photo.blob) || !isBlob(photo.thumb)) throw new TypeError('photo.blob and photo.thumb must be Blobs');
  if (photo.blob.size > RIDE_EDIT_LIMITS.photoBytes) throw new TypeError('photo is larger than 500 KB');
  const width = numberOrNull(photo.width, 'photo.width', {min: 1, max: RIDE_EDIT_LIMITS.photoLongSide});
  const height = numberOrNull(photo.height, 'photo.height', {min: 1, max: RIDE_EDIT_LIMITS.photoLongSide});
  return {blob: photo.blob, thumb: photo.thumb, type: optionalText(photo.type) || photo.blob.type || 'image/jpeg', width, height, bytes: photo.blob.size};
}
const clip = (value, max) => { const text = typeof value === 'string' ? value.trim() : ''; return text ? text.slice(0, max) : null; };
export function normalizeRideActivityEdit(activity, input) {
  return {
    schemaVersion: RIDE_ACTIVITY_EDIT_SCHEMA_VERSION,
    activityId: requiredText(activity?.id, 'activity.id'),
    ownerId: ownerKey(activity),
    title: clip(input?.title, RIDE_EDIT_LIMITS.title),
    memo: clip(typeof input?.memo === 'string' ? input.memo.replace(/\r\n?/g, '\n') : null, RIDE_EDIT_LIMITS.memo),
    photo: normalizePhoto(input?.photo),
    updatedAt: new Date().toISOString()
  };
}

async function editTransaction(indexedDb, mode, operation) {
  const db = await openRideActivityDatabase(indexedDb);
  return new Promise((resolve, reject) => {
    let result;
    const tx = db.transaction([STORE_NAME, EDIT_STORE], mode);
    try { operation(tx.objectStore(STORE_NAME), tx.objectStore(EDIT_STORE), value => { result = value; }, error => { tx.abort(); reject(error); }); }
    catch (error) { tx.abort(); db.close(); reject(error); return; }
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('IndexedDB transaction aborted')); };
  });
}

// Edit of one activity, or null (none / another account's / an ownerless edit on an owned record).
export function getRideActivityEdit(activityId, {userId = null} = {}, indexedDb = globalThis.indexedDB) {
  return editTransaction(indexedDb, 'readonly', (activities, edits, done) => {
    const a = activities.get(activityId), e = edits.get(activityId);
    e.onsuccess = () => done(rideEditVisible(a.result, e.result, userId) ? e.result : null);
  });
}

// All edits the current user may see, keyed by activity id.
export function listRideActivityEdits({userId = null} = {}, indexedDb = globalThis.indexedDB) {
  return editTransaction(indexedDb, 'readonly', (activities, edits, done) => {
    const all = activities.getAll(), list = edits.getAll();
    list.onsuccess = () => {
      const byId = new Map((all.result || []).map(a => [a.id, a]));
      done(new Map((list.result || []).filter(e => rideEditVisible(byId.get(e.activityId), e, userId)).map(e => [e.activityId, e])));
    };
  });
}

// Saves (or, when title, memo and photo are all empty, removes) the edit of one activity. The activity record itself is
// only read, in the same transaction, for its existence and owner.
export function saveRideActivityEdit(activityId, input, {userId = null} = {}, indexedDb = globalThis.indexedDB) {
  return editTransaction(indexedDb, 'readwrite', (activities, edits, done, fail) => {
    const request = activities.get(activityId);
    request.onsuccess = () => {
      const activity = request.result;
      if (!activity) { fail(new Error('RideActivity not found')); return; }
      if (!canEditRideActivity(activity, userId)) { fail(Object.assign(new Error('This record belongs to another account'), {name: 'NotAllowedError'})); return; }
      let edit;
      try { edit = normalizeRideActivityEdit(activity, input); } catch (error) { fail(error); return; }
      if (!edit.title && !edit.memo && !edit.photo) { edits.delete(activityId); done(null); return; }
      edits.put(edit);
      done(edit);
    };
  });
}
