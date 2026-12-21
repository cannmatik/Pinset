// Only the game loader promotes a complete release to the offline entry point.
const store = 'pinset-assets-v1';
const cdnOrigins = new Set([
	'https://cdn.pinsetmantar.com',
	'https://pub-ce2f421904ac4456a27124d45815f4be.r2.dev',
]);
function fetchWithTimeout(req, ms) {
	if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
		return fetch(req, {signal: AbortSignal.timeout(ms)});
	}
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), ms);
	return fetch(req, {signal: controller.signal}).finally(() => clearTimeout(timer));
}
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
// v2: unhashed static assets are never served from cache when a page asks for a fresh copy.
self.addEventListener('activate', event => event.waitUntil((async () => {
	for (const name of await caches.keys()) {
		if (name !== store && name.startsWith('pinset-')) await caches.delete(name);
	}
	await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
	const req = event.request;
	const url = new URL(req.url);
	if (req.method !== 'GET' || req.headers.has('Range')) return;
	if (req.cache === 'reload' || req.cache === 'no-store') return;
	const sameOrigin = url.origin === location.origin;
	const allowedCdn = cdnOrigins.has(url.origin);
	if (!sameOrigin && !allowedCdn) return;
	if (sameOrigin && req.mode === 'navigate' && ['/game/', '/game/index.html'].includes(url.pathname)) {
		event.respondWith((async () => {
			const backup = await caches.match('/game/pinset-offline', {cacheName: store});
			if (backup && url.searchParams.has('offline')) return backup;
			try {
				const response = await fetchWithTimeout(req, backup ? 4000 : 15000);
				return !response.ok && backup ? backup : response;
			} catch (e) {
				if (backup) return backup;
				throw e;
			}
		})());
	} else if ((url.pathname.startsWith('/game/') && !url.pathname.startsWith('/game/aktar/') && !url.pathname.endsWith('/sw.js')) ||
			(sameOrigin && ['/manifest.webmanifest', '/icon-192.png',
			'/apple-touch-icon.png', '/favicon.png', '/pinset-button.png','/pinset-font.ttf','/pinset-splash.png', '/index.icon.png','/index.apple-touch-icon.png'].includes(url.pathname))) {
		event.respondWith(caches.match(req, {cacheName: store}).then(hit => hit || fetch(req)));
	}
});
