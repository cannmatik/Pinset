(() => {
	const contexts = new Set();
	const gate = document.getElementById('sound-start');
	let waiting = true, away = false, blurred = false, timer, retries = 0;
	const blocked = ctx => ['suspended', 'interrupted'].includes(ctx.state);
	const audio = window.pinsetAudio = {
		get background() { return away || blurred || document.hidden; },
		start(enter) {
			if (![...contexts].some(blocked)) {
				waiting = false;
				enter();
				return;
			}
			document.getElementById('status-bar-wrap').style.display = 'none';
			gate.hidden = false;
			gate.focus({preventScroll:true});
			gate.onclick = event => {
				event.stopPropagation();
				if (!waiting) return;
				waiting = false;
				wake();
				enter();
				document.getElementById('canvas').focus();
			};
		}
	};
	function retry() {
		clearTimeout(timer);
		if (waiting || audio.background || ![...contexts].some(blocked) || retries >= 4) return;
		timer = setTimeout(reconcile, [90, 300, 800, 1600][retries++]);
	}
	function reconcile() {
		for (const ctx of contexts) {
			if (ctx.state === 'closed') contexts.delete(ctx);
			else if (audio.background || waiting) {
				if (ctx.state === 'running') ctx.suspend().catch(() => {});
			} else if (blocked(ctx)) {
				ctx.resume().catch(() => {});
			}
		}
		retry();
	}
	for (const name of ['AudioContext', 'webkitAudioContext']) {
		const Native = window[name];
		if (!Native) continue;
		window[name] = new Proxy(Native, {
			construct(target, args) {
				const ctx = Reflect.construct(target, args);
				contexts.add(ctx);
				ctx.addEventListener('statechange', () => {
					if (ctx.state === 'closed') contexts.delete(ctx);
					if (ctx.state === 'running') {
						retries = 0;
						if (waiting || audio.background) reconcile();
					} else retry();
				});
				reconcile();
				return ctx;
			}
		});
	}
	function sleep() {
		if (!away) window.pinsetSave?.();
		away = true;
		reconcile();
	}
	function wake() {
		if (document.hidden) return;
		away = blurred = false;
		retries = 0;
		reconcile();
	}
	document.addEventListener('visibilitychange', () => document.hidden ? sleep() : wake());
	window.addEventListener('pagehide', sleep);
	window.addEventListener('pageshow', wake);
	window.addEventListener('blur', () => { blurred = true; reconcile(); });
	window.addEventListener('focus', wake);
	document.addEventListener('freeze', sleep);
	document.addEventListener('resume', wake);
	for (const name of ['pointerdown','pointerup','touchend','keydown','click']) {
		window.addEventListener(name, () => {
			if (!waiting && (audio.background || [...contexts].some(blocked))) wake();
		}, {capture:true, passive:true});
	}
})();
