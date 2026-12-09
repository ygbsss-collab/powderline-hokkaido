// Runs the ride analyzer on real activity files and prints per-segment evidence and the day summary.
// Usage: node scripts/validate-ride-analysis.mjs [--module path/to/ride-activity-analysis.mjs] [--brief] [--resample N]
//   [--catalog regions.json --ski-dir dir] file.gpx|tcx|fit ...
// Lift data like the map: --catalog = rows of powderline_regions, --ski-dir = copies of the server ski-data files
// (used for regions whose data is 'ready'), otherwise the bundled dist/data/ski file. Without --catalog: the 6 built-in
// regions with their bundled files (the map before the server catalog loads).
// Files are read locally only; nothing is uploaded or saved.
import {readFile} from 'node:fs/promises';
import {basename, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DOMParser} from '@xmldom/xmldom';
import {convertRideFile} from '../dist/ride-activity-import.mjs';

const args = process.argv.slice(2);
let modulePath = new URL('../dist/ride-activity-analysis.mjs', import.meta.url).href;
const files = [];
let brief = false;
let resampleS = 0, catalogFile = null, skiDir = null; // keep one point per N seconds to check that the result does not depend on the recording interval
for (let index = 0; index < args.length; index++) {
  if (args[index] === '--module') modulePath = pathToFileURL(resolve(args[++index])).href;
  else if (args[index] === '--brief') brief = true;
  else if (args[index] === '--resample') resampleS = Number(args[++index]);
  else if (args[index] === '--catalog') catalogFile = args[++index];
  else if (args[index] === '--ski-dir') skiDir = args[++index];
  else files.push(args[index]);
}
const {analyzeRideActivity, loadLiftReference} = await import(modulePath);
const BUILT_IN = [['asahidake', '아사히다케', 142.854, 43.663], ['rusutsu', '루스츠', 140.88, 42.74], ['furano', '후라노', 142.355, 43.325],
  ['niseko', '니세코', 140.69, 42.86], ['kamui', '카무이 스키 링크스', 142.19, 43.70], ['kiroro', '키로로', 140.99, 43.07]];
const catalog = catalogFile
  ? JSON.parse(await readFile(catalogFile, 'utf8')).filter(row => row.is_active !== false).map(row => ({id: row.id, label: row.label,
    center: [Number(row.center_lng), Number(row.center_lat)], bbox: Array.isArray(row.bbox) ? row.bbox : typeof row.bbox === 'string' ? JSON.parse(row.bbox) : null,
    skiDataStatus: row.ski_data_status || '', skiDataVersion: row.offline_data_version || ''}))
  : BUILT_IN.map(([id, label, lng, lat]) => ({id, label, center: [lng, lat], bbox: null}));
const loadSkiData = async id => {
  const region = catalog.find(item => item.id === id);
  if (skiDir && region?.skiDataStatus === 'ready') {
    try { return {geojson: JSON.parse(await readFile(resolve(skiDir, `${id}.geojson`), 'utf8')), source: 'server'}; } catch { /* next */ }
  }
  try { return {geojson: JSON.parse(await readFile(new URL(`../dist/data/ski/${id}.geojson`, import.meta.url), 'utf8')), source: 'bundled'}; } catch { return null; }
};
// v4 and older analyzers took a fetch function; v5 takes the map's region list and data loader
const fetchFn = async url => {
  const path = new URL(`../dist/data/ski/${String(url).split('/').at(-1)}`, import.meta.url);
  return {ok: true, json: async () => JSON.parse(await readFile(path, 'utf8'))};
};
const mins = ms => ms == null ? '-' : (ms / 60000).toFixed(1);
const hhmm = time => time ? new Date(time).toISOString().slice(11, 19) : '--:--:--';

