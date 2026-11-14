// Service worker de Contrapeso. Lo genera scripts/build.mjs: no lo edites en sw.js.
// - La web (HTML, estilos, scripts, iconos) se guarda en el móvil y abre sin conexión.
// - Las cuotas (/api/odds) van primero a la red; sin conexión se ven las últimas.
// - El resto de la API (cuenta, pagos, datos) nunca se guarda.

const VERSION = '__VERSION__';
const SHELL = `contrapeso-${VERSION}`;
const RUNTIME = 'contrapeso-runtime';
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).catch(() => {}));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('contrapeso-') && k !== SHELL && k !== RUNTIME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// La web pide activar la versión nueva cuando el usuario pulsa «Actualizar».
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

async function networkFirst(request, cacheName) {
  try {
    const res = await fetch(request);
    if (res.ok) (await caches.open(cacheName)).put(request, res.clone());
    return res;
  } catch (e) {
    const hit = await caches.match(request);
    if (hit) return hit;
    throw e;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(request, { ignoreSearch: true });
  const fresh = fetch(request).then((res) => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  }).catch(() => hit);
  return hit || fresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Tipografías de Google: se guardan la primera vez que se usan.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(caches.open(RUNTIME).then(async (c) => {
      const hit = await c.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok || res.type === 'opaque') c.put(request, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    if (url.pathname === '/api/odds') event.respondWith(networkFirst(request, RUNTIME));
    return; // cuenta, pagos y datos: siempre a la red
  }

  // Abrir la web (también los accesos directos del icono): la página guardada si no hay red.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match('./index.html', { ignoreSearch: true })) || (await caches.match('./', { ignoreSearch: true }))));
    return;
  }

  // Con conexión, siempre lo último; sin conexión, lo guardado.
  event.respondWith(networkFirst(request, SHELL));
});
