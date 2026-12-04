// Runs the ride analyzer on real activity files and prints per-segment evidence and the day summary.
// Usage: node scripts/validate-ride-analysis.mjs [--module path/to/ride-activity-analysis.mjs] [--brief] file.gpx|tcx|fit ...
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
let resampleS = 0; // keep one point per N seconds to check that the result does not depend on the recording interval
for (let index = 0; index < args.length; index++) {
  if (args[index] === '--module') modulePath = pathToFileURL(resolve(args[++index])).href;
  else if (args[index] === '--brief') brief = true;
  else if (args[index] === '--resample') resampleS = Number(args[++index]);
  else files.push(args[index]);
}
const {analyzeRideActivity, loadLiftReference} = await import(modulePath);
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
  const reference = await loadLiftReference(activity, fetchFn);
  const {segments, summary} = analyzeRideActivity(activity, reference);
  const pointCount = activity.tracks.reduce((sum, track) => sum + track.points.length, 0);
  console.log(`\n=== ${basename(file)}${resampleS ? ` @${resampleS}s` : ''} (${activity.source.format}, ${pointCount} points, lifts: ${summary.liftReferenceStatus}, v${summary.analysisVersion})`);
  console.log(`runs ${summary.rideCount}  lifts ${summary.liftCount}  run ${mins(summary.runDurationMs)}m  lift ${mins(summary.liftDurationMs)}m  `
    + `ascent ${mins(summary.ascentDurationMs)}m  stop ${mins(summary.stopDurationMs)}m  unknown ${mins(summary.unknownDurationMs)}m  `
    + `pause ${mins(summary.pauseDurationMs)}m  gap ${mins(summary.gpsGapDurationMs)}m  total ${mins(summary.totalElapsedMs)}m  segments ${segments.length}`);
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