for (const file of files) {
  const bytes = await readFile(file);
  const blob = new File([bytes], basename(file));
  const activity = await convertRideFile(blob, {DOMParserCtor: DOMParser, fingerprint: `validate:${basename(file)}`, idFactory: () => basename(file)});
  if (resampleS > 0) for (const track of activity.tracks) {
    const keep = [];
    for (const [index, point] of track.points.entries()) {
      const isBreak = track.breaks.some(entry => entry.afterPointIndex === index || entry.afterPointIndex === index - 1);
      if (!keep.length || isBreak || index === track.points.length - 1
        || Date.parse(point.time) - Date.parse(track.points[keep.at(-1)].time) >= resampleS * 1000) keep.push(index);
    }
    const remap = new Map(keep.map((pointIndex, newIndex) => [pointIndex, newIndex]));
    track.breaks = track.breaks.filter(entry => remap.has(entry.afterPointIndex)).map(entry => ({...entry, afterPointIndex: remap.get(entry.afterPointIndex)}));
    track.points = keep.map(pointIndex => track.points[pointIndex]);
  }
  const reference = loadLiftReference.length >= 2 || !/catalog/.test(String(loadLiftReference))
    ? await loadLiftReference(activity, fetchFn) : await loadLiftReference(activity, {catalog, loadSkiData});
  const {segments, summary} = analyzeRideActivity(activity, reference);
  const pointCount = activity.tracks.reduce((sum, track) => sum + track.points.length, 0);
  console.log(`\n=== ${basename(file)}${resampleS ? ` @${resampleS}s` : ''} (${activity.source.format}, ${pointCount} points, lifts: ${summary.liftReferenceStatus}, v${summary.analysisVersion})`);
  console.log(`runs ${summary.rideCount}  lifts ${summary.liftCount}  run ${mins(summary.runDurationMs)}m  lift ${mins(summary.liftDurationMs)}m  `
    + `ascent ${mins(summary.ascentDurationMs)}m  stop ${mins(summary.stopDurationMs)}m  unknown ${mins(summary.unknownDurationMs)}m  `
    + `pause ${mins(summary.pauseDurationMs)}m  gap ${mins(summary.gpsGapDurationMs)}m  total ${mins(summary.totalElapsedMs)}m  segments ${segments.length}`);
  if (summary.liftCountEstimated != null) console.log(`  lifts recorded ${summary.liftCountRecorded}  estimated ${summary.liftCountEstimated} (${mins(summary.liftEstimatedDurationMs)}m)  `
    + `lift data: ${(summary.liftReference?.regions || []).map(r => `${r.label}/${r.source}/${r.liftCount}`).join(', ') || '-'}`);
  const km = m => m == null ? '-' : (m / 1000).toFixed(1);
  const kmh = mps => mps == null ? '-' : (mps * 3.6).toFixed(0);
  const whole = m => m == null ? '-' : m.toFixed(0);
  console.log(`  hike moving ${mins(summary.ascentMovingMs)}m rest ${mins(summary.ascentRestMs)}m | run moving ${mins(summary.runMovingMs)}m `
    + `| shown: run ${km(summary.runDistanceM)}km avg ${kmh(summary.averageRunSpeedMps)} max ${kmh(summary.maxSpeedMps)}km/h descent ${whole(summary.descentM)}m `
    + `| whole record: ${km(summary.totalDistanceM)}km max ${kmh(summary.totalMaxSpeedMps)}km/h descent ${whole(summary.totalDescentM)}m ascent ${whole(summary.totalAscentM ?? summary.ascentM)}m`);
  if (brief) continue;
  for (const segment of segments) {
    const points = activity.tracks[segment.trackIndex].points;
    const first = points[segment.startPoint], last = points[segment.endPoint];
    const durationMs = first?.time && last?.time ? Date.parse(last.time) - Date.parse(first.time) : null;
    const dz = first?.elevationM != null && last?.elevationM != null ? last.elevationM - first.elevationM : null;
    const evidence = segment.evidence ? ` ${JSON.stringify(segment.evidence)}` : '';
    console.log(`${hhmm(first?.time)} ${segment.type.padEnd(7)} ${mins(durationMs).padStart(6)}m dz ${dz == null ? '-' : dz.toFixed(0).padStart(5)}m `
      + `${segment.liftId ? `lift=${segment.liftId.slice(0, 8)} ` : ''}${segment.method}${evidence}`);
  }
}
