import {convertRideFile, RideImportError} from '../dist/ride-activity-import.mjs';
import {listRideActivities, getRideActivity, getRideActivityByFingerprint, fingerprintFile, saveRideActivity, deleteRideActivity,
  upsertGarminActivity, RIDE_ACTIVITY_SCHEMA_VERSION,
  listRideActivityEdits, saveRideActivityEdit, canEditRideActivity, RIDE_EDIT_LIMITS, getOwnedRideActivity,
  listUnownedGarminActivities, claimRideActivities, deleteOwnerRideActivities, countOwnerRideActivities,
  closeRideActivityOwner} from '../dist/ride-activity-store.mjs';
import {compressRidePhoto} from './ride-activity-photo.mjs';
import {preloadShareCardAssets, renderShareCard, shareCardBlob} from './ride-activity-share-card.mjs';
import {saveRideOnRecording} from '../dist/ride-on-activity.mjs';
import {GPS_LIFT_METHOD, loadLiftReference, RIDE_ANALYSIS_VERSION} from '../dist/ride-activity-analysis.mjs'; // loadLiftReference: lift lines drawn on the map
import {cancelAnalysisJob, runAnalysisInWorker} from './ride-analysis-runner.mjs';
import * as V from '../dist/ride-activity-view.mjs';
import * as RideMap from './ride-activity-map.mjs';
import {garminState, onGarminChange, connectGarmin, disconnectGarmin, refreshGarminConnection, consumeGarminReturn,
  setGarminImporter, GARMIN_STATUS, closeGarminAccount, syncGarminNow} from './ride-garmin.mjs';
import {rideActivityToGpx, rideGpxFileName} from './ride-activity-gpx.mjs';

// ---- ①~④ pipeline (unchanged behaviour) ----
// Analyse again for a new analysis version, when lift data was unavailable (a failed request), or when a record that
// matched no map region now matches one (the server region list arrived or a region was added after the record was
// analysed). A region with no lift data at all (no_lift_data) and a ride with no runs are finished analyses.
const needsAnalysis = activity => Boolean(activity) && activity.analysisState !== 'NO_GPS' // no route: Garmin statistics only
  && !(activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION && activity.summary.liftReferenceStatus !== 'unavailable'
    && !(activity.summary.liftReferenceStatus === 'outside_known_regions' && V.resortOf(activity))
    && !activity.segments.some(segment => segment.type === 'LIFT' && !segment.liftId && segment.method !== GPS_LIFT_METHOD)); // lift id not stored yet: fill it once (a GPS-estimated lift has none)

// ---- background run analysis (RIDE ON / PARTY RIDE saves and imported FIT / TCX / GPX alike) ----
// The raw GPS is saved first; analysis runs afterwards from the stored record, one activity at a time, when the app is
// idle, in the Web Worker (ride-analysis-runner.mjs: stage time limits, one worker at a time). The worker also writes
// the result, only after the runner approved it (in time, not cancelled); the screen thread never rewrites the record. Attempts are kept in localStorage per activity and analysis version: a start without an end (app closed, PWA
// put to sleep) is resumed on the next launch, up to MAX_AUTO_ATTEMPTS; an exception is a failure that is not retried
// automatically (MY RIDE offers 다시 시도). Each activity is queued automatically at most once per app session, so a
// screen render never starts it again. A finished analysis whose lift data could not be loaded (request failed or timed
// out: unavailable) keeps its GPS-only results; the lift data is tried again on later launches, at most MAX_AUTO_ATTEMPTS
// times in all (liftTries).
// Per account since account separation: powderline.myRideAnalysis.v1.<uid> (the older device-wide key is dropped once:
// it only held retry counters). Nothing is read or written without a signed-in account.
const ANALYSIS_RUNS_KEY = 'powderline.myRideAnalysis.v1';
const MAX_AUTO_ATTEMPTS = 3;
const closedOwners = new Set(); // accounts deleted on this device: nothing of theirs is written again
const analysisRunsKey = () => { const uid = currentUserId(); return uid && !closedOwners.has(uid) ? `${ANALYSIS_RUNS_KEY}.${uid}` : null; };
function analysisRuns() {
  const key = analysisRunsKey();
  if (!key) return {};
  try { const runs = JSON.parse(localStorage.getItem(key) || '{}'); return runs && typeof runs === 'object' ? runs : {}; }
  catch { return {}; }
}
function setAnalysisRun(id, run) {
  const key = analysisRunsKey();
  if (!key) return;
  try {
    const runs = analysisRuns();
    if (run) runs[id] = run; else delete runs[id];
    localStorage.setItem(key, JSON.stringify(runs));
  } catch { /* storage unavailable: the session guards below still apply */ }
}
const analysisRun = id => { const run = analysisRuns()[id]; return run?.v === RIDE_ANALYSIS_VERSION ? run : null; };
const analysisFailedNow = new Set(); // this session's failures, also when localStorage is unavailable
const analysisGaveUp = id => { const run = analysisRun(id); return analysisFailedNow.has(id) || Boolean(run && (run.failed || run.n >= MAX_AUTO_ATTEMPTS)); };
const liftRetriesUsedUp = activity => activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION
  && activity.summary.liftReferenceStatus === 'unavailable' && (analysisRun(activity.id)?.liftTries || 0) >= MAX_AUTO_ATTEMPTS;

const analysisQueue = [];
const analysisQueued = new Set(); // waiting or running
const analysisTried = new Set(); // queued automatically this session
let analysisPumping = false;

// done | running | failed | pending. A record that already holds this version's results counts as done while a
// lift-data retry may still run for it.
function analysisStatus(activity) {
  if (!needsAnalysis(activity) || activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION) return 'done';
  if (analysisQueued.has(activity.id)) return 'running';
  if (analysisGaveUp(activity.id)) return 'failed';
  return 'pending';
}

async function analyzeLocally(id) {
  const previous = analysisRun(id);
  const attempts = (previous?.n || 0) + 1;
  const liftTries = previous?.liftTries || 0;
  setAnalysisRun(id, {v: RIDE_ANALYSIS_VERSION, n: attempts, failed: false, ...(liftTries ? {liftTries} : {})});
  try {
    const updated = await runAnalysisInWorker({id}); // {summary}, once the worker confirmed the write
    analysisFailedNow.delete(id);
    // finished; only an unavailable lift-data load is remembered, to cap its retries on later launches
    if (updated?.summary?.liftReferenceStatus === 'unavailable') setAnalysisRun(id, {v: RIDE_ANALYSIS_VERSION, n: 0, failed: false, liftTries: liftTries + 1});
    else setAnalysisRun(id, null);
    return updated;
  } catch (error) {
    if (error?.code === 'CANCELLED' || error?.code === 'NOT_FOUND') { setAnalysisRun(id, null); return null; } // deleted
    let exists = true;
    try { exists = Boolean(await getRideActivity(id)); } catch { /* IndexedDB read failed: cannot tell, keep it as a failure */ }
    if (!exists) { setAnalysisRun(id, null); return null; } // deleted meanwhile
    console.warn('RideActivity analysis failed:', error);
    analysisFailedNow.add(id);
    setAnalysisRun(id, {v: RIDE_ANALYSIS_VERSION, n: attempts, failed: true});
    return null;
  }
}

const whenIdle = () => new Promise(resolve => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => resolve(), {timeout: 2000});
  else setTimeout(resolve, 300);
});

const analysisOwner = new Map(); // queued id -> account it was queued for
function queueAnalysis(activity, {manual = false} = {}) {
  if (!activity?.id || !needsAnalysis(activity) || analysisQueued.has(activity.id)) return;
  if (!activity.ownerId || activity.ownerId !== currentUserId()) return; // only the signed-in account's own records
  if (!manual && (analysisTried.has(activity.id) || analysisGaveUp(activity.id) || liftRetriesUsedUp(activity))) return;
  analysisTried.add(activity.id);
  analysisQueued.add(activity.id);
  analysisOwner.set(activity.id, activity.ownerId);
  analysisQueue.push(activity.id);
  void pumpAnalysis();
}

async function pumpAnalysis() {
  if (analysisPumping) return;
  analysisPumping = true;
  try {
    while (analysisQueue.length) {
      const id = analysisQueue.shift();
      await whenIdle(); // the map / popup / other screens paint first
      try { if (analysisOwner.get(id) === currentUserId()) await analyzeLocally(id); } // account changed: skipped
      finally {
        analysisQueued.delete(id);
        analysisOwner.delete(id);
        state.activities = null;
        if (screen && !screen.hidden && (state.view === 'list' || state.detailId === id)) void render({focus: false});
      }
    }
  } finally { analysisPumping = false; }
}

function retryAnalysis(id) {
  analysisFailedNow.delete(id);
  setAnalysisRun(id, null);
  void getOwnedRideActivity(id, currentUserId()).then(activity => {
    queueAnalysis(activity, {manual: true});
    if (screen && !screen.hidden) void render({focus: false});
  });
}

// Drops localStorage analysis states that are no longer needed: activities no longer in IndexedDB, finished analyses and
// states of an older analysis version. Only with the full IndexedDB list in hand (a failed read deletes nothing); only
// these states are removed, never an activity. An activity waiting / running in the queue keeps its state.
function pruneAnalysisRuns(activities) {
  const key = analysisRunsKey();
  if (!key) return;
  const byId = new Map(activities.map(activity => [activity.id, activity]));
  const runs = analysisRuns();
  let changed = false;
  for (const [id, run] of Object.entries(runs)) {
    if (analysisQueued.has(id)) continue;
    const activity = byId.get(id);
    if (activity && run?.v === RIDE_ANALYSIS_VERSION && needsAnalysis(activity)) continue;
    delete runs[id];
    changed = true;
  }
  if (!changed) return;
  try { localStorage.setItem(key, JSON.stringify(runs)); } catch { /* storage unavailable */ }
}

// App start: resume what was left unfinished (saved but not analysed, interrupted, lift data retry, older records
// stuck in the previous endless analysis). Waits for the map's region list / lift data source.
let resumeTries = 0;
// Only once the account is known (signed in / offline sign-in): its own unfinished records. Run again on account change.
function resumePendingAnalyses() {
  if (!globalThis.PowderlineMapEngine) { if (++resumeTries < 10) setTimeout(resumePendingAnalyses, 3000); return; }
  const uid = currentUserId();
  if (!uid || closedOwners.has(uid)) return; // 'powderline:accountchange' starts it when an account signs in
  listRideActivities(uid).then(all => {
    if (currentUserId() !== uid) return;
    pruneAnalysisRuns(all);
    all.forEach(activity => queueAnalysis(activity));
  }).catch(error => console.warn('RideActivity analysis resume skipped:', error));
}

// 라이딩 종료 -> 저장: the raw GPS is stored and the save returns; the analysis follows in the background.
async function saveAndAnalyzeRideOn(recording, details) {
  if (!recording?.ownerId || closedOwners.has(recording.ownerId)) throw new Error('RIDE ON recording needs its account');
  const result = await saveRideOnRecording(recording, details);
  invalidate();
  if (result.activity) queueAnalysis(result.activity);
  return result;
}

// ---- MY RIDE screens (Stitch: 1 account entry, 2 list, 10 import, 3 details) ----
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const icon = (name, extra = '') => `<span class="material-symbols-outlined${extra ? ` ${extra}` : ''}" aria-hidden="true">${name}</span>`;
// i18n (dist/i18n.js): Korean mode returns the Korean text unchanged. L = fixed text / system names, LS = short label
// for narrow stat cells, F = text with values (key and values kept apart).
const I18N = () => globalThis.PowderlineI18n;
const L = text => (I18N()?.tr ? I18N().tr(text) : text);
const LS = text => (I18N()?.trIn ? I18N().trIn('short', text) : text);
const F = (ko, ...args) => (I18N()?.format ? I18N().format(ko, ...args) : ko.replace(/\{(\d)\}/g, (_, i) => args[i] ?? ''));
// Unit: 회 / 일 -> '' in English (the label already says it).
const val = (value, unit) => { const u = unit ? (I18N()?.trIn ? I18N().trIn('unit', unit) : unit) : ''; return value == null ? '<span class="mr-na">—</span>' : `${esc(value)}${u ? `<small>${esc(u)}</small>` : ''}`; };
const MAX_FILE_BYTES = 100 * 1024 * 1024;

const ALL_FILTERS = () => ({query: '', order: 'desc', year: 'all', type: 'all'});

// Garmin-provided statistics (garminStats) vs POWDERLINE's own analysis (summary): Garmin values are shown first where
// they exist; absent values stay "—", nothing is computed in their place.
const gStat = (a, field) => a.garminStats?.[field] ?? null;
const sToMs = seconds => seconds == null ? null : seconds * 1000;
function garminStatCells(a, stat, time) {
  const g = a.garminStats || {};
  const cells = [
    ['운동 시간', g.durationS != null ? time(sToMs(g.durationS)) : null, 'mr-time'],
    ['이동 시간', g.movingDurationS != null ? time(sToMs(g.movingDurationS)) : null, 'mr-time mr-accent'],
    ['거리', g.distanceM != null ? val(V.km(g.distanceM), 'km') : null, 'mr-mid mr-accent'],
    ['소모 칼로리', g.calories != null ? val(V.whole(g.calories), 'kcal') : null, 'mr-mid'],
    ['평균 심박수', g.avgHeartRateBpm != null ? val(V.whole(g.avgHeartRateBpm), 'bpm') : null, 'mr-mid'],
    ['최대 심박수', g.maxHeartRateBpm != null ? val(V.whole(g.maxHeartRateBpm), 'bpm') : null, 'mr-mid'],
    ['평균 속도', g.avgSpeedMps != null ? val(V.kmh(g.avgSpeedMps), 'km/h') : null, 'mr-mid'],
    ['최고 속도', g.maxSpeedMps != null ? val(V.kmh(g.maxSpeedMps), 'km/h') : null, 'mr-mid'],
    ['누적 상승 고도', g.ascentM != null ? val(V.whole(g.ascentM), 'm') : null, 'mr-mid'],
    ['누적 하강 고도', g.descentM != null ? val(V.whole(g.descentM), 'm') : null, 'mr-mid']];
  return cells.filter(([, value]) => value != null).map(([label, value, cls]) => stat(L(label), value, cls)).join('');
}
function garminLaps(a) {
  const laps = a.garminStats?.laps || [];
  if (!laps.length) return '';
  return `<div class="mr-runs">${laps.map((lap, i) => `<div class="mr-sub mr-pad-sm mr-row">
    <div class="mr-h2"><span class="mr-run-no">L${i + 1}</span><div><b class="mr-block">${esc(lap.durationS != null ? V.formatDuration(lap.durationS * 1000) : '—')}</b>
      <span class="mr-small">${esc([lap.distanceM != null ? `${V.km(lap.distanceM)} km` : null, lap.avgHeartRateBpm != null ? `${V.whole(lap.avgHeartRateBpm)} bpm` : null,
        lap.calories != null ? `${V.whole(lap.calories)} kcal` : null].filter(Boolean).join(' · ') || '—')}</span></div></div>
    <div class="mr-right"><b class="mr-accent mr-block">${lap.avgSpeedMps != null ? `${V.kmh(lap.avgSpeedMps)} km/h` : '—'}</b><span class="mr-small">${L('평균 속도')}</span></div></div>`).join('')}</div>`;
}
const state = {view: 'list', activities: null, detailId: null, filters: ALL_FILTERS(),
  pending: null, importing: false, returnFocus: null, sizes: new Map(), runModal: null, gpsModal: false, chart: null, runChart: null,
  folds: {runs: false, stats: false, garmin: false}, // 개별 라이딩 구간 / 라이딩 통계 / Garmin 제공 통계: folded by default
  edits: new Map(), editsUser: undefined, edit: null, // edits: visible title / memo / photo per activity; edit: the open draft
  share: null, deleteConfirm: false, deleting: false, deleteError: null, // share preview / detail deletion dialog
  gpx: null}; // GPX export sheet: {fileName, canShare, busy, error}
