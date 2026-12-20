/* Only the app shell is cached. Live responses, identities and match data never enter this cache. */
const CACHE = 'boundary-app-__VERSION__';
const SHELL = __PRECACHE__;
const ALLOWED = new Set(SHELL);
self.addEventListener('install', event => {
  // All-or-nothing: never advertise offline readiness with a partial shell.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    // Retain older shells: a match still open in another tab may need its assets.
    // No forced reload or automatic activation while someone is scoring.
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
  if (event.data?.type === 'OFFLINE_READY') event.ports[0]?.postMessage({ ready: true });
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith('/app/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(cache => cache.match('/app/index.html')).then(r => r || fetch(request)));
  } else if (ALLOWED.has(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(url.pathname)).then(r => r || fetch(request)));
  }
});
