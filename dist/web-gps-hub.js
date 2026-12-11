// PWA / mobile web: one shared GPS receiver (navigator.geolocation) for every feature.
// The map's my-location control (Mapbox GeolocateControl), RIDE ON / PARTY RIDE recording and party location sharing all
// keep calling navigator.geolocation.watchPosition / clearWatch / getCurrentPosition as before; this module answers those
// calls from ONE real watchPosition, so at most one watch is active however many features use GPS.
//   - each feature keeps its own processing interval and filters (they stay in app.js); this module only receives and
//     hands every real fix to the subscribed features. No position is ever created, interpolated or re-dated here.
//   - the real watch starts with the first subscriber and stops a short moment after the last one leaves (a feature that
//     re-subscribes right away, e.g. recording start / resume, does not restart the receiver).
//   - a permission denial is passed on to the features. Timeouts / temporary 'position unavailable' are NOT passed on
//     (the map control would show an error for every 20 s without a fix): the receiver reconnects by itself, once at a
//     time (back-off), never in parallel. No fix for 60 s while the page is visible = persistent failure, reported once
//     as the window event 'powderline:gps-health' {healthy: false}; the next real fix reports {healthy: true}.
// The Android APK keeps its native GPS (PowderlineLocationService / plugins): this module does nothing there.
(function () {
  'use strict';
  const geo = typeof navigator !== 'undefined' ? navigator.geolocation : null;
  const cap = window.Capacitor;
  const nativeApp = Boolean(cap && ((cap.isNativePlatform && cap.isNativePlatform()) || (cap.getPlatform && cap.getPlatform() === 'android')));
  if (!geo || nativeApp || window.PowderlineGpsHub) return;

  const real = {
    watch: geo.watchPosition.bind(geo),
    clear: geo.clearWatch.bind(geo),
    current: geo.getCurrentPosition.bind(geo),
  };
  // One option set for the shared receiver (the strictest the features asked for: high accuracy, ~1 s fresh fixes).
  const WATCH_OPTIONS = { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 };
  const STOP_GRACE_MS = 3000;          // last subscriber left: keep the receiver this long in case one comes back
  const STALL_MS = 30000;              // no fix for this long while visible: restart the receiver
  const RESUME_STALE_MS = 5000;        // page visible again and the last fix is older: restart (browsers may drop the watch)
  const RESTART_MIN_GAP_MS = 15000;    // never restart more often than this
  const RETRY_BASE_MS = 5000, RETRY_MAX_MS = 60000;
  const FAILING_MS = 60000;            // no fix for this long (visible page, receiver wanted) = persistent failure

  const subscribers = new Map();       // virtual id -> { success, error }
  let nextId = 1;
  let realId = null;
  let lastPosition = null;             // last real position (never altered)
  let lastFixAt = 0;                   // Date.now() when it arrived
  let startedAt = 0;
  let lastRestartAt = 0;
  let restarts = 0;
  let retryCount = 0;
  let retryTimer = null;
  let stopTimer = null;
  let stallTimer = null;
  let denied = false;
  let failingReported = false;
  function reportHealth(healthy) {
    if (failingReported === !healthy) return;
    failingReported = !healthy;
    try { window.dispatchEvent(new CustomEvent('powderline:gps-health', { detail: { healthy } })); } catch { /* old browser */ }
  }
  const waiters = new Set();           // getCurrentPosition calls waiting for the next shared fix

  function deliver(position) {
    lastPosition = position;
    lastFixAt = Date.now();
    retryCount = 0;
    reportHealth(true);
    for (const sub of [...subscribers.values()]) {
      try { sub.success(position); } catch (error) { console.warn('GPS subscriber failed:', error); }
    }
    for (const waiter of [...waiters]) waiter.resolve(position);
  }
  function fail(error) {
    if (error && error.code === 1) { // permission denied: passed on to every feature, no automatic retry
      denied = true;
      for (const sub of [...subscribers.values()]) {
        if (typeof sub.error === 'function') { try { sub.error(error); } catch (failure) { console.warn('GPS subscriber error handler failed:', failure); } }
      }
      for (const waiter of [...waiters]) waiter.reject(error);
      stopReal();
      return;
    }
    // TIMEOUT / POSITION_UNAVAILABLE: temporary. Kept inside (waiting one-shot requests keep their own timeout); the browser
    // normally keeps the watch, so it is restarted only if no fix follows.
    console.debug('[gps-hub] temporary error:', error && error.code);
    scheduleRetry();
  }
  function startReal() {
    if (realId !== null || denied) return;
    clearTimeout(stopTimer); stopTimer = null;
    try {
      realId = real.watch(deliver, fail, WATCH_OPTIONS);
      startedAt = Date.now();
      armStallCheck();
    } catch (error) {
      realId = null;
      console.warn('GPS receiver start failed:', error);
      scheduleRetry();
    }
  }
  function stopReal() {
    clearTimeout(stopTimer); stopTimer = null;
    clearTimeout(retryTimer); retryTimer = null;
    clearInterval(stallTimer); stallTimer = null;
    if (realId !== null) { try { real.clear(realId); } catch { /* already gone */ } }
    realId = null;
  }
  // One restart at a time (old watch cleared first): reconnect without duplicate receivers.
  function restartReal(reason) {
    if (!subscribers.size || denied) return;
    const now = Date.now();
    if (now - lastRestartAt < RESTART_MIN_GAP_MS) return;
    lastRestartAt = now;
    restarts += 1;
    console.debug('[gps-hub] restart:', reason);
    if (realId !== null) { try { real.clear(realId); } catch { /* already gone */ } }
    realId = null;
    startReal();
  }
  function scheduleRetry() {
    if (retryTimer !== null || !subscribers.size || denied) return;
    const delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.min(retryCount, 4));
    retryCount += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      // A fix arrived after the error: the receiver is alive, nothing to do.
      if (lastFixAt && Date.now() - lastFixAt < delay) return;
      restartReal('error');
    }, delay);
  }
  function armStallCheck() {
    if (stallTimer !== null) return;
    stallTimer = setInterval(() => {
      if (!subscribers.size || document.hidden || denied) return;
      const since = Math.max(lastFixAt, startedAt);
      if (Date.now() - since > FAILING_MS) reportHealth(false);
      if (realId !== null && Date.now() - since > STALL_MS) restartReal('stalled');
    }, 10000);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !subscribers.size) return;
    if (realId === null) { startReal(); return; }
    if (!lastFixAt || Date.now() - lastFixAt > RESUME_STALE_MS) restartReal('resume');
  });

  function watchPosition(success, error) {
    if (typeof success !== 'function') throw new TypeError('watchPosition requires a success callback');
    const id = nextId++;
    subscribers.set(id, { success, error });
    if (denied) denied = false; // a feature asks again (e.g. after the user allowed location): try once more
    startReal();
    // A subscriber joining a running receiver gets the latest real fix right away when it is fresh (no new position).
    if (lastPosition && Date.now() - lastFixAt < WATCH_OPTIONS.maximumAge + 1000) {
      const position = lastPosition;
      setTimeout(() => { const sub = subscribers.get(id); if (sub) { try { sub.success(position); } catch { /* subscriber */ } } }, 0);
    }
    return id;
  }
  function clearWatch(id) {
    if (!subscribers.delete(id) || subscribers.size) return;
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => { stopTimer = null; if (!subscribers.size) stopReal(); }, STOP_GRACE_MS);
  }
  // One-shot request: a fresh enough shared fix, else the next shared fix while the receiver runs, else one real request.
  function getCurrentPosition(success, error, options = {}) {
    const maxAge = Number.isFinite(Number(options?.maximumAge)) ? Number(options.maximumAge) : 0;
    if (lastPosition && Date.now() - lastFixAt <= maxAge) {
      const position = lastPosition;
      setTimeout(() => success(position), 0);
      return;
    }
    if (realId === null) {
      real.current(position => { lastPosition = position; lastFixAt = Date.now(); success(position); }, error, options);
      return;
    }
    const timeoutMs = Number.isFinite(Number(options?.timeout)) ? Number(options.timeout) : 15000;
    let timer = null;
    const waiter = {
      resolve(position) { clearTimeout(timer); waiters.delete(waiter); success(position); },
      reject(failure) { clearTimeout(timer); waiters.delete(waiter); if (typeof error === 'function') error(failure); },
    };
    waiters.add(waiter);
    timer = setTimeout(() => waiter.reject({ code: 3, message: 'Timeout expired', TIMEOUT: 3 }), timeoutMs);
  }

  for (const [name, fn] of [['watchPosition', watchPosition], ['clearWatch', clearWatch], ['getCurrentPosition', getCurrentPosition]]) {
    try { Object.defineProperty(geo, name, { value: fn, configurable: true, writable: true }); }
    catch { try { geo[name] = fn; } catch { /* read-only: features keep their own watches */ } }
  }
  // Read-only state for manual checks (DevTools: PowderlineGpsHub.stats()).
  window.PowderlineGpsHub = Object.freeze({
    stats: () => ({
      subscribers: subscribers.size, receiverActive: realId !== null, lastFixAgeMs: lastFixAt ? Date.now() - lastFixAt : null,
      restarts, denied, failing: failingReported,
    }),
  });
})();