let screen = null;

function invalidate() { state.activities = null; if (screen && !screen.hidden) void render({focus: false}); else void refreshEntry(); }

// Garmin automatic import. Every activity type is kept; one MY RIDE record per Garmin activity
// (source.fingerprint 'garmin:<activityKey>'), whichever of summary / file arrives first:
//   importGarminSummary  summary only (no file yet, or none at all): a record with Garmin statistics, no route
//   importGarminFile     the file: adds the route (if any) and the FIT session / lap statistics to the same record
// Garmin statistics (garminStats) stay apart from POWDERLINE's analysis (summary); only received values are kept, no
// GPS point is ever made up. A record with a route goes to the usual background analysis queue.
const garminKey = item => (typeof item.activityKey === 'string' && item.activityKey ? item.activityKey : `row-${item.id}`);
const garminText = value => (typeof value === 'string' && value.trim() ? value.trim() : null);
function garminSummaryStats(item) {
  const stats = item.summaryStats && typeof item.summaryStats === 'object' ? item.summaryStats : {};
  const values = {...stats, ...(item.durationSeconds != null && stats.durationS == null ? {durationS: item.durationSeconds} : {})};
  return Object.keys(values).length ? {...values, sources: ['summary']} : null;
}
function mergeGarminStats(summary, fit) {
  if (!summary && !fit) return null;
  return {...(summary || {}), ...(fit || {}), laps: fit?.laps || [], sources: [...(summary?.sources || []), ...(fit?.sources || [])]};
}
const GARMIN_OUTCOME = {created: 'imported', updated: 'updated', unchanged: 'duplicate'};

// Late summary (the file was already imported): only completes the existing record; never creates one, so a record
// the user deleted is not brought back.
const GARMIN_FINISHED = new Set(['imported', 'duplicate', 'skipped']);
// owner = the account the Garmin sync run belongs to; it must still be the signed-in account (else nothing is written).
function garminOwner(owner) {
  const uid = currentUserId();
  if (!owner || owner !== uid || closedOwners.has(owner)) throw Object.assign(new Error('Garmin import account changed'), {name: 'AccountChangedError'});
  return owner;
}
async function importGarminSummary(item, owner = currentUserId()) {
  owner = garminOwner(owner);
  const stats = garminSummaryStats(item);
  const type = garminText(item.activityType), name = garminText(item.activityName);
  if (!stats && !type && !name) return null; // nothing received yet worth a record
  const key = garminKey(item);
  if (GARMIN_FINISHED.has(item.status) && !await getRideActivityByFingerprint(`garmin:${key}`, owner)) return null;
  const startedAt = item.startTime || null;
  const result = await upsertGarminActivity({schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION, id: crypto.randomUUID(), ownerId: owner,
    name: name || L(V.activityTypeLabel(type ? type.toUpperCase() : 'RIDE')),
    source: {format: 'GARMIN', fingerprint: `garmin:${key}`, provider: 'garmin', activityKey: key, activityType: type, activityName: name},
    startedAt, endedAt: startedAt && stats?.durationS != null ? new Date(Date.parse(startedAt) + stats.durationS * 1000).toISOString() : null,
    tracks: [], segments: [], garminStats: stats});
  if (result.status !== 'unchanged') invalidate();
  return GARMIN_OUTCOME[result.status];
}

async function importGarminFile(file, item = {}, owner = currentUserId()) {
  owner = garminOwner(owner);
  const format = (file.name.split('.').pop() || '').toUpperCase();
  if (!['FIT', 'TCX', 'GPX'].includes(format)) return {result: 'unreadable', reason: 'unsupported_format'};
  if (!file.size || file.size > MAX_FILE_BYTES) return {result: 'unreadable', reason: 'invalid_size'};
  const fileFingerprint = await fingerprintFile(format, file);
  const key = garminKey(item);
  const own = await getRideActivityByFingerprint(`garmin:${key}`, owner);
  // The same file chosen by hand earlier by this account (not via Garmin): already in its MY RIDE.
  if (!own && await getRideActivityByFingerprint(fileFingerprint, owner)) return {result: 'duplicate', reason: null};
  let activity;
  try {
    activity = await convertRideFile(file, {fingerprint: fileFingerprint, garmin: {activityKey: key,
      activityType: garminText(item.activityType), activityName: garminText(item.activityName), startTime: item.startTime || null}});
  } catch (error) {
    if (!(error instanceof RideImportError)) throw error;
    return {result: 'unreadable', reason: String(error.code || 'invalid_file').toLowerCase().slice(0, 40)};
  }
  garminOwner(owner); // still the same account after reading the file
  const result = await upsertGarminActivity({...activity, ownerId: owner, garminStats: mergeGarminStats(garminSummaryStats(item), activity.garminStats)});
  if (result.activity?.analysisState === 'READY' && needsAnalysis(result.activity)) queueAnalysis(result.activity);
  if (result.status !== 'unchanged') invalidate();
  return {result: GARMIN_OUTCOME[result.status], reason: null};
}

// Signed-in user (app.js, read-only); null when signed out. Edits of records owned by another account stay hidden.
const currentUserId = () => { try { return window.PowderlineAccount?.userId?.() || null; } catch { return null; } };

// The signed-in account's own records only; nothing without an account (not even while the sign-in is being checked).
async function loadActivities() {
  syncAccount();
  const uid = currentUserId();
  if (!uid) { state.activities = []; state.edits = new Map(); state.editsUser = null; return state.activities; }
  if (!state.activities || state.editsUser !== uid) {
    const list = await listRideActivities(uid);
    let edits;
    try { edits = await listRideActivityEdits({userId: uid}); } catch (error) { console.warn('MY RIDE edits unavailable:', error?.name); edits = new Map(); }
    if (currentUserId() !== uid) return []; // the account changed while reading: show nothing of the previous one
    state.activities = list;
    revokePhotoUrls();
    state.edits = edits;
    state.editsUser = uid;
  }
  return state.activities;
}
const ownedActivity = id => getOwnedRideActivity(id, currentUserId());

// ---- account change (sign-in / sign-out / another account): the previous account's work stops, nothing of it stays on
// screen; queued or running analyses are cancelled (a late result only updates that account's own existing record).
let activeAccount;
function syncAccount() {
  const uid = currentUserId();
  if (uid === activeAccount) return false;
  const first = activeAccount === undefined;
  activeAccount = uid;
  for (const id of analysisQueued) { try { cancelAnalysisJob(id); } catch { /* not running */ } }
  analysisQueue.length = 0;
  analysisQueued.clear();
  analysisOwner.clear();
  analysisTried.clear();
  analysisFailedNow.clear();
  state.activities = null; state.edits = new Map(); state.editsUser = null;
  revokePhotoUrls();
  if (!first && screen && !screen.hidden) close();
  if (uid) setTimeout(resumePendingAnalyses, 1500);
  void refreshEntry();
  return true;
}

// ---- edits: shown title / photo / memo (the activity record keeps its own name) ----
const editOf = activity => state.edits.get(activity?.id) || null;
const titleOf = activity => editOf(activity)?.title || activity.name;
// Shown title: a title the user typed is never translated; a system-made name (file activity type such as
// "리조트 스키/스노보드", "GPS 기록 …") is shown in the current language only when the dictionary knows it. Stored data unchanged.
const shownTitle = activity => editOf(activity)?.title || L(activity.name);
const photoUrls = new Map(); // `${id}:${kind}:${updatedAt}` -> object URL of a stored Blob
function photoUrl(activity, kind = 'thumb') {
  const edit = editOf(activity), blob = edit?.photo?.[kind];
  if (!blob) return null;
  const key = `${activity.id}:${kind}:${edit.updatedAt}`;
  if (!photoUrls.has(key)) photoUrls.set(key, URL.createObjectURL(blob));
  return photoUrls.get(key);
}
function revokePhotoUrls() { photoUrls.forEach(url => URL.revokeObjectURL(url)); photoUrls.clear(); }

function sizeOf(activity) {
  const key = `${activity.id}:${activity.summary?.analysisVersion ?? 0}:${activity.name}`;
  if (!state.sizes.has(key)) state.sizes.set(key, V.approxBytes(activity) ?? 0);
  return state.sizes.get(key);
}

async function refreshEntry() {
  const cards = document.querySelectorAll('[data-mr-entry]');
  if (!cards.length) return;
  let count = '—', bytes = '—';
  try {
    const list = await loadActivities();
    count = F('{0}개', list.length);
    bytes = V.formatBytes(list.reduce((sum, a) => sum + sizeOf(a), 0));
  } catch { /* storage unavailable: keep dashes */ }
  cards.forEach(card => {
    card.querySelector('[data-mr-count]').textContent = count;
    card.querySelector('[data-mr-bytes]').textContent = bytes;
  });
}

// ---- shared pieces ----
// No back button of its own: POWDERLINE's back (phone / browser back -> app.js -> handleBack, Esc) is the only back.
function header({kicker, title, actions = ''}) {
  return `<header class="mr-header"><div class="mr-header-in">
    <div class="mr-header-left"><div><span class="mr-kicker">${esc(kicker)}</span><h1 id="mrTitle" class="mr-title" tabindex="-1">${esc(L(title))}</h1></div></div>
    <div class="mr-header-right">${actions}</div></div></header>`;
}
// Features of later steps: visible as in Stitch, but disabled and labelled "준비 중" (never pretend to work).
const soon = (label, iconName) => `<button type="button" class="mr-round mr-soon" disabled aria-disabled="true" title="${esc(F('{0} · 다음 단계에서 제공', L(label)))}" aria-label="${esc(F('{0} (준비 중)', L(label)))}">${icon(iconName)}</button>`;

