// Hält die App offline bereit. Bei jeder Änderung an der App VERSION erhöhen.
const VERSION = '2';
const HUELLE = 'horangi-huelle-' + VERSION, TEILE = 'horangi-teile-1';
const DATEIEN = ['./', 'index.html', 'stil.css', 'manifest.webmanifest',
  'js/app.js', 'js/abgleich.js', 'js/lernen.js', 'js/speicher.js', 'js/sprache.js', 'js/lesen.js', 'js/satz.js', 'js/silben.js', 'js/uebersetzer.js', 'js/uebersetzer-worker.js', 'js/bilder.js', 'js/mikro-worklet.js', 'js/asr-worker.js', 'js/hoerkern.js', 'js/laut.js',
  'data/woerter.json', 'data/bilder.json', 'stimme/liste.json', 'fonts/nunito-700.woff2', 'fonts/nunito-800.woff2', 'fonts/nunito-900.woff2', 'fonts/hangul-700.woff2',
  'img/symbol-192.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(HUELLE)
  .then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((k) => Promise.all(k.filter((n) => /^horangi-(huelle|teile)-/.test(n) && n !== HUELLE && n !== TEILE).map((n) => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'jetzt') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (/\/modelle\/|\/vendor\/ort\/.*\.wasm$/.test(u.pathname)) return;                    // Modelle legt die Spracherkennung selbst ab, mit Prüfsumme
  e.respondWith((async () => {
    const huelle = await caches.open(HUELLE);
    const da = await huelle.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    if (da) return da;
    const teile = await caches.open(TEILE), t = await teile.match(e.request);
    if (t) return t;
    const r = await fetch(e.request);
    if (r.ok && /\/(vendor|data|stimme)\//.test(u.pathname)) await teile.put(e.request, r.clone());
    return r;
  })());
});
