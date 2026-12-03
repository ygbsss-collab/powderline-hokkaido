import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {indexedDB} from 'fake-indexeddb';
import {analyzeAndSaveRideActivity, analyzeRideActivity, prepareLiftLines} from '../dist/ride-activity-analysis.mjs';
import {getRideActivity, normalizeRideActivity, saveRideActivity} from '../dist/ride-activity-store.mjs';

const liftGeojson = {type: 'FeatureCollection', features: [{type: 'Feature',
  properties: {id: 'test-lift', powderlineType: 'lift'},
  geometry: {type: 'LineString', coordinates: [[0, 0, 100], [0.01, 0, 200]]}}]};
const at = seconds => new Date(Date.UTC(2026, 0, 10, 0, 0, seconds)).toISOString();
const makeTrack = (coordinates, startSecond, intervalSeconds) => ({
  points: coordinates.map(([lng, lat, elevationM, speedMps], index) => ({
    lng, lat, elevationM, speedMps: speedMps ?? null, accuracyM: 5, time: at(startSecond + index * intervalSeconds)
  })), breaks: []
});
const ride = (format, id, tracks) => normalizeRideActivity({schemaVersion: 1, id, name: 'Analysis sample',
  source: {format, fingerprint: `${format}:${id}`}, regionId: 'furano', tracks});

test('lift alignment, descent, slow hike and rest produce distinct segments and statistics', () => {
  const lift = makeTrack(Array.from({length: 11}, (_, index) => [index * 0.001, 0, 100 + index * 10]), 0, 15);
  const run = makeTrack(Array.from({length: 7}, (_, index) => [0.1 + index * 0.0005, 0.1, 200 - index * 8]), 180, 10);
  const hike = makeTrack(Array.from({length: 7}, (_, index) => [index * 0.00008, 0, 100 + index * 2]), 270, 10);
  const stop = makeTrack(Array.from({length: 4}, () => [0.3, 0.3, 100]), 360, 15);
  const activity = ride('RIDE_ON', 'classify', [lift, run, hike, stop]);
  const originalTracks = structuredClone(activity.tracks);
  const result = analyzeRideActivity(activity, {liftGeojson});
  assert.deepEqual(result.segments.map(segment => segment.type), ['LIFT', 'RUN', 'ASCENT', 'STOP']);
  assert.equal(result.summary.liftCount, 1);
  assert.equal(result.summary.rideCount, 1);
  assert.equal(result.summary.liftDurationMs, 150000);
  assert.equal(result.summary.runDurationMs, 60000);
  assert.equal(result.summary.ascentDurationMs, 60000);
  assert.equal(result.summary.stopDurationMs, 45000);
  assert.ok(result.summary.totalDistanceM > result.summary.runDistanceM);
  assert.ok(result.summary.maxSpeedMps > result.summary.averageRunSpeedMps);
  assert.ok(result.summary.descentM >= 48);
  assert.ok(result.summary.ascentM >= 112);
  assert.equal(result.summary.highestElevationM, 200);
  assert.deepEqual(activity.tracks, originalTracks);
});

test('the same analyzer accepts RIDE ON, FIT, TCX and GPX RideActivity data', () => {
  const points = makeTrack(Array.from({length: 6}, (_, index) => [0.2 + index * 0.0005, 0.2, 200 - index * 6]), 0, 10);
  for (const format of ['RIDE_ON', 'FIT', 'TCX', 'GPX']) {
    const result = analyzeRideActivity(ride(format, `format-${format}`, [points]), {liftGeojson});
    assert.equal(result.segments[0].type, 'RUN');
    assert.equal(result.summary.rideCount, 1);
  }
});

test('untimed GPX keeps route and elevation statistics while uncertain values remain null', () => {
  const activity = ride('GPX', 'untimed-analysis', [{points: [
    {lng: 0, lat: 0, elevationM: 100, speedMps: 2.5}, {lng: 0.001, lat: 0, elevationM: 90}, {lng: 0.002, lat: 0, elevationM: 80}
  ], breaks: []}]);
  const result = analyzeRideActivity(activity, {liftGeojson});
  assert.ok(result.summary.totalDistanceM > 200);
  assert.equal(result.summary.descentM, 20);
  assert.equal(result.summary.highestElevationM, 100);
  assert.equal(result.summary.totalElapsedMs, null);
  assert.equal(result.summary.maxSpeedMps, 2.5);
  assert.equal(result.summary.rideCount, null);
  assert.equal(result.summary.runDistanceM, null);
  assert.ok(result.segments.every(segment => segment.type === 'UNKNOWN'));
});

