// POWDERLINE mobile PWA Web Push (FCM web token, VAPID). Mobile browsers / home-screen apps only: the Android app uses
// the native FCM path (push-notifications.js) and the PC web never asks for permission or registers a token.
// Needs window.POWDERLINE_WEB_PUSH = {firebase: {apiKey, projectId, messagingSenderId, appId}, vapidKey} (config.js):
// the existing Firebase project's web app config and its Web Push certificate public key. Without it nothing is
// requested (status 'not_configured'). The token is emitted as 'powderline:fcm-token' (platform web) and uploaded by
// app.js through register-push-token, exactly like the Android token. The service worker (sw.js) shows the pushes.
(() => {
  'use strict';
  const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
  let status = 'idle', token = null, lastError = null, busy = null, messaging = null;
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, {detail}));
  const config = () => {
    const c = window.POWDERLINE_WEB_PUSH;
    return c && c.vapidKey && c.firebase?.apiKey && c.firebase?.projectId && c.firebase?.messagingSenderId && c.firebase?.appId ? c : null;
  };
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const isMobile = isIos || /Android|Mobile/i.test(ua);
  const isNativeApp = () => {
    const cap = window.Capacitor, platform = cap?.getPlatform?.();
    return Boolean(cap?.isNativePlatform?.() || platform === 'android' || platform === 'ios' || /Android.*(?:;\s*wv\))/i.test(ua));
  };
  const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

  // ok | native | pc | ios_home_screen | unsupported | not_configured | denied
  function support() {
    if (isNativeApp()) return 'native';
    if (!isMobile || document.body?.dataset.pcWeb === 'true') return 'pc';
    if (isIos && !standalone()) return 'ios_home_screen';                 // iOS: Web Push only in a home-screen app
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
    if (!config()) return 'not_configured';
    if (Notification.permission === 'denied') return 'denied';
    return 'ok';
  }
  const loadScript = src => new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src; el.async = true; el.onload = resolve; el.onerror = () => reject(new Error('Firebase SDK load failed'));
    document.head.appendChild(el);
  });
  const readyRegistration = () => Promise.race([navigator.serviceWorker.ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Service worker not ready')), 8000))]);

  async function obtain({request}) {
    const s = support();
    if (s !== 'ok') { status = s; return snapshot(); }
    // The permission prompt comes first, inside the user's tap (iOS / Safari require the gesture).
    let permission = Notification.permission;
    if (permission !== 'granted') {
      if (!request) { status = 'permission_required'; return snapshot(); }
      permission = await Notification.requestPermission();
      if (permission !== 'granted') { status = permission === 'denied' ? 'denied' : 'permission_required'; return snapshot(); }
    }
    try {
      status = 'registering';
      const c = config();
      if (!window.firebase?.messaging) { await loadScript(`${SDK}firebase-app-compat.js`); await loadScript(`${SDK}firebase-messaging-compat.js`); }
      const app = window.firebase.apps?.length ? window.firebase.app() : window.firebase.initializeApp(c.firebase);
      messaging ||= window.firebase.messaging(app);
      const registration = await readyRegistration(); // our sw.js shows the pushes (no firebase-messaging-sw.js)
      token = await messaging.getToken({vapidKey: c.vapidKey, serviceWorkerRegistration: registration});
      if (!token) throw new Error('Empty web push token');
      status = 'registered'; lastError = null;
      emit('powderline:fcm-token', {token, platform: 'web'});
    } catch (error) {
      status = 'registration_error'; lastError = error?.message || String(error);
      console.warn('Web push registration failed:', lastError);
    }
    return snapshot();
  }
  const snapshot = () => ({available: support() === 'ok', support: support(), status, token, lastError});
  const run = request => (busy ||= obtain({request}).finally(() => { busy = null; }));

  window.PowderlineWebPush = {
    support,
    enable: () => run(true),       // from a user tap (alert switch on): may show the permission prompt
    refresh: () => run(false),     // app start / login: only when already granted
    getState: snapshot
  };
  // Already granted on this phone: refresh the token silently (FCM may rotate it).
  if (support() === 'ok' && Notification.permission === 'granted') setTimeout(() => void run(false), 1500);
})();
