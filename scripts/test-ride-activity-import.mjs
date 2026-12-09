import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {DOMParser} from '@xmldom/xmldom';
import {indexedDB} from 'fake-indexeddb';
import {FitBaseType, FitEncoder} from 'fit-file-parser/encoder';
import {convertRideFile, importRideFile, parseFit, RideImportError} from '../dist/ride-activity-import.mjs';
import {getRideActivity, listRideActivities} from '../dist/ride-activity-store.mjs';

const fixture = async name => new File([await readFile(`scripts/fixtures/ride-import/${name}`)], name);
const options = {DOMParserCtor: DOMParser, indexedDB};

test('FIT, TCX and GPX files preserve source measurements and boundaries', async () => {
  const fit = await convertRideFile(await fixture('ride-sample.fit'), options);
  const tcx = await convertRideFile(await fixture('ride-sample.tcx'), options);
  const gpx = await convertRideFile(await fixture('ride-sample.gpx'), options);
  for (const activity of [fit, tcx, gpx]) {
    assert.equal(activity.schemaVersion, 1);
    assert.equal(activity.tracks[0].points.length, 4);
    assert.equal(activity.tracks[0].points[0].heartRateBpm, 118);
    assert.equal(activity.tracks[0].points[0].speedMps, 2.5);
    assert.equal(activity.tracks[0].points[0].time, '2026-01-10T00:00:00.000Z');
    assert.equal(activity.tracks[0].points[1].speedMps, activity.source.format === 'FIT' ? 2.5 : null);
  }
  assert.ok(Math.abs(fit.tracks[0].points[0].lat - 43.1) < 0.000001);
  assert.ok(Math.abs(fit.tracks[0].points[0].elevationM - 850.6) < 0.001); // FIT altitude quantizes to 0.2 m
  assert.equal(fit.tracks[0].points[1].distanceM, 130);
  assert.equal(fit.tracks[0].breaks[0].kind, 'TIMER_STOP');
  assert.equal(tcx.tracks[0].points[0].elevationM, 850.5);
  assert.equal(tcx.tracks[0].points[0].distanceM, 0);
  assert.equal(tcx.tracks[0].breaks[0].kind, 'LAP');
  assert.equal(gpx.tracks[0].points[0].elevationM, 850.5);
  assert.equal(gpx.tracks[0].breaks[0].kind, 'TRACK_SEGMENT');
  assert.equal(gpx.tracks[0].points[2].sourceSegmentIndex, 1);
});

test('untimed GPX is stored as route-only and survives a database reopen', async () => {
  const file = await fixture('untimed-sample.gpx');
  const result = await importRideFile(file, options);
  assert.equal(result.status, 'saved');
  assert.equal(result.activity.analysisState, 'MISSING_TIME');
  assert.equal(result.activity.tracks[0].points[0].time, null);
  assert.ok(result.storedBytes > 0 && result.sourceBytes > 0 && result.durationMs >= 0);
  const reopened = await getRideActivity(result.activity.id, indexedDB);
  assert.equal(reopened.analysisState, 'MISSING_TIME');
  assert.equal(reopened.tracks[0].points.length, 2);
});

test('same file is not imported twice', async () => {
  const file = await fixture('ride-sample.tcx');
  const first = await importRideFile(file, options);
  const second = await importRideFile(file, options);
  assert.equal(first.status, 'saved');
  assert.equal(second.status, 'duplicate');
  assert.equal(first.activity.id, second.activity.id);
  assert.equal((await listRideActivities(indexedDB)).filter(item => item.source.fingerprint === first.activity.source.fingerprint).length, 1);
});

test('invalid and damaged files are rejected before storage', async () => {
  const badFit = await readFile('scripts/fixtures/ride-import/ride-sample.fit');
  badFit[badFit.length - 1] ^= 0xff;
  await assert.rejects(importRideFile(new File([badFit], 'broken.fit'), options), error => error.code === 'INVALID_FIT');
  await assert.rejects(importRideFile(new File(['<gpx><trk>'], 'broken.gpx'), options), error => error.code === 'INVALID_XML');
  await assert.rejects(importRideFile(new File(['hello'], 'wrong.txt'), options), error => error.code === 'UNSUPPORTED_FORMAT');
  await assert.rejects(importRideFile(new File(['<gpx><rte><rtept lat="43" lon="142"/></rte></gpx>'], 'route.gpx'), options), error => error.code === 'NO_TRACK' && /planned route/.test(error.message));
  await assert.rejects(importRideFile(new File(['<gpx><trk><trkseg><trkpt lon="142"/></trkseg></trk></gpx>'], 'missing.gpx'), options), error => error.code === 'INVALID_POINT');
});

