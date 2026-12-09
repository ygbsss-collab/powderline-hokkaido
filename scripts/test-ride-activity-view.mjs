import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DOMParser} from '@xmldom/xmldom';
import {parseGpx} from '../dist/ride-activity-import.mjs';
import {normalizeRideActivity} from '../dist/ride-activity-store.mjs';
import {analyzeRideActivity} from '../dist/ride-activity-analysis.mjs';
import * as V from '../dist/ride-activity-view.mjs';

const lifts = JSON.parse(readFileSync('dist/data/ski/kiroro.geojson', 'utf8'));
function fromGpx(file, extra = {}) {
  const parsed = parseGpx(readFileSync(`scripts/fixtures/ride-import/${file}`, 'utf8'), DOMParser);
  const times = parsed.tracks.flatMap(t => t.points).map(p => p.time).filter(Boolean);
  return normalizeRideActivity({schemaVersion: 1, id: file, name: parsed.name || file, source: {format: 'GPX', fingerprint: `GPX:${file}`, fileName: file},
    startedAt: times[0] ?? null, tracks: parsed.tracks, segments: [], ...extra});
}
const day = (() => { const a = fromGpx('kiroro-day-sample.gpx'); return {...a, ...analyzeRideActivity(a, {liftGeojson: lifts})}; })();

test('view helpers never modify the stored activity', () => {
  const before = JSON.stringify(day);
  V.routeGeometry(day); V.telemetrySeries(day); V.runList(day); V.timeShares(day.summary); V.resortOf(day); V.heartRate(day);
  assert.equal(JSON.stringify(day), before);
});

test('Kiroro sample: resort, segment types incl. hike-up, runs and heart rate', () => {
  // the resort comes from the map's region list (here: the built-in list as the map has it before the server catalog)
  const mapRegions = [{id: 'kiroro', label: '키로로', center: [140.99, 43.07]}, {id: 'niseko', label: '니세코', center: [140.69, 42.86]},
    {id: 'furano', label: '후라노', center: [142.355, 43.325]}];
  assert.deepEqual(V.resortOf(day, mapRegions), {id: 'kiroro', name: '키로로'});
  assert.equal(V.resortOf(day, []), null, 'no map regions: 위치 미확인, MY RIDE keeps no list of its own');
  const counts = V.segmentCounts(day);
  for (const type of ['RUN', 'LIFT', 'ASCENT', 'STOP']) assert.ok(counts[type] > 0, type);
  const runs = V.runList(day);
  assert.equal(runs.length, day.summary.rideCount);
  assert.ok(runs.every(r => r.distanceM > 0 && r.durationMs > 0 && r.dropM > 0));
  const hr = V.heartRate(day);
  assert.ok(hr.avg > 60 && hr.max >= hr.avg);
  const shares = V.timeShares(day.summary);
  assert.deepEqual(shares.items.map(i => i.type), V.TIME_ORDER);
  assert.equal(shares.items.find(i => i.type === 'PAUSE').ms, day.summary.pauseDurationMs);
  // analysis v3: a GPX <trkseg> split is not an explicit pause; the lunch break without fixes is a GPS gap, still not UNKNOWN
  assert.equal(day.summary.pauseDurationMs, 0, 'second trkseg is not an explicit pause');
  assert.ok(day.summary.gpsGapDurationMs >= 50 * 60000, 'lunch break (second trkseg) counted as GPS gap');
  assert.ok(day.summary.unknownDurationMs < day.summary.gpsGapDurationMs, 'the break is not UNKNOWN');
  assert.ok(Math.abs(shares.items.reduce((s, i) => s + i.pct, 0) - 100) < 0.6);
});

test('route keeps the lunch pause (second trkseg) as a gap and colours lines by segment', () => {
  const g = V.routeGeometry(day, {w: 400, h: 240});
  const types = new Set(g.lines.map(l => l.type));
  assert.ok(types.has('RUN') && types.has('LIFT') && types.has('ASCENT'));
  const breakAt = day.tracks[0].breaks[0].afterPointIndex;
  for (const run of V.typedRuns(day)) assert.ok(!(run.start <= breakAt && run.end > breakAt), 'no line crosses the pause');
  for (const l of g.lines) for (const [x, y] of l.coords) assert.ok(x >= 0 && x <= 400 && y >= 0 && y <= 240);
  const series = V.telemetrySeries(day);
  assert.ok(series.length <= 300 && series.some(p => p.gapBefore));
});

