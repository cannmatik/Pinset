const el = id => document.getElementById(id)
let auth, timer, generation = 0, activeUid = null
let series = []
const roleState = { analytics: false, owner: false, studio: false, social: false }
const tabs = document.querySelectorAll('[role="tab"][data-view]')
const drawer = el('nav-drawer')
const drawerBackdrop = el('nav-backdrop')
const navToggle = el('nav-toggle')
const navClose = el('nav-close')
const pageBadge = el('active-page-badge')

function setDrawer(open) {
  if (!drawer || !drawerBackdrop || !navToggle) return
  const active = Boolean(open) && !navToggle.hidden
  drawer.classList.toggle('open', active)
  drawer.setAttribute('aria-hidden', String(!active))
  drawerBackdrop.hidden = !active
  navToggle.setAttribute('aria-expanded', String(active))
  navToggle.setAttribute('aria-label', active ? 'Menüyü kapat' : 'Menüyü aç')
  document.body.style.overflow = active ? 'hidden' : ''
  if (active) {
    const selected = document.querySelector('[role="tab"][aria-selected="true"]:not([hidden])')
      || [...tabs].find(t => !t.hidden)
    if (selected) selected.focus()
  }
}

if (navToggle) navToggle.onclick = () => setDrawer(!drawer.classList.contains('open'))
if (navClose) navClose.onclick = () => { setDrawer(false); navToggle?.focus() }
if (drawerBackdrop) drawerBackdrop.onclick = () => { setDrawer(false); navToggle?.focus() }
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && drawer?.classList.contains('open')) {
    e.preventDefault()
    setDrawer(false)
    navToggle?.focus()
  }
})

function syncGroupHeaders() {
  const showAnalytics = roleState.analytics
  const showSocial = roleState.social
  const showManage = roleState.studio || roleState.owner
  for (const node of document.querySelectorAll('[data-group-header]')) {
    const grp = node.dataset.groupHeader
    node.hidden =
      (grp === 'analytics' && !showAnalytics) ||
      (grp === 'social' && !showSocial) ||
      (grp === 'manage' && !showManage)
  }
}

function selectView(view, shouldFocus = false, closeDrawer = true) {
  const targetTab = document.querySelector(`[role="tab"][data-view="${view}"]`)
  if (!targetTab || targetTab.hidden) return
  for (const page of document.querySelectorAll('.view')) {
    page.hidden = page.id !== view
    if (page.id === view) page.setAttribute('tabindex', '0')
    else page.removeAttribute('tabindex')
  }
  for (const tab of tabs) {
    const active = tab.dataset.view === view
    tab.setAttribute('aria-selected', String(active))
    tab.tabIndex = active ? 0 : -1
  }
  if (pageBadge) {
    const label = targetTab.querySelector('span')?.textContent?.trim() || targetTab.textContent.trim()
    pageBadge.textContent = label
    pageBadge.hidden = false
  }
  if (closeDrawer && drawer?.classList.contains('open')) setDrawer(false)
  if (shouldFocus) targetTab.focus()
}
window.pinsetSelectView = selectView
for (const tab of tabs) tab.onclick = () => selectView(tab.dataset.view, false, true)

el('tabs').addEventListener('keydown', e => {
  const visible = [...tabs].filter(t => !t.hidden)
  const idx = visible.indexOf(document.activeElement)
  if (idx === -1) return
  let next = -1
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % visible.length
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + visible.length) % visible.length
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = visible.length - 1
  if (next >= 0) {
    e.preventDefault()
    selectView(visible[next].dataset.view, true, false)
  }
})

