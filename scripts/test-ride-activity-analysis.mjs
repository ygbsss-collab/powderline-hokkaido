import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {indexedDB} from 'fake-indexeddb';
import {analyzeAndSaveRideActivity, analyzeRideActivity, loadLiftReference, matchRegions, prepareLiftLines, RIDE_ANALYSIS_VERSION} from '../dist/ride-activity-analysis.mjs';
import * as V from '../dist/ride-activity-view.mjs';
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
  assert.equal(result.summary.maxSpeedMps, result.summary.runMaxSpeedMps); // shown max speed is run-only
  assert.ok(result.summary.runMaxSpeedMps >= result.summary.averageRunSpeedMps * 0.99);
  assert.ok(result.summary.totalMaxSpeedMps > result.summary.runMaxSpeedMps); // the faster lift counts only for the whole record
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
  assert.equal(result.summary.totalDescentM, 20);
  assert.equal(result.summary.descentM, null); // no timed runs: no run-only descent
  assert.equal(result.summary.highestElevationM, 100);
  assert.equal(result.summary.totalElapsedMs, null);
  assert.equal(result.summary.totalMaxSpeedMps, 2.5);
  assert.equal(result.summary.maxSpeedMps, null);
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
  assert.ok(result.segments.some(segment => segment.method === 'gps_gap_v4'));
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
  assert.ok(result.segments.some(segment => segment.method === 'recording_pause_v4:RECORDING_PAUSE'));
});

