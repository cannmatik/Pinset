// Only the game loader promotes a complete release to the offline entry point.
const store = 'pinset-assets-v1';
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
	const req = event.request;
	const url = new URL(req.url);
	if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('Range')) return;
	if (req.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) {
		event.respondWith((async () => {
			const backup = await caches.match('/pinset-offline', {cacheName: store});
			if (backup && url.searchParams.has('offline')) return backup;
			try {
				const response = await fetch(req, {signal: AbortSignal.timeout(backup ? 4000 : 15000)});
				return !response.ok && backup ? backup : response;
			} catch (e) {
				if (backup) return backup;
				throw e;
			}
		})());
	} else if (url.pathname.startsWith('/game/') || ['/manifest.webmanifest', '/icon-192.png',
			'/apple-touch-icon.png', '/favicon.png', '/pinset-button.png','/pinset-font.ttf','/pinset-splash.png', '/index.icon.png','/index.apple-touch-icon.png'].includes(url.pathname)) {
		event.respondWith(caches.match(req, {cacheName: store}).then(hit => hit || fetch(req)));
	}
});
