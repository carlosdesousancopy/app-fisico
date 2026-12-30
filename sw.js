// Guarda o app no aparelho para abrir sem internet.
// Ao publicar uma versão nova, suba o número de VERSION.
const VERSION = 'fisico-v4';
const ASSETS = ['./', './base.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  './fonts/cinzel-latin.woff2', './fonts/cinzel-latin-ext.woff2',
  './fonts/cormorant-italic-latin.woff2', './fonts/cormorant-italic-latin-ext.woff2',
  './fonts/inter-latin.woff2', './fonts/inter-latin-ext.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// Só mexe nos caches deste app.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fisico-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  if (req.mode === 'navigate') { e.respondWith(pagina(e)); return; }
  e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(req, { ignoreSearch: true })) || fetch(req)));
});

// Página: tenta a rede por até 4 segundos (para pegar a versão nova); sem rede, abre a guardada.
async function pagina(e) {
  const cache = await caches.open(VERSION);
  const rede = fetch(e.request.url, { cache: 'no-cache' }).then((r) => { if (r.ok) e.waitUntil(cache.put('./', r.clone())); return r; });
  e.waitUntil(rede.catch(() => {}));
  const guardada = await cache.match('./');
  if (!guardada) return rede;
  const espera = new Promise((ok) => setTimeout(() => ok(guardada), 4000));
  return Promise.race([rede.catch(() => guardada), espera]);
}
