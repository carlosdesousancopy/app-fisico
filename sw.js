// Guarda o app no aparelho para abrir sem internet.
// Ao publicar uma versão nova, suba o número de VERSION.
const VERSION = 'fisico-v6';
// Leitor do print do sono: grande (7 MB), entra só no primeiro uso e não é baixado de novo a cada versão do app. Mudou o leitor, sobe LEITOR.
const LEITOR = 'fisico-leitor-1';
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
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fisico-') && k !== VERSION && k !== LEITOR).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  if (req.mode === 'navigate') { e.respondWith(pagina(e)); return; }
  if (new URL(req.url).pathname.includes('/leitor/')) {
    e.respondWith(caches.open(LEITOR).then(async (c) => { const g = await c.match(req, { ignoreSearch: true }); if (g) return g; const r = await fetch(req, { cache: 'no-cache' }); if (r.ok) await c.put(req, r.clone()); return r; }));
    return;
  }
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
