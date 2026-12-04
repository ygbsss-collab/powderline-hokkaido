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
  assert.deepEqual(V.resortOf(day), {id: 'kiroro', name: '키로로'});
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