test('original track and break data stay intact after IndexedDB analysis update; a TCX lap is not a pause', async () => {
  const track = makeTrack(Array.from({length: 6}, (_, index) => [142.355 + index * 0.0005, 43.325, 200 - index * 6]), 0, 10);
  track.breaks = [{afterPointIndex: 1, kind: 'LAP', time: at(10)}];
  const activity = ride('TCX', 'persist-analysis', [track]);
  const original = structuredClone(activity.tracks);
  assert.equal((await saveRideActivity(activity, indexedDB)).status, 'saved');
  const saved = await analyzeAndSaveRideActivity(activity.id, {indexedDb: indexedDB,
    catalog: [{id: 'furano', label: '후라노', center: [142.355, 43.325], bbox: null}],
    loadSkiData: async () => ({geojson: liftGeojson, source: 'bundled'})});
  assert.deepEqual(saved.tracks, original);
  assert.equal(saved.summary.analysisVersion, RIDE_ANALYSIS_VERSION);
  assert.equal(saved.summary.liftReferenceStatus, 'available');
  assert.deepEqual(saved.segments.map(segment => [segment.type, segment.startPoint, segment.endPoint]), [['RUN', 0, 5]]);
  assert.equal(saved.summary.pauseDurationMs, 0);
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

// ---- v3: smoothed, merged segments (synthetic 1 Hz recordings with altitude noise) ----
const noise = second => 1.5 * Math.sin(second * 1.7) + Math.sin(second * 0.37); // ±2.5 m per-second altitude jitter
// legs: [{seconds, from: [lng, lat, z], to: [lng, lat, z]}] sampled every second, then thinned to intervalSeconds.
function recording(legs, intervalSeconds = 1, startSecond = 0) {
  const points = [];
  let second = startSecond;
  for (const leg of legs) {
    for (let step = 0; step < leg.seconds; step++, second++) {
      const f = step / leg.seconds;
      const [lng, lat, z] = leg.from.map((value, axis) => value + (leg.to[axis] - value) * f);
      if ((second - startSecond) % intervalSeconds === 0) points.push({lng, lat, elevationM: z + noise(second), accuracyM: 5, time: at(second)});
    }
  }
  return {points, breaks: []};
}
const liftBottom = [0, 0, 100], liftMiddle = [0.004, 0, 140], liftTop = [0.01, 0, 200];
const offPiste = [0.005, 0.003, 150];

test('one lift ride with a stop on the line stays one ride; riding the same lift again is a second ride', () => {
  const legs = [
    {seconds: 120, from: liftBottom, to: liftMiddle},
    {seconds: 120, from: liftMiddle, to: liftMiddle}, // lift stopped
    {seconds: 180, from: liftMiddle, to: liftTop},
    {seconds: 100, from: liftTop, to: offPiste}, {seconds: 100, from: offPiste, to: liftBottom}, // run down beside the lift
    {seconds: 60, from: liftBottom, to: liftBottom}, // queue
    {seconds: 300, from: liftBottom, to: liftTop}
  ];
  for (const interval of [1, 5, 10]) {
    const result = analyzeRideActivity(ride('GPX', `lift-stop-${interval}`, [recording(legs, interval)]), {liftGeojson});
    assert.equal(result.summary.liftCount, 2, `interval ${interval}s`);
    assert.equal(result.summary.rideCount, 1, `interval ${interval}s`);
    const firstLift = result.segments.find(segment => segment.type === 'LIFT');
    assert.ok(firstLift.evidence.absorbedS.STOP >= 90, `interval ${interval}s: the stop is absorbed into the ride`);
    assert.equal(firstLift.liftId, 'test-lift');
  }
});

test('a descent stays one run through stops of any length; a climb or a GPS gap starts a new run', () => {
  const far = (lng, z) => [0.5 + lng, 0.5, z];
  const withStop = seconds => [{seconds: 150, from: far(0, 400), to: far(0.006, 300)}, {seconds, from: far(0.006, 300), to: far(0.006, 300)},
    {seconds: 150, from: far(0.006, 300), to: far(0.012, 200)}];
  const climb = [{seconds: 150, from: far(0, 400), to: far(0.006, 300)}, {seconds: 240, from: far(0.006, 300), to: far(0.008, 340)},
    {seconds: 150, from: far(0.008, 340), to: far(0.014, 240)}];
  for (const interval of [1, 5, 10]) {
    for (const stop of [45, 720, 3600]) {
      const result = analyzeRideActivity(ride('GPX', `stop-${stop}`, [recording(withStop(stop), interval)])).summary;
      assert.equal(result.rideCount, 1, `${stop}s stop @${interval}s`);
      assert.ok(result.runDurationMs - result.runMovingMs >= (stop - 2 * interval - 30) * 1000, `stop time kept apart from moving time @${interval}s`);
    }
    const climbed = analyzeRideActivity(ride('GPX', 'climb', [recording(climb, interval)])).summary;
    assert.equal(climbed.rideCount, 2, `climb between @${interval}s`);
    assert.ok(climbed.ascentDurationMs >= 120000, `hike-up between runs @${interval}s`);
    const gap = recording(withStop(0), interval);
    for (const point of gap.points.slice(Math.floor(gap.points.length / 2))) point.time = new Date(Date.parse(point.time) + 900000).toISOString();
    assert.equal(analyzeRideActivity(ride('GPX', 'gap', [gap])).summary.rideCount, 2, `continuity is not assumed across a GPS gap @${interval}s`);
  }
});

test('a hike-up keeps long rests inside it and reports moving, rest and total time', () => {
  const far = (lng, z) => [0.7 + lng, 0.7, z];
  const legs = [{seconds: 300, from: far(0, 100), to: far(0.002, 130)}, {seconds: 1200, from: far(0.002, 130), to: far(0.002, 130)},
    {seconds: 300, from: far(0.002, 130), to: far(0.004, 160)}];
  for (const interval of [1, 5, 10]) {
    const summary = analyzeRideActivity(ride('GPX', 'hike-rest', [recording(legs, interval)])).summary;
    assert.ok(summary.ascentDurationMs >= 1700000, `one hike-up incl. the rest @${interval}s`);
    assert.ok(summary.ascentRestMs >= 1100000 && summary.ascentRestMs <= 1300000, `rest @${interval}s`);
    assert.equal(summary.ascentMovingMs + summary.ascentRestMs, summary.ascentDurationMs);
  }
});

test('travel without descending is not riding: run-only statistics leave it out, whole-record statistics keep it', () => {
  const far = (lng, z) => [0.9 + lng, 0.9, z];
  const legs = [{seconds: 200, from: far(0, 500), to: far(0.008, 400)}, {seconds: 60, from: far(0.008, 400), to: far(0.008, 400)},
    {seconds: 300, from: far(0.008, 400), to: far(0.08, 400)}, // 8 km on the flat at ~27 m/s
    {seconds: 60, from: far(0.08, 400), to: far(0.08, 400)}, {seconds: 200, from: far(0.08, 400), to: far(0.088, 300)}];
  const summary = analyzeRideActivity(ride('GPX', 'travel', [recording(legs, 5)])).summary;
  assert.equal(summary.rideCount, 2);
  assert.ok(summary.runDistanceM < 2500, 'the flat travel is not run distance');
  assert.ok(summary.maxSpeedMps < 12 && summary.runMaxSpeedMps === summary.maxSpeedMps, 'nor run max speed');
  assert.ok(summary.totalMaxSpeedMps > 20 && summary.totalDistanceM > 9000, 'but it is in the whole-record statistics');
  assert.ok(summary.unknownDurationMs >= 250000, 'and it is not classified as anything (no vehicle guess)');
  assert.ok(summary.descentM >= 190 && summary.descentM <= 210);
});

test('a slow hike-up along a lift line is a hike-up, not a lift ride', () => {
  const result = analyzeRideActivity(ride('GPX', 'hike-on-line', [recording([{seconds: 600, from: liftBottom, to: [0.0045, 0, 145]}])]), {liftGeojson});
  assert.equal(result.summary.liftCount, 0);
  assert.ok(result.summary.ascentDurationMs >= 500000);
});

test('only explicit recorder pauses are pauses; GPX segments and laps are not', () => {
  const descent = () => recording([{seconds: 300, from: [0.5, 0.5, 400], to: [0.512, 0.5, 200]}], 5);
  const split = descent();
  split.breaks = [{afterPointIndex: 29, kind: 'TRACK_SEGMENT', time: null}, {afterPointIndex: 39, kind: 'LAP', time: null}];
  const plain = analyzeRideActivity(ride('GPX', 'trkseg', [split]));
  assert.equal(plain.summary.pauseDurationMs, 0);
  assert.equal(plain.summary.rideCount, 1);
  const timer = descent();
  for (const point of timer.points.slice(30)) point.time = new Date(Date.parse(point.time) + 300000).toISOString();
  timer.breaks = [{afterPointIndex: 29, kind: 'TIMER_STOP_ALL', time: timer.points[29].time}];
  const paused = analyzeRideActivity(ride('FIT', 'timer', [timer]));
  assert.equal(paused.summary.pauseDurationMs, 305000);
  assert.equal(paused.summary.gpsGapDurationMs, 0);
  assert.ok(paused.segments.some(segment => segment.method === 'recording_pause_v4:TIMER_STOP_ALL'));
});

test('every segment carries the evidence it was classified on', () => {
  const legs = [{seconds: 300, from: liftBottom, to: liftTop}, {seconds: 200, from: liftTop, to: liftBottom}];
  const result = analyzeRideActivity(ride('GPX', 'evidence', [recording(legs)]), {liftGeojson});
  for (const segment of result.segments) {
    assert.equal(typeof segment.evidence?.reason, 'string');
    assert.ok(Number.isFinite(segment.evidence.durationS));
  }
  assert.ok(result.segments.find(segment => segment.type === 'LIFT').evidence.elevationChangeM >= 90);
});

// ---- v5: lift data from the map's regions, lift rides across GPS gaps from station evidence ----
// a ride whose watch records nothing on the lift: fixes at the bottom station, a gap, fixes at the top station, a run down
function gapRide({gapSeconds = 420, startAt = [0, 0, 100], endAt = [0.0099, 0, 199], restFirst = 0} = {}) {
  const points = [];
  let second = 0;
  const add = (lng, lat, z) => { points.push({lng, lat, elevationM: z + noise(second), accuracyM: 5, time: at(second)}); second++; };
  for (let i = 0; i < 30; i++) add(startAt[0] + (i % 3) * 0.00002, startAt[1], startAt[2]);
  if (restFirst) { second += restFirst; for (let i = 0; i < 20; i++) add(startAt[0], startAt[1] + 0.00002, startAt[2]); }
  second += gapSeconds;
  for (let i = 0; i < 30; i++) add(endAt[0] - (i % 3) * 0.00002, endAt[1], endAt[2]);
  for (let i = 0; i < 200; i++) add(endAt[0] - i * 0.00005, 0.003, endAt[2] - i * 0.5); // run down beside the lift
  return {points, breaks: []};
}

test('a lift ride with no GPS fixes on the lift is inferred from its bottom and top stations, kept apart from recorded rides', () => {
  const result = analyzeRideActivity(ride('GPX', 'gap-lift', [gapRide()]), {liftGeojson});
  assert.equal(result.summary.liftCount, 1);
  assert.equal(result.summary.liftCountEstimated, 1);
  assert.equal(result.summary.liftCountRecorded, 0);
  assert.equal(result.summary.gpsGapDurationMs, 0, 'the gap is the lift ride, not also a GPS gap');
  const lift = result.segments.find(segment => segment.type === 'LIFT');
  assert.equal(lift.method, 'lift_gap_stations_v5');
  assert.ok(lift.confidence < 0.85, 'estimated rides carry a lower confidence than recorded ones');
  assert.ok(lift.evidence.bottomStationM <= 60 && lift.evidence.topStationM <= 60 && lift.evidence.elevationChangeM >= 90);
  assert.ok(result.summary.liftEstimatedDurationMs >= 420000 && result.summary.liftEstimatedDurationMs < 500000);
  assert.ok(result.summary.totalDistanceM < 2000, 'no distance is made up across the gap');
  const activity = {...ride('GPX', 'gap-lift', [gapRide()]), ...result};
  assert.ok(V.routeFeatures(activity).lines.every(line => line.coords.every(([lng], i, all) => i === 0 || Math.abs(lng - all[i - 1][0]) < 0.003)),
    'no line is drawn across the gap');
});

test('a gap is not a lift ride without full station evidence', () => {
  const cases = {
    'a long gap (an hour) is a GPS gap, not lift time': gapRide({gapSeconds: 3600}),
    'not reaching the top station': gapRide({endAt: [0.005, 0, 150]}),
    'riding down the lift line': gapRide({startAt: [0.0099, 0, 199], endAt: [0.0001, 0, 100]}),
    'too fast for a lift (a few seconds)': gapRide({gapSeconds: 30})
  };
  for (const [name, track] of Object.entries(cases)) {
    const summary = analyzeRideActivity(ride('GPX', name, [track]), {liftGeojson}).summary;
    assert.equal(summary.liftCountEstimated, 0, name);
  }
  // a rest at the bottom station before boarding stays a GPS gap; only the ride itself is lift time
  const rested = analyzeRideActivity(ride('GPX', 'rest', [gapRide({restFirst: 600})]), {liftGeojson}).summary;
  assert.equal(rested.liftCountEstimated, 1);
  assert.ok(rested.gpsGapDurationMs >= 590000 && rested.liftEstimatedDurationMs < 500000, JSON.stringify(rested));
  assert.equal(analyzeRideActivity(ride('GPX', 'no-data', [gapRide()])).summary.liftCount, 0, 'no lift data: no inference');
});

test("regions come from the map's own list by GPS: area box first, most points first; loader keeps the map's source", async () => {
  const catalog = [{id: 'near', label: 'Near', center: [10, 10], bbox: null},
    {id: 'box', label: 'Box', center: [0.5, 0.5], bbox: [-0.001, -0.001, 0.011, 0.004]},
    {id: 'far', label: 'Far', center: [50, 50], bbox: [49, 49, 51, 51]}];
  const points = gapRide().points;
  assert.deepEqual(matchRegions(points, catalog).map(region => region.id), ['box']);
  assert.deepEqual(matchRegions(points, []), []);
  const calls = [];
  const reference = await loadLiftReference(ride('GPX', 'ref', [gapRide()]), {catalog,
    loadSkiData: async id => { calls.push(id); return {geojson: liftGeojson, source: 'server'}; }});
  assert.deepEqual(calls, ['box']);
  assert.equal(reference.liftReferenceStatus, 'available');
  assert.deepEqual(reference.liftReference.regions, [{id: 'box', label: 'Box', source: 'server', liftCount: 1}]);
  const outside = await loadLiftReference(ride('GPX', 'out', [gapRide()]), {catalog: [catalog[2]], loadSkiData: async () => null});
  assert.equal(outside.liftReferenceStatus, 'outside_known_regions');
  const noData = await loadLiftReference(ride('GPX', 'nodata', [gapRide()]), {catalog: [{...catalog[1], id: 'box2'}], loadSkiData: async () => null});
  assert.equal(noData.liftReferenceStatus, 'no_lift_data');
  const failed = await loadLiftReference(ride('GPX', 'fail', [gapRide()]), {catalog: [{...catalog[1], id: 'box3'}], loadSkiData: async () => { throw new Error('offline'); }});
  assert.equal(failed.liftReferenceStatus, 'unavailable');
});

test('the stored ride keeps which lift a LIFT segment rode; the activity timeline covers the whole recording', async () => {
  const activity = ride('GPX', 'timeline-lift', [gapRide()]);
  const analysed = {...activity, ...analyzeRideActivity(activity, {liftGeojson})};
  const stored = normalizeRideActivity(analysed);
  const lift = stored.segments.find(segment => segment.type === 'LIFT');
  assert.equal(lift.liftId, 'test-lift', 'liftId survives the store');
  assert.ok(stored.segments.filter(segment => segment.type !== 'LIFT').every(segment => segment.liftId === null));
  const timeline = V.activityTimeline(stored);
  const points = stored.tracks[0].points;
  assert.equal(timeline[0].t0, Date.parse(points[0].time));
  assert.equal(timeline.at(-1).t1, Date.parse(points.at(-1).time));
  for (let i = 1; i < timeline.length; i++) assert.equal(timeline[i].t0, timeline[i - 1].t1, 'no hole in the time axis');
  const est = timeline.find(entry => entry.estimated);
  assert.ok(est && est.type === 'LIFT' && !est.measured && est.liftId === 'test-lift');
  assert.equal(V.timelineAt(timeline, (est.t0 + est.t1) / 2), est);
  // the drawn ride follows the registered line from boarding to getting off, never a made-up shortcut
  const line = V.clipLiftLine(liftGeojson.features[0].geometry.coordinates, points[est.startPoint], points[est.endPoint]);
  assert.ok(line[0][0] < line.at(-1)[0], 'riding direction bottom -> top');
  assert.ok(line.every(([lng, lat]) => lat === 0 && lng >= -1e-9 && lng <= 0.01 + 1e-9), 'on the lift line');
  const old = normalizeRideActivity({...analysed, segments: analysed.segments.map(({liftId, ...rest}) => rest)});
  assert.ok(old.segments.every(segment => segment.liftId === null), 'records saved before keep loading (liftId null)');
});
