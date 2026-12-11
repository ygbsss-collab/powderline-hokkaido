export const RIDE_ACTIVITY_SCHEMA_VERSION = 1;

const DATABASE_NAME = 'powderline.rideActivity';
const DATABASE_VERSION = 3; // 2: + activityEdits (title / memo / one photo per activity; the activity record is untouched)
// 3: account separation. Duplicates are judged per account: unique index ownerFingerprint [ownerId, source.fingerprint]
//    replaces the device-wide unique sourceFingerprint (kept, non-unique); index ownerId lists one account's records.
//    Records without ownerId (saved before v3: Garmin / file imports) are not in either index: they stay untouched
//    in the store (kept for recovery), outside every account's list, until the server confirms their owner.
const STORE_NAME = 'activities';
const EDIT_STORE = 'activityEdits';
export const RIDE_ACTIVITY_EDIT_SCHEMA_VERSION = 1;
export const RIDE_EDIT_LIMITS = Object.freeze({title: 80, memo: 2000, photoBytes: 500 * 1024, photoLongSide: 1920});
const FORMATS = new Set(['RIDE_ON', 'FIT', 'TCX', 'GPX', 'GARMIN']); // GARMIN: Garmin summary-only record (file not received yet)
const SEGMENT_TYPES = new Set(['LIFT', 'RUN', 'STOP', 'ASCENT', 'UNKNOWN']);

// Which analysis a record gets. 'winter' = lift / run / rest / hike-up analysis (RIDE ON, manually chosen files and
// Garmin winter activities: ski, snowboard, backcountry, WINTER_SPORTS ...). 'general' = route, distance, time, speed and
// elevation only, for a Garmin activity of another known type (running, hiking, cycling ...). No type = 'winter'.
const WINTER_ACTIVITY = /SKI|SNOW|WINTER/i;
export function rideSportKind(activity) {
  const type = activity?.source?.activityType;
  return typeof type === 'string' && type.trim() && !WINTER_ACTIVITY.test(type) ? 'general' : 'winter';
}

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

// Statistics Garmin provides (activity summary push and / or the FIT session + laps), kept apart from POWDERLINE's own
// analysis (summary). Only fields actually received are stored; nothing is derived or filled in here.
const GARMIN_STAT_FIELDS = ['durationS', 'movingDurationS', 'distanceM', 'calories', 'avgHeartRateBpm', 'maxHeartRateBpm',
  'avgSpeedMps', 'maxSpeedMps', 'ascentM', 'descentM'];
