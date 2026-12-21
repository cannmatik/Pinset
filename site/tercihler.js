// Shared by the public website, including /links/. Never start Google tags on loopback.
(() => {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:'
  const motion = document.currentScript?.dataset.motion
  if (motion && !local && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const modules = motion === 'scroll' ? ['gsap', 'ScrollTrigger'] : ['gsap']
    for (const name of modules) {
      const script = document.createElement('script')
      script.async = false
      script.src = 'https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/' + name + '.min.js'
      document.head.append(script)
    }
  }
  const memory = new Map()
  function read(key) {
    if (memory.has(key)) return memory.get(key)
    try { return localStorage.getItem(key) } catch { return null }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); memory.delete(key) }
    catch { memory.set(key, value) }
  }
  const scheme = matchMedia('(prefers-color-scheme: light)')
  function setTheme() {
    const pref = read('pinset.theme')
    const theme = pref === 'light' || (pref === 'auto' && scheme.matches) ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = theme === 'light' ? '#f3eedf' : '#0e2922'
    window.dispatchEvent(new Event('pinset-theme-change'))
  }
  setTheme()
  scheme.addEventListener('change', setTheme)
  let switching = false
  function changeTheme(button, after, paused = false) {
    if (switching) return
    const root = document.documentElement
    const next = root.dataset.theme === 'light' ? 'dark' : 'light'
    let applied = false
    const apply = () => {
      if (applied) return
      applied = true
      write('pinset.theme', next)
      setTheme()
      after?.(next)
    }
    if (paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply()
    switching = true
    const rect = button.getBoundingClientRect()
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
    const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth-x), Math.max(y, innerHeight-y)))
    const release = () => {
      switching = false
      root.classList.remove('theme-reveal')
    }
    if (document.startViewTransition) {
      root.style.setProperty('--theme-origin', x+'px '+y+'px')
      root.style.setProperty('--theme-radius', radius+'px')
      root.classList.add('theme-reveal')
      try {
        const transition = document.startViewTransition(apply)
        transition.ready.catch(()=>{})
        transition.finished.catch(apply).finally(release)
        return
      } catch { release() }
    }
    // Browsers without View Transitions still get a short local reveal.
    const veil = document.createElement('div')
    veil.className = 'theme-wash'
    veil.style.backgroundColor = next === 'light' ? '#f3eedf' : '#0e2922'
    document.body.append(veil)
    const center = ' at '+x+'px '+y+'px)'
    const wipe = veil.animate?.([{clipPath:'circle(0px'+center},{clipPath:'circle('+radius+'px'+center}],{duration:310,fill:'both',easing:'ease-out'})
    if (!wipe) { apply(); veil.remove(); release(); return }
    wipe.finished.catch(()=>{}).then(()=>{
      apply()
      return veil.animate([{opacity:1},{opacity:0}], {duration:160,fill:'forwards'}).finished
    }).catch(()=>{}).finally(()=>{veil.remove();release()})
  }
  // Local static hosts may expose the HTML file but omit the pretty route.
  if (local && location.protocol !== 'file:') {
    const ready = new Promise(resolve => document.addEventListener('DOMContentLoaded',resolve,{once:true}))
    Promise.all([ready,fetch('/gunluk/').then(response=>response.text())]).then(([,result])=>{
      if (!result.includes('class="compact"')) return
      if (location.pathname === '/gunluk/') {
        const target = new URL('/site/icerikler.html'+location.search+location.hash, location.href)
        target.searchParams.set('bolum','gunluk')
        location.replace(target.href)
        return
      }
      for (const a of document.querySelectorAll('a[href]')) {
        const url = new URL(a.href)
        if (url.origin !== location.origin || !['/icerikler/','/gunluk/'].includes(url.pathname)) continue
        if (url.pathname === '/gunluk/') url.searchParams.set('bolum','gunluk')
        url.pathname = '/site/icerikler.html'
        a.href = url.href
      }
    }).catch(()=>{})
  }
  // Every public page ships the same statically rendered navigation.
  document.addEventListener('DOMContentLoaded', () => {
    const header = document.getElementById('site-header')
    const menu = document.getElementById('directory')
    const toggle = document.getElementById('renk')
    if (!header || !menu || !toggle) return
    const root = document.documentElement
    function paint() {
      const light = root.dataset.theme === 'light'
      toggle.setAttribute('aria-pressed', String(light))
      toggle.title = light ? 'Koyu temaya geç' : 'Açık temaya geç'
      toggle.setAttribute('aria-label', toggle.title)
      const scheme = document.querySelector('meta[name="color-scheme"]')
      if (scheme) scheme.content = light ? 'light dark' : 'dark light'
    }
    paint()
    window.addEventListener('pinset-theme-change',paint)
    toggle.addEventListener('click', () => changeTheme(toggle, theme => {
      window.dispatchEvent(new CustomEvent('pinset-manual-theme', {detail:theme}))
    }, document.getElementById('hero')?.classList.contains('hero-paused')))
    document.querySelectorAll('.browse[aria-haspopup="dialog"]').forEach(trigger => {
      trigger.setAttribute('aria-controls',menu.id)
      trigger.addEventListener('click',()=>{
        if (!menu.open) { menu.showModal(); menu.scrollTop=0 }
      })
    })
    menu.addEventListener('click',e=>{
      if (e.target.closest('a[href]') && !e.defaultPrevented) menu.close()
    })
    window.addEventListener('pageshow',()=>{if(menu.open)menu.close()})
  })
  const key = 'pinset.analytics-consent.v1'
  const id = 'G-0SJPHFD1Z8'
  let loaded = false
  function refreshTags() {
    if (local) return
    const allowed = read(key) === 'on'
    window['ga-disable-' + id] = !allowed
    if (!allowed && !loaded) return
    if (!loaded) {
      window.dataLayer = window.dataLayer || []
      window.gtag = function () { window.dataLayer.push(arguments) }
      gtag('consent', 'default', {
        analytics_storage:'denied', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'
      })
      gtag('js', new Date())
    }
    gtag('consent', 'update', { analytics_storage: allowed ? 'granted' : 'denied' })
    if (!loaded && allowed) {
      loaded = true
      gtag('config', id)
      const script = document.createElement('script')
      script.async = true
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
      document.head.append(script)
    }
  }
  refreshTags()
  window.pinsetSite = { local, read, write, setTheme, changeTheme }
  addEventListener('storage', e => {
    if (!e.key || e.key === key) refreshTags()
    if (!e.key || e.key === 'pinset.theme') setTheme()
  })
  addEventListener('pageshow', e => {
    if (e.persisted) { setTheme(); refreshTags() }
  })
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('[data-preferences]')
    if (!button) return
    const panel = document.createElement('dialog')
    panel.className = 'site-settings'
    panel.setAttribute('aria-labelledby', 'settings-title')
    panel.setAttribute('closedby', 'any')
    panel.innerHTML = `<form method="dialog"><button autofocus>Kapat ×</button></form>
      <h3 id="settings-title">Çerez tercihleri</h3>
      <p>${local ? 'Yerel önizlemede Google Analytics kapalı. Buradaki seçim yalnızca bu tarayıcıda saklanır.' : 'Ziyaretleri ölçmek için Google Analytics kullanmamıza izin verebilirsiniz. Tercihinizi istediğiniz zaman değiştirebilirsiniz.'}</p>
      <a href="/gizlilik/">Gizlilik politikası ↗</a>
      <div class="consent-options"><button data-consent="off">Analitiği reddet</button><button data-consent="on">Analitiğe izin ver</button></div>`
    document.body.append(panel)
    const choices = panel.querySelectorAll('[data-consent]')
    button.onclick = () => {
      choices.forEach(b => b.setAttribute('aria-pressed', String((read(key) || 'off') === b.dataset.consent)))
      panel.showModal()
    }
    choices.forEach(b => b.onclick = () => {
      write(key, b.dataset.consent)
      refreshTags()
      panel.close()
    })
  })
})()
