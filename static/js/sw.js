const CACHE_NAME = deeppitch-static-v7;
const API_CACHE_NAME = 'deeppitch-api-v1';

const CORE_ASSETS = [
  '/',
  '/static/css/style.css',
  '/static/js/api.js',
  '/static/js/views.js',
  '/static/js/modals.js',
  '/static/js/scout.js',
  '/static/manifest.json'
];

const CACHEABLE_API_PREFIXES = [
  '/api/leagues',
  '/api/todays_matches',
  '/api/today_matches',
  '/api/official_standings/',
  '/api/standings/',
  '/api/top_scorers/',
  '/api/scorers/',
  '/api/gameweek/',
  '/api/season_projections/',
  '/api/league_history/',
  '/api/news',
  '/api/mercato',
  '/api/cards_hub'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const allowed = [CACHE_NAME, API_CACHE_NAME];
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !allowed.includes(k)).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // مسارات الـ API القابلة للتخزين: الشبكة أولاً، والرجوع لآخر نسخة مخزنة عند انقطاع الإنترنت
  if (url.pathname.startsWith('/api/')) {
    const canCacheApi = CACHEABLE_API_PREFIXES.some((p) => url.pathname.startsWith(p));
    if (!canCacheApi) {
      event.respondWith(fetch(event.request));
      return;
    }
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(API_CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // الملفات الثابتة: الشبكة أولاً مع تحديث الكاش
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow('/#today'));
});