function garminStatValues(input) {
  const out = {};
  for (const field of GARMIN_STAT_FIELDS) {
    const value = Number(input?.[field]);
    if (input?.[field] != null && input[field] !== '' && Number.isFinite(value) && value >= 0 && value < 1e9) out[field] = value;
  }
  return out;
}
function normalizeGarminStats(input) {
  if (!input || typeof input !== 'object') return null;
  const stats = garminStatValues(input);
  const laps = Array.isArray(input.laps) ? input.laps.slice(0, 500).map(lap => ({
    startTime: (() => { try { return isoOrNull(lap?.startTime, 'lap.startTime'); } catch { return null; } })(),
    ...garminStatValues(lap)})).filter(lap => Object.keys(lap).length > 1 || lap.startTime) : [];
  const sources = Array.isArray(input.sources) ? input.sources.filter(source => ['summary', 'fit'].includes(source)) : [];
  if (!Object.keys(stats).length && !laps.length) return null;
  return {...stats, ...(laps.length ? {laps} : {}), sources: [...new Set(sources)],
    ...(optionalText(input.deviceName) ? {deviceName: optionalText(input.deviceName).slice(0, 80)} : {})};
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
  const garmin = optionalText(input.source?.provider) === 'garmin';
  // A Garmin activity may have no GPS at all (manual / indoor): it is kept for its Garmin statistics, without a route.
  if (!garmin && (!tracks.length || !tracks.some(track => track.points.length))) throw new TypeError('At least one point is required');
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
    source: {format, fingerprint, fileName: optionalText(input.source.fileName),
      // Garmin automatic import keeps the original activity type and name (absent for other sources)
      ...(optionalText(input.source.provider) ? {provider: optionalText(input.source.provider)} : {}),
      ...(optionalText(input.source.activityType) ? {activityType: optionalText(input.source.activityType)} : {}),
      ...(optionalText(input.source.activityName) ? {activityName: optionalText(input.source.activityName)} : {}),
      ...(optionalText(input.source.activityKey) ? {activityKey: optionalText(input.source.activityKey)} : {}),
      ...(optionalText(input.source.fileFingerprint) ? {fileFingerprint: optionalText(input.source.fileFingerprint)} : {})},
    importedAt: isoOrNull(input.importedAt, 'importedAt') ?? new Date().toISOString(),
    startedAt: isoOrNull(input.startedAt, 'startedAt'),
    endedAt: isoOrNull(input.endedAt, 'endedAt'),
    timezone: optionalText(input.timezone),
    regionId: optionalText(input.regionId),
    linkedRouteId: optionalText(input.linkedRouteId),
    tracks,
    segments,
    analysisState: pointCount === 0 && garmin ? 'NO_GPS' : pointCount < 2 ? 'INSUFFICIENT_POINTS' : timedCount !== pointCount ? 'MISSING_TIME' : 'READY',
    summary: input.summary ?? null,
    ...(normalizeGarminStats(input.garminStats) ? {garminStats: normalizeGarminStats(input.garminStats)} : {})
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
    // One upgrade transaction: if any step fails it aborts and the database stays at its previous version, untouched.
    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.objectStoreNames.contains(STORE_NAME)
        ? request.transaction.objectStore(STORE_NAME)
        : db.createObjectStore(STORE_NAME, {keyPath: 'id'});
      if (!store.indexNames.contains('startedAt')) store.createIndex('startedAt', 'startedAt');
      if (store.indexNames.contains('sourceFingerprint') && store.index('sourceFingerprint').unique) store.deleteIndex('sourceFingerprint');
      if (!store.indexNames.contains('sourceFingerprint')) store.createIndex('sourceFingerprint', 'source.fingerprint', {unique: false});
      if (!store.indexNames.contains('ownerFingerprint')) store.createIndex('ownerFingerprint', ['ownerId', 'source.fingerprint'], {unique: true});
      if (!store.indexNames.contains('ownerId')) store.createIndex('ownerId', 'ownerId');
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

// One account's record, or null (none / another account's / an ownerless older record).
export async function getOwnedRideActivity(id, ownerId, indexedDb = globalThis.indexedDB) {
  if (!id || !ownerId) return null;
  const activity = await getRideActivity(id, indexedDb);
  return activity && activity.ownerId === ownerId ? activity : null;
}

// Duplicate check within one account: [ownerId, fingerprint]. Another account's copy of the same file / Garmin
// activity is never found (or changed) here.
export function getRideActivityByFingerprint(fingerprint, ownerId, indexedDb = globalThis.indexedDB) {
  if (!ownerId || !fingerprint) return Promise.resolve(undefined);
  return runTransaction(indexedDb, 'readonly', store => store.index('ownerFingerprint').get([ownerId, fingerprint]));
}

// Records written after account separation always carry their account; deletions of that account block late writes.
const closedOwners = new Set();
export function closeRideActivityOwner(ownerId) { if (ownerId) closedOwners.add(ownerId); }
function requireOwner(activity) {
  if (!activity.ownerId) throw Object.assign(new TypeError('RideActivity ownerId is required'), {name: 'OwnerRequiredError'});
  if (closedOwners.has(activity.ownerId)) throw Object.assign(new Error('This account was deleted on this device'), {name: 'OwnerClosedError'});
}

export async function saveRideActivity(input, indexedDb = globalThis.indexedDB) {
  const activity = normalizeRideActivity(input);
  requireOwner(activity);
  const existing = await getRideActivityByFingerprint(activity.source.fingerprint, activity.ownerId, indexedDb);
  if (existing) return {status: 'duplicate', activity: existing};
  try {
    await runTransaction(indexedDb, 'readwrite', store => store.add(activity));
    return {status: 'saved', activity};
  } catch (error) {
    if (error?.name !== 'ConstraintError') throw error;
    const duplicate = await getRideActivityByFingerprint(activity.source.fingerprint, activity.ownerId, indexedDb);
    if (duplicate) return {status: 'duplicate', activity: duplicate};
    throw error;
  }
}

// Garmin records are keyed by the Garmin activity (source.fingerprint 'garmin:<activityKey>'), so the summary, the
// details and the file can arrive in any order and still meet in one record. An incoming FIT adds the route (and resets
// POWDERLINE's analysis so it runs again); Garmin statistics are merged (FIT values win over summary values).
// Title / memo / photo edits live in their own store and are untouched. Returns {status: 'created'|'updated'|'unchanged'}.
export async function upsertGarminActivity(input, indexedDb = globalThis.indexedDB) {
  const incoming = normalizeRideActivity(input);
  requireOwner(incoming);
  const existing = await getRideActivityByFingerprint(incoming.source.fingerprint, incoming.ownerId, indexedDb);
  if (!existing) {
    const saved = await saveRideActivity(incoming, indexedDb);
    return {status: saved.status === 'saved' ? 'created' : 'unchanged', activity: saved.activity};
  }
  const addsRoute = incoming.tracks.some(track => track.points.length) && !existing.tracks.some(track => track.points.length);
  // FIT values win whichever arrived first: a later summary never overwrites FIT values.
  const keepExisting = existing.garminStats?.sources?.includes('fit') && !incoming.garminStats?.sources?.includes('fit');
  const [low, high] = keepExisting ? [incoming.garminStats, existing.garminStats] : [existing.garminStats, incoming.garminStats];
  const stats = existing.garminStats || incoming.garminStats ? {
    ...(low || {}), ...(high || {}),
    laps: incoming.garminStats?.laps?.length ? incoming.garminStats.laps : existing.garminStats?.laps || [],
    sources: [...new Set([...(existing.garminStats?.sources || []), ...(incoming.garminStats?.sources || [])])]} : null;
  const merged = normalizeRideActivity({...existing,
    ownerId: existing.ownerId, // the same account's record (found by [ownerId, fingerprint])
    name: existing.name,
    // a summary (format GARMIN) never replaces the file format of a record that already has its file
    source: {...existing.source, ...incoming.source, fingerprint: existing.source.fingerprint,
      format: incoming.source.format === 'GARMIN' ? existing.source.format : incoming.source.format},
    startedAt: existing.startedAt ?? incoming.startedAt, endedAt: addsRoute ? incoming.endedAt ?? existing.endedAt : existing.endedAt ?? incoming.endedAt,
    tracks: addsRoute ? incoming.tracks : existing.tracks,
    segments: addsRoute ? [] : existing.segments, summary: addsRoute ? null : existing.summary,
    garminStats: stats});
  if (JSON.stringify(merged) === JSON.stringify(existing)) return {status: 'unchanged', activity: existing};
  await runTransaction(indexedDb, 'readwrite', store => store.put(merged));
  return {status: 'updated', activity: merged};
}

// One account's records only (ownerless older records and other accounts' records are never listed).
export function listRideActivities(ownerId, indexedDb = globalThis.indexedDB) {
  if (!ownerId || typeof ownerId !== 'string') return Promise.resolve([]);
  return runTransaction(indexedDb, 'readonly', store => store.index('ownerId').getAll(ownerId)).then(activities =>
    activities.sort((a, b) => (b.startedAt ?? b.importedAt).localeCompare(a.startedAt ?? a.importedAt)));
}

// Ownerless Garmin records (saved before account separation): id + Garmin activity key, to ask the server whose they are.
export function listUnownedGarminActivities(indexedDb = globalThis.indexedDB) {
  return runTransaction(indexedDb, 'readonly', store => store.getAll()).then(all => all
    .filter(a => !a.ownerId && a.source?.provider === 'garmin' && a.source?.activityKey)
    .map(a => ({id: a.id, activityKey: a.source.activityKey})));
}

// Gives ownerless records to the account the server confirmed, together with their title / memo / photo edit, in one
// transaction (all or nothing). A record whose [owner, fingerprint] that account already has stays ownerless (kept).
export async function claimRideActivities(ids, ownerId, indexedDb = globalThis.indexedDB) {
  if (!ownerId || closedOwners.has(ownerId) || !Array.isArray(ids) || !ids.length) return {claimed: 0};
  const db = await openRideActivityDatabase(indexedDb);
  return new Promise((resolve, reject) => {
    let claimed = 0;
    const tx = db.transaction([STORE_NAME, EDIT_STORE], 'readwrite');
    const activities = tx.objectStore(STORE_NAME), edits = tx.objectStore(EDIT_STORE);
    for (const id of new Set(ids)) {
      const request = activities.get(id);
      request.onsuccess = () => {
        const activity = request.result;
        if (!activity || activity.ownerId) return;
        const taken = activities.index('ownerFingerprint').getKey([ownerId, activity.source.fingerprint]);
        taken.onsuccess = () => {
          if (taken.result !== undefined) return; // this account already has that activity: keep the old copy aside
          activities.put({...activity, ownerId});
          claimed += 1;
          const edit = edits.get(id);
          edit.onsuccess = () => { if (edit.result && edit.result.ownerId == null) edits.put({...edit.result, ownerId}); };
        };
      };
    }
    tx.oncomplete = () => { db.close(); resolve({claimed}); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('IndexedDB transaction aborted')); };
  });
}