function syncTabVisibility() {
  let activeValid = false
  let firstVisible = null
  for (const tab of tabs) {
    const group = tab.dataset.group
    const visible =
      (group === 'analytics' && roleState.analytics) ||
      (group === 'owner' && roleState.owner) ||
      (group === 'studio' && roleState.studio) ||
      (group === 'social' && roleState.social)
    tab.hidden = !visible
    if (visible) {
      if (!firstVisible) firstVisible = tab.dataset.view
      if (tab.getAttribute('aria-selected') === 'true') activeValid = true
    }
  }
  syncGroupHeaders()
  const hasAny = Boolean(firstVisible)
  el('workspace').hidden = !hasAny
  el('panel').hidden = !roleState.analytics
  el('refresh').hidden = !roleState.analytics
  if (navToggle) navToggle.hidden = !hasAny
  if (pageBadge) pageBadge.hidden = !hasAny
  if (!hasAny) setDrawer(false)
  if (hasAny && !activeValid) selectView(firstVisible, false, false)
}

window.pinsetRoleUpdate = update => {
  Object.assign(roleState, update)
  syncTabVisibility()
}

el('export').onclick = () => {
  const csv = ['Tarih,Tekil hesap,Oyun sayfası açılışı', ...series.map(d => [d.date, d.users, d.opens].join(','))].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'pinset-7-gun.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const message = text => { el('notice').textContent = text }

function clearPanel() {
  activeUid = null
  if (typeof studioLogout === 'function') studioLogout()
  generation++
  clearInterval(timer)
  roleState.analytics = roleState.owner = roleState.studio = roleState.social = false
  syncTabVisibility()
  el('login-screen').hidden = false
  el('stats').replaceChildren()
  el('download-days').replaceChildren()
  el('download-csv').onclick = null
  el('funnel').replaceChildren()
  el('marketing-funnel').replaceChildren()
  el('campaigns').replaceChildren()
  series = []
  for (const id of ['today', 'week', 'repeat', 'activity', 'trend', 'sources', 'share', 'steps', 'levels', 'platforms', 'tracking', 'slots', 'sync', 'providers', 'retention']) {
    el(id).replaceChildren()
  }
  el('admins').replaceChildren()
  el('active').textContent = el('email').value = ''
}

function child(parent, tag, text) {
  const item = document.createElement(tag)
  item.textContent = text
  parent.append(item)
  return item
}

function row(parent, key) {
  const r = child(parent, 'div', key)
  r.className = 'row'
  return r
}

function bars(id, items, total, labels = {}, percent = false) {
  const box = el(id)
  box.replaceChildren()
  if (!total) {
    const p = child(box, 'p', 'Bugün henüz veri gelmedi.')
    p.className = 'muted'
    return
  }
  for (const [key, n] of Object.entries(items)) {
    const pct = Math.round(100 * n / total)
    child(row(box, labels[key] || key), 'b', percent ? n + ' · %' + pct : n)
    const track = child(box, 'div', '')
    track.className = 'track'
    child(track, 'div', '').style.width = pct + '%'
  }
}

function renderFunnel(totalOpens, todayUsers, tracked, steps) {
  const box = el('funnel')
  box.replaceChildren()
  const base = Math.max(1, totalOpens, todayUsers)
  const items = [
    ['Açılış', totalOpens, totalOpens ? '%100' : 'Veri bekleniyor', Math.round(100 * totalOpens / base)],
    ['Aktif hesap', todayUsers, totalOpens ? '%' + Math.round(100 * todayUsers / Math.max(1, totalOpens)) + ' açılıştan' : (todayUsers ? 'Bugün aktif' : 'Veri bekleniyor'), Math.round(100 * todayUsers / base)],
    ['İlk hasat', steps[0] || 0, tracked ? '%' + Math.round(100 * (steps[0] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[0] || 0) / tracked) : 0],
    ['İlk satış', steps[1] || 0, tracked ? '%' + Math.round(100 * (steps[1] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[1] || 0) / tracked) : 0],
    ['2. Tesis', steps[2] || 0, tracked ? '%' + Math.round(100 * (steps[2] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[2] || 0) / tracked) : 0],
    ['Otomasyon', steps[3] || 0, tracked ? '%' + Math.round(100 * (steps[3] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[3] || 0) / tracked) : 0]
  ]
  for (const [label, count, sub, pct] of items) {
    const card = child(box, 'div', '')
    card.className = 'funnel-step'
    child(card, 'span', label)
    child(card, 'strong', String(count))
    child(card, 'em', sub)
    const bar = child(card, 'div', '')
    bar.className = 'funnel-bar'
    child(bar, 'div', '').style.width = Math.min(100, Math.max(0, pct)) + '%'
  }
}

function renderMarketingFunnel(totalOpens, dlToday, todayUsers, tracked, steps) {
  const box = el('marketing-funnel')
  box.replaceChildren()
  const dlStarts = Number(dlToday?.starts || 0)
  const dlComplete = Number(dlToday?.complete || 0)
  const dlPlayed = Number(dlToday?.played || 0) + Number(dlToday?.cached || 0)
  const base = Math.max(1, totalOpens, dlStarts, dlPlayed, todayUsers)
  const items = [
    ['Açılış', totalOpens, totalOpens ? '%100' : 'Veri bekleniyor', Math.round(100 * totalOpens / base)],
    ['İndirme başladı', dlStarts, totalOpens ? '%' + Math.round(100 * dlStarts / Math.max(1, totalOpens)) + ' açılıştan' : 'Veri bekleniyor', Math.round(100 * dlStarts / base)],
    ['İndirme bitti', dlComplete, dlStarts ? '%' + Math.round(100 * dlComplete / Math.max(1, dlStarts)) + ' indirmeden' : 'Veri bekleniyor', Math.round(100 * dlComplete / base)],
    ['Oyun başladı', Math.max(dlPlayed, todayUsers), totalOpens ? '%' + Math.round(100 * Math.max(dlPlayed, todayUsers) / Math.max(1, totalOpens)) + ' açılıştan' : 'Veri bekleniyor', Math.round(100 * Math.max(dlPlayed, todayUsers) / base)],
    ['İlk hasat', steps[0] || 0, tracked ? '%' + Math.round(100 * (steps[0] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[0] || 0) / tracked) : 0],
    ['İlk satış', steps[1] || 0, tracked ? '%' + Math.round(100 * (steps[1] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[1] || 0) / tracked) : 0],
    ['2. Tesis', steps[2] || 0, tracked ? '%' + Math.round(100 * (steps[2] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[2] || 0) / tracked) : 0],
    ['Otomasyon', steps[3] || 0, tracked ? '%' + Math.round(100 * (steps[3] || 0) / tracked) + ' takipten' : 'İlerleme verisi yok', tracked ? Math.round(100 * (steps[3] || 0) / tracked) : 0]
  ]
  for (const [label, count, sub, pct] of items) {
    const card = child(box, 'div', '')
    card.className = 'funnel-step'
    child(card, 'span', label)
    child(card, 'strong', String(count))
    child(card, 'em', sub)
    const bar = child(card, 'div', '')
    bar.className = 'funnel-bar'
    child(bar, 'div', '').style.width = Math.min(100, Math.max(0, pct)) + '%'
  }
}

function renderCampaigns(rows) {
  const box = el('campaigns')
  box.replaceChildren()
  if (!Array.isArray(rows) || !rows.length) {
    const p = child(box, 'p', 'Henüz UTM kampanya verisi gelmedi.')
    p.className = 'muted'
    return
  }
  const peak = Math.max(1, ...rows.map(r => Number(r.launches || 0)))
  for (const r of rows) {
    const label = [r.source, r.campaign || '(kampanyasız)', r.medium || ''].filter(Boolean).join(' · ')
    child(row(box, label), 'b', Number(r.launches || 0))
    const track = child(box, 'div', '')
    track.className = 'track'
    child(track, 'div', '').style.width = Math.round(100 * Number(r.launches || 0) / peak) + '%'
  }
}

function report(d, totalOpens, dlToday) {
  series = d.series
  const total = series.at(-1).users
  const yesterday = series.at(-2).users
  el('today').textContent = total
  el('week').textContent = d.weekly
  el('repeat').textContent = d.returning
  el('retention').textContent = yesterday
    ? 'Dünkü ' + yesterday + ' hesaptan ' + d.consecutive + ' tanesi bugün de oynadı.'
    : 'Dün için karşılaştırma verisi yok.'
  const trend = el('trend')
  trend.replaceChildren()
  const peak = Math.max(1, ...series.flatMap(v => [v.users, v.opens]))
  for (const v of series) {
    const pair = child(trend, 'div', '')
    for (const key of ['users', 'opens']) {
      const bar = child(pair, 'div', '')
      child(bar, 'span', v[key])
      bar.style.height = Math.round(112 * v[key] / peak) + 'px'
    }
    child(pair, 'time', v.date.slice(8) + '.' + v.date.slice(5, 7))
  }
  el('tracking').textContent = total
    ? total + ' hesaptan ' + d.tracked + ' tanesi ilerleme bildirdi.'
    : 'Bugün henüz oyuncu yok.'
  renderFunnel(totalOpens, total, d.tracked, d.steps || [0, 0, 0, 0])
  renderMarketingFunnel(totalOpens, dlToday, total, d.tracked, d.steps || [0, 0, 0, 0])
  bars('steps', d.steps, d.tracked, ['İlk hasat', 'Esnafa satış', 'İkinci tesis', 'Otomasyon açık'], true)
  bars('levels', d.levels, total, ['', 'Seviye 1', 'Seviye 2', 'Seviye 3', 'Seviye 4', 'Seviye 5', 'Seviye 6'])
  bars('platforms', d.platforms, total, { other: 'Bildirilmedi' })
  bars('slots', { present: 0, missing: 0, unknown: 0, ...d.slots }, total, { present: 'Kayıt bulundu', missing: 'Kayıt bulunamadı', unknown: 'Doğrulanamadı' })
  bars('providers', d.providers, total, { google: 'Google', guest: 'Misafir', other: 'Diğer' })
  el('sync').textContent = total
    ? d.synced + ' / ' + total + ' hesap son bildirimde eşitlemeyi doğruladı.'
    : 'İlk oyun bağlantısı bekleniyor.'
}

async function update(method = 'GET', email) {
  if (!auth.currentUser) return
  const seq = ++generation
  try {
    const token = await auth.currentUser.getIdToken()
    if (seq !== generation) return
    const res = await fetch('/.netlify/functions/pinset-admin', {
      method,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: email ? JSON.stringify({ email }) : undefined,
      cache: 'no-store',
      redirect: 'error'
    })
    if (seq !== generation) return
    if (!res.ok) {
      if (res.status === 403 && (roleState.studio || roleState.social)) {
        roleState.analytics = roleState.owner = false
        syncTabVisibility()
        el('login-screen').hidden = true
        message('Site editörü oturumu açık')
        return
      }
      if (res.status === 400) return message('Geçerli bir yönetici e-postası gir.')
      throw Error(res.status === 403 ? 'Bu hesabın erişimi yok.' : 'Pano yüklenemedi. Yeniden giriş yap.')
    }
    const data = await res.json()
    if (seq !== generation) return
    const counts = data.opens
    const totalOpens = Object.values(counts).reduce((n, v) => n + v, 0)
    el('active').textContent = data.active
    report(data.insights, totalOpens, data.downloadsToday)
    renderCampaigns(data.campaigns || [])
    if (data.marketing?.ga4_measurement_id) el('ga4-badge').textContent = data.marketing.ga4_measurement_id
    el('activity').textContent = data.active
      ? 'Son 2 dakikada ön plandan bildirim gönderen hesaplar.'
      : 'Son 2 dakikada bildirim gelmedi. Oyunu ön planda tutup bağlantıyı kontrol et.'
    el('share').textContent = totalOpens
      ? totalOpens + ' açılışın %' + Math.round(100 * (counts.instagram + counts.tiktok) / totalOpens) + ' kadarı Instagram ve TikTok’tan.'
      : 'Henüz açılış yok.'
    el('sources').replaceChildren()
    for (const [key, title] of Object.entries({ instagram: 'Instagram', tiktok: 'TikTok', home: 'Ana ekran', site: 'Web sitesi', other: 'Diğer uygulamalar', unknown: 'Doğrudan veya bilinmiyor' })) {
      child(row(el('sources'), title), 'b', counts[key] || 0)
    }
    el('stats').replaceChildren()
    if (!data.active) {
      const p = child(el('stats'), 'p', 'Yeni bildirim bekleniyor. Günlük sayılar Genel & Huni sekmesinde.')
      p.className = 'muted'
    }
    for (const [key, title] of Object.entries(data.active ? { day: 'Oyun günü', level: 'Tesis seviyesi', cloud: 'Kayıt durumu', version: 'Sürüm' } : {})) {
      const card = child(el('stats'), 'section', '')
      card.className = 'subpanel'
      child(card, 'h3', title)
      for (const [label, n] of Object.entries(data[key])) child(row(card, label), 'b', n)
    }
    roleState.analytics = true
    roleState.owner = Boolean(data.owner)
    el('admins').replaceChildren()
    for (const adminEmail of data.admins || []) {
      child(row(el('admins'), adminEmail), 'button', 'Kaldır').onclick = () => update('DELETE', adminEmail)
      el('admins').lastChild.lastChild.className = 'btn danger sm'
    }
    el('login-screen').hidden = true
    syncTabVisibility()
    downloadReport(token).catch(() => {})
    if (method === 'POST') el('email').value = ''
    message('Son güncelleme · ' + new Date().toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul' }) + ' · İstanbul')
  } catch (e) {
    if (seq !== generation) return
    clearPanel()
    message(e.message.startsWith('Bu hesabın') ? e.message : 'Bağlantıyı kontrol edip yeniden giriş yap.')
  }
}

el('invite').onsubmit = e => { e.preventDefault(); update('POST', el('email').value.trim()) }
el('refresh').onclick = () => update()
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && roleState.analytics) update()
})
async function activateSession(account) {
  if (!account || activeUid === account.uid) return
  activeUid = account.uid
  el('exit').hidden = false
  el('login-screen').hidden = true
  if (typeof studioLogin === 'function') await studioLogin(account)
  clearInterval(timer)
  timer = setInterval(() => { if (!document.hidden && roleState.analytics) update() }, 60000)
  await update()
  const qs = new URLSearchParams(location.search)
  if (location.hash === '#social' || qs.has('social_connected') || qs.has('social_error')) {
    selectView('social', false, false)
  }
}

el('exit').onclick = async () => {
  activeUid = null
  clearPanel()
  await auth.signOut()
  el('exit').hidden = true
  el('login-screen').hidden = false
  message('Oturum kapatıldı.')
}
el('login').onclick = async () => {
  el('login').disabled = true
  try {
    const cred = await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider().setCustomParameters({ prompt: 'select_account' }))
    await activateSession(cred.user || auth.currentUser)
  } catch {
    el('login-screen').hidden = false
    message('Giriş tamamlanamadı. Chrome veya Safari’de yeniden dene.')
  } finally {
    el('login').disabled = false
  }
}

fetch('config.json').then(r => r.json()).then(async config => {
  auth = firebase.initializeApp(config, 'pinset-panel').auth()
  try {
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)
  } catch {
    try { await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION) } catch {}
  }
  message('Oturum kontrol ediliyor...')
  auth.onAuthStateChanged(async account => {
    if (account) {
      await activateSession(account)
      el('login').disabled = false
      return
    }
    activeUid = null
    el('exit').hidden = true
    el('login-screen').hidden = false
    el('login').disabled = false
    message('Yönetici veya editör hesabınla giriş yap.')
  })
}).catch(() => message('Google bağlantısı kurulamadı.'))