test('Garmin SDK Activity.fit sample decodes as an actual FIT file', async t => {
  let bytes;
  try { bytes = await readFile('scripts/fixtures/ride-import/Activity.fit'); }
  catch { t.skip('Garmin SDK sample not available locally'); return; }
  const parsed = await parseFit(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  assert.equal(parsed.tracks[0].points.length, 3601);
  assert.equal(parsed.tracks[0].points[0].heartRateBpm, 126);
  assert.equal(parsed.tracks[0].points[0].speedMps, 1);
});

test('standard files require no manufacturer or vendor extension fields', async () => {
  const encoder = new FitEncoder();
  const field = (number, size, baseType, value) => ({number, size, baseType, value});
  for (const [index, second] of [0, 10].entries()) {
    encoder.writeMessage(20, [
      field(253, 4, FitBaseType.Uint32, FitEncoder.toFitTimestamp(new Date(`2026-01-10T00:00:${String(second).padStart(2, '0')}Z`))),
      field(0, 4, FitBaseType.Sint32, Math.round((43.1 + index * 0.001) * 2 ** 31 / 180)),
      field(1, 4, FitBaseType.Sint32, Math.round(142.4 * 2 ** 31 / 180))
    ]);
  }
  const fit = await convertRideFile(new File([encoder.close()], 'generic.fit'), options);
  assert.equal(fit.tracks[0].points.length, 2);
  assert.equal(fit.tracks[0].points[0].elevationM, null);
  assert.equal(fit.tracks[0].points[0].heartRateBpm, null);
  assert.equal(fit.tracks[0].points[0].speedMps, null);

  const tcx = await convertRideFile(new File([`<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Other"><Lap StartTime="2026-01-10T00:00:00Z"><Track><Trackpoint><Time>2026-01-10T00:00:00Z</Time><Position><LatitudeDegrees>43.1</LatitudeDegrees><LongitudeDegrees>142.4</LongitudeDegrees></Position></Trackpoint><Trackpoint><Time>2026-01-10T00:00:10Z</Time><Position><LatitudeDegrees>43.2</LatitudeDegrees><LongitudeDegrees>142.5</LongitudeDegrees></Position></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>`], 'generic.tcx'), options);
  assert.equal(tcx.tracks[0].points[0].elevationM, null);
  assert.equal(tcx.tracks[0].points[0].speedMps, null);
  assert.equal(tcx.tracks[0].points[0].heartRateBpm, null);

  const gpx = await convertRideFile(new File([`<?xml version="1.0"?><gpx version="1.1" creator="independent-exporter" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="43.1" lon="142.4"><time>2026-01-10T00:00:00Z</time></trkpt><trkpt lat="43.2" lon="142.5"><time>2026-01-10T00:00:10Z</time></trkpt></trkseg></trk></gpx>`], 'generic.gpx'), options);
  assert.equal(gpx.tracks[0].points[0].elevationM, null);
  assert.equal(gpx.tracks[0].points[0].speedMps, null);
  assert.equal(gpx.tracks[0].points[0].heartRateBpm, null);
});

test('GPX heart-rate extensions with different vendor-neutral names are optional', async () => {
  const xml = `<?xml version="1.0"?><gpx version="1.1" creator="external" xmlns="http://www.topografix.com/GPX/1/1" xmlns:x="urn:external"><trk><trkseg><trkpt lat="43.1" lon="142.4"><time>2026-01-10T00:00:00Z</time><extensions><x:heartrate>123</x:heartrate><x:Speed>3.2</x:Speed></extensions></trkpt><trkpt lat="43.2" lon="142.5"><time>2026-01-10T00:00:10Z</time></trkpt></trkseg></trk></gpx>`;
  const activity = await convertRideFile(new File([xml], 'extended.gpx'), options);
  assert.equal(activity.tracks[0].points[0].heartRateBpm, 123);
  assert.equal(activity.tracks[0].points[0].speedMps, 3.2);
  assert.equal(activity.tracks[0].points[1].heartRateBpm, null);
});