function routeSvg(activity, {w = 320, h = 180, cls = 'mr-route', label = 'GPS 경로'} = {}) {
  const g = V.routeGeometry(activity, {w, h});
  if (!g) return `<div class="${cls} mr-route-empty">${icon('location_off')}<span>${L('표시할 GPS 좌표가 없습니다')}</span></div>`;
  const lines = g.lines.map(line => {
    const style = V.SEGMENT_STYLE[line.type] || {color: '#38BDF8', dash: null};
    const width = line.type === 'RUN' || line.type == null ? 3 : 2.2;
    return `<polyline points="${line.coords.map(c => c.join(',')).join(' ')}" stroke="${style.color}" stroke-width="${width}"${style.dash ? ` stroke-dasharray="${style.dash}"` : ''} fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  const dot = (p, color) => p ? `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${color}" stroke="#0F1418" stroke-width="2"/>` : '';
  return `<svg class="${cls}" viewBox="0 0 ${g.w} ${g.h}" role="img" aria-label="${esc(shownTitle(activity))} ${esc(L(label))}">${lines}${dot(g.end, '#38BDF8')}${dot(g.start, '#10B981')}</svg>`;
}

function legend(activity) {
  if (!activity.segments.length || !V.hasTime(activity)) return '';
  const counts = V.segmentCounts(activity);
  const types = V.SEGMENT_ORDER.filter(t => counts[t] || t === 'RUN' || t === 'LIFT');
  return `<div class="mr-legend">${types.map(t => `<span><i style="background:${V.SEGMENT_STYLE[t].color}"></i>${L(V.SEGMENT_STYLE[t].label)}</span>`).join('')}</div>`;
}

// Both charts share the stored activity's real-time axis. Gap values are display-only linear estimates.
function plainPieces(series, key) {
  const pieces = [];
  let piece = null;
  for (const p of series) {
    if (!piece || p.gapBefore) pieces.push(piece = {type: 'RUN', points: []});
    if (Number.isFinite(p[key])) piece.points.push({x: p.x, y: p[key]});
  }
  return pieces;
}
function chart(series, key, x0, x1, timeline, activity, {fill = false} = {}) {
  const span = Math.max(x1 - x0, 1);
  const X = x => ((x - x0) / span * 300).toFixed(1);
  const value = (t, estimated) => V.displayValueAt(series, key, t, {interpolate: estimated});
  // General sports have no segments (no timeline): the recorded samples themselves, one line per stretch between GPS
  // gaps / pauses, in the accent colour. Winter activities keep the per-segment pieces below.
  const pieces = !timeline.length ? plainPieces(series, key) : timeline.map(e => {
    const inferred = e.gap || e.estimated || !e.measured;
    const samples = inferred ? [] : series.filter(p => p.x > e.t0 && p.x < e.t1 && Number.isFinite(p[key]));
    const points = [{x: e.t0, y: value(e.t0, inferred)}, ...samples.map(p => ({x: p.x, y: p[key]})),
      {x: e.t1, y: value(e.t1, inferred)}].filter(p => Number.isFinite(p.y));
    return {type: e.type, points};
  });
  const values = series.filter(p => Number.isFinite(p[key])).map(p => p[key]).concat(pieces.flatMap(p => p.points.map(q => q.y)));
  const strip = `<g class="mr-strip">${timeline.map(e => `<rect x="${X(e.t0)}" y="86" width="${Math.max(0.4, (e.t1 - e.t0) / span * 300).toFixed(1)}" height="4" fill="${V.SEGMENT_STYLE[e.type].color}"${e.measured ? '' : ' fill-opacity="0.75"'}/>`).join('')}</g>`;
  if (values.length < 2) return `<div class="mr-chart-box" data-chart="${key}"><svg viewBox="0 0 300 90" class="mr-chart" preserveAspectRatio="none" aria-hidden="true">${strip}</svg><div class="mr-chart-empty-in">${L('측정 데이터 없음')}</div><i class="mr-cursor" hidden></i></div>`;
  let y0 = Math.min(...values), y1 = Math.max(...values);
  if (y1 - y0 < 1) { y0 -= 1; y1 += 1; }
  const Y = y => (80 - (y - y0) / (y1 - y0) * 74).toFixed(1);
  const lines = pieces.filter(piece => piece.points.length > 1);
  const color = type => V.SEGMENT_STYLE[type].color;
  const areas = fill ? lines.map(c => `<path d="M${X(c.points[0].x)},80 L${c.points.map(q => `${X(q.x)},${Y(q.y)}`).join(' L')} L${X(c.points.at(-1).x)},80 Z" fill="${color(c.type)}" fill-opacity="0.12"/>`).join('') : '';
  return `<div class="mr-chart-box" data-chart="${key}"><svg viewBox="0 0 300 90" class="mr-chart" preserveAspectRatio="none" aria-hidden="true">${areas}${lines.map(c =>
    `<polyline points="${c.points.map(q => `${X(q.x)},${Y(q.y)}`).join(' ')}" stroke="${color(c.type)}" stroke-width="2" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('')}${strip}</svg>
    <i class="mr-cursor" hidden></i></div>`;
}

// ---- 2. list ----
function rideCard(activity) {
  const s = activity.summary || {};
  const resort = V.resortOf(activity);
  const status = activity.analysisState === 'MISSING_TIME' ? `<span class="mr-badge">${L('시각 정보 없음')}</span>`
    : {pending: `<span class="mr-badge">${L('분석 대기')}</span>`, running: `<span class="mr-badge">${L('분석 중')}</span>`,
      failed: `<span class="mr-badge">${L('분석 실패')}</span>`}[analysisStatus(activity)] || '';
  const thumb = photoUrl(activity, 'thumb');
  const typeKey = V.activityTypeKey(activity), route = V.hasRoute(activity);
  const typeTag = typeKey !== 'RIDE' ? `<span class="mr-source mr-type-tag">${icon(V.activityTypeIcon(typeKey))}${esc(L(V.activityTypeLabel(typeKey)))}</span>` : '';
  return `<button type="button" class="mr-card mr-ride-card" data-action="open-detail" data-id="${esc(activity.id)}">
    <div class="mr-ride-thumb">${thumb ? `<img class="mr-thumb-photo" src="${thumb}" alt="" loading="lazy" decoding="async">`
      : route ? routeSvg(activity, {w: 320, h: 160, cls: 'mr-thumb-svg'}) : `<div class="mr-thumb-svg mr-thumb-type">${icon(V.activityTypeIcon(typeKey))}</div>`}
      <div class="mr-thumb-tags"><span class="mr-source ${V.isExternal(activity) ? 'mr-source-ext' : ''}">${esc(L(V.sourceLabel(activity)))}</span>${typeTag}${status}</div>
      <span class="mr-thumb-note">${L(thumb ? '라이딩 사진' : route ? 'GPS 경로 썸네일' : 'GPS 경로 없음')}</span></div>
    <div class="mr-ride-body">
      <div><div class="mr-ride-meta"><span class="mr-resort">${esc(L(resort?.name || '위치 미확인'))}</span><span class="mr-date">${esc(L(V.dateLabel(activity)))}</span></div>
      <h3 class="mr-ride-name">${esc(shownTitle(activity))}</h3></div>
      <div class="mr-ride-stats">${!route ? `
        <div><span>${LS('운동 시간')}</span><b>${esc(V.formatShortDuration(sToMs(gStat(activity, 'durationS'))))}</b></div>
        <div><span>${LS('거리')}</span><b>${val(V.km(gStat(activity, 'distanceM')), 'km')}</b></div>
        <div><span>${LS('소모 칼로리')}</span><b>${val(V.whole(gStat(activity, 'calories')), 'kcal')}</b></div>
        <div><span>${LS('평균 심박수')}</span><b class="mr-accent">${val(V.whole(gStat(activity, 'avgHeartRateBpm')), 'bpm')}</b></div>` : V.isGeneralSport(activity) ? `
        <div><span>${LS('이동 거리')}</span><b>${val(V.km(gStat(activity, 'distanceM') ?? s.totalDistanceM), 'km')}</b></div>
        <div><span>${LS('이동 시간')}</span><b>${esc(V.formatShortDuration(sToMs(gStat(activity, 'movingDurationS')) ?? s.movingMs))}</b></div>
        <div><span>${LS('평균 속도')}</span><b>${val(V.kmh(gStat(activity, 'avgSpeedMps') ?? s.averageSpeedMps), 'km/h')}</b></div>
        <div><span>${LS('누적 상승')}</span><b class="mr-accent">${val(V.whole(gStat(activity, 'ascentM') ?? s.totalAscentM), 'm')}</b></div>` : `
        <div><span>${LS('활주 거리')}</span><b>${val(V.km(s.runDistanceM), 'km')}</b></div>
        <div><span>${LS('최고 속도')}</span><b>${val(V.kmh(s.maxSpeedMps), 'km/h')}</b></div>
        <div><span>${LS('하강 고도')}</span><b class="mr-accent">${val(V.whole(s.descentM), 'm')}</b></div>
        <div><span>${LS('라이딩')}</span><b>${val(s.rideCount, '회')}</b></div>`}
      </div></div></button>`;
}

function listView(all) {
  const f = state.filters;
  const years = V.yearsOf(all);
  if (f.year !== 'all' && !years.includes(Number(f.year))) f.year = 'all'; // the last record of that year was deleted
  const types = V.activityTypeOptions(all);
  if (f.type !== 'all' && !types.some(t => t.key === f.type)) f.type = 'all'; // the last record of that type was deleted
  const shown = V.filterActivities(all.map(a => editOf(a)?.title ? {...a, name: titleOf(a)} : a), f); // search covers season ("25/26"), date, resort and (edited) title
  const stats = V.seasonStats(shown);
  const isAll = !f.query.trim() && f.order === 'desc' && f.year === 'all';
  const scope = f.query.trim() ? F('검색 결과 {0}건', shown.length) : f.year !== 'all' ? F('{0}년 {1}건', f.year, shown.length) : F('전체 {0}건', all.length);
  return `${header({kicker: 'MY RIDE', title: '내 라이딩 기록'})}
  <main class="mr-main">
    <section class="mr-card mr-stats-compact">
      <div class="mr-row"><div class="mr-h2">${icon('analytics', 'mr-accent')}<h2>${L('누적 통계')}</h2><span class="mr-scope">${esc(scope)}</span></div>
        <div class="mr-filter">${years.length ? `<label class="mr-year${f.year !== 'all' ? ' is-on' : ''}"><select data-input="year" aria-label="${L('연도 선택')}">
          <option value="all"${f.year === 'all' ? ' selected' : ''}>${L('연도')}</option>${years.map(y => `<option value="${y}"${String(y) === String(f.year) ? ' selected' : ''}>${esc(F('{0}년', y))}</option>`).join('')}
        </select>${icon('expand_more')}</label>` : ''}
        <button type="button" class="mr-chip ${isAll ? 'is-on' : ''}" aria-pressed="${isAll}" data-action="all">${L('전체')}</button></div></div>
      <div class="mr-stat-row">
        <div><span>${LS('라이딩 일수')}</span><b>${val(stats.days, '일')}</b></div>
        <div><span>${LS('활주 거리')}</span><b class="mr-accent">${val(V.km(stats.runDistanceM), 'km')}</b></div>
        <div><span>${LS('하강 고도')}</span><b>${val(V.whole(stats.descentM), 'm')}</b></div>
        <div><span>${LS('라이딩 횟수')}</span><b>${val(stats.rideCount, '회')}</b></div>
      </div>
    </section>
    <section class="mr-card mr-import-banner mr-import-slim">
      <div class="mr-banner-text"><div><h3>${L('외부 GPS 기록 가져오기')}</h3><p>${L('FIT · TCX · GPX 지원')}</p></div></div>
      <button type="button" class="mr-btn mr-btn-primary" data-action="open-import">${icon('add')}<span>${L('파일 가져오기')}</span></button>
    </section>
    ${garminCard()}
    ${!all.length ? `<section class="mr-card mr-empty">
      <div class="mr-empty-icon">${icon('route')}</div>
      <h3>${L('아직 저장된 라이딩 기록이 없습니다')}</h3>
      <p>${L('RIDE ON으로 직접 기록하거나, 외부 GPS 파일 또는 Garmin 연동으로 기록을 가져와 상세 분석을 시작하세요.')}</p>
      <button type="button" class="mr-btn mr-btn-primary" data-action="open-import">${icon('upload_file')}<span>${L('외부 GPS 기록 가져오기')}</span></button>
    </section>` : `<section class="mr-controls">
      <label class="mr-type${f.type !== 'all' ? ' is-on' : ''}">${icon(f.type === 'all' ? 'apps' : V.activityTypeIcon(f.type), 'mr-type-icon')}<select data-input="type" aria-label="${L('활동 종류 선택')}">
        <option value="all"${f.type === 'all' ? ' selected' : ''}>${esc(F('전체 활동 ({0})', all.length))}</option>${types.map(t => `<option value="${esc(t.key)}"${t.key === f.type ? ' selected' : ''}>${esc(`${L(t.label)} (${t.count})`)}</option>`).join('')}
      </select>${icon('expand_more', 'mr-type-caret')}</label>
      <div class="mr-search-row">
        <label class="mr-search">${icon('search')}<input type="search" data-input="query" value="${esc(f.query)}" placeholder="${L('시즌(25/26), 날짜, 스키장명, 제목 검색')}" aria-label="${L('라이딩 기록 검색')}"></label>
        <button type="button" class="mr-tool" data-action="sort">${icon('swap_vert', 'mr-accent')}<span>${L(f.order === 'desc' ? '최신순' : '오래된 순')}</span></button>
      </div>
    </section>
    <section class="mr-ride-grid" aria-live="polite">${shown.length ? shown.map(rideCard).join('') : `<p class="mr-none">${L('조건에 맞는 기록이 없습니다.')}</p>`}</section>`}
  </main>`;
}

// Garmin notice: fixed text, or result parts {text, values} (counts stay values; only the wording is translated).
const garminNotice = notice => Array.isArray(notice)
  ? notice.map(part => typeof part === 'string' ? L(part) : F(part.text, ...(part.values || []))).join(' ') : L(notice);

// Garmin account connection controls. The connected state is confirmed by the server.
const GARMIN_LOGO = './images/garmin-connect.png';
function garminCard() {
  const g = garminState();
  const busy = g.status === GARMIN_STATUS.CONNECTING || g.status === GARMIN_STATUS.DISCONNECTING;
  const connected = g.status === GARMIN_STATUS.CONNECTED;
  const title = g.status === GARMIN_STATUS.CONNECTING ? 'Garmin Connect 연결 중'
    : g.status === GARMIN_STATUS.DISCONNECTING ? 'Garmin Connect 연결 해제 중'
    : connected && g.syncing ? 'Garmin 기록 가져오는 중'
    // "Connected" only once ACTIVITY_EXPORT is confirmed; until then the card says what is still missing.
    : connected && g.reauthRequired ? 'Garmin 재연결 필요'
    : connected && g.permission === 'denied' ? 'Garmin 활동 공유 권한 필요'
    : connected && g.permission !== 'granted' ? 'Garmin 권한 확인 중'
    : connected ? 'Garmin Connect 연결 완료'
    : g.status === GARMIN_STATUS.FAILED ? 'Garmin Connect 연결 실패' : 'Garmin Connect';
  // Connected: two 32 px icon buttons (no text): sky-blue sync = import new Garmin activities now (spins while running),
  // red sync_disabled = disconnect (asks first). Otherwise the connect button as before.
  const actions = connected
    ? `<div class="mr-garmin-icons">
      <button type="button" class="mr-garmin-icon-btn is-sync" data-action="garmin-sync" aria-label="${esc(L('Garmin 새 기록 가져오기'))}" title="${esc(L('Garmin 새 기록 가져오기'))}"${g.syncing ? ' disabled aria-busy="true"' : ''}>${icon('sync', g.syncing ? 'mr-spin' : '')}</button>
      <button type="button" class="mr-garmin-icon-btn is-disconnect" data-action="garmin-disconnect" aria-label="${esc(L('Garmin 연결 해제'))}" title="${esc(L('Garmin 연결 해제'))}"${g.syncing ? ' disabled' : ''}>${icon('sync_disabled')}</button></div>`
    : `<button type="button" class="mr-btn mr-btn-primary mr-garmin-action" data-action="garmin-connect"${busy ? ' disabled aria-busy="true"' : ''}>${busy ? icon('progress_activity', 'mr-spin') : ''}<span>${L('Garmin Connect 연결')}</span></button>`;
  return `<section class="mr-card mr-garmin-panel is-${esc(g.status)}">
    <div class="mr-garmin-heading"><img class="mr-garmin-logo" src="${GARMIN_LOGO}" alt="" width="24" height="24" decoding="async">${icon('watch', 'mr-garmin-fallback')}<span>${L(title)}</span></div>
    ${actions}
    ${g.notice ? `<p class="mr-garmin-notice" role="status" aria-live="polite">${icon('info')}<span>${esc(garminNotice(g.notice))}</span></p>` : ''}
  </section>`;
}
// ---- 10. import ----
function importView() {
  const p = state.pending;
  let preview = '';
  if (p?.error) preview = `<section class="mr-card mr-pad mr-alert" role="alert">${icon('error', 'mr-err')}<div><b>${esc(p.fileName)}</b><p>${esc(L(p.error))}</p></div></section>`;
  else if (p?.busy) preview = `<section class="mr-card mr-pad mr-alert" role="status">${icon('progress_activity', 'mr-spin mr-accent')}<div><b>${esc(p.fileName)}</b><p>${esc(L(p.busy))}</p></div></section>`;
  else if (p?.duplicate) preview = `<section class="mr-card mr-pad mr-alert" role="status">${icon('info', 'mr-accent')}<div><b>${esc(p.fileName)}</b><p>${esc(F('이미 가져온 파일입니다. ({0})', shownTitle(p.duplicate)))}</p>
      <button type="button" class="mr-link" data-action="open-detail" data-id="${esc(p.duplicate.id)}">${L('기존 기록 열기')}</button></div></section>`;
  else if (p?.activity) {
    const a = p.activity, s = a.summary || {}, resort = V.resortOf(a);
    preview = `<section class="mr-card mr-pad mr-stack mr-preview">
      <div class="mr-row"><div class="mr-file">${icon('check_circle', 'mr-ok')}<span>${esc(p.fileName)}</span></div><span class="mr-mono">${V.formatBytes(p.fileBytes)}</span></div>
      <div class="mr-sub mr-pad-sm mr-stack-sm">
        <div class="mr-row"><span class="mr-label mr-accent">${esc(resort ? F('{0} · 날짜 자동 인식됨', L(resort.name)) : L('스키장 미인식 · 날짜 자동 인식됨'))}</span><span class="mr-mono mr-warn">${L('외부 GPS')}</span></div>
        <label class="mr-field"><span>${L('자동 생성된 라이딩 제목 (수정 가능)')}</span><input type="text" data-input="title" maxlength="80" value="${esc(p.titleEdited ? p.title : L(p.title))}"></label>
        <span class="mr-small">${esc(F('{0} · GPS {1}점', L(V.dateLabel(a, {weekday: true})), V.pointCount(a).toLocaleString('ko-KR')))}</span>
      </div>
      ${a.analysisState !== 'READY' ? `<p class="mr-note">${icon('schedule')}${L('시각 정보가 없는 기록입니다. 전체 경로 표시만 지원하며 통계·구간 분석은 제공되지 않습니다.')}</p>` : ''}
      <div class="mr-stat-grid">
        <div class="mr-stat"><span>${L('활주 거리')}</span><b class="mr-accent">${val(V.km(s.runDistanceM), 'km')}</b></div>
        <div class="mr-stat"><span>${L('최고 속도')}</span><b>${val(V.kmh(s.maxSpeedMps), 'km/h')}</b></div>
        <div class="mr-stat"><span>${L('하강 고도')}</span><b>${val(V.whole(s.descentM), 'm')}</b></div>
        <div class="mr-stat"><span>${L('라이딩 횟수')}</span><b>${val(s.rideCount, '회')}</b></div>
      </div>
      <div class="mr-sub mr-preview-route">${routeSvg(a, {w: 320, h: 150})}${legend(a)}</div>
    </section>`;
  }
  const canSave = Boolean(p?.activity) && !state.importing;
  return `${header({kicker: 'IMPORT GPS RIDE', title: '외부 GPS 기록 가져오기'})}
  <main class="mr-main mr-main-dock">
    <section class="mr-card mr-pad mr-stack">
      <div class="mr-row"><h2 class="mr-h2-text">${L('표준 GPS 파일 선택')}</h2><span class="mr-mono mr-accent">FIT · TCX · GPX</span></div>
      <label class="mr-drop${state.importing ? ' is-disabled' : ''}">
        <input type="file" accept=".fit,.tcx,.gpx" class="mr-sr" data-input="file" ${state.importing || p?.busy ? 'disabled' : ''}>
        <span class="mr-drop-icon">${icon('upload_file')}</span>
        <b>${L('기기에서 GPS 파일 선택하기')}</b>
        <span>${L('특정 워치 제조사나 앱에 종속되지 않으며, 모든 표준 FIT, TCX, GPX 파일을 지원합니다. (최대 100 MB)')}</span>
      </label>
    </section>
    ${preview}
    <section class="mr-card-low mr-pad mr-info">${icon('layers', 'mr-accent')}
      <div><b>${L('RIDE ON 기록과 동일한 통합 관리')}</b>
      <p>${L('가져온 외부 GPS 기록은 이 기기 내부(IndexedDB)에만 저장되며, RIDE ON 직접 기록과 동일하게 구간 분석과 상세 통계를 제공합니다. 3D 리플레이, 사진 앨범, SNS 공유 카드는 다음 단계에서 제공됩니다.')}</p></div>
    </section>
  </main>
  <footer class="mr-dock mr-dock-2">
    <button type="button" class="mr-btn mr-btn-ghost" data-action="back" ${state.importing ? 'disabled' : ''}>${L('취소')}</button>
    <button type="button" class="mr-btn mr-btn-primary" data-action="save-import" ${canSave ? '' : 'disabled'}>${L(state.importing ? '저장 중…' : 'MY RIDE에 저장')}</button>
  </footer>`;
}

// ---- 3. details ----
// Derived per-ride data (per-run statistics, chart series) is computed once per ride + analysis version: re-renders,
// the run modal and the map reuse it instead of re-reading every GPS point.
// Run heading: "09:12 출발" / "활주 3" (the time and number stay values; only the wording is translated).
const runTitle = r => (r.startedAt ? F('{0} 출발', new Date(r.startedAt).toTimeString().slice(0, 5)) : F('활주 {0}', r.index));
const derivedCache = new Map();
function derived(a) {
  const key = `${a.id}:${a.summary?.analysisVersion ?? 0}:${a.segments.length}`;
  if (!derivedCache.has(key)) {
    if (derivedCache.size > 4) derivedCache.delete(derivedCache.keys().next().value);
    const fixes = a.tracks.flatMap(track => track.points).map(q => ({t: Date.parse(q.time), lng: q.lng, lat: q.lat})).filter(q => Number.isFinite(q.t)).sort((x, y) => x.t - y.t);
    derivedCache.set(key, {runs: V.runList(a), series: V.telemetrySeries(a, {maxPoints: 600}), timeline: V.activityTimeline(a), fixes, extras: null});
  }
  return derivedCache.get(key);
}

function detailView(a) {
  const s = a.summary || {};
  const resort = V.resortOf(a);
  const untimed = a.analysisState !== 'READY';
  const range = V.elevationRange(a);
  const hr = V.heartRate(a);
  const shares = V.timeShares(a.summary);
  const {runs, series, timeline} = derived(a);
  const xs = series.map(p => p.x);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  state.chart = untimed || !series.length ? null : {series, x0, x1, timeline, activity: a, root: '.mr-gps-dialog'};
  const openRun = state.runModal != null ? runs[state.runModal] : null;
  const editable = canEditRideActivity(a, currentUserId());
  const photo = photoUrl(a, 'blob'), memo = editOf(a)?.memo;
  const stat = (label, value, cls = '', hl = false) => `<div class="mr-stat${hl ? ' mr-stat-hl' : ''}"><span>${label}</span><b class="${cls}">${value}</b></div>`;
  const time = ms => esc(V.formatDuration(ms));
  const general = V.isGeneralSport(a); // Garmin non-winter activity: general GPS statistics, no lift / run analysis
  const route = V.hasRoute(a); // false: Garmin manual / indoor activity, no map / route / replay
  const garminBody = a.garminStats ? `<div class="mr-stat-grid mr-stat-4">${garminStatCells(a, stat, time)}</div>
      ${garminLaps(a) ? `<div class="mr-sub mr-pad-sm"><b class="mr-h3-sm">${esc(F('랩 {0}개', a.garminStats.laps.length))}</b></div>${garminLaps(a)}` : ''}
      <p class="mr-small">${L(route ? 'Garmin이 기록한 값입니다. 아래 POWDERLINE 분석은 GPS 경로로 따로 계산합니다.' : 'Garmin이 기록한 값입니다.')}</p>` : '';
  // With a route the Garmin values are a fold next to POWDERLINE's analysis; without one they are the whole record.
  const garminFold = !garminBody ? '' : route ? fold('garmin', 'Garmin 제공 통계', L('Garmin 기록'), garminBody)
    : `<section class="mr-card mr-pad mr-stack-sm"><div class="mr-h2">${icon('watch', 'mr-accent')}<h3 class="mr-h2-text">${L('Garmin 제공 통계')}</h3></div>${garminBody}</section>`;
  const notice = !route ? `<p class="mr-note">${icon('location_off')}${L('GPS 경로가 없는 활동입니다. 지도와 경로 분석 없이 Garmin이 제공한 운동 통계만 표시합니다.')}</p>`
    : untimed ? `<p class="mr-note">${icon('schedule')}${L('시각 정보가 없는 기록입니다. 전체 경로 표시만 지원하며 통계·구간 분석·리플레이는 제공되지 않습니다.')}</p>`
    : analysisStatus(a) === 'failed' ? `<div class="mr-note" role="alert">${icon('error')}<span>${L('구간 분석을 완료하지 못했습니다. 저장된 GPS 기록으로 다시 분석할 수 있습니다.')}</span><button type="button" class="mr-pill" data-action="retry-analysis">${L('다시 시도')}</button></div>`
    : analysisStatus(a) !== 'done' ? `<p class="mr-note">${icon('progress_activity', 'mr-spin')}${L('구간 분석 중입니다…')}</p>`
    : !general && s.liftReferenceStatus && s.liftReferenceStatus !== 'available' ? `<p class="mr-note">${icon('info')}${L('리프트 데이터가 없는 지역이라 리프트는 이동 패턴으로만 구분했습니다.')}</p>` : '';
  return `${header({kicker: 'RIDE DETAILS', title: '라이딩 상세 분석',
    actions: `${editable ? `<button type="button" class="mr-pill" data-action="edit">${icon('edit')}<span>${L('편집')}</span></button>`
      : `<button type="button" class="mr-pill mr-soon" disabled aria-disabled="true" title="${L('다른 계정의 기록은 편집할 수 없습니다')}">${icon('edit')}<span>${L('편집')}</span></button>`}${editable
      ? `<button type="button" class="mr-round" data-action="share" title="${L('SNS 공유 카드')}" aria-label="${L('SNS 공유 카드')}">${icon('share')}</button><button type="button" class="mr-round" data-action="delete" title="${L('라이딩 기록 삭제')}" aria-label="${L('라이딩 기록 삭제')}">${icon('delete')}</button>` : ''}`})}
  <main class="mr-main">
    <section class="mr-card mr-hero-lite">
      <div class="mr-row"><div class="mr-ride-meta"><span class="mr-resort">${esc(L(resort?.name || '위치 미확인'))}</span><span class="mr-date">${esc(L(V.dateLabel(a, {weekday: true})))}</span></div>
        <span class="mr-source ${V.isExternal(a) ? 'mr-source-ext' : ''}">${a.source.format === 'RIDE_ON' ? 'RIDE ON' : esc(L(V.sourceLabel(a)))}</span></div>
      ${photo ? `<img class="mr-hero-photo" src="${photo}" alt="${L('라이딩 사진')}" decoding="async">` : ''}
      <h2>${esc(shownTitle(a))}</h2>
      ${!route ? `<div class="mr-key-stats">
        <div><span>${LS('운동 시간')}</span><b class="mr-accent">${esc(V.formatShortDuration(sToMs(gStat(a, 'durationS'))))}</b></div>
        <div><span>${LS('거리')}</span><b>${val(V.km(gStat(a, 'distanceM')), 'km')}</b></div>
        <div><span>${LS('소모 칼로리')}</span><b>${val(V.whole(gStat(a, 'calories')), 'kcal')}</b></div>
        <div><span>${LS('평균 심박수')}</span><b>${val(V.whole(gStat(a, 'avgHeartRateBpm')), 'bpm')}</b></div>
        <div><span>${LS('최대 심박수')}</span><b class="mr-ok">${val(V.whole(gStat(a, 'maxHeartRateBpm')), 'bpm')}</b></div>
      </div>` : untimed ? '' : general ? `<div class="mr-key-stats">
        <div><span>${LS('이동 거리')}</span><b class="mr-accent">${val(V.km(gStat(a, 'distanceM') ?? s.totalDistanceM), 'km')}</b></div>
        <div><span>${LS('이동 시간')}</span><b>${esc(V.formatShortDuration(sToMs(gStat(a, 'movingDurationS')) ?? s.movingMs))}</b></div>
        <div><span>${LS('평균 속도')}</span><b>${val(V.kmh(gStat(a, 'avgSpeedMps') ?? s.averageSpeedMps), 'km/h')}</b></div>
        <div><span>${LS('최고 속도')}</span><b>${val(V.kmh(gStat(a, 'maxSpeedMps') ?? s.totalMaxSpeedMps), 'km/h')}</b></div>
        <div><span>${LS('누적 상승')}</span><b class="mr-ok">${val(V.whole(gStat(a, 'ascentM') ?? s.totalAscentM), 'm')}</b></div>
      </div>` : `<div class="mr-key-stats">
        <div><span>${LS('활주 거리')}</span><b class="mr-accent">${val(V.km(s.runDistanceM), 'km')}</b></div>
        <div><span>${LS('최고 고도')}</span><b>${val(V.whole(s.highestElevationM), 'm')}</b></div>
        <div><span>${LS('최고 속도')}</span><b>${val(V.kmh(s.maxSpeedMps), 'km/h')}</b></div>
        <div><span>${LS('라이딩')}</span><b>${val(s.rideCount, '회')}</b></div>
        <div><span>${LS('하이크업')}</span><b class="mr-ok">${esc(V.formatShortDuration(s.ascentDurationMs))}</b></div>
      </div>`}
    </section>
    ${notice}
    ${route ? `<section class="mr-card mr-gps-summary"><div class="mr-row"><div class="mr-h2">${icon('terrain', 'mr-accent')}<h3>${L('GPS 경로')}</h3></div>
      <button type="button" class="mr-fold-btn" data-action="open-gps" aria-haspopup="dialog">${L('상세보기')}${icon('open_in_full')}</button></div></section>
    <button type="button" class="mr-card mr-gps-summary mr-gpx-export" data-action="export-gpx" aria-haspopup="dialog">
      <span class="mr-h2">${icon('download', 'mr-accent')}<span class="mr-h2-text">${L('GPX 경로 내보내기')}</span></span>${icon('chevron_right', 'mr-gpx-chevron')}</button>` : ''}
    ${garminFold}
    ${untimed ? '' : general ? fold('stats', '활동 통계', hr ? L('심박 데이터 기록됨') : '', `<div class="mr-stat-grid mr-stat-4">
        ${stat(L('총 이동 거리'), val(V.km(s.totalDistanceM), 'km'), 'mr-mid mr-accent', true)}
        ${stat(L('평균 속도'), val(V.kmh(s.averageSpeedMps), 'km/h'), 'mr-mid')}
        ${stat(L('최고 속도'), val(V.kmh(s.totalMaxSpeedMps), 'km/h'), 'mr-mid')}
        ${stat(L('최고 고도'), val(V.whole(s.highestElevationM), 'm'), 'mr-mid')}
        ${stat(L('누적 상승 고도'), val(V.whole(s.totalAscentM), 'm'), 'mr-mid mr-accent')}
        ${stat(L('누적 하강 고도'), val(V.whole(s.totalDescentM), 'm'), 'mr-mid')}
        ${stat(L('전체 시간'), time(s.totalElapsedMs), 'mr-time')}
        ${stat(L('이동 시간'), time(s.movingMs), 'mr-time mr-accent')}
        ${stat(L('휴식 시간'), time(s.stopDurationMs), 'mr-time mr-rest')}
        ${stat(L('일시정지 시간'), time(s.pauseDurationMs), 'mr-time mr-muted')}
        ${stat(L('기록 공백 시간'), time(s.gpsGapDurationMs), 'mr-time mr-gap')}
      </div>
      ${hr ? `<div class="mr-sub mr-pad-sm mr-row"><div class="mr-h2">${icon('favorite', 'mr-err mr-fill')}<div><b class="mr-block">${L('심박수 (HEART RATE)')}</b><span class="mr-small">${L('기록 파일의 심박 데이터')}</span></div></div>
        <div class="mr-right"><b class="mr-block">${esc(F('평균 {0} bpm', hr.avg))}</b><span class="mr-small">${esc(F('최대 {0} bpm', hr.max))}</span></div></div>` : ''}`)
      : `${fold('runs', '개별 라이딩 구간', F('총 {0}회', runs.length), `<div class="mr-runs">${runs.length ? runs.map((r, i) => `<button type="button" class="mr-sub mr-pad-sm mr-row mr-run-item" data-action="open-run" data-run="${i}" aria-haspopup="dialog">
        <div class="mr-h2"><span class="mr-run-no">R${r.index}</span><div><b class="mr-block">${esc(runTitle(r))}</b>
          <span class="mr-small">${esc(F('거리 {0}km · 하강 {1}m · {2}', V.km(r.distanceM) ?? '—', V.whole(r.dropM) ?? '—', V.formatDuration(r.durationMs)))}</span></div></div>
        <div class="mr-right"><b class="mr-accent mr-block">${V.kmh(r.maxSpeedMps) ?? '—'} km/h</b><span class="mr-small">${L('최고 속도')}</span></div></button>`).join('')
        : `<p class="mr-small">${L('분석된 활주 구간이 없습니다.')}</p>`}</div>`)}
    ${fold('stats', '라이딩 통계', hr ? L('심박 데이터 기록됨') : '', `<div class="mr-stat-grid mr-stat-4">
        ${stat(L('총 이동 거리'), val(V.km(s.totalDistanceM), 'km'), 'mr-mid')}
        ${stat(L('실제 활주 거리'), val(V.km(s.runDistanceM), 'km'), 'mr-mid mr-accent', true)}
        ${stat(L('최고 속도'), val(V.kmh(s.maxSpeedMps), 'km/h'), 'mr-mid')}
        ${stat(L('평균 활주 속도'), val(V.kmh(s.averageRunSpeedMps), 'km/h'), 'mr-mid')}
        ${stat(L('누적 하강 고도'), val(V.whole(s.descentM), 'm'), 'mr-mid mr-accent')}
        ${stat(L('최고 고도'), val(V.whole(s.highestElevationM), 'm'), 'mr-mid')}
        ${stat(L('라이딩 횟수'), val(s.rideCount, '회'), 'mr-mid')}
        ${stat(L('리프트 탑승 횟수'), `${val(s.liftCount, '회')}${s.liftCountEstimated ? `<small class="mr-est" title="${L('GPS 기록이 끊긴 구간을 리프트 승강장 위치로 추정한 탑승')}">${esc(F('추정 {0}', s.liftCountEstimated))}</small>` : ''}`, 'mr-mid mr-warn')}
        ${stat(L('전체 이용 시간'), time(s.totalElapsedMs), 'mr-time')}
        ${stat(L('실제 활주 시간'), time(s.runDurationMs), 'mr-time mr-accent')}
        ${stat(`${L('리프트 탑승 시간')}${s.liftEstimatedDurationMs ? `<small class="mr-est" title="${esc(F('GPS 기록이 끊긴 구간을 리프트 승강장 위치로 추정한 탑승 시간 {0}', V.formatDuration(s.liftEstimatedDurationMs)))}">${L(s.liftEstimatedDurationMs >= s.liftDurationMs ? '추정' : '일부 추정')}</small>` : ''}`, time(s.liftDurationMs), 'mr-time mr-warn')}
        ${stat(L('하이크업 시간'), time(s.ascentDurationMs), 'mr-time mr-ok')}
        ${stat(L('휴식 시간'), time(s.stopDurationMs), 'mr-time mr-rest')}
        ${stat(L('미확인 시간'), time(s.unknownDurationMs), 'mr-time mr-unknown')}
        ${stat(L('일시정지 시간'), time(s.pauseDurationMs), 'mr-time mr-muted')}
        ${stat(L('기록 공백 시간'), time(s.gpsGapDurationMs), 'mr-time mr-gap')}
      </div>
      ${hr ? `<div class="mr-sub mr-pad-sm mr-row"><div class="mr-h2">${icon('favorite', 'mr-err mr-fill')}<div><b class="mr-block">${L('심박수 (HEART RATE)')}</b><span class="mr-small">${L('기록 파일의 심박 데이터')}</span></div></div>
        <div class="mr-right"><b class="mr-block">${esc(F('평균 {0} bpm', hr.avg))}</b><span class="mr-small">${esc(F('최대 {0} bpm', hr.max))}</span></div></div>` : ''}
      <div class="mr-sub mr-pad-sm"><div class="mr-row"><b class="mr-h3-sm">${L('시간 비율 분석')}</b><span class="mr-mono">${shares ? `TOTAL ${V.formatShortDuration(shares.total)}` : ''}</span></div>
        ${shares ? `<div class="mr-ratio">${shares.items.filter(i => i.ms > 0).map(i => `<div style="width:${i.pct}%;background:${V.SEGMENT_STYLE[i.type].color}" title="${L(V.SEGMENT_STYLE[i.type].label)} ${i.pct}%"></div>`).join('')}</div>
        <div class="mr-ratio-legend">${shares.items.filter(i => i.ms > 0).map(i => `<span><i style="background:${V.SEGMENT_STYLE[i.type].color}"></i>${L(V.SEGMENT_STYLE[i.type].label)}${i.type === 'LIFT' && s.liftEstimatedDurationMs ? L(s.liftEstimatedDurationMs >= s.liftDurationMs ? '(추정)' : '(추정 포함)') : ''} ${i.pct}%</span>`).join('')}</div>
        ${s.gpsGapDurationMs ? `<p class="mr-small mr-gap-note">${L('기록 공백은 GPS 위치가 저장되지 않은 시간으로, 휴식·대기·기록 중단 등이 포함될 수 있습니다.')}</p>` : ''}`
        : `<p class="mr-small">${L('구간 분석 결과가 없습니다.')}</p>`}</div>`)}`}
    <section class="mr-card mr-pad mr-stack-sm">
      <div class="mr-row"><h3 class="mr-h2-text">${L('라이딩 메모')}</h3>${editable ? `<button type="button" class="mr-link" data-action="edit" data-focus-field="memo">${L(memo ? '메모 수정' : '메모 추가')}</button>` : ''}</div>
      ${memo ? `<p class="mr-memo">${esc(memo)}</p>` : `<p class="mr-small">${L('등록된 메모가 없습니다.')}</p>`}
    </section>
  </main>
  ${openRun ? runModal(openRun) : state.gpsModal ? gpsModal(a, resort, range) : ''}
  ${state.deleteConfirm ? `<div class="mr-modal mr-delete-overlay" data-modal="delete" data-backdrop role="presentation">
    <section class="mr-dialog mr-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="mrDeleteTitle" aria-describedby="mrDeleteMessage">
      <h2 id="mrDeleteTitle">${L('이 라이딩 기록을 삭제할까요?')}</h2>
      <p id="mrDeleteMessage">${L('삭제한 기록은 되돌릴 수 없습니다.')}</p>
      ${state.deleteError ? `<p class="mr-err" role="alert">${esc(L(state.deleteError))}</p>` : ''}
      <div class="mr-delete-actions"><button type="button" class="mr-btn mr-btn-ghost" data-action="delete-cancel" ${state.deleting ? 'disabled' : ''}>${L('취소')}</button>
      <button type="button" class="mr-btn mr-btn-danger" data-action="delete-confirm" ${state.deleting ? 'disabled' : ''}>${L(state.deleting ? '삭제 중…' : '삭제')}</button></div>
    </section></div>` : ''}
  ${state.gpx ? gpxSheet(state.gpx) : ''}`;
}

// ---- 5. edit: title, one photo and the memo on one screen (this device only, IndexedDB) ----
function editView(a) {
  const d = state.edit;
  const preview = d.photo ? (d.photoUrl ||= URL.createObjectURL(d.photo.blob)) : null;
  return `${header({kicker: 'EDIT RIDE', title: '라이딩 편집'})}
  <main class="mr-main mr-main-dock mr-edit">
    ${d.error ? `<section class="mr-card mr-pad mr-alert" role="alert">${icon('error', 'mr-err')}<div><b>${L('저장하지 못했습니다')}</b><p>${esc(L(d.error))}</p></div></section>` : ''}
    <section class="mr-card mr-pad mr-stack-sm">
      <label class="mr-field"><span>${L('라이딩 제목')}</span><input type="text" id="mrEditTitle" data-input="edit-title" maxlength="${RIDE_EDIT_LIMITS.title}" value="${esc(d.title)}" placeholder="${esc(L(a.name))}" autocomplete="off"></label>
      <p class="mr-small">${esc(F('비워 두면 원래 제목({0})을 사용합니다.', L(a.name)))}</p>
    </section>
    <section class="mr-card mr-pad mr-stack-sm">
      <div class="mr-row"><span class="mr-label mr-muted-label">${L('사진')}</span><span class="mr-mono">${d.photo ? `${d.photo.width}×${d.photo.height} · ${esc(V.formatBytes(d.photo.bytes))}` : L('1장')}</span></div>
      <div class="mr-edit-photo">${preview ? `<img src="${preview}" alt="${L('라이딩 사진 미리보기')}">`
        : `<div class="mr-edit-photo-empty">${icon(d.photoBusy ? 'progress_activity' : 'add_photo_alternate', d.photoBusy ? 'mr-spin' : '')}<span>${L(d.photoBusy ? '사진 압축 중…' : '등록된 사진이 없습니다')}</span></div>`}</div>
      <div class="mr-edit-actions">
        <label class="mr-btn mr-btn-ghost${d.photoBusy ? ' is-disabled' : ''}">${icon(d.photo ? 'swap_horiz' : 'add_photo_alternate')}<span>${L(d.photo ? '사진 교체' : '사진 추가')}</span>
          <input type="file" accept="image/*" class="mr-sr" data-input="edit-photo" ${d.photoBusy ? 'disabled' : ''}></label>
        ${d.photo ? `<button type="button" class="mr-btn mr-btn-ghost" data-action="photo-remove" ${d.photoBusy ? 'disabled' : ''}>${icon('delete')}<span>${L('사진 삭제')}</span></button>` : ''}
      </div>
      <p class="mr-small">${L('긴 변 1920px · 500KB 이하로 압축해 이 기기에만 저장합니다.')}</p>
    </section>
    <section class="mr-card mr-pad mr-stack-sm">
      <label class="mr-field"><span class="mr-row">${L('라이딩 메모')}<span class="mr-mono" data-memo-count>${d.memo.length}/${RIDE_EDIT_LIMITS.memo}</span></span>
      <textarea id="mrEditMemo" data-input="edit-memo" maxlength="${RIDE_EDIT_LIMITS.memo}" rows="6" placeholder="${L('설질, 함께 탄 사람, 기억할 내용을 적어 두세요.')}">${esc(d.memo)}</textarea></label>
    </section>
  </main>
  <footer class="mr-dock mr-dock-2">
    <button type="button" class="mr-btn mr-btn-ghost" data-action="back" ${d.saving ? 'disabled' : ''}>${L('취소')}</button>
    <button type="button" class="mr-btn mr-btn-primary" data-action="save-edit" ${d.saving || d.photoBusy ? 'disabled' : ''}>${L(d.saving ? '저장 중…' : '저장')}</button>
  </footer>`;
}

function openEdit(field) {
  const a = state.mapActivity;
  if (state.view !== 'detail' || !a || !canEditRideActivity(a, currentUserId())) return;
  const e = editOf(a);
  state.edit = {activityId: a.id, title: e?.title || '', memo: e?.memo || '', photo: e?.photo || null, photoUrl: null,
    dirty: false, saving: false, photoBusy: false, error: null, focus: field || 'title'};
  state.detailScroll = screen.scrollTop;
  go('edit');
}
function dropEdit() {
  if (state.edit?.photoUrl) URL.revokeObjectURL(state.edit.photoUrl);
  state.edit = null;
}
async function choosePhoto(file) {
  const d = state.edit;
  if (!d || !file) return;
  d.photoBusy = true; d.error = null;
  await render({focus: false});
  try {
    const photo = await compressRidePhoto(file);
    if (state.edit !== d) return;
    if (d.photoUrl) URL.revokeObjectURL(d.photoUrl);
    d.photo = photo; d.photoUrl = null; d.dirty = true;
  } catch (error) {
    if (state.edit === d) d.error = error?.code ? error.message : '사진을 처리하지 못했습니다.';
  } finally {
    if (state.edit === d) { d.photoBusy = false; await render({focus: false}); }
  }
}
async function saveEdit() {
  const d = state.edit;
  if (!d || d.saving || d.photoBusy) return;
  d.saving = true; d.error = null;
  await render({focus: false});
  try {
    await saveRideActivityEdit(d.activityId, {title: d.title, memo: d.memo, photo: d.photo}, {userId: currentUserId()});
    dropEdit();
    state.activities = null; // list + detail read the saved edit again
    state.view = 'detail';
    await render({focus: false});
    screen.scrollTop = state.detailScroll ?? 0;
    screen.querySelector('[data-action="edit"]')?.focus({preventScroll: true});
  } catch (error) {
    console.warn('MY RIDE edit save failed:', error?.name || 'unknown');
    if (state.edit !== d) return;
    d.saving = false;
    d.error = error?.name === 'NotAllowedError' ? '다른 계정의 기록은 편집할 수 없습니다.'
      : error?.name === 'QuotaExceededError' ? '기기 저장 공간이 부족합니다.' : '기기 저장소에 저장하지 못했습니다. 다시 시도해 주세요.';
    await render({focus: false});
  }
}
// Back from the edit screen: unsaved changes ask first; nothing is written when the user leaves.
function leaveEdit() {
  const d = state.edit;
  if (d?.saving || d?.photoBusy) return true;
  if (d?.dirty && !window.confirm(L('저장하지 않은 변경 사항이 있습니다. 편집을 종료할까요?'))) return true;
  dropEdit();
  state.view = 'detail';
  void render({focus: false}).then(() => {
    screen.scrollTop = state.detailScroll ?? 0;
    screen.querySelector('[data-action="edit"]')?.focus({preventScroll: true});
  });
  return true;
}

// ---- 8. SNS share card: a 1080 x 1920 PNG made on this device (no upload), previewed, then saved or shared ----
function shareView() {
  const c = state.share;
  return `${header({kicker: 'SHARE CARD', title: 'SNS 공유 카드'})}
  <main class="mr-main mr-main-dock mr-share">
    <figure class="mr-share-preview">${c.url ? `<img src="${c.url}" alt="${L('공유 카드 미리보기 (1080×1920)')}">`
      : c.error ? `<div class="mr-share-wait">${icon('error', 'mr-err')}<span>${esc(L(c.error))}</span></div>`
        : `<div class="mr-share-wait"><span class="mr-share-progress-label">${esc(L('카드 데이터를 준비하는 중…'))}</span><div class="mr-share-progress" role="progressbar" aria-label="${esc(L('공유 카드 생성 진행률'))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${c.progress}"><span style="width:${c.progress}%"></span></div><span class="mr-share-progress-value">${c.progress}%</span></div>`}</figure>
    <p class="mr-small mr-share-note" role="status">${esc(L(c.status || '카드는 이 기기에서만 만들어지며 서버에 올라가지 않습니다.'))}</p>
  </main>
  <footer class="mr-dock mr-dock-2">
    <button type="button" class="mr-btn mr-btn-ghost" data-action="card-save" ${c.url && !c.busy ? '' : 'disabled'}>${icon('download')}<span>${L('이미지 저장')}</span></button>
    <button type="button" class="mr-btn mr-btn-primary" data-action="card-share" ${c.url && !c.busy ? '' : 'disabled'}>${icon('share')}<span>${L('공유')}</span></button>
  </footer>`;
}

// Native (Android APK) plugins: @capacitor/share + @capacitor/filesystem, through the Capacitor bridge.
const nativePlugins = {};
function nativePlugin(name) {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  if (!cap?.isNativePlatform?.()) return null;
  nativePlugins[name] ||= cap.registerPlugin ? cap.registerPlugin(name) : cap.Plugins?.[name] || null;
  return nativePlugins[name];
}
const blobBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});
function cardFileName(a) {
  const d = new Date(V.activityDate(a));
  const day = Number.isFinite(d.getTime()) ? `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}` : 'ride';
  return `powderline-ride-${day}-${String(a.id).replace(/[^a-z0-9]/gi, '').slice(-6) || 'card'}.png`;
}

// Progress inside the preview placeholder while the card is made (updated in place, no re-render).
function shareProgress(percent) {
  if (!state.share) return;
  const value = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  state.share.progress = value;
  const bar = screen?.querySelector('.mr-share-progress');
  const fill = bar?.querySelector('span');
  const valueEl = screen?.querySelector('.mr-share-progress-value');
  if (bar) bar.setAttribute('aria-valuenow', String(value));
  if (fill) fill.style.width = `${value}%`;
  if (valueEl) valueEl.textContent = `${value}%`;
}
// Step durations of the last card (ms, numbers only; no GPS or personal data): prepare, fonts, track, profile, compose,
// png, total. Read with PowderlineMyRide.shareCardTiming().
let lastShareTiming = null;
const nextFrame = () => new Promise(resolve => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => resolve()) : setTimeout(resolve, 0)));

async function openShare() {
  const a = state.mapActivity;
  if (state.view !== 'detail' || !a || !canEditRideActivity(a, currentUserId())) return; // never another account's record
  if (state.share) return; // a card is already being made / shown (double tap)
  state.detailScroll = screen.scrollTop;
  const c = {activityId: a.id, blob: null, url: null, busy: true, error: null, status: null, progress: 0,
    fileName: cardFileName(a), base64: null, cacheUri: null};
  state.share = c;
  go('share');
  const started = performance.now();
  const timing = {};
  try {
    await nextFrame(); // let the progress screen paint first
    // stored analysis and the detail screen's cached series only: no lift-data request (the card draws no lift lines)
    const d = derived(a);
    const points = a.tracks.flatMap(track => track.points);
    const edit = editOf(a);
    const data = {activity: a, title: shownTitle(a), memo: edit?.memo || null, photo: edit?.photo?.blob || null,
      resort: V.resortOf(a), series: d.series, timeline: d.timeline,
      bearing: window.PowderlineAutoBearing?.elevationBearing(points)?.bearing ?? 0};
    timing.prepare = Math.round(performance.now() - started);
    shareProgress(25);
    await nextFrame();
    const canvas = await renderShareCard(data, undefined, timing);
    if (state.share !== c) return;
    shareProgress(75);
    await nextFrame();
    shareProgress(85);
    const pngStart = performance.now();
    const blob = await shareCardBlob(canvas);
    timing.png = Math.round(performance.now() - pngStart);
    timing.total = Math.round(performance.now() - started);
    lastShareTiming = {...timing};
    console.info('MY RIDE share card ms', JSON.stringify(timing));
    if (state.share !== c) return;
    shareProgress(100);
    await nextFrame();
    Object.assign(c, {blob, url: URL.createObjectURL(blob), busy: false});
  } catch (error) {
    console.warn('MY RIDE share card failed:', error?.name || 'unknown');
    if (state.share === c) Object.assign(c, {busy: false, error: '공유 카드를 만들지 못했습니다.'});
  }
  if (state.share === c && state.view === 'share') void render({focus: false});
}
function dropShare() {
  if (state.share?.url) URL.revokeObjectURL(state.share.url);
  state.share = null;
}
function leaveShare() {
  dropShare();
  state.view = 'detail';
  void render({focus: false}).then(() => {
    screen.scrollTop = state.detailScroll ?? 0;
    screen.querySelector('[data-action="share"]')?.focus({preventScroll: true});
  });
  return true;
}
function shareStatus(text) {
  if (!state.share) return;
  state.share.status = text;
  const el = screen.querySelector('.mr-share-note');
  if (el) el.textContent = text;
}
function downloadCard(c) {
  const link = Object.assign(document.createElement('a'), {href: c.url, download: c.fileName});
  document.body.appendChild(link); link.click(); link.remove();
}
// 이미지 저장: APK -> Documents/POWDERLINE (Filesystem); browsers / PWA -> a normal download.
async function saveCard() {
  const c = state.share;
  if (!c?.blob || c.busy) return;
  const fs = nativePlugin('Filesystem');
  try {
    if (fs) {
      c.busy = true; setShareButtonsBusy(true);
      await fs.requestPermissions?.().catch(() => null); // Android 9 and older ask for storage; newer versions need none
      c.base64 ||= await blobBase64(c.blob); // made once per card, reused by 공유
      await fs.writeFile({path: `POWDERLINE/${c.fileName}`, data: c.base64, directory: 'DOCUMENTS', recursive: true});
      shareStatus(`문서/POWDERLINE 폴더에 저장했습니다. (${c.fileName})`);
    } else {
      downloadCard(c);
      shareStatus('이미지를 다운로드했습니다.');
    }
  } catch (error) {
    console.warn('MY RIDE card save failed:', error?.message || error?.name || 'unknown');
    shareStatus('이미지를 저장하지 못했습니다.');
  } finally { c.busy = false; setShareButtonsBusy(false); }
}
// 이미지 저장 / 공유 buttons off while one of them runs (no second write / share sheet from a double tap)
function setShareButtonsBusy(busy) {
  screen?.querySelectorAll('[data-action="card-save"], [data-action="card-share"]').forEach(button => { button.disabled = busy || !state.share?.url; });
}
// 공유: APK -> system share sheet with the PNG (Share + a cache copy); browsers -> Web Share with the file when
// supported, else the image is downloaded instead.
async function sendCard() {
  const c = state.share;
  if (!c?.blob || c.busy) return;
  const share = nativePlugin('Share'), fs = nativePlugin('Filesystem');
  const title = 'POWDERLINE MY RIDING';
  try {
    if (share && fs) {
      c.busy = true; setShareButtonsBusy(true);
      if (!c.cacheUri) { // the PNG is written to the cache once per card; sharing again reuses it
        c.base64 ||= await blobBase64(c.blob);
        c.cacheUri = (await fs.writeFile({path: c.fileName, data: c.base64, directory: 'CACHE'})).uri;
      }
      await share.share({title, dialogTitle: L('공유 카드 보내기'), files: [c.cacheUri]});
      return;
    }
    const file = new File([c.blob], c.fileName, {type: 'image/png'});
    if (navigator.canShare?.({files: [file]})) {
      await navigator.share({files: [file], title});
      return;
    }
    downloadCard(c);
    shareStatus('이 브라우저는 이미지 공유를 지원하지 않아 이미지를 다운로드했습니다.');
  } catch (error) {
    if (error?.name === 'AbortError' || /cancel/i.test(error?.message || '')) return; // the user closed the share sheet
    console.warn('MY RIDE card share failed:', error?.message || error?.name || 'unknown');
    shareStatus('공유하지 못했습니다.');
  } finally { c.busy = false; setShareButtonsBusy(false); }
}

// A folded card: title, a short count, 상세보기 / 접기 (toggled in place, no re-render, so the map is not moved).
function fold(key, title, meta, body) {
  const open = state.folds[key];
  return `<section class="mr-card mr-pad mr-stack-sm mr-fold" data-fold="${key}">
    <div class="mr-row"><div class="mr-h2"><h3 class="mr-h2-text">${esc(L(title))}</h3>${meta ? `<span class="mr-mono">${esc(meta)}</span>` : ''}</div>
      <button type="button" class="mr-fold-btn" data-action="fold" data-fold-key="${key}" aria-expanded="${open}" aria-controls="mrFold-${key}">${L(open ? '접기' : '상세보기')}${icon(open ? 'expand_less' : 'expand_more')}</button></div>
    <div class="mr-fold-body mr-stack" id="mrFold-${key}"${open ? '' : ' hidden'}>${body}</div>
  </section>`;
}
function toggleFold(button) {
  const key = button.dataset.foldKey, open = !state.folds[key];
  state.folds[key] = open;
  screen.querySelector(`#mrFold-${key}`).hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  button.innerHTML = `${L(open ? '접기' : '상세보기')}${icon(open ? 'expand_less' : 'expand_more')}`;
}

