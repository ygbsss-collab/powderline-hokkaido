// Bump this version when the app shell changes so installed clients can update together.
const SHELL_CACHE_PREFIX = 'powderline-pwa-shell-';
const SHELL_CACHE = `${SHELL_CACHE_PREFIX}v108`;
const SHELL_FILES = [
  './',
  './index.html',
  './privacy.html',
  './pwa-offline-store.js',
  './pwa-offline-contour-worker.js',
  './manifest.webmanifest',
  './i18n.js',
  './i18n/en.js',
  './config.js',
  './map-auto-bearing.js',
  './web-gps-hub.js',
  './app.js',
  './ride-activity-import.js',
  './ride-analysis-worker.js',
  './ride-activity.css',
  './weather.js',
  './push-notifications.js',
  './web-push.js',
  './powder-alert-admin.js',
  './pwa-notify.js',
  './pwa-install.js',
  './app-update.js',
  './styles.css',
  './weather.css',
  './powder-alerts.js',
  './favorites.js',
  './favorites.css',
  './web-weather.js',
  './web-weather.css',
  './terrain-analysis.js',
  './vendor/mapbox-gl.js',
  './vendor/mapbox-gl.css',
  './vendor/supabase.js',
  './vendor/fonts.css',
  './vendor/fonts/material-symbols-outlined.woff2',
  './vendor/fonts/ChakraPetch-2015b2df.woff2',
  './vendor/fonts/ChakraPetch-e481178b.woff2',
  './vendor/fonts/DMMono-42078d9d.woff2',
  './vendor/fonts/DMMono-9bb7177f.woff2',
  './vendor/fonts/Inter-1ab1ad55.woff2',
  './vendor/fonts/JetBrainsMono-1cd702cd.woff2',
  './vendor/fonts/Manrope-f00cccc4.woff2',
  './assets/favicon.png',
  './assets/powderline-logo.png', // MY RIDE share card (drawn offline)
  './assets/powderline-icon-splash.png',
  './assets/pwa-icon-192.png',
  './assets/pwa-icon-512.png',
  './assets/pwa-apple-touch-icon.png',
  // Intro first frame (styles.css) and the 8 default profile avatars (party list / markers work without network).
  // The intro video is not cached: when it cannot load, the intro finishes on its 'error' event.
  './assets/powderline-app-intro-first.jpg',
  './assets/login-hero.jpg',
  './assets/avatars/avatar-01.webp',
  './assets/avatars/avatar-02.webp',
  './assets/avatars/avatar-03.webp',
  './assets/avatars/avatar-04.webp',
  './assets/avatars/avatar-05.webp',
  './assets/avatars/avatar-06.webp',
  './assets/avatars/avatar-07.webp',
  './assets/avatars/avatar-08.webp',
  // Ride On / SOS alert sounds (app.js): must play offline on the slope.
  './assets/audio/01_ride_on_final.mp3',
  './assets/audio/02_warning_final.mp3',
  './assets/audio/03_back_on_track_final.mp3',
  './assets/audio/04_course_finished_final.mp3',
  './assets/audio/05_sos_emergency_final.mp3'
];
const SHELL_URLS = new Set(SHELL_FILES.map(path => new URL(path, self.registration.scope).href));
const APP_URL = new URL('./', self.registration.scope).href;
const INDEX_URL = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL_FILES.map(async path => {
      const url = new URL(path, self.registration.scope);
      const response = await fetch(new Request(url, { cache: 'reload' }));
      if (!response.ok || response.type !== 'basic') throw new Error(`App shell unavailable: ${path}`);
      await cache.put(url, response);
    }));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(SHELL_CACHE_PREFIX) && name !== SHELL_CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

// Web Push (mobile PWA, FCM web token from web-push.js). One system notification per push; tag = notification id,
// so the same alert delivered twice replaces itself instead of showing twice.
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const data = payload && typeof payload.data === 'object' && payload.data ? payload.data : {};
  const shown = payload && typeof payload.notification === 'object' && payload.notification ? payload.notification : {};
  const title = String(shown.title || data.title || 'POWDERLINE');
  const body = String(shown.body || data.body || '');
  const id = typeof data.notification_id === 'string' && data.notification_id ? data.notification_id : '';
  event.waitUntil(self.registration.showNotification(title, {
    body, data, tag: id ? `powderline_${id}` : undefined,
    icon: './assets/pwa-icon-192.png', badge: './assets/pwa-icon-192.png'
  }));
});

// Tap: focus an open POWDERLINE window (the page opens the alert's screen from the message), otherwise open the app
// with the alert in the URL (?powder_alert=<regions>) so a closed app lands on the same screen. Local test
// notifications (pwa-notify.js) carry no data and keep the previous behaviour.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data && typeof event.notification.data === 'object' ? event.notification.data : {};
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => client.url.startsWith(self.registration.scope));
    if (existing) {
      if (data.type) existing.postMessage({ type: 'powderline:notification-click', data });
      return existing.focus();
    }
    if (data.type === 'powder_alert') {
      const url = new URL(APP_URL, self.registration.scope);
      url.searchParams.set('powder_alert', String(data.regions || ''));
      return self.clients.openWindow(url.href);
    }
    return self.clients.openWindow(APP_URL);
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

// ---- Offline regions for the main Mapbox map (pwa-offline-store.js). Each region has its own Cache Storage
// `powderline-offline-region-{regionId}` holding satellite / vector / DEM tiles and ski data under these same URLs.
// Not stored = 404 (the map shows nothing there; no network fallback, so offline mode never mixes in online data). ----
const OFFLINE_REGION_CACHE_PREFIX = 'powderline-offline-region-';
const OFFLINE_REGION_PATH = /\/offline-tiles\/([A-Za-z0-9_-]{1,64})\/(?:(?:sat|vec|dem)\/\d{1,2}\/\d+\/\d+\.(?:jpg|pbf|png)|ski\.geojson|contour\.geojson)$/;
// Shared offline label font: every requested fontstack gets the stored Noto Sans Bold range (pwa-offline-store.js).
const OFFLINE_FONT_PATH = /\/offline-tiles\/_fonts\/[^/]+\/(\d+-\d+)\.pbf$/;
const OFFLINE_FONT_CACHE = 'powderline-offline-fonts';
async function offlineRegionResponse(regionId, url) {
  try {
    if (await caches.has(OFFLINE_REGION_CACHE_PREFIX + regionId)) {
      const cached = await (await caches.open(OFFLINE_REGION_CACHE_PREFIX + regionId)).match(url);
      if (cached) return cached;
    }
  } catch (error) { console.warn('Offline region tile read failed:', url, error?.message || error); }
  return new Response(null, { status: 404, statusText: 'Not stored offline' });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.search) return;

  const fontMatch = OFFLINE_FONT_PATH.exec(url.pathname);
  if (fontMatch) {
    event.respondWith((async () => (await (await caches.open(OFFLINE_FONT_CACHE)).match(new URL(`./offline-tiles/_fonts/${fontMatch[1]}.pbf`, self.registration.scope).href))
      || new Response(null, { status: 404, statusText: 'Not stored offline' }))());
    return;
  }
  const offlineMatch = OFFLINE_REGION_PATH.exec(url.pathname);
  if (offlineMatch) {
    event.respondWith(offlineRegionResponse(offlineMatch[1], url.href));
    return;
  }

  if (url.href === APP_URL || url.href === INDEX_URL) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put(APP_URL, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(APP_URL, { cacheName: SHELL_CACHE })) || Response.error();
      }
    })());
    return;
  }

  if (!SHELL_URLS.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
    return response;
  })());
});
