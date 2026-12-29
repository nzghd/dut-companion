// build and assets are embedded at packaging time. Keep an active build
// until its last tab closes. Never mix a new script with an old document.
const base = self.registration.scope;
const prefix = 'dut-static:' + base + ':';
const key = prefix + build;
const paths = new Map(Object.keys(assets).map((name) => [new URL(name, base).href, name]));
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(key);
      try {
        for (const [url, name] of paths) {
          const res = await fetch(url, { cache: 'no-store', credentials: 'omit', redirect: 'error' });
          if (!res.ok || res.status !== 200) throw Error('Resource unavailable');
          const sum = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
          if (hex(sum) !== assets[name]) throw Error('Resource changed during update');
          await cache.put(url, res);
        }
      } catch (error) {
        await caches.delete(key);
        throw error;
      }
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((k) => k.startsWith(prefix) && k !== key)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('authorization') || req.headers.has('range')) return;
  const url = req.url === base ? new URL('index.html', base).href : req.url;
  // No query URLs, APIs, forms, PDFs, external pages or unrelated origins.
  if (!paths.has(url)) return;
  event.respondWith(
    (async () => {
      const cached = await (await caches.open(key)).match(url);
      return cached || fetch(req);
    })(),
  );
});
