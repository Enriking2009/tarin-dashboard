// Service Worker for Tarin 2027 Dashboard - Offline capable PWA
const CACHE_NAME = 'tarin-dashboard-v1';
const STATIC_ASSETS = [
  './dashboard.html',
  'https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700&display=swap',
  'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=1920&q=80'
];

// Install - cache static assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(STATIC_ASSETS.map(url => new Request(url, { cache: 'reload' }))).catch(err => {
        console.log('SW: Some assets failed to cache:', err);
      });
    })
  );
  self.skipWaiting();
});

// Activate - clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)));
    })
  );
  self.clients.claim();
});

// Fetch - network first, fallback to cache
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests (fonts, images from unsplash, etc.)
  if (url.origin !== location.origin && !url.href.includes('fonts.googleapis.com') && !url.href.includes('images.unsplash.com')) {
    return;
  }

  // Network first strategy for HTML, cache first for static assets
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request).then(response => {
        const cloned = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, cloned));
        return response;
      }).catch(() => caches.match(request).then(cached => cached || caches.match('./dashboard.html')))
    );
  } else {
    event.respondWith(
      caches.match(request).then(cached => {
        const networkFetch = fetch(request).then(response => {
          if (response.ok) {
            const cloned = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, cloned));
          }
          return response;
        }).catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});

// Handle messages from client
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});