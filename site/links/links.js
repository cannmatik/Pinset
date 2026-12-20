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

  function applyTheme(light) {
    root.dataset.theme = light ? 'light' : 'dark';
    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (metaScheme) metaScheme.content = light ? 'light dark' : 'dark light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.content = light ? '#faf6e9' : '#0e2922';

    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.setAttribute('aria-label', light ? 'Koyu temaya geç' : 'Açık temaya geç');
      btn.setAttribute('aria-pressed', String(light));
      const svg = btn.querySelector('svg');
      if (svg) svg.style.transform = light ? 'rotate(24deg)' : '';
    }
  }

  function wireTheme() {
    applyTheme(root.dataset.theme === 'light');
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const nextLight = root.dataset.theme !== 'light';
      applyTheme(nextLight);
      try {
        localStorage.setItem('pinset.theme', root.dataset.theme);
      } catch {}
      trackHub('links_theme_toggle', { theme: root.dataset.theme });
    });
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

  wireTheme();
  wireLinks();
  wireShareAndCopy();
})();
