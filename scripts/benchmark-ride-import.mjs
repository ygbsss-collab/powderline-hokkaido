import {readFile} from 'node:fs/promises';
import {DOMParser} from '@xmldom/xmldom';
import {indexedDB} from 'fake-indexeddb';
import {importRideFile} from '../dist/ride-activity-import.mjs';

const names = ['ride-sample.fit', 'ride-sample.tcx', 'ride-sample.gpx', 'untimed-sample.gpx'];
try { await readFile('scripts/fixtures/ride-import/Activity.fit'); names.push('Activity.fit'); } catch {}
const results = [];
for (const name of names) {
  const file = new File([await readFile(`scripts/fixtures/ride-import/${name}`)], name);
  const result = await importRideFile(file, {DOMParserCtor: DOMParser, indexedDB});
  results.push({file: name, format: result.activity.source.format, points: result.activity.tracks.reduce((sum, track) => sum + track.points.length, 0),
    sourceBytes: result.sourceBytes, storedBytes: result.storedBytes, durationMs: Math.round(result.durationMs * 10) / 10});
}
console.log(JSON.stringify(results));
