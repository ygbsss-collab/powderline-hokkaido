import assert from 'node:assert/strict';
import {test} from 'node:test';
import {indexedDB} from 'fake-indexeddb';
import {
  RIDE_ACTIVITY_SCHEMA_VERSION, normalizeRideActivity, fingerprintFile, rideOnFingerprint,
  saveRideActivity, getRideActivity, getRideActivityByFingerprint, listRideActivities, deleteRideActivity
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