// Readout + elevation / speed charts of one chart context (the whole ride, or one run in the modal).
function chartsBlock(c, s, range) {
  const maxSpeed = s.sportKind === 'general' ? s.totalMaxSpeedMps : s.maxSpeedMps; // general: no runs, the whole record
  return `<div class="mr-charts" data-charts>
    <div class="mr-readout" data-readout aria-live="polite">${L('시각 · 고도 · 속도')}</div>
    <div class="mr-chart-grid">
      <div class="mr-chart-row"><div class="mr-row"><b>${L('고도')}</b><span class="mr-mono mr-accent">${range ? `${V.whole(range.min)}m – ${V.whole(range.max)}m` : '—'}</span></div>${chart(c.series, 'elevation', c.x0, c.x1, c.timeline, c.activity, {fill: true})}</div>
      <div class="mr-chart-row"><div class="mr-row"><b>${L('속도')}</b><span class="mr-mono mr-ok">${maxSpeed != null ? `MAX ${V.kmh(maxSpeed)} km/h` : '—'}</span></div>${chart(c.series, 'speed', c.x0, c.x1, c.timeline, c.activity)}</div>
    </div></div>`;
}

// Shared map, location and chart area for the full GPS route and a selected RUN.
function gpsArea(activity, {slot, chartContext, summary, range, place}) {
  return `<div class="mr-gps-area">
    <div class="mr-map-slot" data-map-slot="${slot}">${routeSvg(activity, {w: 400, h: 220})}</div>
    <div class="mr-gps-location"><span>${esc(L(place || '위치 미확인'))}${range ? ` · PEAK ${V.whole(range.max)}m → BASE ${V.whole(range.min)}m` : ''}</span>
      <button type="button" class="mr-dialog-close" data-action="map-fit" aria-label="${L('경로 전체 보기')}" title="${L('경로 전체 보기')}">${icon('fit_screen')}</button></div>
    ${chartContext ? chartsBlock(chartContext, summary, range) : ''}
  </div>`;
}

