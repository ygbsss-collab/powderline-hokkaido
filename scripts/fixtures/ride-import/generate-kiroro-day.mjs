// Synthetic (NOT recorded) Kiroro ski day for MY RIDE screen review: follows the real Kiroro Gondola / Center Express
// lines from dist/data/ski/kiroro.geojson so lift matching works, plus runs, a hike-up, stops, a lunch pause
// (second <trkseg>) and heart rate. Deterministic: node scripts/fixtures/ride-import/generate-kiroro-day.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const geo = JSON.parse(readFileSync(path.resolve(here, '../../../dist/data/ski/kiroro.geojson'), 'utf8'));
const line = name => geo.features.find(f => f.properties.powderlineType === 'lift' && String(f.properties.name).includes(name)).geometry.coordinates;
const R = Math.PI / 180;
const dist = (a, b) => { const dl = (b[1] - a[1]) * R, dn = (b[0] - a[0]) * R; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin(dn / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(h)); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Resample a polyline to points every `step` metres; returns [lng, lat, z].
function along(coords, step) {
  const out = [coords[0]];
  let carry = 0;
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1], b = coords[i], d = dist(a, b);
    let t = step - carry;
    while (t <= d) { const k = t / d; out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); t += step; }
    carry = d - (t - step);
  }
  out.push(coords.at(-1));
  return out;
}
// Descent beside the lift: bulges away from it in the middle, meets it at both stations (no position jumps).
const offset = (coords, dLng, dLat) => coords.map(([x, y, z], i) => { const k = Math.sin(Math.PI * i / (coords.length - 1)); return [x + dLng * k, y + dLat * k, z]; });

const DT = 5; // seconds between fixes
let t = Date.parse('2026-02-14T00:10:00Z'); // 09:10 JST
const segs = [[]];
const push = (lng, lat, z, hr) => { segs.at(-1).push({lng, lat, z, t, hr: Math.round(hr)}); t += DT * 1000; };

function lift(coords, speed) {
  let zMax = -Infinity;
  for (const [x, y, z] of along(coords, speed * DT)) { zMax = Math.max(zMax, z); push(x, y, zMax, 92 + rnd() * 8); }
}
function run(coords, speed) {
  let zMin = Infinity;
  along([...coords].reverse(), speed * DT).forEach(([x, y, z], i) => {
    zMin = Math.min(zMin, z - rnd() * 1.5);
    push(x + (rnd() - .5) * 0.00004, y + (rnd() - .5) * 0.00003, zMin, 138 + 30 * Math.sin(i / 6) + rnd() * 6);
  });
}
function stop(seconds, at) { for (let s = 0; s < seconds; s += DT) push(at[0] + (rnd() - .5) * 0.000005, at[1], at[2], 96 + rnd() * 6); }
function hike(from, dLng, dLat, rise, seconds) {
  const n = seconds / DT;
  for (let i = 0; i <= n; i++) push(from[0] + dLng * i / n, from[1] + dLat * i / n, from[2] + rise * i / n, 150 + rnd() * 10);
}

const gondola = line('Kiroro Gondola'), center = line('Center Express');
const runLine = offset(gondola, 0.0009, -0.0011); // descent roughly parallel to the gondola
const centerRun = offset(center, 0.0004, -0.0009);
stop(180, gondola[0]);
for (let lap = 0; lap < 3; lap++) {
  lift(gondola, 5.5);
  stop(60, gondola.at(-1));
  if (lap === 1) { hike(gondola.at(-1), 0.0024, 0.0008, 45, 240); stop(90, [gondola.at(-1)[0] + 0.0024, gondola.at(-1)[1] + 0.0008, gondola.at(-1)[2] + 45]); hike([gondola.at(-1)[0] + 0.0024, gondola.at(-1)[1] + 0.0008, gondola.at(-1)[2] + 45], -0.0024, -0.0008, -45, 40); }
  run(runLine, 11 + lap * 1.5);
  stop(120, gondola[0]);
}
// lunch: recording paused for 50 minutes -> second track segment
t += 50 * 60 * 1000;
segs.push([]);
for (let lap = 0; lap < 2; lap++) { lift(center, 4.5); stop(45, center.at(-1)); run(centerRun, 10 + lap * 2); stop(90, center[0]); }

const fix = p => `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}"><ele>${p.z.toFixed(1)}</ele><time>${new Date(p.t).toISOString()}</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${p.hr}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>`;
const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="POWDERLINE synthetic fixture" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
<metadata><name>키로로 테스트 라이딩 (합성 샘플)</name></metadata>
<trk><name>키로로 테스트 라이딩 (합성 샘플)</name>
${segs.map(s => `<trkseg>\n${s.map(fix).join('\n')}\n</trkseg>`).join('\n')}
</trk>
</gpx>
`;
writeFileSync(path.resolve(here, 'kiroro-day-sample.gpx'), gpx);
console.log(JSON.stringify({points: segs.flat().length, segments: segs.length, bytes: gpx.length}));