test('untimed GPX: route only, no invented numbers', () => {
  const a = fromGpx('untimed-sample.gpx');
  assert.equal(a.analysisState, 'MISSING_TIME');
  assert.ok(V.routeGeometry(a).lines.length >= 1);
  assert.equal(V.timeShares(a.summary), null);
  assert.deepEqual(V.runList(a), []);
  assert.equal(V.km(a.summary?.runDistanceM), null);
});

test('seasons, filters, search and sort', () => {
  // the app provides its region list on window.PowderlineMapEngine; search by resort name uses it
  globalThis.PowderlineMapEngine = {regions: () => [{id: 'kiroro', label: '키로로', center: [140.99, 43.07]}, {id: 'furano', label: '후라노', center: [142.355, 43.325]}]};
  const mk = (id, iso, name, lng = 140.99, lat = 43.07) => normalizeRideActivity({schemaVersion: 1, id, name, startedAt: iso,
    source: {format: 'GPX', fingerprint: id}, tracks: [{points: [{lat, lng, time: iso}, {lat: lat + 0.001, lng, time: iso}]}],
    summary: {runDistanceM: 1000, descentM: 100, rideCount: 2}});
  const list = [mk('a', '2026-02-14T01:00:00Z', 'Powder day'), mk('b', '2025-12-27T01:00:00Z', 'Furano', 142.355, 43.325), mk('c', '2025-03-01T01:00:00Z', 'Old')];
  assert.equal(V.seasonOf('2026-02-14T01:00:00Z'), '25/26');
  assert.equal(V.seasonOf('2025-07-01T03:00:00Z'), '25/26');
  assert.deepEqual(V.seasonsOf(list), ['25/26', '24/25']);
  assert.deepEqual(V.filterActivities(list, {season: '25/26'}).map(a => a.id), ['a', 'b']);
  assert.deepEqual(V.filterActivities(list, {order: 'asc'}).map(a => a.id), ['c', 'b', 'a']);
  assert.deepEqual(V.filterActivities(list, {resort: 'furano'}).map(a => a.id), ['b']);
  assert.deepEqual(V.filterActivities(list, {query: '키로로'}).map(a => a.id), ['a', 'c']);
  assert.deepEqual(V.filterActivities(list, {query: '2025.12'}).map(a => a.id), ['b']);
  assert.deepEqual(V.filterActivities(list, {query: '25/26'}).map(a => a.id), ['a', 'b'], 'season search');
  assert.deepEqual(V.filterActivities(list, {query: '24/25 시즌'}).map(a => a.id), ['c']);
  assert.deepEqual(V.filterActivities(list).map(a => a.id), ['a', 'b', 'c'], 'default: all, newest first');
  assert.deepEqual(V.seasonStats(V.filterActivities(list, {season: '25/26'})), {days: 2, runDistanceM: 2000, descentM: 200, rideCount: 4});
  delete globalThis.PowderlineMapEngine;
  assert.deepEqual(V.seasonStats([]), {days: 0, runDistanceM: null, descentM: null, rideCount: null});
});

test('formatting', () => {
  assert.equal(V.formatDuration(3723000), '01:02:03');
  assert.equal(V.formatDuration(null), '—');
  assert.equal(V.kmh(10), '36.0');
  assert.equal(V.whole(1850.4), '1,850');
  assert.equal(V.formatBytes(2048), '2.0 KB');
});

test('year filter: years with records only, newest first; a year narrows totals and list; all years = newest first', () => {
  const rec = (id, startedAt, runDistanceM) => ({id, name: id, startedAt, importedAt: '2026-12-04T00:00:00Z', source: {format: 'GPX'}, tracks: [], segments: [],
    summary: {runDistanceM, descentM: 100, rideCount: 1}});
  const all = [rec('a', '2025-02-10T01:00:00Z', 1000), rec('b', '2026-01-05T01:00:00Z', 2000), rec('c', '2024-03-01T01:00:00Z', 4000), rec('d', '2026-02-01T01:00:00Z', 8000)];
  assert.deepEqual(V.yearsOf(all), [2026, 2025, 2024]);
  const y2026 = V.filterActivities(all, {year: '2026'});
  assert.deepEqual(y2026.map(a => a.id), ['d', 'b']);
  assert.equal(V.seasonStats(y2026).runDistanceM, 10000);
  assert.deepEqual(V.filterActivities(all, {year: 'all'}).map(a => a.id), ['d', 'b', 'a', 'c']);
  assert.deepEqual(V.yearsOf([]), []);
});

