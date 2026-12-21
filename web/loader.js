(async () => {
	const get = id => document.getElementById(id);
	(function initDesktopPixelCursor() {
		if (!window.matchMedia?.('(pointer: fine)').matches) return;
		const canvas = get('canvas');
		if (!canvas) return;
		const rootStyle = getComputedStyle(document.documentElement);
		const arrowCss = (rootStyle.getPropertyValue('--cursor-pinset-arrow') || '').trim() || 'auto';
		const pointerCss = (rootStyle.getPropertyValue('--cursor-pinset-pointer') || '').trim() || 'pointer';
		let normalizing = false;
		const normalize = () => {
			if (normalizing) return;
			const raw = (canvas.style.cursor || '').trim();
			let target = null;
			if (!raw || raw === 'auto' || raw === 'default' || raw.includes('blob:')) {
				target = arrowCss;
			} else if (raw === 'pointer') {
				target = pointerCss;
			} else if (raw === 'none' && document.pointerLockElement !== canvas) {
				target = arrowCss;
			}
			if (target && raw !== target) {
				normalizing = true;
				canvas.style.cursor = target;
				normalizing = false;
			}
		};
		normalize();
		if (window.MutationObserver) {
			new MutationObserver(normalize).observe(canvas, { attributes: true, attributeFilter: ['style'] });
		}
	})();
	const status = get('status'), notice = get('status-notice'), download = get('download');
	const downloadLabel = get('download-label'), downloadSize = get('download-size');
	const ctaBlock = get('cta-block'), install = get('install'), installLabel = get('install-label');
	const iosCard = get('ios'), iosTitle = get('ios-title'), iosToggle = get('ios-toggle');
	const iosBody = get('ios-body'), iosLead = get('ios-lead'), iosSteps = get('ios-steps');
	const iosCue = get('ios-share-cue'), fallback = get('previous');
	const browserStrip = get('browser-strip'), stripOpen = get('strip-open'), stripCopy = get('strip-copy');
	const info = get('download-info'), progress = get('status-bar-wrap');
	const links = document.querySelector('.shell-links');
	const files = [...release.engine, ...release.chunks];
	const appCache = 'pinset-assets-v2';
	const pathOf = u => new URL(u, location.origin).pathname;
	const COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
	const INAPP_DISMISS_KEY = 'pinset.inapp_dismissed_at.v1';
	const PWA_DISMISS_KEY = 'pinset.pwa_dismissed_at.v1';
	const ICONS = {
		share: '<svg class="pix-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect x="7" y="1" width="2" height="1" fill="currentColor"/><rect x="6" y="2" width="1" height="1" fill="currentColor"/><rect x="9" y="2" width="1" height="1" fill="currentColor"/><rect x="5" y="3" width="1" height="1" fill="currentColor"/><rect x="10" y="3" width="1" height="1" fill="currentColor"/><rect x="7" y="2" width="2" height="8" fill="currentColor"/><rect x="2" y="6" width="2" height="9" fill="currentColor"/><rect x="12" y="6" width="2" height="9" fill="currentColor"/><rect x="3" y="6" width="3" height="2" fill="currentColor"/><rect x="10" y="6" width="3" height="2" fill="currentColor"/><rect x="3" y="13" width="10" height="2" fill="currentColor"/></svg>',
		addBox: '<svg class="pix-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect x="2" y="1" width="12" height="2" fill="currentColor"/><rect x="2" y="13" width="12" height="2" fill="currentColor"/><rect x="1" y="2" width="2" height="12" fill="currentColor"/><rect x="13" y="2" width="2" height="12" fill="currentColor"/><rect x="7" y="4" width="2" height="8" fill="currentColor"/><rect x="4" y="7" width="8" height="2" fill="currentColor"/></svg>',
		check: '<svg class="pix-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="4" y="10" width="2" height="2" fill="currentColor"/><rect x="6" y="8" width="2" height="2" fill="currentColor"/><rect x="8" y="6" width="2" height="2" fill="currentColor"/><rect x="10" y="4" width="2" height="2" fill="currentColor"/><rect x="12" y="2" width="2" height="2" fill="currentColor"/></svg>',
		dots: '<svg class="pix-icon" viewBox="0 0 15 15" aria-hidden="true" shape-rendering="crispEdges"><rect x="6" y="1" width="3" height="3" fill="currentColor"/><rect x="6" y="6" width="3" height="3" fill="currentColor"/><rect x="6" y="11" width="3" height="3" fill="currentColor"/></svg>',
		moreH: '<svg class="pix-icon" viewBox="0 0 15 15" aria-hidden="true" shape-rendering="crispEdges"><rect x="1" y="6" width="3" height="3" fill="currentColor"/><rect x="6" y="6" width="3" height="3" fill="currentColor"/><rect x="11" y="6" width="3" height="3" fill="currentColor"/></svg>',
		install: '<svg class="pix-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect x="7" y="1" width="2" height="8" fill="currentColor"/><rect x="4" y="6" width="2" height="2" fill="currentColor"/><rect x="6" y="8" width="4" height="2" fill="currentColor"/><rect x="10" y="6" width="2" height="2" fill="currentColor"/><rect x="2" y="12" width="12" height="2" fill="currentColor"/><rect x="2" y="10" width="2" height="3" fill="currentColor"/><rect x="12" y="10" width="2" height="3" fill="currentColor"/></svg>',
		external: '<svg class="pix-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect x="1" y="4" width="2" height="10" fill="currentColor"/><rect x="2" y="12" width="10" height="2" fill="currentColor"/><rect x="10" y="8" width="2" height="5" fill="currentColor"/><rect x="2" y="4" width="5" height="2" fill="currentColor"/><rect x="9" y="1" width="6" height="2" fill="currentColor"/><rect x="13" y="1" width="2" height="6" fill="currentColor"/><rect x="11" y="3" width="2" height="2" fill="currentColor"/><rect x="9" y="5" width="2" height="2" fill="currentColor"/><rect x="7" y="7" width="2" height="2" fill="currentColor"/></svg>',
		copy: '<svg class="pix-icon" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><rect x="2" y="1" width="8" height="2" fill="currentColor"/><rect x="1" y="2" width="2" height="9" fill="currentColor"/><rect x="2" y="10" width="3" height="2" fill="currentColor"/><rect x="9" y="2" width="2" height="3" fill="currentColor"/><rect x="5" y="4" width="9" height="2" fill="currentColor"/><rect x="5" y="5" width="2" height="10" fill="currentColor"/><rect x="12" y="5" width="2" height="10" fill="currentColor"/><rect x="5" y="13" width="9" height="2" fill="currentColor"/></svg>'
	};
	const analytics = (name, data) => window.pinsetAnalytics?.track?.(name, data);
	function inCooldown(key) {
		try {
			const ts = Number(localStorage.getItem(key) || 0);
			return ts > 0 && (Date.now() - ts) < COOLDOWN_MS;
		} catch { return false; }
	}
	function markDismissed(key) {
		try { localStorage.setItem(key, String(Date.now())); } catch {}
	}
	let cache, old, installEvent, storageFailed = false, playing = false, installAcceptedTracked = false, downloadStartTracked = false;
	status.style.visibility = 'visible';
	const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
	const ua = navigator.userAgent;
	const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
	const iosVersionMatch = ios ? (ua.match(/OS (\d+)_/i) || ua.match(/Version\/(\d+)\./i)) : null;
	const iosMajor = iosVersionMatch ? parseInt(iosVersionMatch[1], 10) : 0;
	const iosChrome = ios && /CriOS/i.test(ua);
	const iosSafari = ios && !iosChrome && !/FxiOS|EdgiOS/i.test(ua);
	const android = /Android/i.test(ua);
	const instagram = /Instagram/i.test(ua);
	const tiktok = /TikTok|musical_ly|trill|BytedanceWebview|aweme/i.test(ua);
	const twitter = /Twitter/i.test(ua);
	const telegram = /Telegram/i.test(ua);
	const linkedin = /LinkedInApp/i.test(ua);
	const otherApp = /FBAN|FBAV|FB_IAB|FBIOS|Messenger|WhatsApp|Snapchat|Line\//i.test(ua) || twitter || telegram || linkedin;
	const params = new URLSearchParams(location.search);
	const tag = (params.get('utm_source') || params.get('from') || '').toLowerCase();
	const slugClean = (raw) => String(raw || '').toLowerCase().trim().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
	const campaignSlug = slugClean(params.get('utm_campaign'));
	const mediumSlug = slugClean(params.get('utm_medium'));
	let ref = '';
	try { ref = new URL(document.referrer).hostname; } catch {}
	const fromInstagram = /(^|\.)instagram\.com$/i.test(ref) || ['instagram','ig'].includes(tag);
	const fromTiktok = /(^|\.)tiktok\.com$/i.test(ref) || ['tiktok','tt'].includes(tag);
	const fromSite = /(^|\.)pinsetmantar\.com$/i.test(ref) || tag === 'site';
	const source = standalone ? 'home' : instagram ? 'instagram' : tiktok ? 'tiktok' :
		otherApp ? 'other' : fromInstagram ? 'instagram' : fromTiktok ? 'tiktok' : fromSite ? 'site' : 'unknown';
	const embedded = !standalone && (instagram || tiktok || otherApp ||
		((fromInstagram || fromTiktok) && (/; wv\)/i.test(ua) || (ios && !/Safari|CriOS|FxiOS/i.test(ua)))));
	const browserMode = standalone ? 'standalone' : embedded ? 'inapp' : (ios || android) ? 'mobile_web' : 'desktop_web';
	window.pinsetAnalytics?.setAttribution?.({source, browser_mode: browserMode});

	// Preserve campaign/UTM params while stripping unrelated query junk (e.g. ?tracking=...).
	const keepKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'from'];
	const preserved = new URLSearchParams();
	for (const k of keepKeys) {
		const v = params.get(k);
		if (v) {
			const clean = String(v).trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64);
			if (clean) preserved.set(k, clean);
		}
	}
	const shareSearch = preserved.toString() ? '?' + preserved.toString() : '';
	const shareLink = location.origin + '/game/' + shareSearch;
	const intentHref = (android && location.protocol === 'https:')
		? 'intent://' + location.host + '/game/' + shareSearch + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(shareLink) + ';end'
		: '';
	const safariHref = (ios && location.protocol === 'https:')
		? shareLink.replace(/^https:/, 'x-safari-https:')
		: '';

	function renderSteps(listEl, steps) {
		listEl.replaceChildren(...steps.map((step, index) => {
			const li = document.createElement('li');
			li.className = 'step-item';
			const iconWrap = document.createElement('span');
			iconWrap.className = 'step-icon';
			iconWrap.innerHTML = ICONS[step.icon];
			const num = document.createElement('span');
			num.className = 'step-num';
			num.setAttribute('aria-hidden', 'true');
			num.textContent = String(index + 1);
			iconWrap.appendChild(num);
			const text = document.createElement('span');
			text.className = 'step-text';
			for (const part of step.parts) {
				if (typeof part === 'string') {
					text.appendChild(document.createTextNode(part));
				} else {
					const b = document.createElement('b');
					b.textContent = part.bold;
					text.appendChild(b);
				}
			}
			li.append(iconWrap, text);
			return li;
		}));
	}

	function setIosExpanded(expanded, fromUser) {
		iosBody.hidden = !expanded;
		iosToggle.setAttribute('aria-expanded', String(expanded));
		iosToggle.textContent = expanded ? 'Gizle' : 'Göster';
		if (fromUser) {
			if (expanded) analytics('pwa_guide_open', {platform: ios ? 'ios' : 'android'});
			else markDismissed(PWA_DISMISS_KEY);
		}
		updateIosCue();
	}

	function updateIosCue() {
		const isOldSafari = iosSafari && iosMajor < 26;
		const show = !standalone && !embedded && isOldSafari && !playing && !iosCard.hidden && !iosBody.hidden && window.innerHeight > 500;
		iosCue.hidden = !show;
		status.classList.toggle('has-ios-cue', show);
	}

	function setDownloadButton(label, sizeText) {
		if (downloadLabel) downloadLabel.textContent = label;
		else download.textContent = label;
		if (downloadSize) {
			downloadSize.textContent = sizeText || '';
			downloadSize.hidden = !sizeText;
		}
		download.hidden = false;
		ctaBlock.hidden = false;
	}

	function showInstallGuide() {
		if (standalone || embedded || playing || (!ios && !android)) return;
		iosTitle.textContent = 'Telefonuna Uygulama Gibi Ekle';
		iosToggle.hidden = false;
		iosLead.hidden = true;
		if (ios) {
			if (iosSafari && iosMajor >= 26) {
				renderSteps(iosSteps, [
					{icon: 'moreH', parts: ['Alt çubuktaki ', {bold: '⋯ menü'}, ' → ', {bold: 'Paylaş'}, ' seçeneğine dokun']},
					{icon: 'addBox', parts: ['Aşağı kaydırıp ', {bold: 'Ana Ekrana Ekle'}, ' seçeneğine bas']},
					{icon: 'check', parts: ['Sağ üstteki ', {bold: 'Ekle'}, ' düğmesine dokun — artık tam ekran açılır!']}
				]);
			} else {
				const edge = iosChrome ? 'Sağ üstteki ' : 'Ekranın altındaki ';
				renderSteps(iosSteps, [
					{icon: 'share', parts: [edge, {bold: 'Paylaş'}, ' simgesine dokun']},
					{icon: 'addBox', parts: ['Aşağı kaydırıp ', {bold: 'Ana Ekrana Ekle'}, ' seçeneğine bas']},
					{icon: 'check', parts: ['Sağ üstteki ', {bold: 'Ekle'}, ' düğmesine dokun — artık tam ekran açılır!']}
				]);
			}
		} else {
			renderSteps(iosSteps, [
				{icon: 'dots', parts: ['Sağ üstteki ', {bold: '⋮ menü'}, ' simgesine dokun']},
				{icon: 'install', parts: [{bold: 'Uygulamayı yükle'}, ' veya Ana ekrana ekle seç']},
				{icon: 'check', parts: [{bold: 'Yükle'}, ' düğmesine bas — simgen ana ekrana gelir!']}
			]);
		}
		iosCard.hidden = false;
		const startOpen = window.innerHeight > 500 && !inCooldown(PWA_DISMISS_KEY);
		setIosExpanded(startOpen, false);
		if (startOpen) analytics('pwa_guide_open', {platform: ios ? 'ios' : 'android'});
	}

	function showInstalledNote(message) {
		iosTitle.textContent = 'Ana Ekrana Eklendi';
		iosToggle.hidden = true;
		iosSteps.replaceChildren();
		iosLead.textContent = message;
		iosLead.hidden = false;
		iosBody.hidden = false;
		iosCard.hidden = false;
		updateIosCue();
	}

	iosToggle.onclick = () => setIosExpanded(iosBody.hidden, true);
	window.addEventListener('resize', updateIosCue);

	// Only count visible launches. Never send the referrer URL or the raw search string.
	function countOpen() {
		if (document.hidden) return;
		document.removeEventListener('visibilitychange',countOpen);
		analytics('game_shell_open', {release_id: release.id.slice(0, 12)});
		if (!navigator.onLine || !('fetch' in window)) return;
		const payload = {source};
		if (campaignSlug) payload.campaign = campaignSlug;
		if (mediumSlug) payload.medium = mediumSlug;
		fetch('/.netlify/functions/pinset-open',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
			headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true}).catch(()=>{});
	}
	document.addEventListener('visibilitychange',countOpen);
	countOpen();
	const attempt=window.crypto?.randomUUID?.(), mb=n=>(n/1000000).toLocaleString('tr-TR',{maximumFractionDigits:1})+' MB';
	let mode='first', engineBytes=0, packBytes=0, needed=0;
	function track(stage){
		if(!attempt || !navigator.onLine)return;
		fetch('/.netlify/functions/pinset-download',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
			headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({
				session:attempt,release:release.id,mode,stage,engine:engineBytes,pack:packBytes
			})}).catch(()=>{});
	}

	function showInappStrip(browser) {
		if (!browserStrip) return;
		const stripText = get('browser-strip-text');
		if (stripText) stripText.textContent = 'Tam ekran için ' + browser + ' açabilirsin.';
		if (intentHref && stripOpen) {
			stripOpen.href = intentHref;
			stripOpen.textContent = "Chrome'da aç";
			stripOpen.hidden = false;
			stripOpen.onclick = () => analytics('inapp_open_external_click', {target: 'chrome', surface: 'strip'});
		} else if (safariHref && stripOpen) {
			stripOpen.href = safariHref;
			stripOpen.textContent = "Safari'de aç";
			stripOpen.hidden = false;
			stripOpen.onclick = () => analytics('inapp_open_external_click', {target: 'safari', surface: 'strip'});
		}
		if (stripCopy) {
			stripCopy.onclick = async () => {
				analytics('inapp_copy_link', {surface: 'strip'});
				try {
					await navigator.clipboard.writeText(shareLink);
					stripCopy.classList.add('is-copied');
					stripCopy.textContent = 'Kopyalandı!';
				} catch {
					stripCopy.textContent = 'Kopyalanamadı';
				}
			};
		}
		browserStrip.hidden = false;
	}

	if (embedded) {
		const appName = instagram ? 'instagram' : tiktok ? 'tiktok' : twitter ? 'twitter' : telegram ? 'telegram' : linkedin ? 'linkedin' : 'other';
		const browser = ios ? 'Safari’de' : android ? 'Chrome’da' : 'Tarayıcıda';
		analytics('inapp_browser_detected', {inapp: appName});
		if (inCooldown(INAPP_DISMISS_KEY)) {
			showInappStrip(browser);
		} else {
			status.classList.add('is-embedded');
			const guide = get('browser-guide');
			guide.hidden = false;
			const kicker = get('browser-kicker');
			if (kicker) {
				kicker.textContent = instagram ? 'INSTAGRAM İÇİ TARAYICI' : tiktok ? 'TIKTOK İÇİ TARAYICI' :
					twitter ? 'X İÇİ TARAYICI' : telegram ? 'TELEGRAM İÇİ TARAYICI' : linkedin ? 'LINKEDIN İÇİ TARAYICI' : 'UYGULAMA İÇİ TARAYICI';
			}
			get('browser-title').textContent = 'Oyunu ' + browser + ' aç';
			get('browser-tip').textContent = 'Uygulama olarak yükleyip tam ekran oynamak için iki kısa adım:';
			renderSteps(get('browser-steps'), [
				{icon: 'dots', parts: ['Sağ üstteki ', {bold: 'menü'}, ' simgesine dokun']},
				{icon: 'external', parts: [{bold: 'Tarayıcıda aç'}, ' seçeneğine bas']}
			]);
			if (intentHref) {
				const open = get('chrome-open');
				open.href = intentHref;
				open.hidden = false;
				open.onclick = () => analytics('inapp_open_external_click', {target: 'chrome', surface: 'card'});
			}
			if (safariHref) {
				const safariOpen = get('safari-open');
				if (safariOpen) {
					safariOpen.href = safariHref;
					safariOpen.hidden = false;
					safariOpen.onclick = () => analytics('inapp_open_external_click', {target: 'safari', surface: 'card'});
				}
			}
			get('copy-link').onclick = async () => {
				const copyBtn = get('copy-link');
				const copyText = get('copy-label');
				const copyIcon = get('copy-icon');
				analytics('inapp_copy_link', {surface: 'card'});
				try {
					await navigator.clipboard.writeText(shareLink);
					copyBtn.classList.add('is-copied');
					if (copyText) copyText.textContent = 'Kopyalandı!';
					else copyBtn.textContent = 'Kopyalandı!';
					if (copyIcon) copyIcon.outerHTML = ICONS.check.replace('class="pix-icon"', 'class="pix-icon" id="copy-icon"');
					get('browser-tip').textContent = 'Bağlantıyı ' + browser + ' adres çubuğuna yapıştır.';
				} catch {
					const value = get('link-value');
					value.hidden = false;
					value.value = shareLink;
					value.focus();
					value.select();
					get('browser-tip').textContent = 'Bağlantıya basılı tutup kopyala.';
				}
			};
			await new Promise(resolve => {
				get('stay').onclick = () => {
					markDismissed(INAPP_DISMISS_KEY);
					analytics('inapp_continue_here', {inapp: appName});
					resolve();
				};
			});
			guide.hidden = true;
			status.classList.remove('is-embedded');
			showInappStrip(browser);
		}
	}
	if (!standalone && !embedded && (ios || android)) {
		showInstallGuide();
	}
	window.addEventListener('beforeinstallprompt', event => {
		event.preventDefault();
		installEvent = event;
		const canShow = !standalone && !embedded && !playing;
		install.hidden = !canShow;
		install.classList.toggle('is-desktop-pill', !ios && !android);
		if (installLabel) {
			installLabel.textContent = ios || android ? 'Ana Ekrana Ekle (Uygulama)' : 'Masaüstüne Yükle (Uygulama)';
		}
		if (!install.hidden) {
			iosCard.hidden = true;
			updateIosCue();
			analytics('pwa_install_prompt_shown', {platform: ios ? 'ios' : android ? 'android' : 'desktop'});
		}
	});
	window.addEventListener('appinstalled', () => {
		installEvent = null;
		install.hidden = true;
		if (!installAcceptedTracked) {
			installAcceptedTracked = true;
			analytics('pwa_install_accepted', {via: 'appinstalled'});
		}
		if (!playing) showInstalledNote('Ana ekranındaki PİNSET simgesinden tam ekran açabilirsin.');
	});
	install.onclick = async () => {
		if (!installEvent) return;
		install.hidden = true;
		try {
			await installEvent.prompt();
			const choice = await installEvent.userChoice;
			installEvent = null;
			if (choice?.outcome === 'accepted') {
				if (!installAcceptedTracked) {
					installAcceptedTracked = true;
					analytics('pwa_install_accepted', {via: 'prompt'});
				}
				showInstalledNote('Ana ekranındaki PİNSET simgesinden tam ekran açabilirsin.');
			} else if (ios || android) {
				showInstallGuide();
			}
		} catch {
			if (ios || android) showInstallGuide();
		}
	};
	function report(text) {
		notice.textContent = text;
		notice.style.display = 'block';
	}
	function percent(value) {
		const n = Math.min(100, Math.round(value));
		get('status-bar-fill').style.width = n + '%';
		get('status-label').textContent = (needed ? mb(engineBytes+packBytes)+' / '+mb(needed)+' · ' : '') + 'Hazırlanıyor… %' + n;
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
			old = await cache.match('/game/pinset-offline');
			if (!navigator.serviceWorker.controller?.scriptURL.endsWith('/game/sw.js') || navigator.onLine) {
				await Promise.race([
					navigator.serviceWorker.register('/game/sw.js', {updateViaCache:'none'}).then(() => navigator.serviceWorker.ready),
					new Promise(resolve => setTimeout(resolve, 3500))
				]);
			}
		} catch { /* An existing controller can still serve an offline launch. */ }
		if (!navigator.serviceWorker.controller?.scriptURL.endsWith('/game/sw.js')) {
			await new Promise(resolve => {
				navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true});
				setTimeout(resolve, 1500);
			});
			storageFailed = !navigator.serviceWorker.controller?.scriptURL.endsWith('/game/sw.js');
		}
	}
	async function asset(file) {
		const saved = await cache?.match(file.url);
		const isCrossOrigin = new URL(file.url, location.origin).origin !== location.origin;
		const res = saved || await fetch(file.url, isCrossOrigin ? {mode: 'cors'} : undefined);
		if (!res.ok) throw Error(file.url + ' ' + res.status);
		const bytes = await res.arrayBuffer();
		if (bytes.byteLength !== file.size || (window.crypto?.subtle &&
			Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
				v => v.toString(16).padStart(2,'0')).join('') !== file.hash)) {
			await cache?.delete(file.url);
			throw Error('Dosya doğrulanamadı ' + file.url);
		}
		if(!saved){
			if(file.url.endsWith('.bin'))packBytes+=bytes.byteLength;else engineBytes+=bytes.byteLength;
		}
		if (!saved) await store(file.url, new Response(bytes, {headers:{'Content-Type':file.type}}));
		return bytes;
	}
	async function commit() {
		if (!cache || storageFailed || !navigator.serviceWorker.controller) return;
		if (old?.headers.get('X-Release') === release.id) return;
		try {
			const html = await fetch('/game/', {cache:'no-cache'});
			const sourceHtml = await html.text();
			if (!html.ok || !sourceHtml.includes('"id":"' + release.id + '"')) return;
			for (const url of release.static) {
				const res = await fetch(url, {cache:'reload'});
				if (!res.ok) return;
				await store(url, res);
			}
			if (storageFailed) return;
			await store('/game/pinset-offline', new Response(sourceHtml, {headers:{
				'Content-Type':'text/html; charset=utf-8', 'X-Release':release.id
			}}));
			if (storageFailed) return;
			const keep = new Set(files.map(f => pathOf(f.url)));
			for (const key of await cache.keys()) {
				const path = pathOf(key.url);
				if (/^\/game\/[a-f0-9]{24,64}(\/|\.bin)/.test(path) && !keep.has(path)) await cache.delete(key);
			}
		} catch { /* Keep the last complete offline release while disconnected. */ }
	}
	async function play() {
		playing = true;
		download.hidden = info.hidden = fallback.hidden = ctaBlock.hidden = true;
		install.hidden = true;
		iosCard.hidden = true;
		if (browserStrip) browserStrip.hidden = true;
		if (links) links.hidden = true;
		updateIosCue();
		track(1);
		if (!downloadStartTracked) {
			downloadStartTracked = true;
			analytics('game_download_start', {mode, needed_mb: Math.round(needed / 100000) / 10});
		}
		const interrupted=()=>track(1);
		window.addEventListener('pagehide',interrupted,{once:true});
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
			if (/^https?:\/\//i.test(release.base)) script.crossOrigin = 'anonymous';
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
		if(!cache||storageFailed)engineBytes=release.engine.reduce((sum,f)=>sum+f.size,0);
		window.removeEventListener('pagehide',interrupted);
		track(2);
		analytics('game_download_complete', {mode, engine_mb: Math.round(engineBytes / 100000) / 10, pack_mb: Math.round(packBytes / 100000) / 10});
		await engine.start({args:['--main-pack','index.pck', ...PINSET_CONFIG.args]});
		await commit();
		percent(100);
		if (!cache || storageFailed) report('Bu cihazda çevrimdışı saklama kullanılamıyor.');
		window.pinsetAudio.start(() => {
			track(3);
			analytics('game_launch_ready', {mode});
			status.classList.add('fade-out');
			setTimeout(() => status.remove(), 700);
		});
	}
	try {
		await offlineSetup();
		const keys = new Set((await cache?.keys() || []).map(r => pathOf(r.url)));
		needed = files.filter(f => !keys.has(pathOf(f.url))).reduce((sum,f) => sum+f.size,0);
		mode=!needed?'cached':old?'update':files.some(f=>keys.has(pathOf(f.url)))?'resume':'first';
		if(!needed && location.hostname==='pinset.netlify.app' && !old && !params.has('offline')){
			setDownloadButton('Burada oynamaya devam et', '');
			await new Promise(resolve=>{download.onclick=resolve});
		}
		if (needed) {
			info.textContent = cache && !storageFailed ? 'İndirdikten sonra internetsiz de çalışır.' : 'Bu cihazda oynamak için internet gerekiyor.';
			setDownloadButton(old ? 'Güncelle ve oyna' : 'Oyunu indir ve oyna', mb(needed));
			fallback.hidden = !old || old.headers.get('X-Release') === release.id;
			info.hidden = false;
			await new Promise(resolve => { download.onclick = resolve; });
		}
		await play();
	} catch (err) {
		playing = false;
		if(engineBytes||packBytes)track(1);
		analytics('game_launch_error', {mode, error_kind: String(err?.name || 'Error').slice(0, 32)});
		if (links) links.hidden = false;
		console.warn(err);
		progress.style.display = 'none';
		report('Oyun açılamadı. Bağlantını ve boş alanı kontrol et.');
		setDownloadButton('Tekrar dene', '');
		download.onclick = () => location.reload();
		fallback.hidden = !old || old.headers.get('X-Release') === release.id;
	}
})();
