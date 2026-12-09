import assert from 'node:assert/strict';
import {test} from 'node:test';
import {indexedDB, IDBFactory} from 'fake-indexeddb';
import {
  RIDE_ACTIVITY_SCHEMA_VERSION, normalizeRideActivity, fingerprintFile, rideOnFingerprint,
  saveRideActivity, getRideActivity, getRideActivityByFingerprint, listRideActivities, deleteRideActivity,
  saveRideActivityEdit, getRideActivityEdit, listRideActivityEdits, canEditRideActivity
} from '../dist/ride-activity-store.mjs';

const activity = (id, fingerprint, points = [
  {lat: 43.1, lng: 142.4, time: '2026-12-03T01:00:00+09:00', elevationM: 850, speedMps: 0, heartRateBpm: null},
  {lat: 43.2, lng: 142.5, time: '2026-12-03T01:00:10+09:00', elevationM: null, speedMps: 5, heartRateBpm: 120}
]) => ({
  schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION, id, name: 'Test ride',
  source: {format: 'FIT', fingerprint, fileName: 'day.fit'},
  startedAt: '2026-12-03T01:00:00+09:00',
  tracks: [{sourceTrackIndex: 0, points, breaks: [{afterPointIndex: 0, kind: 'LAP', time: '2026-12-03T01:00:05+09:00'}]}]
});

test('normalization preserves timing, optional sensors, zero speed and source boundaries', () => {
  const normalized = normalizeRideActivity(activity('a', 'FIT:a'));
  assert.equal(normalized.schemaVersion, 1);
  assert.equal(normalized.tracks[0].points[0].time, '2026-12-02T16:00:00.000Z');
  assert.equal(normalized.tracks[0].points[0].speedMps, 0);
  assert.equal(normalized.tracks[0].points[0].heartRateBpm, null);
  assert.equal(normalized.tracks[0].points[1].elevationM, null);
  assert.deepEqual(normalized.tracks[0].breaks[0], {afterPointIndex: 0, kind: 'LAP', time: '2026-12-02T16:00:05.000Z'});
  assert.equal(normalized.analysisState, 'READY');
  assert.equal(normalized.source.fileName, 'day.fit');
  assert.equal('originalFile' in normalized, false);
});

test('untimed GPX remains importable and analysis limited', () => {
  const input = activity('b', 'GPX:b', [{lat: 43, lng: 142}, {lat: 43.1, lng: 142.1}]);
  input.source.format = 'GPX';
  const normalized = normalizeRideActivity(input);
  assert.equal(normalized.analysisState, 'MISSING_TIME');
  assert.equal(normalized.tracks[0].points[0].time, null);
  assert.equal(normalized.tracks[0].points[0].elevationM, null);
  assert.throws(() => normalizeRideActivity({...input, schemaVersion: 2}), /schemaVersion/);
});

test('file fingerprint is stable and IndexedDB prevents duplicates across opens', async () => {
  const fingerprint = await fingerprintFile('FIT', new Blob(['same bytes']));
  assert.match(fingerprint, /^FIT:[0-9a-f]{64}$/);
  assert.equal(fingerprint, await fingerprintFile('FIT', new Blob(['same bytes'])));
  assert.equal(rideOnFingerprint('recording-1'), 'RIDE_ON:recording-1');

  const first = activity('first', fingerprint);
  assert.equal((await saveRideActivity(first, indexedDB)).status, 'saved');
  const second = activity('second', fingerprint);
  const duplicate = await saveRideActivity(second, indexedDB);
  assert.equal(duplicate.status, 'duplicate');
  assert.equal(duplicate.activity.id, 'first');
  assert.equal((await getRideActivity('first', indexedDB)).tracks[0].points.length, 2);
  assert.equal((await getRideActivityByFingerprint(fingerprint, indexedDB)).id, 'first');
  assert.equal((await listRideActivities(indexedDB)).length, 1);
  await deleteRideActivity('first', indexedDB);
  assert.equal(await getRideActivity('first', indexedDB), undefined);
  assert.equal((await saveRideActivity(second, indexedDB)).status, 'saved');
});

// ---- activity edits (title / memo / one photo) ----
const photo = (bytes = 1000) => ({blob: new Blob([new Uint8Array(bytes)], {type: 'image/jpeg'}), thumb: new Blob([new Uint8Array(100)], {type: 'image/jpeg'}), type: 'image/jpeg', width: 1920, height: 1080});

