const CACHE_NAME = 'barbibash-shell-v3';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Clear all legacy cached HTML/assets so users never get stuck on old bundle hashes
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/assets/')) return;
  // Pass through directly to network without caching stale HTML shells
  if (request.mode === 'navigate') return;
});