// Account deletion on this device: that account's records and their edits (title / memo / photo), one transaction.
// Ownerless records and other accounts' records are not touched. Later writes for that account are refused.
export async function deleteOwnerRideActivities(ownerId, indexedDb = globalThis.indexedDB) {
  if (!ownerId) return {deleted: 0};
  closedOwners.add(ownerId);
  const db = await openRideActivityDatabase(indexedDb);
  return new Promise((resolve, reject) => {
    let deleted = 0;
    const tx = db.transaction([STORE_NAME, EDIT_STORE], 'readwrite');
    const activities = tx.objectStore(STORE_NAME), edits = tx.objectStore(EDIT_STORE);
    const keys = activities.index('ownerId').getAllKeys(ownerId);
    keys.onsuccess = () => {
      for (const id of keys.result || []) { activities.delete(id); edits.delete(id); deleted += 1; }
      const all = edits.getAll(); // an edit left with this owner (its record already gone)
      all.onsuccess = () => { for (const edit of all.result || []) if (edit.ownerId === ownerId) edits.delete(edit.activityId); };
    };
    tx.oncomplete = () => { db.close(); resolve({deleted}); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('IndexedDB transaction aborted')); };
  });
}

// Records of one account still on this device (account-deletion check).
export function countOwnerRideActivities(ownerId, indexedDb = globalThis.indexedDB) {
  if (!ownerId) return Promise.resolve(0);
  return runTransaction(indexedDb, 'readonly', store => store.index('ownerId').count(ownerId));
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
// Account rule: a record (and its edit) is readable / editable only by the signed-in account that owns it. Ownerless
// older records are nobody's until the server confirms their owner (claimRideActivities moves the edit with them).
export function canEditRideActivity(activity, userId) {
  return Boolean(activity && userId && activity.ownerId && activity.ownerId === userId);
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
