import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, mkdtemp, rm, mkdir} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {RIDE_ANALYSIS_VERSION} from '../dist/ride-activity-analysis.mjs';

// MY RIDE (Stitch screens 1/2/10/3) in real Chrome: import -> preview -> save -> details, RIDE ON hook, restart
// persistence, duplicates, untimed GPX, back navigation. SCREENSHOT_DIR=<dir> also saves mobile screenshots.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const fixtures = path.resolve('scripts/fixtures/ride-import');
const shots = process.env.SCREENSHOT_DIR ? path.resolve(process.env.SCREENSHOT_DIR) : null;
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.geojson': 'application/geo+json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png'};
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
const launch = () => chromium.launchPersistentContext(profile, {executablePath, headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], viewport: {width: 390, height: 844}, deviceScaleFactor: 2, hasTouch: true});
const errors = [];

async function openPage(browser) {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error' && /ride|MY RIDE|mr-/i.test(message.text())) errors.push(message.text()); });
  await page.goto(`http://127.0.0.1:${port}/`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => window.PowderlineMyRide && document.getElementById('myRideScreen'));
  // Logged-out mobile web shows the login gate over everything; emulate the signed-in screen for MY RIDE only.
  await page.addStyleTag({content: '#mobileAuthContainer { display: none !important; }'});
  await page.waitForFunction(() => document.body.dataset.mobileView === 'home');
  // finish the intro like a user taps "건너뛰기" (until then the app's back only skips the intro)
  await page.evaluate(() => document.getElementById('mobileIntroSkipBtn')?.click());
  await page.waitForTimeout(500); // let the app finish its start-up screen switches
  return page;
}
const screen = page => page.locator('#myRideScreen');
const shot = async (page, name) => { if (shots) await page.screenshot({path: path.join(shots, `${name}.png`)}); };
async function importFile(page, name, title) {
  await screen(page).locator('[data-action="open-import"]').first().click();
  await screen(page).locator('[data-input="file"]').setInputFiles(path.isAbsolute(name) ? name : path.join(fixtures, name));
  await page.waitForFunction(() => document.querySelector('#myRideScreen [data-action="save-import"]:not([disabled])') || document.querySelector('#myRideScreen .mr-alert[role="alert"]'));
  if (title) await screen(page).locator('[data-input="title"]').fill(title);
  if (name === 'kiroro-day-sample.gpx') await shot(page, '3-import-preview');
  assert.equal(await screen(page).locator('.mr-header button, [aria-label="뒤로 가기"]').count(), 0, 'import: no own back button');
  await screen(page).locator('[data-action="save-import"]').click();
  await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'detail');
  // POWDERLINE's own back (browser / phone back -> app.js history guard -> MY RIDE): details -> list
  await screen(page).locator('#mrTitle').click(); // a real gesture arms the app's back guard
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'list');
}

