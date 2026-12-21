(() => {
  const root = document.documentElement;
  const ATTR_KEY = 'pinset.attribution.v1';
  const ATTR_PARAMS = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
    'fbclid',
    'ttclid',
    'gclid'
  ];
  const CANONICAL_URL = 'https://pinsetmantar.com/links/';
  const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMq = matchMedia('(max-width: 899px)');

  function trackHub(eventName, params = {}) {
    if (typeof window.gtag === 'function') {
      try {
        window.gtag('event', eventName, { ...params, page_path: location.pathname });
      } catch {}
    }
  }

  function captureAttribution() {
    const query = new URLSearchParams(location.search);
    const incoming = {};
    for (const key of ATTR_PARAMS) {
      const val = query.get(key);
      if (val) incoming[key] = val.trim().slice(0, 120);
    }

    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(ATTR_KEY) || '{}') || {};
    } catch {
      stored = {};
    }

    let refHost = '';
    try {
      if (document.referrer) {
        refHost = new URL(document.referrer).hostname.replace(/^www\./, '');
      }
    } catch {}

    const now = new Date().toISOString();
    if (!stored.first_touch && Object.keys(incoming).length) {
      stored.first_touch = { ...incoming, referrer_host: refHost, at: now };
    }
    if (Object.keys(incoming).length) {
      stored.last_touch = { ...incoming, referrer_host: refHost, at: now };
    } else if (!stored.last_touch) {
      stored.last_touch = { referrer_host: refHost, source: 'links', at: now };
    }

    try {
      localStorage.setItem(ATTR_KEY, JSON.stringify(stored));
    } catch {}
    return stored;
  }

  const attribution = captureAttribution();

  function enrichGameHref(rawHref) {
    if (typeof rawHref !== 'string' || !rawHref.startsWith('/game/')) return rawHref;
    const url = new URL(rawHref, location.origin);
    const lt = attribution.last_touch || {};
    for (const key of ATTR_PARAMS) {
      if (!url.searchParams.has(key) && lt[key]) {
        url.searchParams.set(key, lt[key]);
      }
    }
    if (!url.searchParams.has('utm_source')) url.searchParams.set('utm_source', 'links');
    if (!url.searchParams.has('utm_medium')) url.searchParams.set('utm_medium', 'bio');
    if (!url.searchParams.has('from')) url.searchParams.set('from', 'links');
    return url.pathname + url.search + url.hash;
  }

  function wireLinks() {
    const lt = attribution.last_touch || {};
    for (const link of document.querySelectorAll('a[href^="/game/"]')) {
      link.href = enrichGameHref(link.getAttribute('href'));
      link.addEventListener('click', () => {
        trackHub('site_play_cta_click', {
          cta_location: link.dataset.ctaLoc || 'links_hub',
          utm_source: lt.utm_source || 'links',
          utm_campaign: lt.utm_campaign || ''
        });
      });
    }

    for (const link of document.querySelectorAll('a[data-track-id]')) {
      link.addEventListener('click', () => {
        trackHub('links_hub_click', {
          link_id: link.dataset.trackId || '',
          link_group: link.dataset.trackGroup || 'other',
          destination: link.href,
          utm_source: lt.utm_source || 'links',
          utm_campaign: lt.utm_campaign || ''
        });
      });
    }
  }

  let portalRefs = null;
  function ensurePinsetPortal() {
    if (portalRefs) return portalRefs;
    let portal = document.getElementById('pinset-portal');
    if (!portal) {
      portal = document.createElement('div');
      portal.id = 'pinset-portal';
      portal.className = 'pinset-portal';
      portal.setAttribute('aria-hidden', 'true');
      portal.innerHTML = '<div class="pp-wash"></div><div class="pp-emblem"><svg viewBox="100 100 800 800" aria-hidden="true"><path class="pp-crown" d="M 827.98 318.20 C 771.04 215.48 669.27 145.36 553.00 128.76 C 436.73 112.17 319.40 151.00 235.99 233.68 C 152.59 316.36 112.73 433.35 128.32 549.76 C 143.90 666.17 213.12 768.55 315.34 826.38 C 353.64 848.05 385.18 837.49 392.00 792.00 C 400.31 736.62 406.88 683.99 408.00 628.00 C 408.92 582.01 377.07 563.20 332.00 554.00 C 269.29 541.20 215.24 519.92 218.00 474.00 C 223.51 382.17 403.00 294.00 588.00 294.00 C 690.00 294.00 742.32 299.80 794.00 344.00 C 815.28 362.20 841.56 342.69 827.98 318.20 Z"/><path class="pp-body" d="M 871.79 451.05 C 881.84 527.35 868.16 604.89 832.63 673.16 C 797.09 741.42 741.42 797.09 673.16 832.63 C 632.35 853.87 583.58 847.40 576.00 800.00 C 567.78 748.65 556.08 705.96 554.00 654.00 C 552.32 612.03 577.68 603.76 618.00 592.00 C 709.20 565.40 791.00 523.55 830.00 456.00 C 844.00 431.75 868.14 423.29 871.79 451.05 Z"/><path class="pp-body" d="M 722.04 400.76 C 740.80 433.93 715.10 481.66 667.99 508.31 C 618.96 536.05 565.27 529.84 547.96 499.24 C 530.65 468.65 552.98 419.43 602.01 391.69 C 649.11 365.03 703.27 367.59 722.04 400.76 Z"/></svg></div>';
      document.body.append(portal);
    }
    portalRefs = {
      portal,
      wash: portal.querySelector('.pp-wash'),
      emblem: portal.querySelector('.pp-emblem')
    };
    return portalRefs;
  }

  window.addEventListener('pinset-manual-theme',e=>trackHub('links_theme_toggle',{theme:e.detail}));

  /* 60fps Hero Canvas: Floating Spores + Subtle Pointer Constellation */
  function wireHeroCanvas() {
    const hero = document.getElementById('hero');
    const c = document.getElementById('links-hero-canvas');
    if (!hero || !c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let frame = 0;
    let lastT = 0;
    let simT = 0;
    let active = true;
    let mx = -999;
    let my = -999;
    let spores = [];

    const seedSpores = () => {
      const count = Math.max(26, Math.min(54, Math.round((w * h) / 14500)));
      spores = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 16,
        r: 1.4 + Math.random() * 2.1,
        alpha: 0.28 + Math.random() * 0.44,
        phase: Math.random() * 6.283,
        tone: i % 3 === 0 ? 'sage' : 'gold'
      }));
    };

    const resize = () => {
      w = Math.max(1, hero.clientWidth);
      h = Math.max(1, hero.clientHeight);
      dpr = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedSpores();
      draw(simT, 0);
    };

    const draw = (timeSec, dtSec) => {
      ctx.clearRect(0, 0, w, h);
      const light = root.dataset.theme === 'light';
      const goldGlow = light ? 'rgba(138,75,8,' : 'rgba(243,188,116,';
      const sageGlow = light ? 'rgba(45,89,53,' : 'rgba(120,173,82,';
      const pointerActive = mx > -200 && my > -200;

      // Subtle neighbor links between nearby spores
      ctx.lineWidth = 0.7;
      for (let i = 0; i < spores.length; i++) {
        const a = spores[i];
        for (let j = i + 1; j < spores.length; j++) {
          const b = spores[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 120) {
            const k = (1 - d / 120) * (light ? 0.14 : 0.18);
            ctx.strokeStyle = goldGlow + k.toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const sp of spores) {
        if (dtSec > 0) {
          sp.x += (sp.vx + Math.sin(timeSec * 0.9 + sp.phase) * 9) * dtSec;
          sp.y += sp.vy * dtSec;
          if (sp.y < -14) { sp.y = h + 14; sp.x = Math.random() * w; }
          if (sp.x < -14) sp.x = w + 14;
          if (sp.x > w + 14) sp.x = -14;
        }
        const dist = pointerActive ? Math.hypot(mx - sp.x, my - sp.y) : 9999;
        const near = dist < 175 ? 1 - dist / 175 : 0;
        const twinkle = 0.68 + 0.32 * Math.sin(timeSec * 2.1 + sp.phase);
        const radius = sp.r * (1 + near * 0.55);
        const alpha = Math.min(0.95, (sp.alpha * twinkle + near * 0.38) * (light ? 0.78 : 1));

        if (near > 0.04) {
          ctx.strokeStyle = goldGlow + (near * (light ? 0.28 : 0.40)).toFixed(3) + ')';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(mx, my);
          ctx.stroke();
        }

        ctx.fillStyle = (sp.tone === 'gold' ? goldGlow : sageGlow) + (alpha * 0.45).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, radius * 2.5, 0, 6.283);
        ctx.fill();

        ctx.fillStyle = light
          ? (sp.tone === 'gold' ? '#8a4b08' : '#2d5935')
          : (sp.tone === 'gold' ? '#fff1cc' : '#c9eeb5');
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, radius, 0, 6.283);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    const loop = (t) => {
      if (!lastT) lastT = t;
      const dtMs = Math.min(50, Math.max(0, t - lastT));
      lastT = t;
      simT += dtMs / 1000;
      draw(simT, dtMs / 1000);
      frame = requestAnimationFrame(loop);
    };

    const refresh = () => {
      cancelAnimationFrame(frame);
      lastT = 0;
      if (!reducedMotionQuery.matches && active && !document.hidden) {
        frame = requestAnimationFrame(loop);
      }
    };

    hero.addEventListener('pointermove', (e) => {
      const b = c.getBoundingClientRect();
      mx = e.clientX - b.left;
      my = e.clientY - b.top;
    });
    hero.addEventListener('pointerleave', () => {
      mx = -999;
      my = -999;
    });

    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        active = entry.isIntersecting;
        refresh();
      }).observe(hero);
    }
    document.addEventListener('visibilitychange', refresh);
    reducedMotionQuery.addEventListener('change', refresh);
    refresh();
  }

  /* Clean Pixel Magnifier Loupe on .member-avatar (zero corner icon badges) */
  function wireAvatarLoupe() {
    const cards = [...document.querySelectorAll('.team-card')];
    const targets = [];
    for (const card of cards) {
      const avatar = card.querySelector('.member-avatar');
      const img = avatar ? avatar.querySelector('img') : null;
      const name = card.querySelector('h3')?.textContent?.trim() || '';
      const role = card.querySelector('.role-tag')?.textContent?.trim() || '';
      if (avatar && img) targets.push({ el: avatar, src: img.getAttribute('src'), name, role });
    }
    if (!targets.length) return;

    const loupe = document.createElement('div');
    loupe.className = 'avatar-loupe';
    loupe.setAttribute('aria-hidden', 'true');
    loupe.innerHTML = '<div class="avatar-loupe-lens"><img alt=""></div><div class="avatar-loupe-caption"><strong></strong><span></span></div>';
    document.body.append(loupe);
    const loupeImg = loupe.querySelector('img');
    const capName = loupe.querySelector('strong');
    const capRole = loupe.querySelector('span');

    let activeTarget = null;
    let isOpen = false;
    let openedByHoverAt = 0;

    const positionAt = (targetEl) => {
      const r = targetEl.getBoundingClientRect();
      const isMob = innerWidth < 640;
      const lw = isMob ? 190 : 210;
      const lh = isMob ? 244 : 264;
      let left = r.left + r.width / 2 - lw / 2;
      left = Math.max(12, Math.min(innerWidth - lw - 12, left));
      let top = r.top - lh - 12;
      if (top < 12) top = Math.min(innerHeight - lh - 12, r.bottom + 12);
      loupe.style.left = Math.round(left) + 'px';
      loupe.style.top = Math.round(top) + 'px';
    };

    const show = (t, viaHover = false) => {
      activeTarget = t;
      isOpen = true;
      if (viaHover) openedByHoverAt = Date.now();
      loupeImg.src = t.src;
      loupeImg.style.transform = 'translate(0,0) scale(1)';
      capName.textContent = t.name;
      capRole.textContent = t.role;
      positionAt(t.el);
      loupe.classList.add('is-open');
      loupe.style.transition = reducedMotionQuery.matches ? 'none' : 'opacity .18s ease,transform .18s ease';
      loupe.style.opacity = '1';
      loupe.style.transform = 'scale(1)';
    };

    const hide = () => {
      if (!isOpen) return;
      isOpen = false;
      activeTarget = null;
      loupe.style.opacity = '0';
      loupe.style.transform = 'scale(0.92)';
      setTimeout(() => {
        if (!isOpen) loupe.classList.remove('is-open');
      }, reducedMotionQuery.matches ? 0 : 190);
    };

    for (const t of targets) {
      t.el.setAttribute('tabindex', '0');
      t.el.setAttribute('role', 'button');
      t.el.setAttribute('aria-label', `${t.name} piksel portresini büyüt`);

      t.el.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') show(t, true);
      });
      t.el.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || !isOpen || activeTarget !== t) return;
        const r = t.el.getBoundingClientRect();
        const nx = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
        const ny = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
        loupeImg.style.transform = `translate(${(-nx * 18).toFixed(1)}px,${(-ny * 18).toFixed(1)}px) scale(1.1)`;
        positionAt(t.el);
      });
      t.el.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') hide();
      });
      t.el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (activeTarget === t && isOpen) {
          if (Date.now() - openedByHoverAt < 400) return;
          hide();
        } else {
          show(t, false);
        }
      });
      t.el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (activeTarget === t && isOpen) hide();
          else show(t, false);
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (isOpen && !e.target.closest('.member-avatar')) hide();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen) hide();
    });
    window.addEventListener('scroll', () => {
      if (isOpen) hide();
    }, { passive: true });
    window.addEventListener('blur', hide);
  }

  function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    }
  }

  async function writeClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    return legacyCopy(text);
  }

  function wireShareAndCopy() {
    const copyBtn = document.getElementById('copy-link-btn');
    const statusEl = document.getElementById('share-status');
    const shareBtns = document.querySelectorAll('[data-share-trigger]');
    let statusTimer = null;
    let lastStatus = '';

    function showStatus(message, button, ok) {
      clearTimeout(statusTimer);
      if (copyBtn) {
        copyBtn.removeAttribute('data-copied');
        copyBtn.removeAttribute('data-failed');
      }
      if (button && button === copyBtn) {
        void button.offsetWidth;
        button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
        const label = button.querySelector('.copy-label');
        if (label) label.textContent = ok ? 'Kopyalandı' : 'Kopyalanamadı';
      }
      if (statusEl) {
        let announced = message;
        if (announced === lastStatus) announced += '\u00A0';
        lastStatus = announced;
        statusEl.textContent = '';
        statusEl.classList.add('is-visible');
        requestAnimationFrame(() => {
          statusEl.textContent = announced;
        });
      }
      statusTimer = setTimeout(() => {
        if (copyBtn) {
          copyBtn.removeAttribute('data-copied');
          copyBtn.removeAttribute('data-failed');
          const label = copyBtn.querySelector('.copy-label');
          if (label) label.textContent = 'Linki Kopyala';
        }
        if (statusEl) {
          statusEl.classList.remove('is-visible');
          statusEl.textContent = '';
        }
      }, 2400);
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const targetUrl = copyBtn.dataset.copyUrl || CANONICAL_URL;
        const ok = await writeClipboard(targetUrl);
        showStatus(
          ok ? 'Bağlantı kopyalandı: pinsetmantar.com/links' : 'Kopyalama izni reddedildi.',
          copyBtn,
          ok
        );
        trackHub('links_copy_url', { ok });
      });
    }

    for (const btn of shareBtns) {
      btn.addEventListener('click', async () => {
        const source = btn.dataset.shareTrigger || 'hub';
        const shareData = {
          title: 'Pinset Mantar · Tüm Bağlantılar',
          text: 'Beşiktaş’ta 3 arkadaşın mantar yolculuğu, ücretsiz PİNSET tarayıcı oyunu ve Sezon 1 mini dizisi:',
          url: CANONICAL_URL
        };
        if (typeof navigator.share === 'function') {
          try {
            await navigator.share(shareData);
            showStatus('Paylaşım penceresi açıldı.', null, true);
            trackHub('links_share', { method: 'native', source });
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
        }
        const ok = await writeClipboard(CANONICAL_URL);
        showStatus(
          ok ? 'Bağlantı panoya kopyalandı: pinsetmantar.com/links' : 'Paylaşım bağlantısı kopyalanamadı.',
          copyBtn,
          ok
        );
        trackHub('links_share', { method: 'clipboard_fallback', source, ok });
      });
    }
  }

  /* Google-Search-Safe Cross-Page Liquid GSAP Transition */
  const NAV_TRANSITION_ROUTES = new Set(['/', '/gunluk', '/gunluk/', '/links', '/links/', '/gizlilik', '/gizlilik/']);
  let isNavTransitioning = false;
  function applyPortalThemeVars(portal, isLight) {
    if (isLight) {
      portal.style.setProperty('--pp-bg', '#f3eedf');
      portal.style.setProperty('--pp-crown', '#a44a28');
      portal.style.setProperty('--pp-body', '#0e2922');
    } else {
      portal.style.setProperty('--pp-bg', '#0e2922');
      portal.style.setProperty('--pp-crown', '#f5bf7b');
      portal.style.setProperty('--pp-body', '#fff5df');
    }
  }
  function wireCrossPageTransitions() {
    const { portal, wash, emblem } = ensurePinsetPortal();
    const mainEl = document.querySelector('main');
    const g = window.gsap;

    if (root.classList.contains('pinset-nav-entering')) {
      try { sessionStorage.removeItem('pinset.nav.transition'); } catch {}
      applyPortalThemeVars(portal, root.dataset.theme === 'light');
      if (g && !reducedMotionQuery.matches) {
        g.set(portal, { autoAlpha: 1 });
        g.set(wash, { scale: 1, opacity: 1, force3D: true });
        g.set(emblem, { scale: 1, rotation: 0, opacity: 1, force3D: true });
        root.classList.remove('pinset-nav-entering');
        const tl = g.timeline({
          onComplete: () => { g.set(portal, { autoAlpha: 0 }); }
        })
          .to(emblem, { scale: 3.8, opacity: 0, duration: 0.36, ease: 'power3.in', force3D: true }, 0)
          .to(wash, { opacity: 0, duration: 0.30, ease: 'power2.out', force3D: true }, 0.06);
        if (mainEl) {
          tl.fromTo(mainEl, { y: 14, autoAlpha: 0.01 }, { y: 0, autoAlpha: 1, duration: 0.38, ease: 'power3.out', force3D: true, clearProps: 'transform,opacity,visibility' }, 0.08);
        }
      } else {
        root.classList.remove('pinset-nav-entering');
        portal.style.visibility = 'hidden';
        portal.style.opacity = '0';
        if (mainEl) { mainEl.style.opacity = ''; mainEl.style.visibility = ''; }
      }
    }

    document.addEventListener('click', (e) => {
      if (isNavTransitioning || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a || a.hasAttribute('download')) return;
      const target = a.getAttribute('target');
      if (target && target !== '_self') return;
      const rawHref = a.getAttribute('href') || '';
      if (/^(mailto:|tel:|javascript:|#)/i.test(rawHref)) return;
      let dest;
      try { dest = new URL(a.href, location.href); } catch { return; }
      if (dest.origin !== location.origin) return;
      const normPath = dest.pathname.replace(/\/index\.html$/, '/');
      const curPath = location.pathname.replace(/\/index\.html$/, '/');
      if (normPath === curPath) return;
      if (!NAV_TRANSITION_ROUTES.has(normPath)) return;
      if (reducedMotionQuery.matches) return;

      e.preventDefault();
      isNavTransitioning = true;
      applyPortalThemeVars(portal, root.dataset.theme === 'light');
      try { sessionStorage.setItem('pinset.nav.transition', JSON.stringify({ ts: Date.now(), theme: root.dataset.theme || 'dark' })); } catch {}
      const navigate = () => { window.location.href = dest.href; };
      const gg = window.gsap;
      if (gg) {

        gg.set(portal, { autoAlpha: 1 });
        gg.set(wash, { scale: 0.001, opacity: 1, force3D: true });
        gg.set(emblem, { scale: 0.55, rotation: -10, opacity: 0, force3D: true });
        gg.timeline({ onComplete: navigate })
          .to(wash, { scale: 1, duration: 0.26, ease: 'power3.inOut', force3D: true }, 0)
          .to(emblem, { scale: 1, rotation: 0, opacity: 1, duration: 0.24, ease: 'power3.out', force3D: true }, 0.02);
        setTimeout(() => { if (isNavTransitioning) navigate(); }, 420);
      } else {
        portal.style.visibility = 'visible';
        portal.style.opacity = '1';
        const wAnim = wash.animate(
          [{ transform: 'scale3d(0.001,0.001,1)', opacity: 1 }, { transform: 'scale3d(1,1,1)', opacity: 1 }],
          { duration: 260, easing: 'cubic-bezier(0.65,0,0.35,1)', fill: 'forwards' }
        );
        emblem.animate(
          [{ transform: 'scale3d(0.55,0.55,1) rotate(-10deg)', opacity: 0 }, { transform: 'scale3d(1,1,1) rotate(0deg)', opacity: 1 }],
          { duration: 240, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'forwards' }
        );
        wAnim.finished.finally(navigate);
        setTimeout(() => { if (isNavTransitioning) navigate(); }, 420);
      }
    });

    window.addEventListener('pageshow', () => {
      isNavTransitioning = false;
      root.classList.remove('pinset-nav-entering');
      if (window.gsap) {
        window.gsap.set(portal, { autoAlpha: 0 });
        if (mainEl) window.gsap.set(mainEl, { clearProps: 'transform,opacity,visibility' });
      } else {
        portal.style.visibility = 'hidden';
        portal.style.opacity = '0';
        if (mainEl) { mainEl.style.opacity = '1'; mainEl.style.visibility = 'visible'; }
      }
    });
  }

  wireCrossPageTransitions();
  wireHeroCanvas();
  wireAvatarLoupe();
  wireLinks();
  wireShareAndCopy();
})();
