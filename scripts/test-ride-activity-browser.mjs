import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml'};
const server = createServer(async (request, response) => {
  const requested = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const filePath = path.resolve(root, `.${requested === '/' ? '/index.html' : requested}`);
  if (!filePath.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  try {
    const bytes = await readFile(filePath);
    response.setHeader('Content-Type', mime[path.extname(filePath)] || 'application/octet-stream');
    response.writeHead(200).end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const profile = await mkdtemp(path.join(os.tmpdir(), 'powderline-ride-browser-'));
const executablePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const launch = () => chromium.launchPersistentContext(profile, {executablePath, headless: true, args: ['--no-sandbox']});
let browser;
try {
  browser = await launch();
  let page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, {waitUntil: 'domcontentloaded'});
  const input = page.locator('#myRideImportFile');
  await input.waitFor({state: 'attached'});
  await page.locator('#myRideOpenBtn').click();
  const fixtures = ['ride-sample.fit', 'ride-sample.tcx', 'ride-sample.gpx', 'untimed-sample.gpx'];
  for (const name of fixtures) {
    await input.setInputFiles(path.resolve('scripts/fixtures/ride-import', name));
    await page.waitForFunction(() => document.getElementById('myRideImportStatus').textContent.includes('저장 완료'));
  }
  const rideOn = await page.evaluate(async () => window.PowderlineRideActivity.saveRideOnRecording({
    id: 'browser-ride-on', ownerId: 'browser-local-user', region: 'furano', startedAt: '2026-12-03T01:00:00Z',
    points: [
      {lat: 43.1, lng: 142.4, time: '2026-12-03T01:00:00Z', elevation: 850, accuracy: 5, speed: 0, sourceSegmentIndex: 0},
      {lat: 43.2, lng: 142.5, time: '2026-12-03T01:00:20Z', elevation: 840, accuracy: 5, speed: 8, sourceSegmentIndex: 0}
    ]
  }, {name: 'Browser RIDE ON'}));
  assert.equal(rideOn.status, 'saved');
  assert.equal((await page.evaluate(() => window.PowderlineRideActivity.saveRideOnRecording({
    id: 'browser-ride-on', points: [{lat: 43.1, lng: 142.4, time: '2026-12-03T01:00:00Z'}]
  }, {name: 'Duplicate'}))).status, 'duplicate');
  assert.equal(await page.locator('#myRideImportList details').count(), 4);
  assert.equal(await page.locator('#gpxInput').getAttribute('accept'), '.gpx,application/gpx+xml');
  await browser.close();
  browser = await launch();
  page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => document.querySelectorAll('#myRideImportList details').length === 5);
  const names = await page.locator('#myRideImportList summary').allTextContents();
  assert.equal(names.length, 5);
  assert.ok(names.some(name => name.includes('Browser RIDE ON')));
  const analysisStates = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('powderline.rideActivity', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction('activities', 'readonly').objectStore('activities').getAll();
      read.onsuccess = () => { db.close(); resolve(read.result.map(activity => activity.summary?.analysisVersion)); };
      read.onerror = () => { db.close(); reject(read.error); };
    };
  }));
  assert.deepEqual(analysisStates, [1, 1, 1, 1, 1]);
  assert.equal((await page.evaluate(() => window.PowderlineRideActivity.saveRideOnRecording({
    id: 'browser-ride-on', points: [{lat: 43.1, lng: 142.4, time: '2026-12-03T01:00:00Z'}]
  }, {name: 'Duplicate after restart'}))).status, 'duplicate');
  assert.ok(await page.locator('#myRideImportList').getByText('시각 정보 없음', {exact: false}).count() >= 1);
  await page.locator('#myRideImportFile').setInputFiles(path.resolve('scripts/fixtures/ride-import/ride-sample.fit'));
  await page.waitForFunction(() => document.getElementById('myRideImportStatus').textContent.includes('이미 가져온 파일'));
  assert.equal(await page.locator('#myRideImportList details').count(), 5);
  console.log(JSON.stringify({browser: 'Chrome headless', imported: 4, rideOnSaved: true, afterRestart: names.length, duplicateBlocked: true, routeOnlyPreview: true}));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  const tempRoot = path.resolve(os.tmpdir()) + path.sep;
  if (path.resolve(profile).startsWith(tempRoot) && path.basename(profile).startsWith('powderline-ride-browser-')) {
    await rm(profile, {recursive: true, force: true});
  }
}