function gpsModal(activity, resort, range) {
  return `<div class="mr-modal mr-gps-overlay" data-backdrop data-modal="gps" role="presentation">
    <section class="mr-dialog mr-gps-dialog" role="dialog" aria-modal="true" aria-labelledby="mrGpsTitle">
      <header class="mr-dialog-head"><h2 id="mrGpsTitle" tabindex="-1">${L('GPS 경로')}</h2></header>
      ${legend(activity)}
      ${gpsArea(activity, {slot: 'ride', chartContext: state.chart, summary: activity.summary || {}, range, place: resort?.name})}
    </section></div>`;
}

// One RUN as its own small activity (only its points, one RUN segment) for the modal's charts.
function runSlice(a, r) {
  const {trackIndex, start, end} = r.range, track = a.tracks[trackIndex];
  const points = track.points.slice(start, end + 1);
  const breaks = track.breaks.filter(b => b.afterPointIndex >= start && b.afterPointIndex < end).map(b => ({...b, afterPointIndex: b.afterPointIndex - start}));
  return {...a, id: `${a.id}#run${r.index}`, tracks: [{...track, points, breaks}],
    segments: [{type: 'RUN', trackIndex: 0, startPoint: 0, endPoint: points.length - 1, method: 'descent_merge_v4', liftId: null}]};
}

