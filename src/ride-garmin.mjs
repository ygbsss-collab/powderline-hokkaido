// MY RIDE Garmin account connection. Garmin credentials and tokens stay on the server.
const listeners = new Set();
const CALLBACK_ORIGIN = 'https://lxfsvhwibiaspnaduhri.supabase.co';
// permission / reauthRequired / stored / waiting come from garmin-status (server state); syncing = auto import running.
const garmin = {status: 'disconnected', notice: null, userId: null, permission: null, reauthRequired: false,
  stored: 0, waiting: 0, syncing: false};
let importer = null; // {file, summary} provided by MY RIDE (keeps this module free of storage code)
let syncRun = null;
let activePopup = null;
let waitTimer = null;
let generation = 0;
let accountEpoch = 0;
let pendingReturn = null; // {result, reason} from the callback's redirect (?garmin=...), consumed once signed in
let returnWait = null;

export const GARMIN_STATUS = Object.freeze({
  DISCONNECTED: 'disconnected', CONNECTING: 'connecting', CONNECTED: 'connected',
  FAILED: 'failed', DISCONNECTING: 'disconnecting',
});

function set(patch) {
  Object.assign(garmin, patch);
  listeners.forEach(fn => fn(garmin));
}

function userId() { try { return window.PowderlineAccount?.userId?.() || null; } catch { return null; } }
function invoke(name, body) {
  const call = window.PowderlineAccount?.invokeGarmin;
  if (!call || !userId()) throw new Error('Garmin requires an online POWDERLINE sign-in');
  return call(name, body);
}
function resetIfUserChanged() {
  const current = userId();
  if (current !== garmin.userId) {
    const previous = garmin.userId;
    if (previous) {
      try { localStorage.removeItem(`${MEMORY_KEY}.${previous}`); } catch {}
      claimedThisSession.delete(previous);
      pendingReturn = null;
      activePopup = null;
      appAttempt = null;
      lastNativeReturn = null;
      ignoreOrphanNativeReturn = true;
      clearTimeout(resumeTimer);
    }
    accountEpoch++;
    generation++;
    clearTimeout(waitTimer);
    syncRun = null;
    set({status: GARMIN_STATUS.DISCONNECTED, notice: null, userId: current, permission: null, reauthRequired: false,
      stored: 0, waiting: 0, syncing: false});
  }
}
export function garminState() { resetIfUserChanged(); return garmin; }
// Android APK uses a private native auth tab; PWA / PC keeps its same-window flow.
function nativeApp() { try { return Boolean(window.Capacitor?.isNativePlatform?.()); } catch { return false; } }
export function onGarminChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function refreshGarminConnection() {
  resetIfUserChanged();
  if (!garmin.userId || garmin.status === GARMIN_STATUS.CONNECTING || garmin.status === GARMIN_STATUS.DISCONNECTING) return;
  const request = ++generation, owner = garmin.userId;
  try {
    const {data, error} = await invoke('garmin-status');
    if (error || typeof data?.connected !== 'boolean') throw new Error('Status unavailable');
    if (request !== generation || owner !== userId()) return;
    if (!data.connected) return set({status: GARMIN_STATUS.DISCONNECTED, notice: null, permission: null,
      reauthRequired: false, stored: 0, waiting: 0});
    const permission = ['granted', 'denied', 'unknown'].includes(data.permission) ? data.permission : null;
    const reauthRequired = data.reauthRequired === true;
    set({status: GARMIN_STATUS.CONNECTED, permission, reauthRequired, stored: Number(data.stored) || 0,
      waiting: Number(data.waiting) || 0, notice: connectionNotice(permission, reauthRequired)});
    // Every status check syncs while the permission is granted: summary-only activities are not in the stored count.
    // Older MY RIDE records of this account (saved before records carried an owner) are claimed first, then synced.
    if (!reauthRequired && permission === 'granted') void claimOwnGarminRecords().finally(() => { void syncGarminActivities(); });
    else void claimOwnGarminRecords();
  } catch {
    if (request === generation && owner === userId()) set({status: GARMIN_STATUS.FAILED, notice: 'Garmin 연결 상태를 확인하지 못했습니다.'});
  }
}

