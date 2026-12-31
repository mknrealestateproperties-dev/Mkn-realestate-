// ScoreStreet moved to /cricket/new/. This removes the old saved copy from phones.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.delete('scorestreet-1').then(() => self.registration.unregister()).then(() => self.clients.matchAll({ type: 'window' })).then(l => l.forEach(c => { if (!new URL(c.url).pathname.startsWith('/cricket/new')) c.navigate(c.url); }))));