test('3D map connects GPS gaps and pauses in grey, while a run shows only its own range', () => {
  const t = s => new Date(Date.UTC(2026, 1, 1, 0, 0, s)).toISOString();
  const points = Array.from({length: 12}, (_, i) => ({lng: 142 + i * 0.001, lat: 43, elevationM: 1000 - i, time: t(i < 6 ? i * 10 : 900 + i * 10)}));
  const activity = {id: 'g', name: 'g', analysisState: 'READY', source: {format: 'GPX'},
    tracks: [{points, breaks: [{afterPointIndex: 8, kind: 'RECORDING_PAUSE'}]}],
    segments: [{type: 'RUN', trackIndex: 0, startPoint: 0, endPoint: 5}, {type: 'UNKNOWN', trackIndex: 0, startPoint: 5, endPoint: 6, method: 'gps_gap_v4'},
      {type: 'LIFT', trackIndex: 0, startPoint: 6, endPoint: 11}]};
  const all = V.routeFeatures(activity);
  const joined = line => line.coords.map(([lng]) => Math.round((lng - 142) * 1000));
  assert.deepEqual(all.lines.map(joined), [[0, 1, 2, 3, 4, 5], [6, 7, 8], [9, 10, 11], [5, 6], [8, 9]]);
  assert.deepEqual(all.lines.map(l => l.type), ['RUN', 'LIFT', 'LIFT', 'UNKNOWN', 'UNKNOWN']);
  assert.ok(all.lines.slice(3).every(l => l.estimated), 'connectors remain identified as display estimates');
  const run = V.routeFeatures(activity, {range: {trackIndex: 0, start: 0, end: 5}});
  assert.deepEqual(run.lines.map(joined), [[0, 1, 2, 3, 4, 5]]);
  assert.deepEqual(run.bounds, [[142, 43], [142.005, 43]]);
  assert.ok(V.routeFeatures(activity, {maxCoords: 4}).lines.every(l => l.coords.length >= 2));
});

test('display-only gap values interpolate with two anchors and leave missing values blank', () => {
  const series = [{x: 0, elevation: 100, speed: 2}, {x: 100, gapBefore: true, elevation: 200, speed: 6}];
  assert.equal(V.displayValueAt(series, 'elevation', 50, {interpolate: true}), 150);
  assert.equal(V.displayValueAt(series, 'speed', 50, {interpolate: true}), 4);
  assert.equal(V.displayValueAt(series, 'speed', -10, {interpolate: true}), null);
  assert.equal(V.displayValueAt([{x: 0, speed: null}, {x: 100, speed: 6}], 'speed', 50, {interpolate: true}), null);
});

test('estimated lift route uses only the travelled part of the registered line', () => {
  const route = [[0, 0], [1, 0], [2, 0]];
  assert.deepEqual(V.clipLiftLine(route, {lng: 0.5, lat: 0}, {lng: 1.5, lat: 0}), [[0.5, 0], [1, 0], [1.5, 0]]);
});

test('chart lookup returns recorded samples only and reports GPS gaps', () => {
  const series = [{x: 0, elevation: 10, speed: 1}, {x: 100, elevation: 20, speed: 2}, {x: 1000, gapBefore: true, elevation: 90, speed: 9}];
  assert.equal(V.sampleAt(series, 40).sample.elevation, 10);
  assert.equal(V.sampleAt(series, 60).sample.elevation, 20, 'nearest sample, no interpolated 16');
  assert.deepEqual(V.sampleAt(series, 500), {sample: null, gap: true});
  assert.equal(V.sampleAt(series, 5000).sample.speed, 9);
  assert.equal(V.sampleAt([], 1), null);
});

test('chart buckets never span a GPS gap, so no line joins the two sides', () => {
  const t = s => new Date(Date.UTC(2026, 1, 1, 0, 0, s)).toISOString();
  const points = Array.from({length: 9}, (_, i) => ({lng: 142 + i * 0.0003, lat: 43, elevationM: 1000 - i, time: t(i < 5 ? i * 10 : 3600 + i * 10)}));
  const series = V.telemetrySeries({analysisState: 'READY', tracks: [{points, breaks: []}], segments: []}, {maxPoints: 4});
  const after = series.findIndex(p => p.x >= Date.parse(t(3600)));
  assert.ok(after > 0 && series[after].gapBefore, JSON.stringify(series.map(p => [p.x, p.gapBefore])));
  assert.ok(series.slice(0, after).every(p => p.x < Date.parse(t(3600))), 'no bucket mixes both sides');
});