if (typeof window !== 'undefined') window.addEventListener('message', event => {
  if (event.origin !== CALLBACK_ORIGIN || event.data?.type !== 'powderline:garmin-oauth') return;
  if (garmin.status !== GARMIN_STATUS.CONNECTING) return;
  clearTimeout(waitTimer);
  activePopup = null;
  if (event.data.connected === true) {
    set({status: GARMIN_STATUS.DISCONNECTED, notice: null});
    void refreshGarminConnection(); // A callback message alone never establishes the UI's linked state.
  } else {
    set({status: GARMIN_STATUS.FAILED, notice: 'Garmin Connect 연결에 실패했습니다. 다시 시도해 주세요.'});
  }
});

export async function connectGarmin() {
  resetIfUserChanged();
  if (!garmin.userId) return set({status: GARMIN_STATUS.FAILED, notice: 'Garmin 연결은 로그인 후 이용할 수 있습니다.'});
  if (garmin.status === GARMIN_STATUS.CONNECTING || garmin.status === GARMIN_STATUS.DISCONNECTING) return;
  const request = ++generation, owner = garmin.userId;
  const native = nativeApp();
  const authTab = native ? window.Capacitor?.Plugins?.GarminAuthTab : null;
  set({status: GARMIN_STATUS.CONNECTING, notice: null});
  try {
    if (native) {
      if (!authTab?.checkSupport || !authTab?.open || !authTab?.addListener) throw new Error('UNSUPPORTED_BROWSER');
      registerAppHooks();
      if (!authTabListenerReady) throw new Error('NATIVE_BRIDGE_UNAVAILABLE');
      await authTabListenerReady;
      const support = await authTab.checkSupport();
      if (!support?.authTabSupported || !support?.ephemeralSupported) throw new Error('UNSUPPORTED_BROWSER');
      if (request !== generation || owner !== userId()) return;
    }
    const {data, error} = await invoke('garmin-oauth-start', native ? {appReturn: 'android-deep-link-v1'} : {});
    if (error || typeof data?.authorizationUrl !== 'string') throw new Error('OAuth start unavailable');
    const destination = new URL(data.authorizationUrl);
    if (destination.origin !== 'https://connect.garmin.com' || destination.pathname !== '/oauth2Confirm') {
      throw new Error('Unexpected Garmin authorization URL');
    }
    if (request !== generation || owner !== userId()) return;
    if (!native) { window.location.assign(destination.href); return; } // PWA / PC: returns via the callback's redirect
    // Android APK: the HTTPS server callback still returns through the registered app scheme.
    appAttempt = {request, owner, left: false, privateTab: true};
    lastNativeReturn = null;
    ignoreOrphanNativeReturn = false;
    await authTab.open({url: destination.href});
    // The server's OAuth attempt expires after 10 minutes: no attempt waits longer than that.
    waitTimer = setTimeout(() => {
      if (request !== generation || garmin.status !== GARMIN_STATUS.CONNECTING) return;
      appAttempt = null;
      set({status: GARMIN_STATUS.FAILED, notice: 'Garmin 연결 시간이 초과되었습니다. 다시 시도해 주세요.'});
    }, 11 * 60 * 1000);
  } catch (error) {
    appAttempt = null;
    if (error?.code === 'UNSUPPORTED_BROWSER' || error?.message === 'UNSUPPORTED_BROWSER') {
      if (request === generation && owner === userId()) set({status: GARMIN_STATUS.FAILED,
        notice: '비공개 Garmin 인증 탭을 지원하는 브라우저가 없습니다. Chrome을 설치하거나 최신 버전으로 업데이트한 뒤 다시 시도해 주세요.'});
      return;
    }
    if (request === generation && owner === userId()) set({status: GARMIN_STATUS.FAILED, notice: 'Garmin Connect 연결을 시작하지 못했습니다.'});
  }
}