// 4:05 / 1:02:30 (no leading zero hour) so a duration fits a small tile.
const compactDuration = ms => {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const t = Math.round(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

// One RUN in a POWDERLINE-style modal: the shared 3D map shows only this run; back / Esc / 닫기 / backdrop close it.
function runModal(r) {
  const tile = (label, value, cls = '') => `<div><span>${label}</span><b class="${cls}">${value}</b></div>`;
  const slice = runSlice(state.mapActivity, r);
  const d = derived(slice);
  const xs = d.series.map(p => p.x);
  state.runChart = d.series.length ? {series: d.series, x0: Math.min(...xs), x1: Math.max(...xs), timeline: d.timeline, activity: slice, root: '.mr-run-dialog'} : null;
  const z = slice.tracks[0].points.map(q => q.elevationM).filter(v => v != null && Number.isFinite(v));
  return `<div class="mr-modal mr-gps-overlay" data-backdrop data-modal="run" role="presentation">
    <section class="mr-dialog mr-gps-dialog mr-run-dialog" role="dialog" aria-modal="true" aria-labelledby="mrRunTitle">
      <header class="mr-dialog-head"><h2 id="mrRunTitle" tabindex="-1"><span class="mr-run-no">R${r.index}</span>${esc(runTitle(r))}</h2></header>
      ${gpsArea(slice, {slot: 'run', chartContext: state.runChart, summary: {maxSpeedMps: r.maxSpeedMps},
        range: z.length ? {min: Math.min(...z), max: Math.max(...z)} : null, place: V.resortOf(state.mapActivity)?.name})}
      <div class="mr-key-stats mr-run-stats">
        ${tile(LS('거리'), val(V.km(r.distanceM), 'km'), 'mr-accent')}
        ${tile(LS('소요 시간'), esc(compactDuration(r.durationMs)))}
        ${tile(LS('최고 속도'), val(V.kmh(r.maxSpeedMps), 'km/h'))}
        ${tile(LS('평균 속도'), val(V.kmh(r.averageSpeedMps), 'km/h'))}
        ${tile(LS('하강 고도'), val(V.whole(r.descentM), 'm'))}
      </div>
    </section></div>`;
}

// ---- render / navigation ----
async function render({focus = true} = {}) {
  if (!screen || screen.hidden) return;
  let html;
  try {
    if (state.view === 'import') html = importView();
    else if (state.view === 'share') {
      if (!state.share) { state.view = 'detail'; return render({focus}); }
      html = shareView();
    } else if (state.view === 'edit') {
      const activity = state.edit && ((await loadActivities()).find(a => a.id === state.edit.activityId) || await ownedActivity(state.edit.activityId));
      if (!activity) { dropEdit(); state.view = 'list'; return render({focus}); }
      html = editView(activity);
    } else if (state.view === 'detail') {
      const activity = (await loadActivities()).find(a => a.id === state.detailId) || await ownedActivity(state.detailId);
      if (!activity) { state.view = 'list'; return render({focus}); }
      html = detailView(activity);
      state.mapActivity = activity;
      queueAnalysis(activity);
    } else {
      const all = await loadActivities();
      html = listView(all);
      all.forEach(activity => queueAnalysis(activity));
    }
  } catch (error) {
    console.warn('MY RIDE render failed:', error);
    html = `${header({kicker: 'MY RIDE', title: '내 라이딩 기록'})}<main class="mr-main"><section class="mr-card mr-pad mr-alert" role="alert">${icon('error', 'mr-err')}<div><b>${L('기기 저장소를 열 수 없습니다.')}</b><p>${L('브라우저 저장 공간 설정을 확인해 주세요.')}</p></div></section></main>`;
  }
  if (screen.hidden) return;
  const searching = document.activeElement?.dataset?.input === 'query';
  const previousScroll = screen.scrollTop;
  screen.innerHTML = html;
  screen.dataset.view = state.view;
  placeMap();
  if (searching) { const q = screen.querySelector('[data-input="query"]'); q?.focus(); q?.setSelectionRange(q.value.length, q.value.length); }
  else if (state.runModal != null) screen.querySelector('#mrRunTitle')?.focus({preventScroll: true});
  else if (state.gpsModal) screen.querySelector('#mrGpsTitle')?.focus({preventScroll: true});
  else if (focus && state.view === 'edit') { screen.scrollTop = 0; screen.querySelector(state.edit?.focus === 'memo' ? '#mrEditMemo' : '#mrEditTitle')?.focus({preventScroll: false}); }
  else if (focus) { screen.scrollTop = 0; screen.querySelector('#mrTitle')?.focus({preventScroll: true}); }
  if (!focus && (state.view === 'detail' || state.view === 'edit')) screen.scrollTop = previousScroll;
  void refreshEntry();
}

// Create the shared 3D map only when a GPS or RUN modal is opened.
function placeMap() {
  if (state.view !== 'detail' || !state.mapActivity) return;
  const runSlot = screen.querySelector('[data-map-slot="run"]');
  const run = runSlot && state.runModal != null ? derived(state.mapActivity).runs[state.runModal] : null;
  if (run) RideMap.show(runSlot, state.mapActivity, {range: run.range});
  else if (state.gpsModal && RideMap.show(screen.querySelector('[data-map-slot="ride"]'), state.mapActivity)) {
    const activity = state.mapActivity;
    void loadEstimatedLifts(activity).then(extras => {
      RideMap.setExtras(activity.id, extras);
      if (state.gpsModal && state.runModal == null && state.lastCursor?.c === state.chart && state.mapActivity?.id === activity.id)
        showAt(state.lastCursor.t, {c: state.chart});
    });
  }
}

// Synced selection: a time (from either chart, or a tapped map line) -> both chart cursors, the readout with that
// moment's activity segment (type, start - end, duration, recorded or estimated) and, for a recorded fix, the map dot.
const hm = t => new Date(t).toTimeString().slice(0, 8);
function showAt(t, {exact = false, c = activeChart()} = {}) {
  if (!c || !Number.isFinite(t)) return;
  state.lastCursor = {t, c};
  const entry = V.timelineAt(c.timeline, t);
  const hit = V.sampleAt(c.series, t);
  const plain = !c.timeline.length; // general sport: no segments, the samples alone
  const measured = Boolean((plain || entry?.measured) && hit?.sample && !hit.gap);
  const x = measured && !exact ? hit.sample.x : t;
  const at = Math.min(1, Math.max(0, (x - c.x0) / Math.max(c.x1 - c.x0, 1)));
  const root = screen.querySelector(c.root) || screen;
  root.querySelectorAll('.mr-chart-box .mr-cursor').forEach(cursor => {
    cursor.hidden = false; cursor.style.left = `${(at * 100).toFixed(2)}%`;
    cursor.style.borderLeftColor = V.SEGMENT_STYLE[entry?.type || (plain ? 'RUN' : 'UNKNOWN')].color;
  });
  const out = root.querySelector('[data-readout]');
  if (out && (entry || plain)) {
    const inferred = !measured;
    const kind = inferred ? `<em class="mr-kind is-est">${L('추정 위치·값')}</em>` : `<em class="mr-kind">${L('실제 기록')}</em>`;
    const z = inferred ? V.displayValueAt(c.series, 'elevation', t, {interpolate: true}) : hit.sample.elevation;
    const speed = inferred ? V.displayValueAt(c.series, 'speed', t, {interpolate: true}) : hit.sample.speed;
    const values = `<span>${esc(hm(t))}</span><span>${L('고도')} <b>${z == null ? '—' : `${esc(V.whole(z))} m`}</b></span><span>${L('속도')} <b>${speed == null ? '—' : `${esc(V.kmh(speed))} km/h`}</b></span>`;
    if (!entry) out.innerHTML = `${kind}${values}`; // general sport: no segment label
    else {
      const style = V.SEGMENT_STYLE[entry.type];
      out.innerHTML = `<b class="mr-seg"><i style="background:${style.color}"></i>${esc(style.label)}</b>${kind}
      <span class="mr-seg-time">${esc(hm(entry.t0))}–${esc(hm(entry.t1))} · ${esc(V.formatDuration(entry.t1 - entry.t0))}</span>${values}`;
    }
  }
  // Cursor movement never changes map camera. Inferred positions exist only in this display path.
  const fixes = derived(c.activity).fixes;
  let position = null;
  if (measured) {
    let lo = 0, hi = fixes.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (fixes[mid].t <= x) lo = mid; else hi = mid; }
    const f = Math.abs(fixes[lo].t - x) <= Math.abs(fixes[hi].t - x) ? fixes[lo] : fixes[hi];
    if (f && Math.abs(f.t - x) <= 120000) position = [f.lng, f.lat];
  } else if (entry) {
    const part = entry.estimated && derived(c.activity).extras?.find(e => e.t0 === entry.t0 && e.t1 === entry.t1);
    if (part?.coords?.length > 1) {
      const coords = part.coords, lengths = [0];
      for (let i = 1; i < coords.length; i++) lengths.push(lengths[i - 1] + V.meters({lng: coords[i - 1][0], lat: coords[i - 1][1]}, {lng: coords[i][0], lat: coords[i][1]}));
      const target = lengths.at(-1) * Math.max(0, Math.min(1, (t - entry.t0) / Math.max(1, entry.t1 - entry.t0)));
      let i = 1; while (i < lengths.length - 1 && lengths[i] < target) i++;
      const f = (target - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1]);
      position = coords[i - 1].map((v, axis) => v + (coords[i][axis] - v) * f).slice(0, 2);
    } else if (!entry.estimated) {
      const before = [...fixes].reverse().find(f => f.t <= entry.t0), after = fixes.find(f => f.t >= entry.t1);
      if (before && after && entry.t1 > entry.t0) {
        const f = Math.max(0, Math.min(1, (t - entry.t0) / (entry.t1 - entry.t0)));
        position = [before.lng + (after.lng - before.lng) * f, before.lat + (after.lat - before.lat) * f];
      }
    }
  }
  if (!position) { const last = [...fixes].reverse().find(f => f.t <= t); if (last) position = [last.lng, last.lat]; }
  RideMap.setCursor(position);
}