test('GPS position and elevation spikes do not inflate distance or altitude', () => {
  const points = makeTrack([[0, 0, 100], [0.0001, 0, 99], [0.1, 0, 500], [0.0002, 0, 98], [0.0003, 0, 97]], 0, 10);
  const result = analyzeRideActivity(ride('FIT', 'spikes', [points]));
  assert.ok(result.summary.totalDistanceM < 40);
  assert.equal(result.summary.highestElevationM, 100);
  assert.equal(result.summary.ascentM, 0);
  const trailingSpike = makeTrack([[0, 0, 100], [0.0001, 0, 99], [0.0002, 0, 500]], 0, 10);
  assert.equal(analyzeRideActivity(ride('FIT', 'trailing-spike', [trailingSpike])).summary.highestElevationM, 100);
});

test('poor GPS accuracy stays UNKNOWN; a plain GPS gap is counted apart from UNKNOWN', () => {
  const track = makeTrack(Array.from({length: 5}, (_, index) => [index * 0.0005, 0, 100 - index * 5]), 0, 10);
  track.points[2].accuracyM = 100;
  track.points[4].time = at(300);
  const result = analyzeRideActivity(ride('RIDE_ON', 'uncertain-gps', [track]));
  assert.ok(result.segments.some(segment => segment.type === 'UNKNOWN'));
  assert.ok(result.summary.runDistanceM < 60);
  assert.equal(result.summary.gpsGapDurationMs, 270000);
  assert.ok(result.summary.unknownDurationMs >= 20000 && result.summary.unknownDurationMs < 270000);
  assert.equal(result.summary.pauseDurationMs, 0);
  assert.ok(result.segments.some(segment => segment.method === 'gps_gap_v2'));
  assert.ok(result.summary.totalDistanceM < 120);
});

test('explicit recording pause is counted as pause, not UNKNOWN or GPS gap', () => {
  const track = makeTrack(Array.from({length: 6}, (_, index) => [index * 0.0005, 0, 100 - index * 5]), 0, 10);
  for (let index = 3; index < 6; index++) track.points[index].time = at(index * 10 + 600);
  track.breaks = [{afterPointIndex: 2, kind: 'RECORDING_PAUSE', time: at(630)}];
  const result = analyzeRideActivity(ride('RIDE_ON', 'explicit-pause', [track]));
  assert.equal(result.summary.pauseDurationMs, 610000);
  assert.equal(result.summary.gpsGapDurationMs, 0);
  assert.ok(result.summary.unknownDurationMs < 600000);
  assert.ok(result.segments.some(segment => segment.method === 'recording_pause_v2:RECORDING_PAUSE'));
});

test('original track and break data stay intact after IndexedDB analysis update', async () => {
  const track = makeTrack(Array.from({length: 6}, (_, index) => [142.355 + index * 0.0005, 43.325, 200 - index * 6]), 0, 10);
  track.breaks = [{afterPointIndex: 1, kind: 'LAP', time: at(10)}];
  const activity = ride('TCX', 'persist-analysis', [track]);
  const original = structuredClone(activity.tracks);
  assert.equal((await saveRideActivity(activity, indexedDB)).status, 'saved');
  const saved = await analyzeAndSaveRideActivity(activity.id, {indexedDb: indexedDB,
    fetchFn: async () => ({ok: true, json: async () => liftGeojson})});
  assert.deepEqual(saved.tracks, original);
  assert.equal(saved.summary.analysisVersion, 2);
  assert.equal(saved.summary.liftReferenceStatus, 'available');
  assert.ok(saved.segments.some(segment => segment.type === 'UNKNOWN' && segment.startPoint === 1 && segment.endPoint === 2));
  assert.deepEqual((await getRideActivity(activity.id, indexedDB)).tracks, original);
});

test('existing ski lift GeoJSON is accepted as a reference without modifying it', async () => {
  const geojson = JSON.parse(await readFile('dist/data/ski/furano.geojson', 'utf8'));
  const lines = prepareLiftLines(geojson);
  assert.ok(lines.length > 0);
  assert.ok(lines.some(line => line.segments.length > 2));
  const line = geojson.features.find(feature => feature.properties?.id === '22710739f47e5f0f07b96d2660d40ca70ce362c3').geometry.coordinates;
  const sampled = [line[0]];
  for (let index = 1; index < line.length; index++) {
    const from = line[index - 1], to = line[index];
    const distance = Math.hypot((to[0] - from[0]) * 81000, (to[1] - from[1]) * 111000);
    const steps = Math.max(1, Math.ceil(distance / 30));
    for (let step = 1; step <= steps; step++) sampled.push(from.map((value, axis) => value + (to[axis] - value) * step / steps));
  }
  const points = sampled.map(([lng, lat, elevationM], index) => ({lng, lat, elevationM, accuracyM: 5, time: at(index * 6)}));
  const result = analyzeRideActivity(ride('GPX', 'real-reference', [{points, breaks: []}]), {liftGeojson: geojson});
  assert.equal(result.summary.liftReferenceStatus, 'available');
  assert.ok(result.summary.liftCount >= 1);
  assert.ok(result.segments.some(segment => segment.type === 'LIFT'));
});
