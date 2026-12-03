import assert from 'node:assert/strict';
import {test} from 'node:test';
import {indexedDB} from 'fake-indexeddb';
import {convertRideOnRecording, saveRideOnRecording} from '../dist/ride-on-activity.mjs';
import {getRideActivity, listRideActivities} from '../dist/ride-activity-store.mjs';

const recording = {
  id: 'ride-on-stage-3', ownerId: 'local-user', region: 'furano',
  startedAt: '2026-12-03T01:00:00.000Z',
  points: [
    {lat: 43.1, lng: 142.4, time: '2026-12-03T01:00:05.000Z', elevation: 850, accuracy: 4.5, speed: 0, sourceSegmentIndex: 0},
    {lat: 43.2, lng: 142.5, time: '2026-12-03T01:01:00.000Z', altitude: null, accuracy: 6, speed: null, sourceSegmentIndex: 1}
  ]
};

test('RIDE ON GPS uses schemaVersion 1 and preserves measured fields and pause boundary', () => {
  const activity = convertRideOnRecording(recording, {name: 'Morning ride', finishedAt: '2026-12-03T01:02:00.000Z'});
  assert.equal(activity.schemaVersion, 1);
  assert.equal(activity.source.format, 'RIDE_ON');
  assert.equal(activity.source.fingerprint, 'RIDE_ON:ride-on-stage-3');
  assert.equal(activity.source.fileName, null);
  assert.equal(activity.linkedRouteId, recording.id);
  assert.equal(activity.analysisState, 'READY');
  assert.equal(activity.endedAt, '2026-12-03T01:02:00.000Z');
  assert.deepEqual(activity.tracks[0].breaks, [{afterPointIndex: 0, kind: 'RECORDING_PAUSE', time: '2026-12-03T01:01:00.000Z'}]);
  assert.deepEqual(activity.tracks[0].points.map(point => [point.lat, point.lng, point.time, point.elevationM, point.accuracyM, point.speedMps]), [
    [43.1, 142.4, '2026-12-03T01:00:05.000Z', 850, 4.5, 0],
    [43.2, 142.5, '2026-12-03T01:01:00.000Z', null, 6, null]
  ]);
  assert.equal(activity.tracks[0].points[0].heartRateBpm, null);
});

test('finished RIDE ON activity stays in IndexedDB and recording ID prevents duplicates', async () => {
  const first = await saveRideOnRecording(recording, {name: 'Morning ride'}, indexedDB);
  const second = await saveRideOnRecording({...recording, points: [...recording.points]}, {name: 'Another title'}, indexedDB);
  assert.equal(first.status, 'saved');
  assert.equal(second.status, 'duplicate');
  assert.equal(second.activity.id, first.activity.id);
  const reopened = await getRideActivity(recording.id, indexedDB);
  assert.equal(reopened.tracks[0].points.length, 2);
  assert.equal((await listRideActivities(indexedDB)).filter(item => item.id === recording.id).length, 1);
  assert.equal((await saveRideOnRecording({...recording, id: 'empty', points: []}, {}, indexedDB)).status, 'empty');
});

test('older recovered GPS points without segment or speed remain valid', () => {
  const older = {...recording, id: 'older-recording', points: [
    {lat: 43.1, lng: 142.4, time: '2026-12-03T01:00:05Z', elevation: 850, accuracy: 5},
    {lat: 43.2, lng: 142.5, time: '2026-12-03T01:00:15Z', elevation: null, accuracy: 8}
  ]};
  const activity = convertRideOnRecording(older);
  assert.equal(activity.tracks[0].breaks.length, 0);
  assert.equal(activity.tracks[0].points[0].speedMps, null);
  assert.equal(activity.tracks[0].points[1].elevationM, null);
});
