// Работа без интернета: при первой загрузке вся игра складывается в память устройства и дальше берётся оттуда.
const VERSION = '5a3c899a87f3', CACHE = 'pyat-koron-' + VERSION, FILES = ["./","game.js","style.css","manifest.webmanifest","assets/fonts/alegreya-cyrillic-400-normal.woff2","assets/fonts/alegreya-latin-400-normal.woff2","assets/fonts/alegreya-sans-cyrillic-500-normal.woff2","assets/fonts/alegreya-sans-cyrillic-700-normal.woff2","assets/fonts/alegreya-sans-latin-500-normal.woff2","assets/fonts/alegreya-sans-latin-700-normal.woff2","assets/fonts/forum-cyrillic-400-normal.woff2","assets/fonts/forum-latin-400-normal.woff2","assets/icons/icon-180.png","assets/icons/icon-192.png","assets/icons/icon-512.png","assets/icons/icon.svg","assets/icons/maskable-512.png"];
self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(CACHE); await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('pyat-koron-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }); if (hit) return hit;
    try { return await fetch(r); } catch (x) { const page = r.mode === 'navigate' && (await c.match('./')); if (page) return page; throw x; }
  })());
});