export async function disconnectGarmin() {
  resetIfUserChanged();
  if (garmin.status !== GARMIN_STATUS.CONNECTED) return;
  const request = ++generation, owner = garmin.userId;
  set({status: GARMIN_STATUS.DISCONNECTING, notice: null});
  try {
    const {data, error} = await invoke('garmin-disconnect');
    if (error || data?.connected !== false) throw new Error('Disconnect unavailable');
    if (request === generation && owner === userId()) set({status: GARMIN_STATUS.DISCONNECTED, notice: 'Garmin Connect 연결을 해제했습니다.'});
  } catch {
    if (request === generation && owner === userId()) set({status: GARMIN_STATUS.CONNECTED, notice: 'Garmin Connect 연결을 해제하지 못했습니다. 다시 시도해 주세요.'});
  }
}

export function clearGarminNotice() { if (garmin.notice) set({notice: null}); }

// 가져오기 버튼 (connected card): the same import as the automatic one, on demand (the app may stay open for hours).
// Activities Garmin pushed meanwhile are fetched from the server; a run already in progress is joined, not repeated.
// Resolves {ok}; the card notice says what happened (counts, nothing new, or the error).
export async function syncGarminNow() {
  resetIfUserChanged();
  if (garmin.status !== GARMIN_STATUS.CONNECTED) return {ok: false};
  if (garmin.reauthRequired || garmin.permission !== 'granted') {
    set({notice: connectionNotice(garmin.permission, garmin.reauthRequired)});
    return {ok: false};
  }
  const owner = garmin.userId;
  const epoch = accountEpoch;
  const result = await syncGarminActivities();
  if (owner !== userId() || epoch !== accountEpoch) return {ok: false};
  if (result?.error) return {ok: false}; // notice already set: 'Garmin 활동 목록을 확인하지 못했습니다.'
  if (!result?.counts || !resultNotice(result.counts)) set({notice: '새로 가져올 Garmin 기록이 없습니다.'});
  return {ok: true};
}

// ---- return from the Garmin callback (HTTP 302 to this page with ?garmin=connected|failed&reason=...) ----
const RETURN_NOTICES = {
  denied: 'Garmin Connect 연결이 취소되었습니다.',
  permission: 'Garmin 활동 데이터 공유 권한이 필요합니다. 다시 연결해 주세요.',
};
function parseGarminReturn(params) {
  const result = params.get('garmin');
  if (result !== 'connected' && result !== 'failed') return null;
  const reason = params.get('reason') || '';
  return {result, reason: /^[a-z_]{1,32}$/.test(reason) ? reason : ''};
}
function readGarminReturn() {
  if (typeof window === 'undefined' || !window.location?.search) return null;
  const url = new URL(window.location.href);
  const returned = parseGarminReturn(url.searchParams);
  if (!returned) return null;
  url.searchParams.delete('garmin');
  url.searchParams.delete('reason');
  try { history.replaceState(history.state, '', url.pathname + url.search + url.hash); } catch {}
  return returned;
}

// The redirect only says how the attempt ended; the linked state always comes from garmin-status.
// result 'unconfirmed' = the APK came back to the foreground without the deep link (cancelled, closed, or a browser
// that did not open the app): one status check decides.
async function settleGarminReturn() {
  const returned = pendingReturn;
  if (!returned || !userId()) return false;
  const owner = userId();
  pendingReturn = null;
  resetIfUserChanged();
  const epoch = accountEpoch;
  if (garmin.status === GARMIN_STATUS.CONNECTING) { // the APK attempt ends here (the status check skips CONNECTING)
    generation++;
    clearTimeout(waitTimer);
    set({status: GARMIN_STATUS.DISCONNECTED, notice: null});
  }
  await refreshGarminConnection();
  if (owner !== userId() || epoch !== accountEpoch) return false;
  if (garmin.status === GARMIN_STATUS.CONNECTED) return true;
  if (garmin.status === GARMIN_STATUS.FAILED && returned.result !== 'failed') return true; // status check failed: its notice stays
  if (returned.result === 'failed') {
    set({status: GARMIN_STATUS.FAILED, notice: RETURN_NOTICES[returned.reason] || 'Garmin Connect 연결에 실패했습니다. 다시 시도해 주세요.'});
  } else if (returned.result === 'unconfirmed') {
    set({status: GARMIN_STATUS.DISCONNECTED, notice: 'Garmin 인증이 완료되지 않았습니다. 다시 연결해 주세요.'});
  }
  return true;
}

