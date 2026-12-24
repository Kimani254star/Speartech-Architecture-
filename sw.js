/* network first, so updates show at once; the cache is only the offline fallback */
const C = 'archstudio-v1';
const LIBS = ['unpkg.com', 'cdn.tailwindcss.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || (u.origin !== location.origin && !LIBS.includes(u.hostname))) return;
  e.respondWith(
    fetch(q).then(r => { if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(C).then(c => c.put(q, copy)); } return r; })
      .catch(() => caches.match(q))
  );
});