test('v1 database upgrades to v2 without touching stored activities', async () => {
  const idb = new IDBFactory();
  await new Promise((resolve, reject) => { // the shipped v1 schema with one record
    const request = idb.open('powderline.rideActivity', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore('activities', {keyPath: 'id'});
      store.createIndex('sourceFingerprint', 'source.fingerprint', {unique: true});
      store.createIndex('startedAt', 'startedAt');
      store.add(normalizeRideActivity(activity('old', 'FIT:old')));
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
    request.onerror = () => reject(request.error);
  });
  const before = JSON.stringify((await listRideActivities(idb))[0]);
  assert.equal((await saveRideActivityEdit('old', {title: '새 제목'}, {}, idb)).title, '새 제목');
  assert.equal(JSON.stringify(await getRideActivity('old', idb)), before, 'GPS / analysis record unchanged by edits');
});

test('edits save, reload, replace / remove the photo and never change the activity', async () => {
  const idb = new IDBFactory();
  await saveRideActivity(activity('r1', 'FIT:r1'), idb);
  const original = JSON.stringify(await getRideActivity('r1', idb));
  const saved = await saveRideActivityEdit('r1', {title: '  니세코 파우더  ', memo: '첫 줄\r\n둘째 줄', photo: photo()}, {}, idb);
  assert.equal(saved.title, '니세코 파우더');
  assert.equal(saved.memo, '첫 줄\n둘째 줄');
  assert.equal(saved.ownerId, null, 'an ownerless record stays ownerless');
  const again = await getRideActivityEdit('r1', {}, idb); // a new connection = app restart
  assert.equal(again.title, '니세코 파우더');
  assert.ok(again.photo.blob instanceof Blob && again.photo.blob.size === 1000 && again.photo.thumb.size === 100);
  const replaced = await saveRideActivityEdit('r1', {...again, photo: photo(2000)}, {}, idb);
  assert.equal(replaced.photo.bytes, 2000, 'photo replaced');
  const removed = await saveRideActivityEdit('r1', {...replaced, photo: null}, {}, idb);
  assert.equal(removed.photo, null, 'photo removed, title and memo kept');
  assert.equal((await getRideActivityEdit('r1', {}, idb)).memo, '첫 줄\n둘째 줄');
  assert.equal(await saveRideActivityEdit('r1', {title: '', memo: ' ', photo: null}, {}, idb), null, 'all empty -> record removed');
  assert.equal(await getRideActivityEdit('r1', {}, idb), null);
  assert.equal(JSON.stringify(await getRideActivity('r1', idb)), original);
  await assert.rejects(saveRideActivityEdit('r1', {photo: photo(600 * 1024)}, {}, idb), /500 KB/);
  await assert.rejects(saveRideActivityEdit('missing', {title: 'x'}, {}, idb), /not found/);
});

test('edits of another account stay hidden and read-only; deleting a ride deletes its edit', async () => {
  const idb = new IDBFactory();
  await saveRideActivity({...activity('mine', 'FIT:mine'), ownerId: 'user-a'}, idb);
  await saveRideActivity(activity('legacy', 'FIT:legacy'), idb);
  assert.equal(canEditRideActivity({ownerId: 'user-a'}, 'user-b'), false);
  assert.equal(canEditRideActivity({ownerId: null}, null), true);
  await saveRideActivityEdit('mine', {memo: 'A only', photo: photo()}, {userId: 'user-a'}, idb);
  await assert.rejects(saveRideActivityEdit('mine', {memo: 'B'}, {userId: 'user-b'}, idb), error => error.name === 'NotAllowedError');
  await assert.rejects(saveRideActivityEdit('mine', {memo: 'signed out'}, {userId: null}, idb), error => error.name === 'NotAllowedError');
  assert.equal(await getRideActivityEdit('mine', {userId: 'user-b'}, idb), null);
  assert.equal((await getRideActivityEdit('mine', {userId: 'user-a'}, idb)).memo, 'A only');
  await saveRideActivityEdit('legacy', {title: 'legacy edit'}, {userId: 'user-b'}, idb);
  assert.equal((await getRideActivityEdit('legacy', {}, idb)).ownerId, null, 'editing never assigns a legacy record to the signed-in user');
  assert.equal((await getRideActivity('legacy', idb)).ownerId, null);
  assert.deepEqual([...(await listRideActivityEdits({userId: 'user-b'}, idb)).keys()], ['legacy']);
  assert.deepEqual([...(await listRideActivityEdits({userId: 'user-a'}, idb)).keys()].sort(), ['legacy', 'mine']);
  await deleteRideActivity('mine', idb);
  assert.equal(await getRideActivity('mine', idb), undefined);
  assert.equal((await listRideActivityEdits({userId: 'user-a'}, idb)).has('mine'), false, 'photo + memo deleted with the ride');
});
