// Newest version first. The saved copy is used only when the internet is off or very slow.
const C = 'scorestreet-2', SHELL = ['./', 'app.css', 'app.js', 'engine.js', 'sports.js', 'cities.js', 'config.js', 'store-demo.js', 'store-firebase.js', 'anek.woff2', 'icon.svg', 'manifest.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('scorestreet-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === 'https://www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) return e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; })));
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request, saved = () => caches.match(key, { ignoreSearch: true });
  const net = fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(r => { if (r.ok && !(e.request.mode === 'navigate' && u.href.split(/[?#]/)[0] !== self.registration.scope)) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(key, k))); } return r; });
  const slow = new Promise(r => setTimeout(r, 4000)).then(saved).then(m => m || net);
  e.respondWith(Promise.race([net, slow]).catch(async () => (await saved()) || Response.error()));
});
