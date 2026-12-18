(async () => {
	const get = id => document.getElementById(id);
	const status = get('status'), notice = get('status-notice'), download = get('download');
	const install = get('install'), fallback = get('previous');
	const info = get('download-info'), progress = get('status-bar-wrap');
	const files = [...release.engine, ...release.chunks];
	const appCache = 'pinset-assets-v1';
	let cache, old, installEvent, storageFailed = false;
	status.style.visibility = 'visible';
	const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
	const ua = navigator.userAgent;
	const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
	const android = /Android/i.test(ua);
	const instagram = /Instagram/i.test(ua);
	const tiktok = /TikTok|musical_ly|trill|BytedanceWebview|aweme/i.test(ua);
	const otherApp = /FBAN|FBAV|FB_IAB|FBIOS|Messenger/i.test(ua);
	const params = new URLSearchParams(location.search);
	const tag = (params.get('utm_source') || params.get('from') || '').toLowerCase();
	let ref = '';
	try { ref = new URL(document.referrer).hostname; } catch {}
	const fromInstagram = /(^|\.)instagram\.com$/i.test(ref) || ['instagram','ig'].includes(tag);
	const fromTiktok = /(^|\.)tiktok\.com$/i.test(ref) || ['tiktok','tt'].includes(tag);
	const source = standalone ? 'home' : instagram ? 'instagram' : tiktok ? 'tiktok' :
		otherApp ? 'other' : fromInstagram ? 'instagram' : fromTiktok ? 'tiktok' : 'unknown';
	const embedded = !standalone && (instagram || tiktok || otherApp ||
		((fromInstagram || fromTiktok) && (/; wv\)/i.test(ua) || (ios && !/Safari|CriOS|FxiOS/i.test(ua)))));
	// Only count visible launches. Never send the referrer URL or the search string.
	function countOpen() {
		if (document.hidden) return;
		document.removeEventListener('visibilitychange',countOpen);
		if (!navigator.onLine || !('fetch' in window)) return;
		fetch('/.netlify/functions/pinset-open',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
			headers:{'Content-Type':'application/json'},body:JSON.stringify({source}),keepalive:true}).catch(()=>{});
	}
	document.addEventListener('visibilitychange',countOpen);
	countOpen();
	if (embedded) {
		const guide = get('browser-guide');
		guide.hidden = false;
		const browser = ios ? 'Safari’de' : android ? 'Chrome’da' : 'Tarayıcıda';
		get('browser-title').textContent = 'Oyunu ' + browser + ' aç';
		get('browser-tip').textContent = 'Uygulama olarak yüklemek için menüden “Tarayıcıda aç”ı seç veya bağlantıyı kopyala.';
		const link = location.origin + '/';
		if (android && location.protocol === 'https:') {
			const open = get('chrome-open');
			open.href = 'intent://' + location.host + '/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(link) + ';end';
			open.hidden = false;
		}
		get('copy-link').onclick = async () => {
			try {
				await navigator.clipboard.writeText(link);
				get('copy-link').textContent = 'Kopyalandı';
				get('browser-tip').textContent = 'Bağlantıyı ' + browser + ' adres çubuğuna yapıştır.';
			} catch {
				const value = get('link-value');
				value.hidden = false;
				value.value = link;
				value.focus();
				value.select();
				get('browser-tip').textContent = 'Bağlantıya basılı tutup kopyala.';
			}
		};
		await new Promise(resolve => { get('stay').onclick = resolve; });
		guide.hidden = true;
	}
	if (!standalone && !embedded && (ios || android)) {
		if (android) get('ios').textContent = 'Önce Chrome menüsünden Yükle’yi seç. Sonra PİNSET simgesinden indir.';
		get('ios').hidden = false;
	}
	window.addEventListener('beforeinstallprompt', event => {
		event.preventDefault();
		installEvent = event;
		install.hidden = !!standalone || embedded;
		if (!install.hidden) get("ios").hidden = true;
	});
	install.onclick = async () => {
		install.hidden = true;
		try {
			await installEvent.prompt();
			if ((await installEvent.userChoice).outcome === 'accepted') {
				get('ios').textContent = 'Ana ekranındaki PİNSET simgesinden aç.';
				get('ios').hidden = false;
			}
		} catch { get('ios').hidden = false; }
	};
	function report(text) {
		notice.textContent = text;
		notice.style.display = 'block';
	}
	function percent(value) {
		const n = Math.min(100, Math.round(value));
		get('status-bar-fill').style.width = n + '%';
		get('status-label').textContent = 'PİNSET hazırlanıyor… %' + n;
	}
	async function store(url, res) {
		if (!cache || storageFailed) return;
		try { await cache.put(url, res); }
		catch { storageFailed = true; }
	}
	async function offlineSetup() {
		if (!('serviceWorker' in navigator) || !window.caches) return;
		try {
			cache = await caches.open(appCache);
			old = await cache.match('/pinset-offline');
			if (!navigator.serviceWorker.controller || navigator.onLine) {
				await Promise.race([
					navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'}).then(() => navigator.serviceWorker.ready),
					new Promise(resolve => setTimeout(resolve, 3500))
				]);
			}
		} catch { /* An existing controller can still serve an offline launch. */ }
		if (!navigator.serviceWorker.controller) {
			await new Promise(resolve => {
				navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true});
				setTimeout(resolve, 1500);
			});
			storageFailed = !navigator.serviceWorker.controller;
		}
	}
	async function asset(file) {
		const saved = await cache?.match(file.url);
		const res = saved || await fetch(file.url);
		if (!res.ok) throw Error(file.url + ' ' + res.status);
		const bytes = await res.arrayBuffer();
		if (bytes.byteLength !== file.size || (window.crypto?.subtle &&
			Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
				v => v.toString(16).padStart(2,'0')).join('') !== file.hash)) {
			await cache?.delete(file.url);
			throw Error('Dosya doğrulanamadı ' + file.url);
		}
		if (!saved) await store(file.url, new Response(bytes, {headers:{'Content-Type':file.type}}));
		return bytes;
	}
	async function commit() {
		if (!cache || storageFailed || !navigator.serviceWorker.controller) return;
		if (old?.headers.get('X-Release') === release.id) return;
		try {
			const html = await fetch('/index.html', {cache:'no-cache'});
			const source = await html.text();
			if (!html.ok || !source.includes('"id":"' + release.id + '"')) return;
			for (const url of release.static) {
				const res = await fetch(url);
				if (!res.ok) return;
				await store(url, res);
			}
			if (storageFailed) return;
			await store('/pinset-offline', new Response(source, {headers:{
				'Content-Type':'text/html; charset=utf-8', 'X-Release':release.id
			}}));
			if (storageFailed) return;
			const keep = new Set(files.map(f => '/' + f.url));
			for (const key of await cache.keys()) {
				const path = new URL(key.url).pathname;
				if (path.startsWith('/game/') && !keep.has(path)) await cache.delete(key);
			}
		} catch { /* Keep the last complete offline release while disconnected. */ }
	}
	async function play() {
		download.hidden = info.hidden = fallback.hidden = true;
		get("ios").hidden = true;
		notice.style.display = 'none';
		progress.style.display = 'flex';
		percent(0);
		if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
		const total = files.reduce((sum,f) => sum+f.size,0);
		let count = 0;
		for (const f of release.engine) {
			if (cache && !storageFailed) await asset(f);
			count += f.size;
			percent(count / total * 94);
		}
		await new Promise((resolve,reject) => {
			const script = document.createElement('script');
			script.src = release.base + '.js';
			script.onload = resolve;
			script.onerror = () => reject(Error('Motor yüklenemedi'));
			document.head.appendChild(script);
		});
		if (Engine.getMissingFeatures({threads:false}).length) throw Error('Tarayıcı uyumsuz');
		const engine = new Engine({...PINSET_CONFIG, executable:release.base});
		const pack = new Uint8Array(PINSET_CONFIG.fileSizes['index.pck']);
		let offset = 0;
		for (const f of release.chunks) {
			const data = new Uint8Array(await asset(f));
			pack.set(data, offset);
			offset += data.length;
			count += data.length;
			percent(count / total * 94);
		}
		if (pack.length !== offset) throw Error('Paket eksik');
		await engine.init(release.base);
		percent(98);
		await engine.preloadFile(pack, 'index.pck');
		await engine.start({args:['--main-pack','index.pck', ...PINSET_CONFIG.args]});
		await commit();
		percent(100);
		if (!cache || storageFailed) report('Bu cihazda çevrimdışı saklama kullanılamıyor.');
		window.pinsetAudio.start(() => {
			status.classList.add('fade-out');
			setTimeout(() => status.remove(), 700);
		});
	}
	try {
		await offlineSetup();
		const keys = new Set((await cache?.keys() || []).map(r => new URL(r.url).pathname));
		const needed = files.filter(f => !keys.has('/'+f.url)).reduce((sum,f) => sum+f.size,0);
		if (needed) {
			info.textContent = cache && !storageFailed ? 'İndirdikten sonra internetsiz de oynayabilirsin.' : 'Bu cihazda oynamak için internet gerekiyor.';
			download.textContent = old ? 'Güncelle ve oyna' : 'Oyunu indir ve oyna';
			fallback.hidden = !old || old.headers.get('X-Release') === release.id;
			download.hidden = info.hidden = false;
			await new Promise(resolve => { download.onclick = resolve; });
		}
		await play();
	} catch (err) {
		console.warn(err);
		progress.style.display = 'none';
		report('Oyun açılamadı. Bağlantını ve boş alanı kontrol et.');
		download.textContent = 'Tekrar dene';
		download.hidden = false;
		download.onclick = () => location.reload();
		fallback.hidden = !old || old.headers.get('X-Release') === release.id;
	}
})();