// the charts in the open run modal, else the ride detail's
const activeChart = () => state.runModal != null ? state.runChart : state.gpsModal ? state.chart : null;
function moveCursor(box, clientX) {
  const c = box.closest('.mr-run-dialog') ? state.runChart : state.chart;
  if (!c) return;
  const rect = box.getBoundingClientRect();
  const f = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(rect.width, 1)));
  showAt(c.x0 + f * (c.x1 - c.x0), {c});
}

// A tapped map line -> the same segment details and cursor (middle of that drawn piece's time)
RideMap.setSelectHandler(properties => {
  const t0 = Number(properties.t0), t1 = Number(properties.t1);
  if (Number.isFinite(t0) && Number.isFinite(t1)) showAt((t0 + t1) / 2, {exact: properties.estimated === true || properties.estimated === 'true'});
});

// Estimated lift rides follow their registered lift line on the map: the region's lift data (the map's loader, cached)
// and each segment's stored liftId; the line is clipped between the boarding and the get-off fixes.
async function loadEstimatedLifts(a) {
  const d = derived(a);
  if (d.extras) return d.extras;
  const rides = d.timeline.filter(e => e.estimated && e.liftId);
  if (!rides.length) { d.extras = []; return d.extras; }
  let features = [];
  try { features = (await loadLiftReference(a)).liftGeojson?.features || []; } catch { /* no lift data now: nothing drawn */ }
  const byId = new Map(features.map(feature => [String(feature.properties?.id), feature]));
  d.extras = rides.map(e => {
    const geometry = byId.get(e.liftId)?.geometry;
    const coordinates = geometry?.type === 'LineString' ? geometry.coordinates
      : geometry?.type === 'MultiLineString' ? geometry.coordinates.reduce((x, y) => y.length > x.length ? y : x, []) : null;
    const points = a.tracks[e.trackIndex].points;
    const coords = coordinates && V.clipLiftLine(coordinates, points[e.startPoint], points[e.endPoint]);
    return coords && coords.length > 1 ? {type: 'LIFT', coords, t0: e.t0, t1: e.t1, estimated: true} : null;
  }).filter(Boolean);
  return d.extras;
}

function openRun(index) {
  const run = state.mapActivity && derived(state.mapActivity).runs[index];
  if (!run || state.view !== 'detail') return;
  screen.querySelector('.mr-modal')?.remove();
  state.detailScroll = screen.scrollTop;
  state.beforeRunCamera = RideMap.camera();
  state.beforeRunCursor = state.lastCursor?.c === state.chart ? state.lastCursor.t : null;
  state.runModal = index;
  screen.insertAdjacentHTML('beforeend', runModal(run));
  placeMap();
  screen.querySelector('#mrRunTitle')?.focus({preventScroll: true});
}

function closeRun() {
  if (state.runModal == null) return false;
  const index = state.runModal;
  state.runModal = null;
  state.runChart = null;
  RideMap.setCursor(null);
  RideMap.park();
  screen.querySelector('.mr-modal')?.remove();
  RideMap.restoreCamera(state.beforeRunCamera);
  state.beforeRunCamera = null;
  if (state.gpsModal && state.beforeRunCursor != null) showAt(state.beforeRunCursor, {c: state.chart});
  state.beforeRunCursor = null;
  screen.scrollTop = state.detailScroll;
  screen.querySelector(`[data-run="${index}"]`)?.focus({preventScroll: true});
  return true;
}

function openGps() {
  if (state.view !== 'detail' || !state.mapActivity || state.gpsModal) return;
  state.detailScroll = screen.scrollTop;
  state.gpsModal = true;
  const activity = state.mapActivity;
  screen.insertAdjacentHTML('beforeend', gpsModal(activity, V.resortOf(activity), V.elevationRange(activity)));
  placeMap();
  if (state.lastCursor?.c === state.chart) showAt(state.lastCursor.t, {c: state.chart});
  screen.querySelector('#mrGpsTitle')?.focus({preventScroll: true});
}

function closeGps() {
  if (!state.gpsModal) return false;
  state.gpsModal = false;
  RideMap.setCursor(null);
  RideMap.park();
  screen.querySelector('.mr-modal[data-modal="gps"]')?.remove();
  screen.scrollTop = state.detailScroll;
  screen.querySelector('[data-action="open-gps"]')?.focus({preventScroll: true});
  return true;
}

// detailId: open straight on that record's details (RIDE ON 라이딩 종료 -> 저장); back still goes detail -> list -> close.
function open(origin, detailId = null) {
  if (!screen) return;
  state.returnFocus = origin || document.activeElement;
  state.view = detailId ? 'detail' : 'list';
  if (detailId) Object.assign(state, {detailId, pending: null});
  state.openedView = document.body.dataset.mobileView;
  preloadShareCardAssets(); // fonts + logo for the share card, once (cached)
  screen.hidden = false;
  document.body.classList.add('my-ride-open');
  void render();
  // The linked state is always the server's (skipped right after a callback return, which has just checked it).
  if (state.view === 'list' && !garminJustSettled) void refreshGarminConnection();
  garminJustSettled = false;
}
let garminJustSettled = false;

function close() {
  if (!screen || screen.hidden) return;
  screen.hidden = true;
  RideMap.destroy(); // frees the one MY RIDE map (WebGL context) with the screen
  state.runModal = null; state.gpsModal = false; state.mapActivity = null; state.chart = null;
  screen.replaceChildren();
  state.pending = null;
  state.deleteConfirm = false; state.deleting = false; state.deleteError = null; state.gpx = null;
  dropEdit();
  dropShare();
  revokePhotoUrls(); state.activities = null; // Blob URLs are rebuilt on the next open
  document.body.classList.remove('my-ride-open');
  state.returnFocus?.focus?.({preventScroll: true});
  void refreshEntry();
}

function go(view, extra = {}) { Object.assign(state, {runModal: null, gpsModal: false, gpx: null}, extra, {view}); void render(); }

// ---- GPX 경로 내보내기 (detail): one sheet in the app and the PWA. 파일 저장 = Android system save dialog (the same
// native GpxFileSaver as 내 코스 GPX) / browser download; 공유 = Android share sheet / Web Share with the file. ----
const GPX_TYPE = 'application/gpx+xml';
const kbText = bytes => !Number.isFinite(Number(bytes)) ? '' : Number(bytes) < 1024 * 1024
  ? `${Math.max(0.1, Number(bytes) / 1024).toFixed(1)} KB` : `${(Number(bytes) / 1024 / 1024).toFixed(1)} MB`;
function gpxSheet(g) {
  const busy = Boolean(g.busy);
  if (g.done) { // written and confirmed by the app: name, where, size
    return `<div class="mr-modal mr-delete-overlay" data-modal="gpx" data-backdrop role="presentation">
    <section class="mr-dialog mr-delete-dialog mr-gpx-dialog" role="dialog" aria-modal="true" aria-labelledby="mrGpxTitle" aria-describedby="mrGpxDone">
      <h2 id="mrGpxTitle">${L('GPX 파일을 저장했습니다.')}</h2>
      <div id="mrGpxDone" class="mr-gpx-done" role="status">
        <p class="mr-gpx-file">${esc(g.done.fileName)}</p>
        <p class="mr-small">${L('위치')}: ${esc(L(g.done.location))}${g.done.bytes ? ` · ${L('크기')}: ${esc(kbText(g.done.bytes))}` : ''}</p>
      </div>
      <div class="mr-delete-actions"><button type="button" class="mr-btn mr-btn-ghost mr-gpx-save" data-action="gpx-cancel">${L('확인')}</button></div>
    </section></div>`;
  }
  return `<div class="mr-modal mr-delete-overlay" data-modal="gpx" data-backdrop role="presentation">
    <section class="mr-dialog mr-delete-dialog mr-gpx-dialog" role="dialog" aria-modal="true" aria-labelledby="mrGpxTitle" aria-describedby="mrGpxFile">
      <h2 id="mrGpxTitle">${L('GPX 경로 내보내기')}</h2>
      <p id="mrGpxFile" class="mr-gpx-file">${esc(g.fileName)}</p>
      ${g.error ? `<p class="mr-err" role="alert">${esc(L(g.error))}</p>` : ''}
      ${g.ready && g.shareMode === 'none' ? `<p class="mr-small mr-gpx-note">${esc(L(GPX_WEB_SHARE_UNSUPPORTED))}</p>` : ''}
      <div class="mr-delete-actions"><button type="button" class="mr-btn mr-btn-ghost" data-action="gpx-cancel" ${busy ? 'disabled' : ''}>${L('취소')}</button>
      ${g.ready ? `<button type="button" class="mr-btn mr-btn-ghost" data-action="gpx-share" ${busy || g.shareMode === 'none' ? 'disabled aria-disabled="true"' : ''}>${L('공유')}</button>` : ''}
      <button type="button" class="mr-btn mr-btn-ghost mr-gpx-save" data-action="gpx-save" ${busy ? 'disabled' : ''}>${L(busy ? '처리 중…' : '파일 저장')}</button></div>
    </section></div>`;
}
async function gpxForDetail() {
  const activity = state.view === 'detail' ? await ownedActivity(state.detailId) : null; // own records only
  if (!activity) return null;
  const title = shownTitle(activity);
  const content = rideActivityToGpx(activity, {title});
  if (!content) return null;
  // share copies get an ASCII-safe name (some apps drop attachments with other names); the GPX inside keeps the title
  const d = new Date(V.activityDate(activity));
  const day = Number.isFinite(d.getTime()) ? `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}` : 'ride';
  const shareName = `powderline-ride-${day}-${String(activity.id).replace(/[^a-z0-9]/gi, '').slice(-6) || 'gpx'}.gpx`;
  return {content, fileName: rideGpxFileName(title, activity.startedAt || activity.importedAt), shareName};
}
// A method this app build does not have yet (older APK): fall back to the previous path.
const unimplemented = error => error?.code === 'UNIMPLEMENTED' || /not implemented/i.test(error?.message || '');
const GPX_WEB_SHARE_UNSUPPORTED = '이 브라우저에서는 GPX 파일 공유를 지원하지 않습니다. 다운로드 후 공유해 주세요.';
// Share mode of the sheet: 'native' (Android app: GpxFileSaver / Share plugins), 'web' (the browser can share this very
// GPX File: iOS / macOS Safari, ...), 'none' (e.g. Chrome on Android / Windows, whose Web Share does not take .gpx).
// The web File is built once here, so 공유 can call navigator.share() at once inside the tap (no await before it:
// waiting for IndexedDB / rendering first used up the tap's user activation -> NotAllowedError).
async function openGpxExport() {
  if (state.view !== 'detail' || state.gpx) return;
  const file = await gpxForDetail();
  const native = Boolean(nativePlugin('GpxFileSaver') || (nativePlugin('Share') && nativePlugin('Filesystem')));
  let webFile = null, shareMode = 'none';
  if (native) shareMode = 'native';
  else if (file && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
    try {
      const candidate = new File([file.content], file.fileName, {type: GPX_TYPE});
      if (navigator.canShare?.({files: [candidate]})) { webFile = candidate; shareMode = 'web'; }
    } catch { shareMode = 'none'; }
  }
  state.gpx = {fileName: file?.fileName || rideGpxFileName('POWDERLINE'), shareMode, webFile, busy: false,
    error: file ? null : '내보낼 GPS 좌표가 없습니다.', ready: Boolean(file)};
  await render({focus: false});
  screen.querySelector('[data-action="gpx-save"]')?.focus({preventScroll: true});
}
function closeGpxExport() {
  if (!state.gpx || state.gpx.busy) return false;
  state.gpx = null;
  void render({focus: false}).then(() => screen.querySelector('[data-action="export-gpx"]')?.focus({preventScroll: true}));
  return true;
}
// 공유 in a browser: navigator.share() is called synchronously in the tap, before anything is awaited.
async function shareGpxOnWeb(g) {
  if (g.shareMode !== 'web' || !g.webFile) return;
  let sharing;
  try { sharing = navigator.share({files: [g.webFile]}); } // no title / text: the file only
  catch (error) { sharing = Promise.reject(error); }
  g.busy = true; g.error = null;
  void render({focus: false});
  try {
    await sharing;
    state.gpx = null; // shared: back to the ride details
  } catch (error) {
    if (state.gpx !== g) return;
    g.busy = false;
    if (error?.name === 'AbortError') { /* the user closed the share sheet: no error */ }
    else if (error?.name === 'NotAllowedError') g.error = '공유를 시작하지 못했습니다. 다시 시도해 주세요.';
    else if (error?.name === 'TypeError' || error?.name === 'NotSupportedError' || error?.name === 'DataError') {
      g.shareMode = 'none'; // this browser refused the file after all: show the download hint instead
    } else g.error = '공유하지 못했습니다.';
    console.warn('MY RIDE GPX web share:', error?.name || 'unknown');
  }
  await render({focus: false});
}