let browser;
try {
  if (shots) await mkdir(shots, {recursive: true});
  browser = await launch();
  let page = await openPage(browser);
  assert.equal(await page.locator('#myRideOpenBtn').count(), 0, 'temporary map button removed');
  assert.equal(await page.locator('#mobileAccountScreen [data-mr-entry]').count(), 1, 'entry card in the account screen');
  assert.equal(await page.locator('.auth-panel [data-mr-entry]').count(), 1, 'entry card in the PC account panel');
  await page.evaluate(() => window.PowderlineMyRide.open());
  await screen(page).locator('.mr-empty').waitFor();
  await shot(page, '2-list-empty');

  await importFile(page, 'ride-sample.fit');
  await importFile(page, 'ride-sample.tcx');
  await importFile(page, 'ride-sample.gpx');
  await importFile(page, 'untimed-sample.gpx');
  await importFile(page, 'kiroro-day-sample.gpx', '키로로 화면 검수');
  assert.equal(await screen(page).locator('.mr-ride-card').count(), 5);
  // screen review: no season / resort chips, no select button, no icons beside the list title
  assert.equal(await screen(page).locator('[data-action="season"], [data-action="resort"]').count(), 0);
  assert.equal(await screen(page).getByText('선택', {exact: true}).count(), 0);
  assert.equal(await screen(page).locator('.mr-header button').count(), 0);
  await screen(page).locator('[data-input="query"]').fill('25/26');
  await page.waitForFunction(() => document.querySelectorAll('#myRideScreen .mr-ride-card').length === 4); // 4 timed samples are Jan-Feb 2026; the untimed one is dated by its import day
  assert.ok((await screen(page).locator('.mr-scope').innerText()).includes('검색 결과 4건'));
  await screen(page).locator('[data-action="sort"]').click();
  await screen(page).locator('[data-action="all"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#myRideScreen .mr-ride-card').length === 5);
  assert.ok((await screen(page).locator('[data-action="sort"]').innerText()).includes('최신순'), 'all = newest first');
  // year dropdown sits before 전체 and lists only years with records (no per-year buttons)
  assert.equal(await screen(page).locator('.mr-filter > .mr-year + [data-action="all"]').count(), 1, 'year dropdown before 전체');
  assert.deepEqual(await screen(page).locator('[data-input="year"] option').evaluateAll(o => o.map(x => x.value)), ['all', '2026']);
  await screen(page).locator('[data-input="year"]').selectOption('2026');
  await page.waitForFunction(() => document.querySelector('#myRideScreen .mr-scope')?.textContent.includes('2026년'));
  assert.equal(await screen(page).locator('.mr-ride-card').count(), 5);
  await screen(page).locator('[data-action="all"]').click();
  await page.waitForFunction(() => document.querySelector('#myRideScreen [data-input="year"]').value === 'all');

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
  await page.waitForFunction(() => document.querySelectorAll('#myRideScreen .mr-ride-card').length === 6);
  assert.equal(await page.locator('#gpxInput').getAttribute('accept'), '.gpx,application/gpx+xml', 'course GPX import untouched');
  await shot(page, '2-list');

  // details of the Kiroro sample: hike-up / unknown legend, telemetry, heart rate, runs; later-step features disabled
  await screen(page).locator('.mr-ride-card', {hasText: '키로로 화면 검수'}).click();
  await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'detail');
  // The detail keeps only the GPS title/button; its map starts when the modal opens.
  assert.equal(await screen(page).locator('#mrFold-runs').isHidden(), true);
  assert.equal(await screen(page).locator('#mrFold-stats').isHidden(), true);
  assert.equal(await screen(page).locator('.mr-gps-summary [data-action="open-gps"]').count(), 1);
  assert.equal(await screen(page).locator('.mr-map-slot, .mr-chart-box').count(), 0, 'map and charts stay in the modal');
  assert.equal((await page.evaluate(() => window.PowderlineMyRide.mapStats())).instances, 0, 'map is activated on demand');
  for (const key of ['runs', 'stats']) await screen(page).locator(`[data-fold-key="${key}"]`).click();
  assert.equal(await screen(page).locator('#mrFold-runs').isVisible(), true);
  const detail = await screen(page).innerText();
  for (const text of ['키로로', '하이크업', '미확인', '라이딩 통계', '심박수', '개별 라이딩 구간', 'R1']) assert.ok(detail.includes(text), text);
  assert.equal(await screen(page).locator('.mr-dock').count(), 0, 'detail: no bottom sub menu (photo / memo / replay / share removed)');
  // top card: no route thumbnail, 5 key stats
  assert.equal(await screen(page).locator('.mr-hero-lite svg, .mr-hero-art').count(), 0, 'no GPS thumbnail in the top card');
  assert.deepEqual(await screen(page).locator('.mr-hero-lite .mr-key-stats span').allInnerTexts(), ['활주 거리', '최고 고도', '최고 속도', '라이딩', '하이크업']);
  await screen(page).locator('[data-action="open-gps"]').scrollIntoViewIfNeeded();
  const detailScroll = await screen(page).evaluate(el => el.scrollTop);
  await screen(page).locator('[data-action="open-gps"]').click();
  assert.equal(await screen(page).locator('.mr-gps-dialog .mr-chart-row').count(), 2);
  assert.equal(await screen(page).locator('.mr-gps-dialog .mr-chart-row').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  // the shared 3D map (main map engine) shows the whole ride in the GPS dialog
  await page.waitForFunction(() => window.PowderlineMyRide.mapStats().ready && window.PowderlineMyRide.mapStats().slot === 'ride', null, {timeout: 60000});
  assert.equal(await screen(page).locator('[data-map-slot="ride"] .mr-map3d canvas.mapboxgl-canvas').count(), 1);
  const rideMap = await page.evaluate(() => window.PowderlineMyRide.mapStats());
  assert.equal(rideMap.creations, 1);
  assert.ok(rideMap.lines > 3 && ['RUN', 'LIFT', 'ASCENT'].every(t => rideMap.types.includes(t)), JSON.stringify(rideMap));
  // synced charts: a drag on the speed chart moves both cursors to the same recorded time
  const speedBox = screen(page).locator('.mr-gps-dialog .mr-chart-box[data-chart="speed"]');
  await speedBox.scrollIntoViewIfNeeded();
  const sb = await speedBox.boundingBox();
  await shot(page, '4-gps-before-pointer');
  await page.mouse.move(sb.x + sb.width * 0.2, sb.y + sb.height / 2);
  await page.mouse.down(); await page.mouse.move(sb.x + sb.width * 0.3, sb.y + sb.height / 2); await page.mouse.up();
  const cursors = await screen(page).locator('.mr-chart-box .mr-cursor').evaluateAll(c => c.map(x => [x.hidden, x.style.left]));
  assert.equal(cursors.length, 2); assert.ok(!cursors[0][0] && cursors[0][1] === cursors[1][1], JSON.stringify(cursors));
  await page.touchscreen.tap(sb.x + sb.width * 0.7, sb.y + sb.height / 2);
  const touchCursors = await screen(page).locator('.mr-chart-box .mr-cursor').evaluateAll(c => c.map(x => x.style.left));
  assert.equal(touchCursors[0], touchCursors[1], 'mobile touch keeps both chart cursors synced');
  assert.match(await screen(page).locator('[data-readout]').innerText(), /\d\d:\d\d:\d\d|GPS 미기록 구간/);
  await shot(page, '4-detail-charts');
  assert.equal(await screen(page).locator('.mr-dialog [data-action^="close"]').count(), 0, 'no close button: back only');
  await page.evaluate(() => history.back()); // POWDERLINE back closes only the modal
  await page.waitForFunction(() => !document.querySelector('#myRideScreen .mr-gps-dialog'));
  assert.equal(await page.evaluate(() => document.getElementById('myRideScreen').dataset.view), 'detail', 'back closed only the GPS modal');
  assert.equal(await screen(page).evaluate(el => el.scrollTop), detailScroll, 'closing GPS preserves detail scroll');
  assert.equal((await page.evaluate(() => window.PowderlineMyRide.mapStats())).instances, 1, 'map remains reusable while parked');
  // run modal: same map object, only that run, app back closes it
  await screen(page).locator('.mr-run-item').first().scrollIntoViewIfNeeded();
  await screen(page).locator('.mr-run-item').first().click();
  await page.waitForFunction(() => window.PowderlineMyRide.mapStats().slot === 'run' && !window.PowderlineMyRide.mapStats().key.endsWith(':all'));
  const runMap = await page.evaluate(() => window.PowderlineMyRide.mapStats());
  assert.equal(runMap.creations, 1, 'no new map for the modal');
  assert.deepEqual(runMap.types, ['RUN'], 'only this run');
  for (const text of ['거리', '소요 시간', '최고 속도', '평균 속도', '하강 고도']) assert.ok((await screen(page).locator('.mr-dialog').innerText()).includes(text), text);
  // the modal has its own elevation / speed charts of this run only, synced with the same map
  assert.equal(await screen(page).locator('.mr-dialog .mr-chart-box').count(), 2);
  assert.equal(await screen(page).locator('.mr-run-dialog .mr-gps-area .mr-chart-row').count(), 2);
  assert.equal(await screen(page).locator('.mr-dialog .mr-chart-row').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  const runBox = await screen(page).locator('.mr-dialog .mr-chart-box[data-chart="elevation"]').boundingBox();
  await page.mouse.move(runBox.x + runBox.width * 0.5, runBox.y + runBox.height / 2);
  assert.match(await screen(page).locator('.mr-dialog [data-readout]').innerText(), /활강[\s\S]*실제 기록/);
  await page.waitForTimeout(1500);
  await shot(page, '5-run-modal');
  await screen(page).locator('#mrRunTitle').click(); // a real gesture arms the app's back guard
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => !document.querySelector('#myRideScreen .mr-dialog') && window.PowderlineMyRide.mapStats().slot === null);
  assert.equal((await page.evaluate(() => window.PowderlineMyRide.mapStats())).creations, 1, 'no new map after the modal');
  assert.equal(await page.evaluate(() => document.getElementById('myRideScreen').dataset.view), 'detail', 'back closed only the modal');
  assert.equal(await screen(page).locator('[aria-label="뒤로 가기"], .mr-header [data-action="back"]').count(), 0, 'no own back button: POWDERLINE back only');
  await shot(page, '4-detail');
  for (const [i, frac] of [[2, .45], [3, 1]]) {
    const scrolled = await screen(page).evaluate((el, f) => { el.scrollTop = (el.scrollHeight - el.clientHeight) * f; return [el.scrollTop, el.scrollHeight, el.clientHeight, getComputedStyle(el).overflowY, el.dataset.view]; }, frac);
    assert.ok(scrolled[0] > 0, 'detail screen scrolls ' + JSON.stringify(scrolled));
    if (shots) await page.screenshot({path: path.join(shots, `4-detail-${i}.png`)});
  }
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'list');
  // another ride reuses the same map (data + camera only)
  await screen(page).locator('.mr-ride-card', {hasText: 'Browser RIDE ON'}).click();
  await screen(page).locator('[data-action="open-gps"]').click();
  await page.waitForFunction(() => window.PowderlineMyRide.mapStats().slot === 'ride' && window.PowderlineMyRide.mapStats().key.startsWith('browser-ride-on'));
  assert.equal((await page.evaluate(() => window.PowderlineMyRide.mapStats())).creations, 1, 'one map for every ride');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#myRideScreen .mr-dialog'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'list');

  await screen(page).locator('.mr-ride-card', {hasText: '시각 정보 없음'}).click();
  await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'detail');
  assert.ok((await screen(page).innerText()).includes('전체 경로 표시만 지원'));
  assert.equal(await screen(page).locator('.mr-stat-4').count(), 0, 'no telemetry for untimed GPX');
  await screen(page).locator('[data-action="open-gps"]').click();
  await page.waitForFunction(() => window.PowderlineMyRide.mapStats().slot === 'ride');
  assert.equal(await screen(page).locator('.mr-gps-dialog .mr-chart-box').count(), 0, 'untimed GPS opens route without invented charts');
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => !document.querySelector('#myRideScreen .mr-gps-dialog'));
  await shot(page, '4-detail-untimed');
  // the app's own back (browser / phone back -> history popstate guard -> app.js hook): details -> list -> closed
  await screen(page).locator('.mr-hero-lite').click(); // a real gesture arms the app's back guard
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'list');
  await screen(page).locator('.mr-stats-compact').click();
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => !window.PowderlineMyRide.isOpen());
  assert.equal((await page.evaluate(() => window.PowderlineMyRide.mapStats())).instances, 0, 'closing MY RIDE frees the map');
  await browser.close();

  // restart: everything persisted in IndexedDB and analysed once
  browser = await launch();
  page = await openPage(browser);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-mr-count]')].some(n => n.textContent === '6개'));
  await page.evaluate(() => window.PowderlineMyRide.open());
  await page.waitForFunction(() => document.querySelectorAll('#myRideScreen .mr-ride-card').length === 6);
  const versions = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('powderline.rideActivity'); // current version (v2 since the edit store)
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const read = request.result.transaction('activities', 'readonly').objectStore('activities').getAll();
      read.onsuccess = () => { request.result.close(); resolve(read.result.map(a => a.summary?.analysisVersion)); };
    };
  }));
  assert.deepEqual(versions, Array(6).fill(RIDE_ANALYSIS_VERSION));
  const realFiles = (process.env.REAL_RIDE_FILES || '').split(';').filter(Boolean);
  for (const [index, file] of realFiles.entries()) {
    await importFile(page, file, `실제 GPS 검증 ${index + 1}`);
    await screen(page).locator('.mr-ride-card', {hasText: `실제 GPS 검증 ${index + 1}`}).click();
    await screen(page).locator('[data-action="open-gps"]').click();
    await page.waitForFunction(() => window.PowderlineMyRide.mapStats().ready && window.PowderlineMyRide.mapStats().slot === 'ride');
    assert.equal(await screen(page).locator('.mr-gps-dialog .mr-chart-box').count(), 2);
    assert.ok((await page.evaluate(() => window.PowderlineMyRide.mapStats())).lines > 0);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#myRideScreen .mr-dialog'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.getElementById('myRideScreen').dataset.view === 'list');
  }
  await screen(page).locator('[data-input="query"]').fill('키로로');
  await page.waitForFunction(() => document.querySelectorAll('#myRideScreen .mr-ride-card').length === 1);
  await screen(page).locator('[data-action="open-import"]').first().click();
  await screen(page).locator('[data-input="file"]').setInputFiles(path.join(fixtures, 'ride-sample.fit'));
  await page.waitForFunction(() => document.getElementById('myRideScreen').innerText.includes('이미 가져온 파일'));
  assert.equal(await screen(page).locator('[data-action="save-import"]').isDisabled(), true);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({browser: 'Chrome headless', imported: 5, realFilesChecked: realFiles.length, rideOnSaved: true, afterRestart: 6, duplicateBlocked: true, untimedRouteOnly: true, screenshots: shots}));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  const tempRoot = path.resolve(os.tmpdir()) + path.sep;
  if (path.resolve(profile).startsWith(tempRoot) && path.basename(profile).startsWith('powderline-ride-browser-')) {
    await rm(profile, {recursive: true, force: true});
  }
}