// Resolves with true when a callback return was handled (the session is restored asynchronously after load).
export function consumeGarminReturn() {
  if (!pendingReturn) return Promise.resolve(false);
  if (!returnWait) returnWait = new Promise(resolve => {
    const started = Date.now();
    const tick = () => {
      if (userId()) { settleGarminReturn().then(resolve, () => resolve(false)); return; }
      if (Date.now() - started > 20000) { pendingReturn = null; resolve(false); return; }
      setTimeout(tick, 300);
    };
    tick();
  }).finally(() => { returnWait = null; }); // a later APK return in the same session is handled again
  return returnWait;
}

// ---- Android APK: return from the system browser ----
// appAttempt: the APK attempt waiting for the browser ({request, left}); left = the app went to the background.
let appAttempt = null;
let resumeTimer = null;
let lastNativeReturn = null;
let ignoreOrphanNativeReturn = false;
const APP_RETURN = /^com\.powderline\.hokkaido:\/\/garmin\/?(?:\?([^#]*))?(?:#.*)?$/i;
function endAppAttempt(returned) {
  appAttempt = null;
  clearTimeout(resumeTimer);
  if (pendingReturn || returnWait) return; // a return is already being settled (deep link + resume, launch URL + appUrlOpen)
  pendingReturn = returned;
  void consumeGarminReturn();
}
function handleAppUrl(href) {
  const match = typeof href === 'string' ? APP_RETURN.exec(href) : null;
  const returned = match ? parseGarminReturn(new URLSearchParams(match[1] || '')) : null;
  if (!returned || href === lastNativeReturn) return;
  if (ignoreOrphanNativeReturn && !appAttempt) return;
  if (appAttempt && appAttempt.owner !== userId()) return;
  lastNativeReturn = href; // Activity callback and Android deep-link intent may deliver the same URL.
  endAppAttempt(returned);
}
function handleAppState(isActive) {
  if (!appAttempt || garmin.status !== GARMIN_STATUS.CONNECTING) return;
  if (appAttempt.privateTab) return; // Auth Tab supplies its own success/cancel callback; avoid racing it on resume.
  if (!isActive) { appAttempt.left = true; clearTimeout(resumeTimer); return; }
  if (!appAttempt.left) return;
  // Back in the foreground: give the deep link (delivered around the same moment) a short head start, then check once.
  clearTimeout(resumeTimer);
  const attempt = appAttempt;
  resumeTimer = setTimeout(() => { if (appAttempt === attempt) endAppAttempt({result: 'unconfirmed', reason: ''}); }, 1500);
}
let appHooks = false;
let authTabListenerReady = null;
function registerAppHooks() {
  if (appHooks || !nativeApp()) return;
  const app = window.Capacitor?.Plugins?.App;
  if (!app?.addListener) return;
  appHooks = true; // once per page load: no duplicate listeners
  try {
    app.addListener('appUrlOpen', event => handleAppUrl(event?.url));
    app.addListener('appStateChange', state => handleAppState(state?.isActive === true));
    const authTab = window.Capacitor?.Plugins?.GarminAuthTab;
    authTabListenerReady = authTab?.addListener?.('authResult', event => {
      if (event?.url) handleAppUrl(event.url);
      else if (event?.cancelled && appAttempt && appAttempt.owner === userId()) {
        endAppAttempt({result: 'unconfirmed', reason: ''});
      }
    }) || Promise.resolve(null);
    // App started by the deep link (killed while the browser was open): the launch URL carries the result.
    Promise.resolve(app.getLaunchUrl?.()).then(launch => handleAppUrl(launch?.url), () => {});
  } catch (error) {
    appHooks = false;
    console.warn('Garmin app return listeners unavailable:', error?.name || 'unknown');
  }
}

if (typeof window !== 'undefined') {
  pendingReturn = readGarminReturn();
  registerAppHooks();
  window.addEventListener('powderline:accountchange', () => {
    const previous = garmin.userId;
    resetIfUserChanged();
    if (garmin.userId && garmin.userId !== previous) void refreshGarminConnection();
  });
  // Back from the Garmin page via the browser history (bfcache): the attempt was abandoned.
  window.addEventListener('pageshow', event => {
    if (event.persisted && garmin.status === GARMIN_STATUS.CONNECTING && !activePopup) {
      generation++;
      clearTimeout(waitTimer);
      set({status: GARMIN_STATUS.DISCONNECTED, notice: null});
      void refreshGarminConnection();
    }
  });
}

// ---- connection state notices (permission is kept apart from the OAuth credentials on the server) ----
function connectionNotice(permission, reauthRequired) {
  if (reauthRequired) return 'Garmin 연결이 만료되었습니다. 연결을 해제한 뒤 다시 연결해 주세요.';
  if (permission === 'denied') return 'Garmin Connect에서 POWDERLINE의 활동 데이터 공유를 허용해 주세요.';
  if (permission === 'unknown') return 'Garmin 활동 공유 권한을 확인하고 있습니다. 잠시 후 다시 확인합니다.';
  return null;
}

// ---- MY RIDE automatic import of activities Garmin pushed to the server ----
export function setGarminImporter(fns) {
  importer = fns && typeof fns.file === 'function' && typeof fns.summary === 'function' ? fns : null;
}

// ---- account separation: ownerless Garmin records saved on this device before records carried an owner ----
// Their Garmin activity keys are sent to garmin-activities {action:'owned'} (the signed-in user's JWT); the server answers
// only which of them are this user's. Those records (and their title / memo / photo) are given to this account in one
// IndexedDB transaction; the others stay ownerless and untouched. Once per account per app session; an older server
// (no 'owned' action) changes nothing.
const claimedThisSession = new Set();
async function claimOwnGarminRecords() {
  const owner = garmin.userId;
  const epoch = accountEpoch;
  if (!owner || claimedThisSession.has(owner) || closedAccounts.has(owner) || typeof importer?.unowned !== 'function' || typeof importer?.claim !== 'function') return;
  claimedThisSession.add(owner);
  try {
    const unowned = await importer.unowned();
    if (!Array.isArray(unowned) || !unowned.length || owner !== userId() || epoch !== accountEpoch) return;
    const owned = new Set();
    const keys = [...new Set(unowned.map(item => item.activityKey))];
    for (let i = 0; i < keys.length; i += 500) {
      const data = await garminCall({action: 'owned', keys: keys.slice(i, i + 500)});
      if (owner !== userId() || epoch !== accountEpoch) return;
      for (const key of Array.isArray(data?.keys) ? data.keys : []) owned.add(key);
    }
    const ids = unowned.filter(item => owned.has(item.activityKey)).map(item => item.id);
    if (ids.length && owner === userId() && epoch === accountEpoch) await importer.claim(ids, owner);
  } catch (error) { console.warn('Garmin record owner check skipped:', error?.name || 'unknown'); }
}

// Account deleted on this device: no Garmin work may write for it any more (import history, records).
const closedAccounts = new Set();
export function closeGarminAccount(uid) {
  if (!uid) return;
  closedAccounts.add(uid);
  if (garmin.userId === uid) { generation++; clearTimeout(waitTimer); }
  try { localStorage.removeItem(`${MEMORY_KEY}.${uid}`); } catch { /* storage unavailable */ }
}

// Every Garmin activity type is imported, with or without GPS (MY RIDE picks the analysis: winter types get lift / run
// analysis, other types general GPS statistics, no GPS = Garmin statistics only). importer.file answers
// {result: 'imported' | 'updated' | 'duplicate' | 'unreadable', reason}; importer.summary 'imported' | 'updated' |
// 'duplicate' (unchanged) | null.

async function garminCall(body) {
  const {data, error} = await invoke('garmin-activities', body);
  if (error) throw new Error('Garmin activities unavailable');
  return data;
}

// Outcomes already handled on this device, so an activity without GPS or an unreadable file is neither retried on every
// MY RIDE visit nor announced again. The server keeps the same outcome (report) and decides later retries itself.
// Per account since account separation: powderline.garminImport.v1.<uid> (the older device-wide key is dropped once;
// it only paced retries, the server keeps the real outcome).
const MEMORY_KEY = 'powderline.garminImport.v1';
try { if (typeof localStorage !== 'undefined') localStorage.removeItem(MEMORY_KEY); } catch { /* storage unavailable */ }
const MEMORY_DAYS = 100; // longer than the server's 90-day file limit
const RETRY_UNREADABLE_MS = 24 * 3600 * 1000, MAX_UNREADABLE = 3, RETRY_FAILED_MS = 30 * 60 * 1000;
function readMemory(owner) {
  try {
    const memory = JSON.parse(localStorage.getItem(`${MEMORY_KEY}.${owner}`) || '{}');
    const cutoff = Date.now() - MEMORY_DAYS * 86400000;
    for (const [id, entry] of Object.entries(memory)) if (!(entry?.t > cutoff)) delete memory[id];
    return memory;
  } catch { return {}; }
}
function writeMemory(owner, memory) {
  if (!owner || closedAccounts.has(owner) || owner !== userId()) return;
  try { localStorage.setItem(`${MEMORY_KEY}.${owner}`, JSON.stringify(memory)); } catch { /* storage full or blocked */ }
}
function dueOnThisDevice(entry) {
  if (!entry) return true;
  if (entry.o === 'unreadable') return entry.n < MAX_UNREADABLE && Date.now() - entry.t >= RETRY_UNREADABLE_MS;
  if (entry.o === 'failed') return Date.now() - entry.t >= RETRY_FAILED_MS;
  return true;
}

async function importOne(item, owner) {
  const link = await garminCall({action: 'file', id: item.id});
  if (typeof link?.url !== 'string' || typeof link?.fileName !== 'string') throw new Error('Garmin file unavailable');
  const response = await fetch(link.url, {cache: 'no-store'});
  if (!response.ok) throw new Error('Garmin file download failed');
  const file = new File([await response.blob()], link.fileName, {type: 'application/octet-stream'});
  return await importer.file(file, item, owner);
}

// Result notice parts ({text, values}): every outcome of the run is reported, none ends silently.
function resultNotice(counts) {
  const parts = [];
  if (counts.imported) parts.push({text: '활동 {0}개를 가져왔습니다.', values: [counts.imported]});
  if (counts.updated) parts.push({text: '기록 {0}개에 Garmin 상세 데이터를 추가했습니다.', values: [counts.updated]});
  if (counts.unreadable) parts.push({text: '활동 파일 {0}개를 읽을 수 없습니다.', values: [counts.unreadable]});
  if (counts.duplicate) parts.push({text: '이미 가져온 활동 {0}개는 건너뛰었습니다.', values: [counts.duplicate]});
  if (counts.failed) parts.push({text: '활동 {0}개를 가져오지 못했습니다. 다음에 다시 시도합니다.', values: [counts.failed]});
  return parts.length ? parts : null;
}

// One run at a time. Activities whose file has not arrived get a summary record first. Each due file: download (signed
// URL) -> MY RIDE record (same Garmin activity = same record) -> imported / updated / duplicate: confirm, which deletes
// the server copy; unreadable: reported, the server keeps the file (90-day limit) for a later retry or the user's
// export; a transient failure stays for the next run.
export function syncGarminActivities() {
  if (syncRun) return syncRun;
  // Activity data is used only after ACTIVITY_EXPORT is confirmed (the server enforces the same rule).
  if (!importer || garmin.status !== GARMIN_STATUS.CONNECTED || garmin.permission !== 'granted' || garmin.reauthRequired
      || !garmin.userId || closedAccounts.has(garmin.userId)) {
    return Promise.resolve({imported: 0, skipped: true});
  }
  const owner = garmin.userId;
  const epoch = accountEpoch;
  const run = (async () => {
    const counts = {imported: 0, updated: 0, duplicate: 0, unreadable: 0, failed: 0};
    set({syncing: true});
    try {
      const data = await garminCall({action: 'list'});
      if (owner !== userId() || epoch !== accountEpoch) return {imported: 0, skipped: true};
      const memory = readMemory(owner);
      const all = Array.isArray(data?.items) ? data.items : [];
      // Summary only so far (file pending or never sent): a basic record with the Garmin statistics received; a summary
      // that arrived after the file (imported / duplicate / skipped rows) completes the existing record.
      for (const item of all.filter(entry => ['awaiting_file', 'pending_download', 'downloading', 'failed',
        'imported', 'duplicate', 'skipped'].includes(entry?.status))) {
        if (owner !== userId() || epoch !== accountEpoch) break;
        try {
          const outcome = await importer.summary(item, owner);
          if (outcome === 'imported' || outcome === 'updated') counts[outcome]++;
        } catch (error) { console.warn('Garmin summary deferred:', error?.name || 'unknown'); }
      }
      const items = all
        .filter(item => item?.status === 'stored' || (item?.status === 'import_failed' && item.retryDue === true))
        .filter(item => dueOnThisDevice(memory[item.id]));
      for (const item of items) {
        if (owner !== userId() || epoch !== accountEpoch) break;
        try {
          const {result, reason = null} = await importOne(item, owner);
          if (owner !== userId() || epoch !== accountEpoch) break;
          if (result === 'imported' || result === 'updated' || result === 'duplicate') {
            await garminCall({action: 'complete', id: item.id, result: result === 'duplicate' ? 'duplicate' : 'imported'});
            delete memory[item.id];
          } else {
            // Unreadable: kept on the server with its reason; older servers without 'report' still keep it (90 days).
            await garminCall({action: 'report', id: item.id, outcome: result, reason}).catch(() => {});
            memory[item.id] = {o: result, r: reason, t: Date.now(), n: (memory[item.id]?.n || 0) + 1};
          }
          counts[result] = (counts[result] || 0) + 1;
        } catch (error) {
          counts.failed++;
          memory[item.id] = {o: 'failed', r: 'transient', t: Date.now(), n: (memory[item.id]?.n || 0) + 1};
          console.warn('Garmin import deferred:', error?.code || error?.name || 'unknown');
        }
      }
      if (epoch === accountEpoch) writeMemory(owner, memory);
      if (owner === userId() && epoch === accountEpoch) {
        set({syncing: false, stored: Math.max(0, garmin.stored - counts.imported - counts.updated - counts.duplicate),
          notice: resultNotice(counts) || connectionNotice(garmin.permission, garmin.reauthRequired)});
      }
    } catch {
      if (owner === userId() && epoch === accountEpoch) set({syncing: false, notice: 'Garmin 활동 목록을 확인하지 못했습니다.'});
      counts.error = true;
    } finally {
      if (owner === userId() && epoch === accountEpoch && garmin.syncing) set({syncing: false});
      if (syncRun === run) syncRun = null;
    }
    return {imported: counts.imported, counts, error: Boolean(counts.error)};
  })();
  syncRun = run;
  return syncRun;
}