async function runGpxExport(kind) {
  const g = state.gpx;
  if (!g || g.busy || !g.ready) return;
  if (kind === 'share' && g.shareMode !== 'native') return void shareGpxOnWeb(g); // 'none': the button is disabled
  g.busy = true; g.error = null;
  await render({focus: false});
  try {
    const file = await gpxForDetail();
    if (!file) throw Object.assign(new Error('no track'), {code: 'NO_TRACK'});
    if (kind === 'save') {
      const saver = nativePlugin('GpxFileSaver');
      if (saver?.saveGpx) {
        // Android 10+: straight to Download/POWDERLINE; older Android (or an older app build): the system save dialog
        let result = null;
        try { result = await saver.saveGpxToDownloads({content: file.content, fileName: file.fileName}); }
        catch (error) { if (!unimplemented(error)) throw error; result = {unsupported: true}; }
        if (result?.unsupported) {
          result = await saver.saveGpx({content: file.content, fileName: file.fileName});
          if (result?.saved !== true) { g.busy = false; return void render({focus: false}); } // save dialog closed: stay on the sheet
          result = {saved: true, fileName: file.fileName, location: '선택한 저장 위치', bytes: result.bytesWritten};
        }
        if (result?.saved !== true) throw new Error('not saved');
        Object.assign(g, {busy: false, done: {fileName: result.fileName || file.fileName,
          location: result.location === 'Download/POWDERLINE' ? '다운로드/POWDERLINE' : (result.location || '다운로드/POWDERLINE'), bytes: result.bytes}});
        return void render({focus: false});
      } else {
        const url = URL.createObjectURL(new Blob([file.content], {type: `${GPX_TYPE};charset=utf-8`}));
        const link = Object.assign(document.createElement('a'), {href: url, download: file.fileName});
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } else {
      const saver = nativePlugin('GpxFileSaver'), share = nativePlugin('Share'), fs = nativePlugin('Filesystem');
      let sharedNatively = false;
      if (saver) { // GPX as a file with its own MIME type and an ASCII name; the sheet only opens once the file is complete
        try { await saver.shareGpx({content: file.content, shareName: file.shareName, dialogTitle: L('GPX 경로 내보내기')}); sharedNatively = true; }
        catch (error) { if (!unimplemented(error)) throw error; }
      }
      if (sharedNatively) { /* done */ }
      else if (share && fs) {
        const written = await fs.writeFile({path: file.shareName, data: file.content, directory: 'CACHE', encoding: 'utf8'});
        await share.share({dialogTitle: L('GPX 경로 내보내기'), files: [written.uri]});
      } else {
        await navigator.share({files: [new File([file.content], file.fileName, {type: GPX_TYPE})], title: file.fileName});
      }
    }
    state.gpx = null; // done: back to the ride details
    await render({focus: false});
  } catch (error) {
    if (!state.gpx) return;
    state.gpx.busy = false;
    const cancelled = error?.name === 'AbortError' || /cancel/i.test(error?.message || '');
    if (!cancelled) {
      console.warn('MY RIDE GPX export failed:', error?.code || error?.name || 'unknown');
      state.gpx.error = error?.code === 'NO_TRACK' ? '내보낼 GPS 좌표가 없습니다.' : kind === 'save' ? 'GPX 파일을 저장하지 못했습니다.' : '공유하지 못했습니다.';
    }
    await render({focus: false});
  }
}

async function openDeleteConfirm() {
  if (state.view !== 'detail' || state.deleteConfirm) return;
  const activity = await ownedActivity(state.detailId);
  if (!activity || !canEditRideActivity(activity, currentUserId()) || state.view !== 'detail' || state.detailId !== activity.id) return;
  state.deleteConfirm = true; state.deleteError = null;
  await render({focus: false});
  screen.querySelector('[data-action="delete-cancel"]')?.focus({preventScroll: true});
}

function closeDeleteConfirm() {
  if (!state.deleteConfirm || state.deleting) return false;
  state.deleteConfirm = false; state.deleteError = null;
  void render({focus: false}).then(() => screen.querySelector('[data-action="delete"]')?.focus({preventScroll: true}));
  return true;
}

async function confirmDelete() {
  if (!state.deleteConfirm || state.deleting || state.view !== 'detail') return;
  const id = state.detailId;
  state.deleting = true; state.deleteError = null;
  await render({focus: false});
  try {
    const activity = await ownedActivity(id);
    if (!activity || !canEditRideActivity(activity, currentUserId())) throw new Error('삭제할 수 없는 기록입니다.');
    // stop its analysis first, so a result cannot be written for a deleted record
    const queued = analysisQueue.indexOf(id);
    if (queued >= 0) { analysisQueue.splice(queued, 1); analysisQueued.delete(id); }
    cancelAnalysisJob(id);
    await deleteRideActivity(id); // activity, GPS tracks, analysis and edit Blobs share one IndexedDB transaction
    state.activities = null; state.edits.delete(id);
    for (const key of derivedCache.keys()) if (key.startsWith(`${id}:`)) derivedCache.delete(key);
    revokePhotoUrls();
    RideMap.destroy(); state.mapActivity = null; state.chart = null;
    state.deleteConfirm = false; state.deleting = false; state.detailId = null;
    go('list');
  } catch (error) {
    console.warn('MY RIDE delete failed:', error?.name || 'unknown');
    state.deleting = false; state.deleteError = '기록을 삭제하지 못했습니다. 다시 시도해 주세요.';
    await render({focus: false});
    screen.querySelector('[data-action="delete-cancel"]')?.focus({preventScroll: true});
  }
}

// Back (POWDERLINE phone / browser back through app.js, Esc, import "취소"): import/detail -> list -> close.
function handleBack() {
  if (!screen || screen.hidden) return false;
  if (state.importing) return true; // never leave while the record is being written
  if (state.deleteConfirm) { closeDeleteConfirm(); return true; }
  if (state.gpx) { closeGpxExport(); return true; } // GPX sheet -> ride detail (kept while a save / share is running)
  if (closeRun()) return true; // run modal -> ride detail
  if (closeGps()) return true; // GPS modal -> ride detail
  if (state.view === 'edit') return leaveEdit(); // edit -> ride detail (asks first when unsaved)
  if (state.view === 'share') return leaveShare(); // share card -> ride detail
  if (state.view === 'list') close();
  else go('list', {pending: null});
  return true;
}

async function choose(file) {
  if (!file) return;
  const fileName = file.name;
  const step = async busy => { state.pending = {fileName, busy}; await render({focus: false}); };
  await step('파일 확인 중…');
  try {
    const format = (fileName.split('.').pop() || '').toUpperCase();
    if (!['FIT', 'TCX', 'GPX'].includes(format)) throw new RideImportError('UNSUPPORTED_FORMAT', 'unsupported');
    if (!file.size || file.size > MAX_FILE_BYTES) throw new RideImportError('INVALID_SIZE', 'size');
    const ownerId = currentUserId();
    if (!ownerId) throw new RideImportError('SIGN_IN_REQUIRED', 'sign in');
    const fingerprint = await fingerprintFile(format, file);
    const existing = await getRideActivityByFingerprint(fingerprint, ownerId); // this account's copy only
    if (existing) { state.pending = {fileName, duplicate: existing}; return; }
    const activity = await convertRideFile(file, {fingerprint});
    let analysed = activity;
    if (activity.analysisState === 'READY') {
      await step('구간 분석 중…');
      // an analysis error does not block the import: the record is saved as is and analysed again from MY RIDE
      try { analysed = {...activity, ...(await runAnalysisInWorker({activity}))}; } // preview, in the Web Worker
      catch (error) { console.warn('MY RIDE import analysis deferred:', error); analysed = activity; }
    }
    if (currentUserId() !== ownerId) throw new RideImportError('SIGN_IN_REQUIRED', 'account changed');
    state.pending = {fileName, fileBytes: file.size, activity: {...analysed, ownerId}, title: activity.name, ownerId};
  } catch (error) {
    state.pending = {fileName, error: messageFor(error)};
    console.warn('MY RIDE import failed:', error?.code || error?.name || 'unknown');
  } finally {
    if (state.view === 'import') await render({focus: false});
  }
}

async function saveImport() {
  const p = state.pending;
  if (!p?.activity || state.importing) return;
  state.importing = true;
  await render({focus: false});
  try {
    const name = (p.title || '').trim() || p.activity.name;
    if (!p.ownerId || p.ownerId !== currentUserId()) throw new Error('The signed-in account changed');
    const result = await saveRideActivity({...p.activity, ownerId: p.ownerId, name});
    state.activities = null; state.importing = false;
    go('detail', {detailId: result.activity.id, pending: null});
  } catch (error) {
    state.importing = false;
    state.pending = {fileName: p.fileName, error: messageFor(error)};
    console.warn('MY RIDE save failed:', error?.name || 'unknown');
    await render({focus: false});
  }
}

function messageFor(error) {
  if (error?.code === 'UNSUPPORTED_FORMAT') return 'FIT, TCX 또는 GPX 파일을 선택해 주세요.';
  if (error?.code === 'INVALID_SIZE') return '비어 있거나 100 MB를 넘는 파일은 가져올 수 없습니다.';
  if (error?.code === 'NO_TRACK') return 'GPS 트랙 좌표가 없습니다.';
  if (error?.code === 'SIGN_IN_REQUIRED') return '로그인한 계정으로만 가져올 수 있습니다.';
  if (typeof error?.code === 'string' && error.code.startsWith('INVALID_')) return '파일 형식 또는 데이터가 손상되었습니다.';
  if (error?.name === 'QuotaExceededError') return '기기 저장 공간이 부족합니다.';
  return '가져오기에 실패했습니다. 저장 공간과 파일을 확인해 주세요.';
}

let searchTimer = 0;
function bind() {
  // Garmin Connect logo missing / failed -> the watch icon beside it takes its place.
  screen.addEventListener('error', event => { if (event.target.matches?.('.mr-garmin-logo')) event.target.closest('.mr-garmin-panel')?.classList.add('no-logo'); }, true);
  screen.addEventListener('click', event => {
    if (event.target.matches?.('.mr-modal[data-backdrop]')) { if (event.target.dataset.modal === 'delete') closeDeleteConfirm(); else if (event.target.dataset.modal === 'gpx') closeGpxExport(); else if (!closeRun()) closeGps(); return; }
    const el = event.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const {action, id} = el.dataset;
    if (action === 'close') close();
    else if (action === 'back') handleBack();
    else if (action === 'open-import') go('import', {pending: null});
    else if (action === 'export-gpx') void openGpxExport();
    else if (action === 'gpx-cancel') closeGpxExport();
    else if (action === 'gpx-save') void runGpxExport('save');
    else if (action === 'gpx-share') void runGpxExport('share');
    else if (action === 'garmin-connect') void connectGarmin();
    else if (action === 'garmin-disconnect') {
      // never without the user's confirmation
      if (window.confirm(L('Garmin Connect 연결을 해제할까요? 새 Garmin 활동은 더 이상 MY RIDE로 가져오지 않습니다. 이미 가져온 기록은 그대로 남습니다.'))) void disconnectGarmin();
    } else if (action === 'garmin-sync') {
      if (!garminState().syncing) void syncGarminNow().then(() => { invalidate(); void refreshEntry(); }); // list, count and size
    }
    else if (action === 'open-detail') go('detail', {detailId: id, pending: null});
    else if (action === 'open-run') openRun(Number(el.dataset.run));
    else if (action === 'open-gps') openGps();
    else if (action === 'retry-analysis' && state.detailId) retryAnalysis(state.detailId);
    else if (action === 'map-fit') RideMap.fit({animate: true});
    else if (action === 'fold') toggleFold(el);
    else if (action === 'all') { state.filters = ALL_FILTERS(); void render({focus: false}); }
    else if (action === 'sort') { state.filters.order = state.filters.order === 'desc' ? 'asc' : 'desc'; void render({focus: false}); }
    else if (action === 'save-import') void saveImport();
    else if (action === 'edit') openEdit(el.dataset.focusField);
    else if (action === 'share') void openShare();
    else if (action === 'delete') void openDeleteConfirm();
    else if (action === 'delete-cancel') closeDeleteConfirm();
    else if (action === 'delete-confirm') void confirmDelete();
    else if (action === 'card-save') void saveCard();
    else if (action === 'card-share') void sendCard();
    else if (action === 'save-edit') void saveEdit();
    else if (action === 'photo-remove' && state.edit) {
      if (state.edit.photoUrl) URL.revokeObjectURL(state.edit.photoUrl);
      Object.assign(state.edit, {photo: null, photoUrl: null, dirty: true, error: null});
      void render({focus: false});
    }
  });
  screen.addEventListener('input', event => {
    const input = event.target;
    if (input.dataset.input === 'query') {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.filters.query = input.value; void render({focus: false}); }, 200);
    } else if (input.dataset.input === 'title' && state.pending) { state.pending.title = input.value; state.pending.titleEdited = true; } // untouched = the file's own name is saved (shown translated only)
    else if (state.edit && (input.dataset.input === 'edit-title' || input.dataset.input === 'edit-memo')) {
      state.edit[input.dataset.input === 'edit-title' ? 'title' : 'memo'] = input.value;
      state.edit.dirty = true;
      const count = screen.querySelector('[data-memo-count]');
      if (count && input.dataset.input === 'edit-memo') count.textContent = `${input.value.length}/${RIDE_EDIT_LIMITS.memo}`;
    }
  });
  screen.addEventListener('change', event => {
    const input = event.target;
    if (input.dataset.input === 'year') { state.filters.year = input.value; void render({focus: false}); return; }
    if (input.dataset.input === 'type') { state.filters.type = input.value; void render({focus: false}); return; }
    if (input.dataset.input === 'edit-photo') { const photo = input.files?.[0]; input.value = ''; void choosePhoto(photo); return; }
    if (input.dataset.input !== 'file') return;
    const file = input.files?.[0];
    input.value = '';
    void choose(file);
  });
  // Charts: touch / pen drag (pointer capture) and mouse hover or drag move the shared cursor; vertical scroll stays free.
  let dragging = null;
  screen.addEventListener('pointerdown', event => {
    const box = event.target.closest('.mr-chart-box');
    if (!box) return;
    dragging = box;
    try { box.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
    moveCursor(box, event.clientX);
  });
  screen.addEventListener('pointermove', event => {
    const box = dragging || (event.pointerType === 'mouse' ? event.target.closest('.mr-chart-box') : null);
    if (box) moveCursor(box, event.clientX);
  });
  const endDrag = () => { dragging = null; };
  screen.addEventListener('pointerup', endDrag);
  screen.addEventListener('pointercancel', endDrag);
  screen.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); handleBack(); } });
  document.addEventListener('click', event => {
    const entry = event.target.closest('[data-mr-open]');
    if (entry) {
      event.preventDefault();
      if ($('pcAccountModal') && !$('pcAccountModal').hidden) $('pcAccountCloseBtn')?.click();
      open(entry);
      return;
    }
    if (event.target.closest('.mobile-hud-bottom-nav .mobile-nav-item')) close(); // another tab leaves MY RIDE
  });
}

function initialize() {
  screen = $('myRideScreen');
  if (!screen) return;
  bind();
  void refreshEntry();
  setTimeout(resumePendingAnalyses, 5000); // unfinished analyses: after the app has started (map, weather first)
  // Language switch (i18n.js): draw the open screen / the account entry again in the new language (data unchanged).
  onGarminChange(() => { if (screen && !screen.hidden && state.view === 'list') void render({focus: false}); });
  setGarminImporter({file: importGarminFile, summary: importGarminSummary,
    unowned: listUnownedGarminActivities,
    claim: async (ids, owner) => {
      if (owner !== currentUserId() || closedOwners.has(owner)) return {claimed: 0};
      const result = await claimRideActivities(ids, owner);
      if (result.claimed) { invalidate(); void refreshEntry(); if (screen && !screen.hidden && state.view === 'list') void render({focus: false}); }
      return result;
    }});
  try { localStorage.removeItem(ANALYSIS_RUNS_KEY); } catch { /* older device-wide retry counters */ }
  window.addEventListener('powderline:accountchange', () => { syncAccount(); });
  // Back from Garmin authorization (same-window redirect): show MY RIDE with the server-confirmed result.
  void consumeGarminReturn().then(handled => { if (handled && screen.hidden) { garminJustSettled = true; open(null); } });
  window.addEventListener('powderline:languagechange', () => { if (screen && !screen.hidden) void render({focus: false}); else void refreshEntry(); });
  // The app switched to another screen (tab, deep link, notification): leave MY RIDE.
  new MutationObserver(() => { if (document.body.dataset.mobileView !== state.openedView) close(); })
    .observe(document.body, {attributes: true, attributeFilter: ['data-mobile-view']});
}

if (typeof window !== 'undefined') {
  window.PowderlineRideActivity = Object.freeze({saveRideOnRecording: saveAndAnalyzeRideOn,
    // Account deletion (app.js, after the server confirmed it): stops this account's Garmin import and analyses, then
    // deletes its records with their title / memo / photo and its retry state. Ownerless older records and other
    // accounts' records stay. Resolves {ok, remaining} after re-counting what is left.
    deleteOwnerData: async uid => {
      if (!uid) return {ok: false, remaining: null};
      closedOwners.add(uid);
      closeRideActivityOwner(uid);
      closeGarminAccount(uid);
      for (const id of [...analysisQueued]) if (analysisOwner.get(id) === uid) { try { cancelAnalysisJob(id); } catch { /* not running */ } }
      for (let i = analysisQueue.length - 1; i >= 0; i--) if (analysisOwner.get(analysisQueue[i]) === uid) analysisQueue.splice(i, 1);
      try { localStorage.removeItem(`${ANALYSIS_RUNS_KEY}.${uid}`); } catch { /* storage unavailable */ }
      await deleteOwnerRideActivities(uid);
      const remaining = await countOwnerRideActivities(uid);
      state.activities = null; state.edits = new Map(); state.editsUser = null; revokePhotoUrls();
      if (screen && !screen.hidden) close();
      void refreshEntry();
      return {ok: remaining === 0, remaining};
    }});
  window.PowderlineMyRide = Object.freeze({open, close, handleBack, isOpen: () => Boolean(screen && !screen.hidden),
    openDetail: id => { if (!screen || !id) return false; if (!screen.hidden) go('detail', {detailId: id, pending: null}); else open(null, id); return true; },
    mapStats: RideMap.stats, // diagnostics: the one shared map (instances / creations / shown lines)
    shareCardTiming: () => (lastShareTiming ? {...lastShareTiming} : null)}); // last share card step times (ms)
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
  else initialize();
}
