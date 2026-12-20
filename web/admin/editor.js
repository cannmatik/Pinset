let studioLogout, studioLogin
;(() => {
  const $ = id => document.getElementById(id)
  const form = $('entry')
  const socialForm = $('social-form')
  const composerDialog = $('social-composer-dialog')
  let activeSubTab = 'posts'
  let socialViewMode = (() => {
    try { return localStorage.getItem('pinset.social.view') === 'list' ? 'list' : 'grid' } catch { return 'grid' }
  })()
  let user = null
  let current = null
  let images = []
  let serial = 0
  let socialState = { owner: false, profiles: [], posts: [], connections: [], r2_upload_ready: false, oauth_env: {} }
  let currentSocial = null
  let pendingOAuthBanner = null
  let activeEngineTab = 'postiz'

  const PLATFORM_LABELS = {
    instagram: 'Instagram',
    tiktok: 'TikTok',
    youtube: 'YouTube Shorts',
    x: 'X'
  }
  const OAUTH_DEFAULTS = {
    instagram: { label: 'Instagram', handle: '@pinset.mantar', note: 'Instagram Login (Facebook Sayfası gerekmez)' },
    tiktok: { label: 'TikTok', handle: '@pinset.mantar', note: 'Content Posting API (Taslak / Doğrudan)' },
    youtube: { label: 'YouTube', handle: 'Pinset Mantar', note: 'YouTube Data API v3 (Shorts otomatik)' }
  }
  const POST_PLATFORM_LABELS = {
    instagram_reels: 'Instagram Reels',
    tiktok: 'TikTok',
    youtube_shorts: 'YouTube Shorts',
    instagram_carousel: 'Instagram Karusel',
    instagram_story: 'Instagram Hikâye',
    x_post: 'X Gönderisi'
  }
  const PLATFORM_SHORT_LABELS = {
    instagram: 'IG',
    instagram_reels: 'IG Reels',
    instagram_carousel: 'IG Karusel',
    instagram_story: 'IG Hikâye',
    tiktok: 'TikTok',
    youtube: 'YouTube',
    youtube_shorts: 'YT Shorts',
    x: 'X',
    x_post: 'X'
  }
  const POST_PLATFORMS = Object.keys(POST_PLATFORM_LABELS)
  const ALLOWED_MEDIA_TYPES = new Set(['video/mp4', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp'])
  const MAX_VIDEO_BYTES = 150 * 1024 * 1024
  const MAX_IMAGE_BYTES = 15 * 1024 * 1024
  const PLATFORM_TO_PROFILE = {
    instagram_reels: 'instagram',
    instagram_carousel: 'instagram',
    instagram_story: 'instagram',
    tiktok: 'tiktok',
    youtube_shorts: 'youtube',
    x_post: 'x'
  }
  const STATUS_LABELS = {
    taslak: 'Taslak',
    cekilecek: 'Çekilecek',
    hazir: 'Hazır',
    planlandi: 'Planlandı',
    yayimlandi: 'Yayımlandı'
  }
  const SECTION_LABELS = {
    gunluk: 'Kuruluş günlüğü',
    uretim: 'Üretim',
    urunler: 'Ürünlerimiz',
    tesisimiz: 'Tesisimiz'
  }

  // Exact 6 featured starter templates synced verbatim with data/social_content_seed.json (v1.1.0, CAST-LOCK: can, doga, dogac, sude, raisa_hoca)
  const STARTER_SEED = [
    {
      id: 'ps-w1-d1-ad01-gercek-vs-oyun',
      week: 1, day: 1, platform: 'instagram_reels', pillar: 'Oyun vs Gerçek',
      title: 'Gerçek Mi Oyun Mu? Split-Screen Lansman Reklamı',
      hook: 'Soldaki gerçek Beşiktaş atölyemiz. Sağdaki bizim yaptığımız piksel oyun.',
      visual_brief: '9:16 (1080x1920), 30fps, split-50-50. Üst yarı (0..960px): gerçek pembe istiridye nemlendirme yakın çekimi. Alt yarı (960..1920px): Pinset balkon rafı animasyonu. Ortada 8px ahşap çizgi (#5A341C). Metin y:220..1420, sağ 180px boş. Sıfır logo girişi, ilk karede su püskürtme sesi.',
      script: "[0.0-2.0s] KANCA | EKRAN: Soldaki gerçek Beşiktaş. Sağdaki bizim oyun. | SES: [Taze su püskürtme sesi] Gerçekte bir mantar çiftliği kurarken kendi oyununu da yaptık.\n[2.0-6.0s] MERAK | EKRAN: Can portre balonu | SES (CAN): Nem cihazının fişini ters taktık, aynı uyarıyı oyuna da koyduk.\n[6.0-14.5s] KANIT | EKRAN: Ek, Nemlendir, Hasat Et hızlı 3'lü kesit + uçan altın sikkeler | SES: Balkondaki iki rafla başla, taze hasadı Beşiktaş pazarına ulaştır.\n[14.5-18.0s] CTA + DÖNGÜ | EKRAN: 04-cift-kimlik-karakter.png + ÜCRETSİZ OYNA | SES: İndirme yok, tarayıcıda ve mobilde ücretsiz aç. [İlk kareye su sesiyle bağla]",
      caption: "Beşiktaş'ta gerçek bir mantar çiftliği kurarken her hatayı ve ilk pinleme anını kendi piksel oyunumuza da taşıdık.\n\nTelefon tarayıcısında indirme olmadan ücretsiz açılıyor. İlk hasadı görmek birkaç dakika sürüyor, bağlantı profilde.",
      hashtags: ['#pinsetmantar', '#oyunvsgercek', '#besiktas', '#indieoyun', '#turkceoyun', '#mantaruretimi'],
      campaign_slug: 'ad01_gercek_vs_oyun',
      status: 'cekilecek',
      featured_on_site: true
    },
    {
      id: 'ps-w1-d2-pinset-nedir',
      week: 1, day: 2, platform: 'instagram_carousel', pillar: 'Mantar Bilimi',
      title: 'Pinset Ne Demek? İlk Beyaz Noktalardan Hasada',
      hook: 'Markamıza adını veren an mantarın henüz toplu iğne başı kadar olduğu ilk sabahtır.',
      visual_brief: '6 slayt 4:5 (1080x1350), orman yeşili #0E2922 ve krem parşömen #F3EEDF paleti. Slayt 1: makro pinleme fotoğrafı + Newsreader başlık. Slayt 2-5: tek görsel + kısa metin (harç, kuluçka, şoklama, pinleme). Slayt 6: oyun kapağı + 03-besiktas-salkim-damga.png damga.',
      script: 'Slayt 1 (Kapak): Pinset ne demek? Bir mantar çiftliğine adını veren ilk sabah.\nSlayt 2: Her şey temiz harç ve misel ile başlar. Misel, mantarın beyaz kök ağıdır.\nSlayt 3: Kuluçka bitince poşet bembeyaz sarar. Serinlik ve taze hava gelince şoklama başlar.\nSlayt 4: O an yüzeyde toplu iğne başı kadar minik başlar belirir. Buna pinset ya da pinleme denir.\nSlayt 5: Sağlıklı pinleme sonrası istiridye mantarı hızla hasada gelir. Erken kesmek spor dökülmesini önler.\nSlayt 6: Gerçek Beşiktaş atölyemizle aynı döngüyü oyunda da ücretsiz dene. Bağlantı profilde.',
      caption: 'Pinset kelimesi mantar üretiminde yüzeye çıkan ilk minik tomurcukları anlatır. Bir gece önce boş duran poşette ertesi sabah onlarca beyaz baş görünce adımızı oradan aldık.\n\nKaydet, bir sonraki videoda kompostun neden beyazladığını gerçek poşetle gösteriyoruz.',
      hashtags: ['#pinsetmantar', '#mikoloji', '#mantarbilimi', '#istiridyemantari', '#pinleme', '#besiktas'],
      campaign_slug: 'pinset_ne_demek',
      status: 'cekilecek',
      featured_on_site: true
    },
    {
      id: 'ps-w1-d3-ad02-can-gece03',
      week: 1, day: 3, platform: 'tiktok', pillar: 'Karakter Skeçi',
      title: 'Gece 03:00 Nem Krizi (Can ve Doğa Reklam Kurgusu)',
      hook: 'Gece 03:00. Balkondan bildirim geldi, gözüme uyku girmedi.',
      visual_brief: '9:16 (1080x1920), 30fps, koyu mavi gece tonundan sıcak sabaha geçiş. Track 0/1 ping-pong cutTheCurve (distance 110px LEFT). 0-2s: Can piksel portresi + telefon titreme sesi. 2-6.5s: Oda Bunaldı uyarısı. 6.5-13.5s: Doğa çözümü. 13.5-17s: sabah hasat ve Sude tezgâhı. 17-20s: CTA.',
      script: '[0.0-2.0s] KANCA | EKRAN: Gece 03:00. Balkondan bildirim geldi. | SES: [Telefon titreme] Can gözünü açtı.\n[2.0-6.5s] GERİLİM | EKRAN: Oda Bunaldı! | SES (CAN): Uyumuyorum, gidip balkona bakacağım!\n[6.5-13.5s] ÇÖZÜM | EKRAN: Doğa portresi + dokun ve havalandır | SES (DOĞA): İki rafı kaydır, hava dönsün. | EKRAN: Mantarlar yaylanarak büyür.\n[13.5-17.0s] ÖDÜL | EKRAN: Sabah güneşi + bol hasat + Sude pazar sepeti | SES: Sabah olunca bütün sepet hazır.\n[17.0-20.0s] CTA | EKRAN: 01-samimi-piksel-maskot.png + Balkonunu Kur, Ücretsiz Oyna | SES: İlk hasadını şimdi al.',
      caption: 'Oyundaki karakterlerin hepsi gerçek alışkanlıklarımızdan çıktı. Can gece üçte nem uyarısını kontrol ediyor, Doğa rafları iki karış kaydırıp havayı çözüyor.\n\nİki raflı balkon atölyen tarayıcıda ücretsiz açık, bağlantı profilde.',
      hashtags: ['#pinsetmantar', '#karakterskeci', '#indieoyun', '#turkceoyun', '#besiktas', '#cozygame'],
      campaign_slug: 'ad02_can_gece03',
      status: 'cekilecek',
      featured_on_site: true
    },
    {
      id: 'ps-w1-d5-ad04-timelapse-asmr',
      week: 1, day: 5, platform: 'instagram_reels', pillar: 'Gerçek Tesis',
      title: '48 Saatlik Mantar Time-Lapse + Tek Dokunuş Hasat',
      hook: '2. günden 4. güne. Sesi aç ve yaprakların açılışını izle.',
      visual_brief: "9:16 (1080x1920), minimal metin (y:230px üst etiket + y:1260px CTA). Orta alanın %80'i sabit LED ışıklı gerçek pembe/sarı istiridye 48 saatlik hızlandırılmış çekimi. Hasat çıtırtısında clipWipe (LEFT, 0.26s) ile 2 saniyelik Pinset piksel hasat kesiti + sikke uçuşu. İlk kareye su sesiyle döngü.",
      script: "[0.0-1.5s] KANCA | EKRAN: 2. günden 4. güne... sesi aç. | SES: [Yumuşak nemlendirme ve büyüme ASMR]\n[1.5-9.5s] HİPNOZ | EKRAN: Gün 2 -> Gün 3 -> Gün 4 piksel sayaç | SES: [48 saatlik açılım boyunca temiz ASMR doku]\n[9.5-12.5s] KESİT | EKRAN: Hasat çıtırtısı -> 2sn Pinset piksel hasat + uçan sikkeler | SES (SUDE): Sepet Beşiktaş'a gidiyor!\n[12.5-15.0s] CTA + DÖNGÜ | EKRAN: Kendi Atölyeni Büyüt · Ücretsiz Oyna | SES: [Son kare taze su sesiyle başa bağlanır]",
      caption: 'Pinleme bir kez oturduğunda istiridye mantarının hızı şaşırtıcı oluyor. Sabit ışıkta çektiğimiz büyüme anının en keyifli yerinde oyundaki piksel hasada kestik.\n\n[Çekim notu: Gerçek 24-48 saatlik sabit ışık timelapse videosunu ana omurga olarak kullanın.]',
      hashtags: ['#pinsetmantar', '#timelapse', '#asmr', '#istiridyemantari', '#hasat', '#indieoyun'],
      campaign_slug: 'ad04_timelapse_asmr',
      status: 'cekilecek',
      featured_on_site: true
    },
    {
      id: 'ps-w2-d1-ad05-besiktas-hikaye',
      week: 2, day: 1, platform: 'instagram_reels', pillar: 'Karakter Skeçi',
      title: "Beşiktaş'ta 2 Rafla Başladık (Tam Kadro Marka Reklamı)",
      hook: 'Balkonda iki raf. Hem gerçek mantar çiftliği hem kendi piksel oyunu.',
      visual_brief: "9:16 ana + 4:5 Meta Feed varyantı (1080x1350). 0-2.5s: Beşiktaş balkonundan Boğaz'a gerçek çekim -> piksel atölye dönüşümü. 2.5-8s: Can, Doğa, Doğaç, Sude waterfallEntry (gap 0.08s, 1.2s her biri). 8-15s: Raisa Hoca + Atölye->Harita geçişi + Pazar satışı. 15-20s: gerçek kraft kese kâğıdı + PWA 'Uygulama gibi ekle' rozeti. 20-24s: CTA.",
      script: "[0.0-2.5s] KANCA | EKRAN: Balkonda 2 raf. Gerçek çiftlik + piksel oyun. | SES: Beşiktaş'ta balkondaki iki rafla yola çıktık.\n[2.5-8.0s] EKİP | SES: Can iklimi dengeler. Doğa israfı sıfırlar. Doğaç temizliği tutar. Sude şeflere taşır.\n[8.0-15.0s] OYUN | EKRAN: Raisa Hoca ipucu -> ilk hasat -> Beşiktaş haritası | SES: Raisa Hoca'yla ilk hasadı al, mahallede kendi atölyeni büyüt.\n[15.0-20.0s] GERÇEK + PWA | EKRAN: Kraft kese kâğıdı + 'Ana ekranına ekle' rozeti | SES: İster tarayıcıdan aç, ister telefonuna uygulama gibi ekle.\n[20.0-24.0s] CTA | EKRAN: ÜCRETSİZ OYNA · pinsetmantar.com/game",
      caption: "Dört arkadaş, bir hoca ve Beşiktaş'ta iki rafla başlayan gerçek bir serüven. Can, Doğa, Doğaç, Sude ve Raisa Hoca'nın oyun dünyası gerçek atölyemizle birlikte büyüyor.\n\nBağlantıdan ücretsiz aç, istersen tek dokunuşla telefonunun ana ekranına ekle.",
      hashtags: ['#pinsetmantar', '#besiktas', '#indieoyun', '#turkceoyun', '#mantarciftligi', '#cozygame'],
      campaign_slug: 'ad05_besiktas_hikaye',
      status: 'cekilecek',
      featured_on_site: true
    },
    {
      id: 'ps-w2-d5-org03-pwa-reels',
      week: 2, day: 5, platform: 'instagram_reels', pillar: 'Topluluk',
      title: "Pinset'i Telefonuna Uygulama Gibi Ekle (16sn Rehber)",
      hook: "App Store'da arama. Üç dokunuşta tam ekran telefonuna geliyor.",
      visual_brief: "9:16 ekran kaydı + el hareketi. 0-2s: pinsetmantar.com/game açılışı + 'Uygulama gibi ekle'. 2-8s: iPhone Safari Paylaş (yeni iOS sürümlerinde menü -> Paylaş) -> Ana Ekrana Ekle -> Ekle + altın yön oku. 8-13s: Android Chrome üç nokta -> Uygulamayı yükle -> Yükle. 13-16s: ana ekrandaki mantar simgesine dokunup tam ekran açılış.",
      script: "[0.0-2.0s] SES (SUDE): Uygulama mağazasında arama. Pinset üç dokunuşta telefonuna ekleniyor.\n[2.0-8.0s] EKRAN: iPhone Safari: Paylaş -> Ana Ekrana Ekle -> Ekle. SES: iPhone'da Safari'den aç, Paylaş'a bas, Ana Ekrana Ekle seç.\n[8.0-13.0s] EKRAN: Android Chrome: Üç nokta -> Uygulamayı yükle. SES: Android'de üç noktaya dokunup Uygulamayı yükle demen yeterli.\n[13.0-16.0s] EKRAN: Tam ekran açılış + 'İnternetsiz de çalışır'. SES: Bir kez insin, metroda bile oyna.",
      caption: 'Oyuna her seferinde Instagram linkinden dönmek yerine bir kez ana ekranına ekle, tam ekran ve çok daha rahat açılır. Yeni sürümlerde Paylaş düğmesi menü içinde olabilir.\n\nTakıldığın yer olursa yorumda telefon modelini yaz.',
      hashtags: ['#pinsetmantar', '#mobiloyun', '#oyunrehberi', '#turkceoyun', '#indieoyun', '#besiktas'],
      campaign_slug: 'org03_pwa_ana_ekrana_ekle',
      status: 'cekilecek',
      featured_on_site: true
    }
  ]

  const notice = s => { $('result').textContent = s }
  const socialNotice = s => { $('social-result').textContent = s }

  const ICON_PATHS = {
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
    more: '<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    webhook: '<path d="M18 16.98h-5.99c-1.1 0-1.95.94-2.48 1.9A4 4 0 0 1 2 17c.01-.7.2-1.4.57-2"/><path d="m6 17 3.13-5.78c.53-.97.1-2.18-.5-3.1a4 4 0 1 1 6.89-4.06"/><path d="m12 6 3.13 5.73C15.66 12.7 16.9 13 18 13a4 4 0 0 1 0 8"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'
  }

  function createIcon(name, size = 16) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('width', String(size))
    svg.setAttribute('height', String(size))
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '2')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    svg.setAttribute('aria-hidden', 'true')
    svg.innerHTML = ICON_PATHS[name] || ''
    return svg
  }

  function add(parent, tag, text, click, className) {
    const node = document.createElement(tag)
    if (text) node.textContent = text
    if (className) node.className = className
    if (click) { node.type = 'button'; node.onclick = click }
    parent.append(node)
    return node
  }

  function addMenuItem(menu, iconName, label, onClick, isDanger = false) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.setAttribute('role', 'menuitem')
    btn.className = 'mui-menu-item' + (isDanger ? ' is-danger' : '')
    btn.append(createIcon(iconName, 16))
    add(btn, 'span', label)
    btn.onclick = () => {
      try { menu.hidePopover?.() } catch {}
      onClick()
    }
    menu.append(btn)
    return btn
  }

  function positionMenuUnder(menu, trigger) {
    const rect = trigger.getBoundingClientRect()
    const menuRect = menu.getBoundingClientRect()
    const margin = 8
    const width = menuRect.width || 230
    const height = menuRect.height || 180
    let left = rect.right - width
    if (left < margin) left = margin
    if (left + width > window.innerWidth - margin) left = window.innerWidth - width - margin
    let top = rect.bottom + 6
    if (top + height > window.innerHeight - margin && rect.top - height - 6 >= margin) {
      top = rect.top - height - 6
    }
    menu.style.left = Math.round(left) + 'px'
    menu.style.top = Math.round(top) + 'px'
  }

  function wireMenuKeyboard(menu) {
    menu.addEventListener('keydown', e => {
      const items = [...menu.querySelectorAll('[role="menuitem"]:not(:disabled)')]
      if (!items.length) return
      const idx = items.indexOf(document.activeElement)
      let next = -1
      if (e.key === 'ArrowDown') next = (idx + 1) % items.length
      else if (e.key === 'ArrowUp') next = (idx - 1 + items.length) % items.length
      else if (e.key === 'Home') next = 0
      else if (e.key === 'End') next = items.length - 1
      if (next >= 0) {
        e.preventDefault()
        items[next].focus()
      }
    })
  }

  function slugify(value) {
    return String(value || '')
      .trim()
      .replaceAll('İ', 'i').replaceAll('I', 'i')
      .replaceAll('Ğ', 'g').replaceAll('ğ', 'g')
      .replaceAll('Ü', 'u').replaceAll('ü', 'u')
      .replaceAll('Ş', 's').replaceAll('ş', 's')
      .replaceAll('ı', 'i')
      .replaceAll('Ö', 'o').replaceAll('ö', 'o')
      .replaceAll('Ç', 'c').replaceAll('ç', 'c')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80)
  }

  function computeUtm(platform, slug, medium = 'social') {
    const source = PLATFORM_TO_PROFILE[platform] || platform || 'site'
    const url = new URL('https://pinsetmantar.com/game/')
    url.searchParams.set('utm_source', source)
    url.searchParams.set('utm_medium', slugify(medium) || 'social')
    const camp = slugify(slug)
    if (camp) url.searchParams.set('utm_campaign', camp)
    return url.toString()
  }

  async function copyText(text, okLabel, failEl) {
    try {
      await navigator.clipboard.writeText(text)
      failEl(okLabel)
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      document.body.append(area)
      area.select()
      try {
        document.execCommand('copy')
        failEl(okLabel)
      } catch {
        failEl('Panoya kopyalanamadı. Metni elle seçip kopyalayın.')
      }
      area.remove()
    }
  }

  function todayIso() {
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
  }

  async function callEditor(body) {
    const token = await user.getIdToken()
    const r = await fetch('/.netlify/functions/pinset-editor', {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    })
    if (!r.ok) {
      throw Error(
        r.status === 409
          ? 'Başka bir editör bu yazıyı güncelledi. Metninizi kopyalayıp yazıyı yeniden açın.'
          : 'İşlem tamamlanamadı. Erişimi ve bağlantıyı kontrol edin.'
      )
    }
    if (r.status !== 204) return body?.action === 'photo' ? r.blob() : r.json()
  }

  function isSafeHttps(url) {
    return typeof url === 'string' && /^https:\/\/\S+$/i.test(url.trim())
  }

  function detectMediaType(url, explicit = '') {
    if (explicit === 'video' || explicit === 'image') return explicit
    const clean = String(url || '').split('?')[0].split('#')[0].toLowerCase()
    if (/\.(mp4|mov|m4v|webm)$/.test(clean)) return 'video'
    if (/\.(jpg|jpeg|png|webp|gif)$/.test(clean)) return 'image'
    return ''
  }

  function getConnection(provider) {
    return (socialState.connections || []).find(c => c.provider === provider) || null
  }

  function isPostizConnected() {
    const conn = getConnection('postiz')
    return Boolean(conn && conn.connected)
  }

  function showOAuthBanner(text, kind = 'ok') {
    const banner = $('social-oauth-banner')
    const textEl = $('social-oauth-banner-text')
    if (!banner || !textEl) return
    textEl.textContent = text
    banner.className = 'status-banner ' + (kind === 'error' ? 'is-error' : 'is-ok')
    banner.hidden = !text
  }

  function consumeOAuthReturnQuery() {
    const params = new URLSearchParams(window.location.search)
    const connected = params.get('social_connected')
    const error = params.get('social_error')
    if (!connected && !error) return
    if (connected) {
      const label = OAUTH_DEFAULTS[connected]?.label || connected
      pendingOAuthBanner = {
        text: `${label} hesabı OAuth ile başarıyla bağlandı.`,
        kind: 'ok'
      }
    } else if (error) {
      pendingOAuthBanner = {
        text: `OAuth bağlantısı tamamlanamadı: ${error.slice(0, 220)}`,
        kind: 'error'
      }
    }
    params.delete('social_connected')
    params.delete('social_error')
    const query = params.toString()
    const cleanUrl = window.location.pathname + (query ? '?' + query : '') + window.location.hash
    window.history.replaceState({}, document.title, cleanUrl)
  }

  consumeOAuthReturnQuery()
  if ($('social-oauth-banner-close')) {
    $('social-oauth-banner-close').onclick = () => {
      pendingOAuthBanner = null
      showOAuthBanner('')
    }
  }

  async function callSocial(body) {
    const token = await user.getIdToken()
    const r = await fetch('/.netlify/functions/pinset-social', {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    })
    if (!r.ok) {
      const err = await r.json().catch(() => ({}))
      throw Error(err.error || (r.status === 409 ? 'Gönderi başka biri tarafından güncellendi.' : 'Sosyal medya işlemi tamamlanamadı.'))
    }
    if (r.status !== 204) return r.json()
  }

  async function callOAuth(body) {
    const token = await user.getIdToken()
    const r = await fetch('/.netlify/functions/pinset-social-oauth', {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    if (!r.ok) {
      const err = await r.json().catch(() => ({}))
      throw Error(err.error || 'OAuth başlatılamadı. Ortam değişkenlerini kontrol edin.')
    }
    return r.json()
  }

  async function runAction(containerId, notify, fn) {
    const container = $(containerId)
    container.inert = true
    notify('İşlem sürüyor…')
    try { await fn() } catch (e) { notify(e.message) } finally { container.inert = false }
  }

  function clearEntry() {
    serial++
    for (const image of images) URL.revokeObjectURL(image.src)
    images = []
    current = null
    form.reset()
    form.hidden = true
    for (const id of ['images', 'proof']) $(id).replaceChildren()
  }

  function clearSocialForm() {
    currentSocial = null
    socialForm.reset()
    if ($('social-media-preview')) {
      $('social-media-preview').replaceChildren()
      $('social-media-preview').hidden = true
    }
    if ($('media-upload-status')) $('media-upload-status').textContent = ''
    if ($('media-clear-btn')) $('media-clear-btn').hidden = true
    if ($('yt-title-count')) $('yt-title-count').textContent = '0/100'
    if ($('composer-group-schedule')) $('composer-group-schedule').open = true
    if ($('composer-group-script')) $('composer-group-script').open = false
    if ($('composer-publish-results')) $('composer-publish-results').replaceChildren()
    if ($('composer-target-pills')) $('composer-target-pills').replaceChildren()
  }

  function closeComposerDialog() {
    if (composerDialog?.open) {
      composerDialog.close()
    } else {
      clearSocialForm()
    }
  }

  if (composerDialog) {
    composerDialog.addEventListener('close', () => {
      composerDialog.returnValue = ''
      clearSocialForm()
    })
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let downOutside = false
      const isOutside = (e, el) => {
        const r = el.getBoundingClientRect()
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
      }
      composerDialog.addEventListener('pointerdown', e => {
        downOutside = composerDialog.open && isOutside(e, composerDialog)
      })
      composerDialog.addEventListener('pointerup', e => {
        if (downOutside && composerDialog.open && isOutside(e, composerDialog)) {
          composerDialog.close()
        }
        downOutside = false
      })
    }
  }

  studioLogout = () => {
    clearEntry()
    closeComposerDialog()
    user = null
    socialState = { owner: false, profiles: [], posts: [], connections: [], r2_upload_ready: false, oauth_env: {} }
    $('posts').replaceChildren()
    $('editors').replaceChildren()
    $('grant').reset()
    $('social-profile-cards').replaceChildren()
    $('social-posts').replaceChildren()
    $('social-kpis').replaceChildren()
    if ($('postiz-integrations')) $('postiz-integrations').replaceChildren()
    if ($('oauth-cards')) $('oauth-cards').replaceChildren()
    if ($('postiz-config-form')) $('postiz-config-form').reset()
    if ($('wizard-status-strip')) $('wizard-status-strip').replaceChildren()
    if ($('social-import-text')) $('social-import-text').value = ''
    if ($('social-import-file')) $('social-import-file').value = ''
    if ($('marketing-settings-wrap')) $('marketing-settings-wrap').hidden = true
    if ($('marketing-readonly-note')) $('marketing-readonly-note').hidden = false
    if ($('marketing-result')) $('marketing-result').textContent = ''
    notice('')
    socialNotice('')
    if (window.pinsetRoleUpdate) window.pinsetRoleUpdate({ studio: false, social: false })
  }

  studioLogin = async account => {
    user = account
    let hasStudio = false
    let hasSocial = false
    try {
      await refreshStudio()
      hasStudio = true
    } catch {}
    try {
      await refreshSocial()
      hasSocial = true
    } catch (e) {
      if (hasStudio) socialNotice('Sosyal medya tabloları henüz hazır değil: ' + e.message)
    }
    if (window.pinsetRoleUpdate) window.pinsetRoleUpdate({ studio: hasStudio, social: hasSocial })
    if (hasSocial && pendingOAuthBanner) {
      showOAuthBanner(pendingOAuthBanner.text, pendingOAuthBanner.kind)
      socialNotice(pendingOAuthBanner.text)
      selectSocialSubTab('channels')
      selectEngineTab('oauth')
      if (window.pinsetSelectView) window.pinsetSelectView('social')
      pendingOAuthBanner = null
    }
    if (!hasStudio && !hasSocial) user = null
    return { hasStudio, hasSocial }
  }

  // ---- Site & Günlük ----
  async function refreshStudio() {
    const { posts, editors, owner } = await callEditor()
    if (!user) return
    $('staff').hidden = !owner
    $('editors').replaceChildren()
    $('posts').replaceChildren()
    for (const { email } of editors) {
      add($('editors'), 'button', email + ' · Kaldır', () => runAction('studio', notice, async () => {
        await callEditor({ action: 'remove', email })
        await refreshStudio()
        notice('Editör kaldırıldı.')
      }), 'btn ghost sm')
    }
    if (!posts.length) {
      add($('posts'), 'p', 'Henüz günlük yazısı yok.', null, 'muted')
    }
    for (const post of posts) {
      const btn = add($('posts'), 'button', '', () => openEntry(post), 'journal-item')
      const left = add(btn, 'span', '')
      add(left, 'span', post.title)
      add(left, 'small', (SECTION_LABELS[post.section] || post.section) + ' · ' + (post.stamp || ''))
      add(btn, 'span', post.published ? 'Yayında' : 'Taslak', null, 'pill ' + (post.published ? 'ok' : 'gold'))
    }
  }

  $('grant').onsubmit = e => {
    e.preventDefault()
    runAction('studio', notice, async () => {
      await callEditor({ action: 'invite', email: $('address').value })
      await refreshStudio()
      $('grant').reset()
      notice('Editör eklendi.')
    })
  }

  function gallery() {
    $('images').replaceChildren()
    $('proof').hidden = true
    images.forEach(({ src }, i) => {
      const div = add($('images'), 'div', '', null, 'image-tile')
      add(div, 'img').src = src
      if (i) add(div, 'button', 'Kapak yap', () => { images.unshift(...images.splice(i, 1)); gallery() }, 'btn secondary sm')
      add(div, 'button', 'Kaldır', () => { URL.revokeObjectURL(src); images.splice(i, 1); gallery() }, 'btn danger sm')
    })
  }

  function openEntry(post, prefill = null) {
    if (!form.hidden && !confirm('Kaydetmediğiniz değişiklikler silinecek. Devam edilsin mi?')) return
    clearEntry()
    const version = serial
    runAction('studio', notice, async () => {
      current = post
      const values = post || prefill || { category: 'Hazırlık', section: 'gunluk' }
      for (const k of ['title', 'body', 'category', 'section']) {
        if (values[k]) form.elements[k].value = values[k]
      }
      form.elements.date.value = post?.stamp || prefill?.date || todayIso()
      $('draft').textContent = post?.published ? 'Yayından kaldır ve taslağa al' : 'Taslağı kaydet'
      for (const id of post?.photos || []) {
        const blob = await callEditor({ action: 'photo', id })
        if (serial !== version) return
        images.push({ id, src: URL.createObjectURL(blob) })
      }
      form.hidden = false
      gallery()
      notice(prefill ? 'Sosyal gönderiden taslak hazırlandı. Düzenleyip kaydedebilirsiniz.' : '')
      form.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  window.pinsetTransferToJournal = post => {
    const parts = []
    if (post.hook) parts.push(post.hook)
    if (post.caption) parts.push(post.caption)
    if (post.script) parts.push('--- Çekim / Diyalog Notları ---\n' + post.script)
    const prefill = {
      section: 'gunluk',
      category: (post.pillar || 'Hazırlık').slice(0, 48),
      title: String(post.title || '').slice(0, 130),
      body: parts.join('\n\n').slice(0, 16000),
      date: post.scheduled_date || todayIso()
    }
    if (window.pinsetSelectView) window.pinsetSelectView('studio')
    openEntry(null, prefill)
  }

  $('create').onclick = () => openEntry(null)
  $('entry-close').onclick = () => {
    if (!confirm('Kaydetmediğiniz değişiklikler kapatılsın mı?')) return
    clearEntry()
    notice('')
  }
  $('photos').onchange = e => runAction('studio', notice, async () => {
    const files = [...e.target.files]
    e.target.value = ''
    if (files.length + images.length > 8) throw Error('En fazla 8 fotoğraf ekleyebilirsiniz.')
    for (const file of files) {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      const canvas = document.createElement('canvas')
      const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
      canvas.width = bitmap.width * ratio
      canvas.height = bitmap.height * ratio
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const data = canvas.toDataURL('image/webp', 0.8)
      if (!data.startsWith('data:image/webp;') || data.length > 2800000) {
        throw Error('Fotoğraf dönüştürülemedi. Daha küçük bir görsel deneyin.')
      }
      const { id } = await callEditor({ action: 'upload', webp: data.split(',')[1] })
      images.push({ id, src: data })
      gallery()
    }
    notice('Fotoğraf hazır. Yazıyı kaydedin.')
  })

  $('preview').onclick = () => {
    const box = $('proof')
    const v = Object.fromEntries(new FormData(form))
    box.replaceChildren()
    box.hidden = false
    add(box, 'small', v.date + ' · ' + v.category)
    add(box, 'h2', v.title)
    if (images.length) add(box, 'img').src = images[0].src
    add(box, 'p', v.body)
    for (const image of images.slice(1)) add(box, 'img').src = image.src
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  form.onsubmit = e => {
    e.preventDefault()
    const published = e.submitter === $('publish')
    if (!published && current?.published && !confirm('Bu yazı yayından kaldırılsın mı?')) return
    runAction('studio', notice, async () => {
      await callEditor({
        ...Object.fromEntries(new FormData(form)),
        id: current?.id,
        revision: current?.revision,
        action: 'save',
        published,
        photos: images.map(p => p.id)
      })
      clearEntry()
      await refreshStudio()
      notice(published ? 'Yayımlandı. Bir dakika içinde sitede görünecek.' : 'Taslak kaydedildi.')
    })
  }

  // ---- Sosyal Medya Hub ----
  function refreshUtmPreview() {
    const url = computeUtm($('utm-platform').value, $('utm-campaign').value, $('utm-medium').value)
    $('utm-result').value = url
  }
  for (const id of ['utm-platform', 'utm-medium', 'utm-campaign']) {
    $(id).addEventListener('input', refreshUtmPreview)
    $(id).addEventListener('change', refreshUtmPreview)
  }
  $('utm-copy').onclick = () => copyText($('utm-result').value, 'UTM bağlantısı kopyalandı.', socialNotice)
  refreshUtmPreview()

  const SUBTAB_ORDER = ['posts', 'channels', 'tools']
  function selectSocialSubTab(name, shouldFocus = false) {
    activeSubTab = SUBTAB_ORDER.includes(name) ? name : 'posts'
    for (const key of SUBTAB_ORDER) {
      const btn = $('subtab-' + key)
      const panel = $('subpanel-' + key)
      const selected = key === activeSubTab
      if (btn) {
        btn.setAttribute('aria-selected', String(selected))
        btn.tabIndex = selected ? 0 : -1
        if (selected && shouldFocus) btn.focus()
      }
      if (panel) {
        panel.hidden = selected ? false : 'until-found'
      }
    }
  }

  const subtabBar = document.querySelector('#social .subtabs')
  for (const key of SUBTAB_ORDER) {
    const btn = $('subtab-' + key)
    const panel = $('subpanel-' + key)
    if (btn) btn.onclick = () => selectSocialSubTab(key)
    if (panel) {
      panel.addEventListener('beforematch', () => selectSocialSubTab(key))
    }
  }
  if (subtabBar) {
    subtabBar.addEventListener('keydown', e => {
      const idx = SUBTAB_ORDER.indexOf(activeSubTab)
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        selectSocialSubTab(SUBTAB_ORDER[(idx + 1) % SUBTAB_ORDER.length], true)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        selectSocialSubTab(SUBTAB_ORDER[(idx - 1 + SUBTAB_ORDER.length) % SUBTAB_ORDER.length], true)
      } else if (e.key === 'Home') {
        e.preventDefault()
        selectSocialSubTab('posts', true)
      } else if (e.key === 'End') {
        e.preventDefault()
        selectSocialSubTab('tools', true)
      }
    })
  }
  selectSocialSubTab('posts')

  const toolsMenu = $('social-tools-menu')
  const toolsTrigger = $('social-tools-trigger')
  if (toolsMenu && toolsTrigger) {
    wireMenuKeyboard(toolsMenu)
    toolsMenu.addEventListener('toggle', e => {
      const open = e.newState === 'open'
      toolsTrigger.setAttribute('aria-expanded', String(open))
      if (open) positionMenuUnder(toolsMenu, toolsTrigger)
    })
  }
  const postMenu = $('social-post-menu')
  if (postMenu) wireMenuKeyboard(postMenu)

  if ($('social-goto-channels')) {
    $('social-goto-channels').onclick = () => {
      try { toolsMenu?.hidePopover?.() } catch {}
      selectSocialSubTab('channels')
    }
  }

  function applySocialViewMode(mode) {
    socialViewMode = mode === 'list' ? 'list' : 'grid'
    try { localStorage.setItem('pinset.social.view', socialViewMode) } catch {}
    const box = $('social-posts')
    if (box) {
      box.classList.toggle('post-grid', socialViewMode === 'grid')
      box.classList.toggle('post-list-compact', socialViewMode === 'list')
    }
    if ($('social-view-grid')) $('social-view-grid').setAttribute('aria-pressed', String(socialViewMode === 'grid'))
    if ($('social-view-list')) $('social-view-list').setAttribute('aria-pressed', String(socialViewMode === 'list'))
  }
  if ($('social-view-grid')) $('social-view-grid').onclick = () => applySocialViewMode('grid')
  if ($('social-view-list')) $('social-view-list').onclick = () => applySocialViewMode('list')
  applySocialViewMode(socialViewMode)

  const statusChips = document.querySelectorAll('#social-status-chips .filter-chip')
  for (const chip of statusChips) {
    chip.onclick = () => {
      const value = chip.dataset.status || ''
      for (const c of statusChips) c.setAttribute('aria-pressed', String(c === chip))
      if ($('social-filter-status')) $('social-filter-status').value = value
      renderSocialPosts()
    }
  }

  function selectEngineTab(engine, shouldFocus = false) {
    activeEngineTab = engine === 'oauth' ? 'oauth' : 'postiz'
    const tabs = document.querySelectorAll('.engine-tab[data-engine]')
    for (const tab of tabs) {
      const selected = tab.dataset.engine === activeEngineTab
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
      if (selected && shouldFocus) tab.focus()
    }
    if ($('engine-panel-postiz')) $('engine-panel-postiz').hidden = activeEngineTab !== 'postiz'
    if ($('engine-panel-oauth')) $('engine-panel-oauth').hidden = activeEngineTab !== 'oauth'
  }

  for (const tab of document.querySelectorAll('.engine-tab[data-engine]')) {
    tab.onclick = () => selectEngineTab(tab.dataset.engine)
    tab.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        selectEngineTab(activeEngineTab === 'postiz' ? 'oauth' : 'postiz', true)
      } else if (e.key === 'Home') {
        e.preventDefault()
        selectEngineTab('postiz', true)
      } else if (e.key === 'End') {
        e.preventDefault()
        selectEngineTab('oauth', true)
      }
    })
  }
  selectEngineTab('postiz')

  async function refreshSocial() {
    const data = await callSocial()
    socialState = {
      owner: Boolean(data?.owner),
      profiles: Array.isArray(data?.profiles) ? data.profiles : [],
      posts: Array.isArray(data?.posts) ? data.posts : [],
      marketing: data?.marketing,
      api_env: data?.api_env || {},
      connections: Array.isArray(data?.connections) ? data.connections : [],
      r2_upload_ready: Boolean(data?.r2_upload_ready),
      oauth_env: data?.oauth_env || {}
    }
    if (!user) return
    renderSocialKpis()
    renderPublishingEngines()
    renderSocialProfiles()
    renderMarketingSettings()
    renderSocialPosts()
    syncMediaAvailability()
    if (composerDialog?.open) {
      if (currentSocial?.id) {
        const latest = socialState.posts.find(p => p.id === currentSocial.id)
        if (latest) currentSocial = latest
      }
      renderComposerPublishPanel()
    }
  }

  function renderPublishingEngines() {
    const isOwner = Boolean(socialState.owner)
    const oauthEnv = socialState.oauth_env || {}
    const apiEnv = socialState.api_env || {}

    // Postiz panel
    const postizConn = getConnection('postiz')
    const postizConnected = Boolean(postizConn && postizConn.connected)
    const postizPill = $('postiz-status-pill')
    if (postizPill) {
      postizPill.textContent = postizConnected
        ? 'Bağlı'
        : (oauthEnv.postiz_secret_ready === false ? 'Kurulum Bekliyor' : 'Bağlı Değil')
      postizPill.className = 'pill ' + (postizConnected ? 'ok' : 'warn')
    }
    const postizForm = $('postiz-config-form')
    const postizRo = $('postiz-readonly-note')
    if (postizForm) {
      postizForm.hidden = !isOwner
      if (postizRo) postizRo.hidden = isOwner
      if (isOwner) {
        if (postizConn?.base_url) $('postiz-base-url').value = postizConn.base_url
        $('postiz-api-key').value = ''
        $('postiz-api-key').placeholder = postizConnected
          ? 'Kayıtlı anahtar şifreli · değiştirmek için yenisini girin'
          : 'Postiz API anahtarınızı yapıştırın…'
        $('postiz-sync-btn').disabled = !postizConnected
        $('postiz-disconnect-btn').disabled = !postizConnected
        postizForm.onsubmit = e => {
          e.preventDefault()
          const baseUrl = $('postiz-base-url').value.trim()
          const apiKey = $('postiz-api-key').value.trim()
          if (!isSafeHttps(baseUrl)) {
            socialNotice('Geçerli bir https:// Postiz URL adresi girin.')
            return
          }
          if (!apiKey && !postizConnected) {
            socialNotice('İlk bağlantı için Postiz API anahtarı gerekli.')
            return
          }
          runAction('social-wizard', socialNotice, async () => {
            await callSocial({
              action: 'save_postiz_config',
              base_url: baseUrl,
              api_key: apiKey,
              sync: true
            })
            $('postiz-api-key').value = ''
            await refreshSocial()
            socialNotice('Postiz köprüsü kaydedildi ve kanallar çekildi.')
          })
        }
        $('postiz-sync-btn').onclick = () => runAction('social-wizard', socialNotice, async () => {
          await callSocial({ action: 'sync_postiz' })
          await refreshSocial()
          socialNotice('Postiz kanalları yenilendi.')
        })
        $('postiz-disconnect-btn').onclick = () => {
          if (!confirm('Postiz köprü bağlantısı kesilsin mi?')) return
          runAction('social-wizard', socialNotice, async () => {
            await callSocial({ action: 'disconnect_connection', provider: 'postiz' })
            $('postiz-base-url').value = ''
            $('postiz-api-key').value = ''
            await refreshSocial()
            socialNotice('Postiz bağlantısı kesildi.')
          })
        }
      }
    }

    const intBox = $('postiz-integrations')
    if (intBox) {
      intBox.replaceChildren()
      const integrations = Array.isArray(postizConn?.integrations) ? postizConn.integrations : []
      if (!integrations.length) {
        add(intBox, 'span', postizConnected ? 'Henüz senkronize kanal bulunamadı. "Kanalları Yenile" ile tekrar deneyin.' : 'Postiz bağlandığında IG / TikTok / YouTube kanalları burada listelenir.', null, 'muted small-note')
      } else {
        for (const item of integrations) {
          const pill = add(intBox, 'span', '', null, 'channel-pill')
          if (isSafeHttps(item.picture)) {
            const img = add(pill, 'img')
            img.src = item.picture
            img.alt = ''
            img.width = 20
            img.height = 20
          }
          const prov = String(item.provider || '').toLowerCase()
          add(pill, 'strong', PLATFORM_SHORT_LABELS[prov] || item.provider || 'Kanal')
          add(pill, 'span', item.name || item.id || '')
        }
      }
    }

    // Direct OAuth panel
    const secretPill = $('oauth-secret-pill')
    if (secretPill) {
      const ready = Boolean(oauthEnv.postiz_secret_ready)
      secretPill.textContent = ready ? 'Şifreleme Hazır' : 'SOCIAL_TOKEN_SECRET Bekliyor'
      secretPill.className = 'pill ' + (ready ? 'ok' : 'warn')
    }
    const oauthBox = $('oauth-cards')
    if (oauthBox) {
      oauthBox.replaceChildren()
      for (const provider of ['instagram', 'tiktok', 'youtube']) {
        const def = OAUTH_DEFAULTS[provider]
        const conn = getConnection(provider)
        const connected = Boolean(conn && conn.connected)
        const envReady = Boolean(oauthEnv[provider] || apiEnv[provider])
        const card = add(oauthBox, 'article', '', null, 'oauth-card')
        const head = add(card, 'div', '', null, 'oauth-card-head')
        const titleWrap = add(head, 'div', '')
        add(titleWrap, 'strong', def.label)
        add(titleWrap, 'span', def.handle, null, 'oauth-handle')
        add(
          head, 'span',
          connected ? 'Bağlı' : (envReady ? 'API Env Hazır' : 'Kurulum Bekliyor'),
          null,
          'pill ' + (connected ? 'ok' : (envReady ? 'gold' : 'warn'))
        )
        add(card, 'p', def.note, null, 'muted small-note')
        if (connected) {
          const metaParts = []
          if (conn.account_name) metaParts.push(conn.account_name)
          else if (conn.account_id) metaParts.push('ID: ' + conn.account_id)
          if (conn.token_expires_at) {
            const dt = new Date(conn.token_expires_at)
            if (!Number.isNaN(dt.getTime())) {
              metaParts.push('Yenileme: ' + dt.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }))
            }
          }
          if (metaParts.length) add(card, 'div', metaParts.join(' · '), null, 'oauth-meta')
        }
        if (isOwner) {
          const actions = add(card, 'div', '', null, 'btn-group')
          const connectBtn = add(actions, 'button', connected ? 'Yeniden Bağla (OAuth)' : 'Hesabı Bağla (OAuth)', () => {
            runAction('social-wizard', socialNotice, async () => {
              const res = await callOAuth({ action: 'start_oauth', provider })
              if (!res?.auth_url || !isSafeHttps(res.auth_url)) {
                throw Error('Geçerli bir OAuth adresi alınamadı.')
              }
              window.location.href = res.auth_url
            })
          }, 'btn ' + (connected ? 'secondary' : 'primary') + ' sm')
          if (!oauthEnv[provider] && !connected) {
            connectBtn.title = 'Netlify üzerinde bu platformun OAuth ortam değişkenlerini tanımlayın.'
          }
          if (connected) {
            add(actions, 'button', 'Bağlantıyı Kes', () => {
              if (!confirm(`${def.label} OAuth bağlantısı kesilsin mi?`)) return
              runAction('social-wizard', socialNotice, async () => {
                await callSocial({ action: 'disconnect_connection', provider })
                await refreshSocial()
                socialNotice(`${def.label} OAuth bağlantısı kesildi.`)
              })
            }, 'btn danger sm')
          }
        } else {
          add(card, 'span', 'Bağlantıyı yalnızca pano sahibi yönetir.', null, 'oauth-meta')
        }
      }
    }
  }

  function renderMarketingSettings() {
    const wrap = $('marketing-settings-wrap')
    const roNote = $('marketing-readonly-note')
    const formEl = $('marketing-form')
    if (!wrap || !formEl) return
    const mk = socialState.marketing || { ga4_measurement_id: 'G-0SJPHFD1Z8', meta_pixel_id: '', tiktok_pixel_id: '' }
    if ($('ga4-badge')) $('ga4-badge').textContent = mk.ga4_measurement_id || 'G-0SJPHFD1Z8'
    const isOwner = Boolean(socialState.owner)
    wrap.hidden = !isOwner
    if (roNote) roNote.hidden = isOwner
    if (!isOwner) return
    formEl.elements.ga4_measurement_id.value = mk.ga4_measurement_id || ''
    formEl.elements.meta_pixel_id.value = mk.meta_pixel_id || ''
    formEl.elements.tiktok_pixel_id.value = mk.tiktok_pixel_id || ''
    formEl.onsubmit = e => {
      e.preventDefault()
      const out = $('marketing-result')
      runAction('marketing-settings-wrap', s => { if (out) out.textContent = s }, async () => {
        const saved = await callSocial({
          action: 'save_marketing',
          ga4_measurement_id: formEl.elements.ga4_measurement_id.value.trim(),
          meta_pixel_id: formEl.elements.meta_pixel_id.value.trim(),
          tiktok_pixel_id: formEl.elements.tiktok_pixel_id.value.trim()
        })
        socialState.marketing = saved
        if ($('ga4-badge')) $('ga4-badge').textContent = saved.ga4_measurement_id || 'Tanımlı değil'
        if (out) out.textContent = 'Pazarlama ayarları kaydedildi.'
      })
    }
  }

  function renderSocialKpis() {
    const box = $('social-kpis')
    box.replaceChildren()
    const posts = socialState.posts || []
    const items = [
      ['Toplam', posts.length, ''],
      ['Taslak / Çekilecek', posts.filter(p => p.status === 'taslak' || p.status === 'cekilecek').length, ''],
      ['Hazır / Planlı', posts.filter(p => p.status === 'hazir' || p.status === 'planlandi').length, 'is-gold'],
      ['Yayımlandı', posts.filter(p => p.status === 'yayimlandi').length, 'is-live'],
      ['Sitede', posts.filter(p => p.featured_on_site && p.status === 'yayimlandi').length, 'is-live']
    ]
    for (const [label, value, cls] of items) {
      const chip = add(box, 'span', '', null, 'kpi-chip' + (cls ? ' ' + cls : ''))
      add(chip, 'strong', String(value))
      add(chip, 'span', label)
    }
  }

  function renderSocialProfiles() {
    const box = $('social-profile-cards')
    const strip = $('wizard-status-strip')
    box.replaceChildren()
    if (strip) strip.replaceChildren()
    const isOwner = Boolean(socialState.owner)
    const apiEnv = socialState.api_env || {}
    $('webhook-role-note').textContent = isOwner ? 'Webhook: Yönetici yetkisi' : 'Webhook: Salt okunur'

    const existing = new Map((socialState.profiles || []).map(p => [p.platform, p]))
    const defaults = {
      instagram: { handle: '@pinset.mantar', profile_url: 'https://www.instagram.com/pinset.mantar/', is_active: true },
      tiktok: { handle: '@pinset.mantar', profile_url: 'https://www.tiktok.com/@pinset.mantar', is_active: true },
      youtube: { handle: 'Pinset Mantar', profile_url: 'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg', is_active: true },
      x: { handle: '', profile_url: '', is_active: false }
    }
    for (const key of ['instagram', 'tiktok', 'youtube', 'x']) {
      const def = defaults[key]
      const profile = existing.get(key) || {
        platform: key, handle: def.handle, profile_url: def.profile_url, bio_link: '',
        tagline: '', webhook_url: '', webhook_configured: false, api_env_configured: false, is_active: def.is_active
      }
      const linkReady = Boolean(profile.profile_url && profile.profile_url.startsWith('https://'))
      const hookReady = Boolean(profile.webhook_configured)
      const apiReady = Boolean(profile.api_env_configured || apiEnv[key])
      if (strip) {
        add(
          strip, 'span',
          `${PLATFORM_LABELS[key]}: ${linkReady ? 'Profil Linki Bağlı' : 'Profil Linki Yok'} · ${hookReady ? 'Webhook Hazır' : (apiReady ? 'API Env Hazır' : 'API Env Bekliyor')}`,
          null, 'pill ' + (linkReady && (hookReady || apiReady) ? 'ok' : (linkReady || hookReady ? 'gold' : ''))
        )
      }
      const article = add(box, 'article', '', null, 'profile-card')
      const head = add(article, 'div', '', null, 'profile-card-head')
      const titleWrap = add(head, 'div', '')
      add(titleWrap, 'strong', PLATFORM_LABELS[key])
      if (profile.handle) add(titleWrap, 'span', profile.handle, null, 'oauth-handle')
      const badges = add(article, 'div', '', null, 'badge-row')
      add(badges, 'span', linkReady ? 'Profil Linki Bağlı' : 'Profil Linki Yok', null, 'pill ' + (linkReady ? 'ok' : ''))
      add(badges, 'span', hookReady ? 'Webhook Hazır' : 'Webhook Yok', null, 'pill ' + (hookReady ? 'ok' : ''))
      add(badges, 'span', apiReady ? 'API Env Hazır' : 'API Env Bekliyor', null, 'pill ' + (apiReady ? 'ok' : 'warn'))

      const details = add(article, 'details', '', null, 'channel-collapse')
      add(details, 'summary', 'Düzenle & Webhook')
      const card = add(details, 'form', '', null, 'channel-form')

      const lHandle = add(card, 'label', 'Kullanıcı adı')
      const iHandle = add(lHandle, 'input')
      iHandle.value = profile.handle || ''
      iHandle.maxLength = 80
      iHandle.placeholder = key === 'youtube' ? 'Pinset Mantar' : '@pinset.mantar'

      const lUrl = add(card, 'label', 'Profil URL (https://)')
      const iUrl = add(lUrl, 'input')
      iUrl.type = 'url'
      iUrl.value = profile.profile_url || ''
      iUrl.maxLength = 300
      iUrl.placeholder = 'https://...'

      const lBio = add(card, 'label', 'Bio linki (https://)')
      const iBio = add(lBio, 'input')
      iBio.type = 'url'
      iBio.value = profile.bio_link || ''
      iBio.maxLength = 300

      const lTag = add(card, 'label', 'Kısa kanal açıklaması')
      const iTag = add(lTag, 'input')
      iTag.value = profile.tagline || ''
      iTag.maxLength = 120

      let iHook = null
      if (isOwner) {
        const lHook = add(card, 'label', 'Webhook URL (isteğe bağlı · n8n/Zapier/Make/WoopSocial)')
        iHook = add(lHook, 'input')
        iHook.type = 'url'
        iHook.value = profile.webhook_url || ''
        iHook.maxLength = 500
        iHook.placeholder = 'https://hook.eu1.make.com/...'
      }

      const lActive = add(card, 'label', '', null, 'check-label')
      const iActive = add(lActive, 'input')
      iActive.type = 'checkbox'
      iActive.checked = profile.is_active !== false
      add(lActive, 'span', 'Web sitesinde göster')

      add(card, 'button', 'Profili kaydet', null, 'btn secondary sm').type = 'submit'

      card.onsubmit = e => {
        e.preventDefault()
        runAction('social', socialNotice, async () => {
          const payload = {
            action: 'save_profile',
            platform: key,
            handle: iHandle.value.trim(),
            profile_url: iUrl.value.trim(),
            bio_link: iBio.value.trim(),
            tagline: iTag.value.trim(),
            is_active: iActive.checked
          }
          if (isOwner && iHook) payload.webhook_url = iHook.value.trim()
          await callSocial(payload)
          await refreshSocial()
          socialNotice(PLATFORM_LABELS[key] + ' hesabı kaydedildi.')
        })
      }
    }
  }

  function formatCopyBundle(post) {
    const parts = []
    if (post.caption) parts.push(post.caption.trim())
    if (post.hashtags) parts.push(post.hashtags.trim())
    return parts.join('\n\n')
  }

  function getTargetPlatformBoxes() {
    return [...socialForm.querySelectorAll('input[name="target_platforms"]')]
  }

  function getCheckedTargetPlatforms() {
    const selected = getTargetPlatformBoxes().filter(b => b.checked).map(b => b.value)
    return selected.length ? selected : [socialForm.elements.platform.value || 'instagram_reels']
  }

  function setCheckedTargetPlatforms(list, fallbackPrimary = 'instagram_reels') {
    const valid = (Array.isArray(list) ? list : []).filter(p => POST_PLATFORMS.includes(p))
    const finalList = valid.length ? [...new Set(valid)] : [POST_PLATFORMS.includes(fallbackPrimary) ? fallbackPrimary : 'instagram_reels']
    for (const box of getTargetPlatformBoxes()) {
      box.checked = finalList.includes(box.value)
    }
    socialForm.elements.platform.value = finalList[0]
    renderComposerPublishPanel()
  }

  function syncPrimaryFromTargets(changedBox = null) {
    const checked = getTargetPlatformBoxes().filter(b => b.checked).map(b => b.value)
    if (!checked.length && changedBox) {
      changedBox.checked = true
      socialForm.elements.platform.value = changedBox.value
    } else if (checked.length && !checked.includes(socialForm.elements.platform.value)) {
      socialForm.elements.platform.value = checked[0]
    }
    renderComposerPublishPanel()
  }

  for (const box of getTargetPlatformBoxes()) {
    box.addEventListener('change', () => syncPrimaryFromTargets(box))
  }
  socialForm.elements.platform.addEventListener('change', () => {
    const val = socialForm.elements.platform.value
    const match = getTargetPlatformBoxes().find(b => b.value === val)
    if (match && !match.checked) match.checked = true
    renderComposerPublishPanel()
  })

  function updateYoutubeTitleCount() {
    const el = $('yt-title-count')
    const input = socialForm.elements.override_youtube_title
    if (!el || !input) return
    el.textContent = `${input.value.length}/100`
  }
  socialForm.elements.override_youtube_title?.addEventListener('input', updateYoutubeTitleCount)

  function syncMediaAvailability() {
    const ready = Boolean(socialState.r2_upload_ready)
    const dropzone = $('media-dropzone')
    const fileInput = $('social-media-file')
    const uploadBtn = $('media-upload-btn')
    const note = $('media-r2-note')
    if (dropzone) {
      dropzone.classList.toggle('is-disabled', !ready)
      dropzone.setAttribute('aria-disabled', String(!ready))
      dropzone.tabIndex = ready ? 0 : -1
    }
    if (fileInput) fileInput.disabled = !ready
    if (uploadBtn) uploadBtn.disabled = !ready
    if (note) note.hidden = ready
  }

  function renderMediaPreview() {
    const preview = $('social-media-preview')
    const clearBtn = $('media-clear-btn')
    if (!preview) return
    preview.replaceChildren()
    const url = socialForm.elements.media_url.value.trim()
    const kind = detectMediaType(url, socialForm.elements.media_type.value)
    if (clearBtn) clearBtn.hidden = !url
    if (!isSafeHttps(url)) {
      preview.hidden = true
      return
    }
    if (kind === 'video') {
      const video = document.createElement('video')
      video.src = url
      video.controls = true
      video.playsInline = true
      video.preload = 'metadata'
      const cover = socialForm.elements.cover_url.value.trim()
      if (isSafeHttps(cover)) video.poster = cover
      preview.append(video)
    } else if (kind === 'image') {
      const img = document.createElement('img')
      img.src = url
      img.alt = 'Gönderi medya önizlemesi'
      preview.append(img)
    } else {
      const link = document.createElement('a')
      link.href = url
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = 'Medya bağlantısını aç ↗'
      link.className = 'btn ghost sm'
      preview.append(link)
    }
    preview.hidden = false
  }

  socialForm.elements.media_url?.addEventListener('input', () => {
    const url = socialForm.elements.media_url.value.trim()
    if (url && !socialForm.elements.media_type.value) {
      const guessed = detectMediaType(url)
      if (guessed) socialForm.elements.media_type.value = guessed
    }
    renderMediaPreview()
  })
  socialForm.elements.media_type?.addEventListener('change', renderMediaPreview)
  socialForm.elements.cover_url?.addEventListener('input', renderMediaPreview)

  if ($('media-clear-btn')) {
    $('media-clear-btn').onclick = () => {
      socialForm.elements.media_url.value = ''
      socialForm.elements.media_type.value = ''
      if ($('media-upload-status')) $('media-upload-status').textContent = ''
      renderMediaPreview()
    }
  }

  async function uploadMediaFile(file) {
    if (!file) return
    if (!socialState.r2_upload_ready) {
      socialNotice('Doğrudan R2 yükleme aktif değil. Medya URL alanına https:// bağlantısı yapıştırabilirsiniz.')
      return
    }
    const statusEl = $('media-upload-status')
    const setStatus = text => { if (statusEl) statusEl.textContent = text }
    const contentType = file.type || ''
    if (!ALLOWED_MEDIA_TYPES.has(contentType)) {
      setStatus('Desteklenmeyen dosya türü. MP4, MOV, JPG, PNG veya WEBP seçin.')
      return
    }
    const isVideo = contentType.startsWith('video/')
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
    if (file.size > maxBytes) {
      setStatus(isVideo ? 'Video boyutu 150 MB sınırını aşıyor.' : 'Görsel boyutu 15 MB sınırını aşıyor.')
      return
    }
    const dropzone = $('media-dropzone')
    const uploadBtn = $('media-upload-btn')
    if (dropzone) dropzone.classList.add('is-uploading')
    if (uploadBtn) uploadBtn.disabled = true
    try {
      setStatus('Yükleme bağlantısı hazırlanıyor…')
      const signed = await callSocial({
        action: 'presign_media',
        filename: file.name,
        content_type: contentType,
        size: file.size
      })
      if (!signed?.upload_url || !signed?.public_url) {
        throw Error('R2 yükleme bağlantısı oluşturulamadı.')
      }
      setStatus(`Cloudflare R2’ye yükleniyor (${Math.max(1, Math.round(file.size / 1024 / 1024 * 10) / 10)} MB)…`)
      const putRes = await fetch(signed.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file
      })
      if (!putRes.ok) {
        throw Error(`Yükleme reddedildi (HTTP ${putRes.status}). R2 CORS ayarını kontrol edin.`)
      }
      socialForm.elements.media_url.value = signed.public_url
      socialForm.elements.media_type.value = isVideo ? 'video' : 'image'
      renderMediaPreview()
      setStatus('Yüklendi ve forma eklendi. Gönderiyi kaydetmeyi unutmayın.')
      socialNotice('Medya R2’ye yüklendi.')
    } catch (e) {
      setStatus(e.message || 'Medya yüklenemedi.')
      socialNotice(e.message || 'Medya yüklenemedi.')
    } finally {
      if (dropzone) dropzone.classList.remove('is-uploading')
      syncMediaAvailability()
    }
  }

  const dropzone = $('media-dropzone')
  const mediaFileInput = $('social-media-file')
  if ($('media-upload-btn') && mediaFileInput) {
    $('media-upload-btn').onclick = e => {
      e.stopPropagation()
      if (!mediaFileInput.disabled) mediaFileInput.click()
    }
  }
  if (mediaFileInput) {
    mediaFileInput.onchange = e => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (file) uploadMediaFile(file)
    }
  }
  if (dropzone && mediaFileInput) {
    dropzone.addEventListener('click', e => {
      if (e.target.closest('button')) return
      if (!mediaFileInput.disabled) mediaFileInput.click()
    })
    dropzone.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && !mediaFileInput.disabled) {
        e.preventDefault()
        mediaFileInput.click()
      }
    })
    dropzone.addEventListener('dragover', e => {
      e.preventDefault()
      if (!mediaFileInput.disabled) dropzone.classList.add('is-dragover')
    })
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'))
    dropzone.addEventListener('drop', e => {
      e.preventDefault()
      dropzone.classList.remove('is-dragover')
      if (mediaFileInput.disabled) return
      const file = e.dataTransfer?.files?.[0]
      if (file) uploadMediaFile(file)
    })
  }

  function renderPublishResultBadges(container, post) {
    if (!container) return
    container.replaceChildren()
    const results = post?.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
    const entries = Object.entries(results)
    if (!entries.length) {
      add(container, 'span', 'Henüz çoklu yayın kaydı yok.', null, 'muted small-note')
      return
    }
    for (const [platform, info] of entries) {
      const shortName = PLATFORM_SHORT_LABELS[platform] || POST_PLATFORM_LABELS[platform] || platform
      const st = String(info?.status || '').toLowerCase()
      if (info?.ok) {
        if (st === 'inbox' || st === 'inbox_draft' || st === 'draft') {
          add(container, 'span', `${shortName}: Taslak Kutusunda`, null, 'pill gold')
        } else if (st === 'processing') {
          const procBadge = add(container, 'span', `${shortName}: İşleniyor`, null, 'pill warn')
          procBadge.title = 'Meta videoyu işliyor — henüz yayımlanmadı.'
        } else if (st === 'scheduled') {
          add(container, 'span', `${shortName}: Zamanlandı`, null, 'pill gold')
        } else if (isSafeHttps(info.url)) {
          const link = add(container, 'a', `${shortName}: Yayında ↗`, null, 'pill ok pill-link')
          link.href = info.url
          link.target = '_blank'
          link.rel = 'noopener noreferrer'
        } else {
          add(container, 'span', `${shortName}: Yayında`, null, 'pill ok')
        }
      } else {
        const badge = add(container, 'span', `${shortName}: Hata`, null, 'pill danger')
        if (info?.error) badge.title = String(info.error)
      }
    }
  }

  function buildSocialFormPayload() {
    const fd = new FormData(socialForm)
    const targets = getCheckedTargetPlatforms()
    const primaryPlatform = targets.includes(fd.get('platform')) ? fd.get('platform') : targets[0]
    const mediaUrl = String(fd.get('media_url') || '').trim()
    const mediaTypeRaw = String(fd.get('media_type') || '').trim()
    const mediaType = mediaUrl ? (mediaTypeRaw || detectMediaType(mediaUrl)) : ''
    const overrides = {
      youtube_title: String(fd.get('override_youtube_title') || '').trim().slice(0, 100),
      youtube_privacy: String(fd.get('override_youtube_privacy') || 'public'),
      tiktok_mode: String(fd.get('override_tiktok_mode') || 'inbox'),
      instagram_share_to_feed: Boolean(socialForm.elements.override_instagram_share_to_feed?.checked)
    }
    return {
      action: 'save_post',
      id: currentSocial?.id || undefined,
      revision: currentSocial?.revision,
      platform: primaryPlatform,
      target_platforms: targets,
      pillar: fd.get('pillar'),
      status: fd.get('status'),
      scheduled_date: fd.get('scheduled_date') || null,
      week: fd.get('week') ? Number(fd.get('week')) : null,
      day: fd.get('day') ? Number(fd.get('day')) : null,
      title: String(fd.get('title') || '').trim(),
      campaign_slug: String(fd.get('campaign_slug') || '').trim(),
      slug: String(fd.get('slug') || '').trim() || undefined,
      media_url: mediaUrl,
      media_type: mediaType,
      cover_url: String(fd.get('cover_url') || '').trim(),
      platform_overrides: overrides,
      hook: String(fd.get('hook') || '').trim(),
      visual_brief: String(fd.get('visual_brief') || '').trim(),
      script: String(fd.get('script') || '').trim(),
      caption: String(fd.get('caption') || '').trim(),
      hashtags: String(fd.get('hashtags') || '').trim(),
      live_url: String(fd.get('live_url') || '').trim(),
      featured_on_site: socialForm.elements.featured_on_site.checked
    }
  }

  function formatPublishSummary(res) {
    const entries = Object.entries(res?.results || {})
    const okCount = entries.filter(([, r]) => r?.ok).length
    const failList = entries.filter(([, r]) => !r?.ok).map(([p, r]) => `${PLATFORM_SHORT_LABELS[p] || p}: ${r?.error || 'hata'}`)
    const modeLabel = res?.mode_used === 'postiz' ? 'Postiz' : 'Doğrudan API'
    if (failList.length) {
      return `${modeLabel} sonucu: ${okCount}/${entries.length} başarılı · Hatalar: ${failList.join(' | ')}`
    }
    return `${modeLabel} ile ${okCount} platforma gönderim tamamlandı.`
  }

  async function publishMulti(postId, targets, mode = 'auto', scheduleAt = undefined) {
    const payload = {
      action: 'publish_multi',
      id: postId,
      targets,
      mode
    }
    if (scheduleAt) payload.schedule_at = scheduleAt
    const res = await callSocial(payload)
    await refreshSocial()
    socialNotice(formatPublishSummary(res))
    return res
  }

  function renderComposerPublishPanel() {
    const panel = $('composer-publish-panel')
    if (!panel) return
    panel.hidden = false
    const saved = Boolean(currentSocial?.id)
    const pillBox = $('composer-target-pills')
    if (pillBox) {
      pillBox.replaceChildren()
      for (const p of getCheckedTargetPlatforms()) {
        add(pillBox, 'span', PLATFORM_SHORT_LABELS[p] || p, null, 'pill gold')
      }
    }
    const resultsBox = $('composer-publish-results')
    if (resultsBox) {
      if (saved) {
        renderPublishResultBadges(resultsBox, currentSocial)
      } else {
        resultsBox.replaceChildren()
        add(resultsBox, 'span', 'Yeni taslak · Yayınlarken kaydedilir', null, 'muted small-note')
      }
    }
    const noteEl = $('composer-publish-note')
    if (noteEl) {
      noteEl.textContent = saved
        ? 'Yayınlamadan önce formdaki değişiklikler otomatik kaydedilir.'
        : 'Yeni gönderi tek tıkla önce kaydedilir, ardından seçili platformlara gönderilir.'
    }
    const ownerWrap = $('composer-owner-publish')
    const schedWrap = $('composer-schedule-wrap')
    if (ownerWrap) ownerWrap.hidden = !socialState.owner
    if (schedWrap) schedWrap.hidden = !(socialState.owner && isPostizConnected())
  }

  async function saveComposerThenPublish(mode, scheduleAt = undefined) {
    const targets = getCheckedTargetPlatforms()
    const saved = await callSocial(buildSocialFormPayload())
    const savedPost = saved?.id ? saved : saved?.post
    if (!savedPost?.id) throw Error('Gönderi kaydedilemedi.')
    currentSocial = savedPost
    await publishMulti(currentSocial.id, targets, mode, scheduleAt)
  }

  if ($('composer-publish-now')) {
    $('composer-publish-now').onclick = () => {
      if (!socialForm.reportValidity()) return
      const targets = getCheckedTargetPlatforms()
      const labels = targets.map(p => PLATFORM_SHORT_LABELS[p] || p).join(', ')
      const title = socialForm.elements.title.value.trim() || 'Yeni gönderi'
      if (!confirm(`"${title}" kaydedilip şu platformlara şimdi yayınlansın mı?\n${labels}`)) return
      runAction('social-form', socialNotice, async () => {
        await saveComposerThenPublish('auto')
      })
    }
  }

  if ($('composer-schedule-btn')) {
    $('composer-schedule-btn').onclick = () => {
      const raw = $('composer-schedule-at')?.value
      if (!raw) {
        socialNotice('Önce zamanlama tarih ve saatini seçin.')
        $('composer-schedule-at')?.focus()
        return
      }
      const dt = new Date(raw)
      if (Number.isNaN(dt.getTime())) {
        socialNotice('Geçerli bir zamanlama tarihi girin.')
        return
      }
      if (!socialForm.reportValidity()) return
      const title = socialForm.elements.title.value.trim() || 'Yeni gönderi'
      if (!confirm(`"${title}" Postiz ile ${dt.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })} zamanına planlansın mı?`)) return
      runAction('social-form', socialNotice, async () => {
        await saveComposerThenPublish('postiz', dt.toISOString())
      })
    }
  }

  function openSocialForm(post = null, options = {}) {
    clearSocialForm()
    currentSocial = post
    $('social-form-title').textContent = post ? 'Gönderiyi düzenle' : 'Yeni gönderi'
    const defaults = post || { platform: 'instagram_reels', pillar: 'Gerçek Tesis', status: 'taslak' }
    for (const k of ['platform', 'pillar', 'status', 'scheduled_date', 'week', 'day', 'title', 'campaign_slug', 'slug', 'media_url', 'media_type', 'cover_url', 'hook', 'visual_brief', 'script', 'caption', 'hashtags', 'live_url']) {
      if (socialForm.elements[k]) {
        socialForm.elements[k].value = defaults[k] ?? ''
      }
    }
    const ov = post?.platform_overrides || {}
    if (socialForm.elements.override_youtube_title) socialForm.elements.override_youtube_title.value = ov.youtube_title || ''
    if (socialForm.elements.override_youtube_privacy) socialForm.elements.override_youtube_privacy.value = ov.youtube_privacy || 'public'
    if (socialForm.elements.override_tiktok_mode) socialForm.elements.override_tiktok_mode.value = ov.tiktok_mode || 'inbox'
    if (socialForm.elements.override_instagram_share_to_feed) {
      socialForm.elements.override_instagram_share_to_feed.checked = ov.instagram_share_to_feed !== false
    }
    socialForm.elements.featured_on_site.checked = Boolean(post?.featured_on_site)
    setCheckedTargetPlatforms(post?.target_platforms, defaults.platform)
    updateYoutubeTitleCount()
    syncMediaAvailability()
    renderMediaPreview()
    renderComposerPublishPanel()
    if (composerDialog && !composerDialog.open) {
      composerDialog.showModal()
    }
    const bodyEl = composerDialog?.querySelector('.composer-body')
    if (bodyEl) bodyEl.scrollTop = 0
    if (options.focusSchedule) {
      if ($('composer-group-schedule')) $('composer-group-schedule').open = true
      setTimeout(() => $('composer-schedule-at')?.focus(), 80)
    }
  }

  $('social-new').onclick = () => openSocialForm(null)
  $('social-form-close').onclick = () => closeComposerDialog()
  $('social-copy-form').onclick = () => {
    const v = Object.fromEntries(new FormData(socialForm))
    copyText(formatCopyBundle(v), 'Açıklama ve hashtagler kopyalandı.', socialNotice)
  }

  socialForm.onsubmit = e => {
    e.preventDefault()
    runAction('social-form', socialNotice, async () => {
      await callSocial(buildSocialFormPayload())
      closeComposerDialog()
      await refreshSocial()
      socialNotice('Gönderi kaydedildi.')
    })
  }

  function runStarterSeed() {
    try { toolsMenu?.hidePopover?.() } catch {}
    runAction('social', socialNotice, async () => {
      const res = await callSocial({ action: 'bulk_import', items: STARTER_SEED })
      await refreshSocial()
      socialNotice(`Başlangıç paketi işlendi: ${res.inserted} yeni, ${res.skipped} zaten mevcut. Tüm 28 içerik için "JSON içe aktar" ile data/social_content_seed.json dosyasını yükleyebilirsiniz.`)
    })
  }
  $('social-seed').onclick = runStarterSeed
  if ($('social-seed-inline')) $('social-seed-inline').onclick = runStarterSeed

  $('social-import-toggle').onclick = () => {
    try { toolsMenu?.hidePopover?.() } catch {}
    selectSocialSubTab('tools')
    setTimeout(() => ($('social-import-file') || $('social-import-text'))?.focus(), 60)
  }
  $('social-import-cancel').onclick = () => {
    $('social-import-text').value = ''
    $('social-import-file').value = ''
  }
  $('social-import-file').onchange = async e => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      $('social-import-text').value = await file.text()
      socialNotice(file.name + ' yüklendi. "İçe aktar" ile kaydedin.')
    } catch {
      socialNotice('Dosya okunamadı.')
    }
  }
  $('social-import-run').onclick = () => runAction('social', socialNotice, async () => {
    const raw = $('social-import-text').value.trim()
    if (!raw) throw Error('Önce JSON dosyası seçin veya metin yapıştırın.')
    let parsed
    try { parsed = JSON.parse(raw) } catch { throw Error('Geçersiz JSON biçimi.') }
    const items = Array.isArray(parsed) ? parsed : (parsed.posts || parsed.items || parsed.calendar)
    if (!Array.isArray(items) || !items.length) throw Error('JSON içinde gönderi dizisi (posts) bulunamadı.')
    const res = await callSocial({ action: 'bulk_import', items })
    $('social-import-text').value = ''
    $('social-import-file').value = ''
    await refreshSocial()
    socialNotice(`İçe aktarım tamamlandı: ${res.inserted} eklendi, ${res.skipped} atlandı${res.errors?.length ? `, ${res.errors.length} hatalı` : ''}.`)
  })

  for (const id of ['social-filter-status', 'social-filter-platform', 'social-filter-search']) {
    $(id).addEventListener('input', renderSocialPosts)
    $(id).addEventListener('change', renderSocialPosts)
  }

  function openPostMenu(trigger, post, targets, profileKey, hookReady, postizReady) {
    const menu = $('social-post-menu')
    if (!menu) return
    menu.replaceChildren()
    addMenuItem(menu, 'copy', 'Metin + Hashtag Kopyala', () => copyText(formatCopyBundle(post), 'Metin ve hashtagler kopyalandı.', socialNotice))
    addMenuItem(menu, 'link', 'UTM Linki Kopyala', () => copyText(post.utm_url || computeUtm(post.platform, post.campaign_slug), 'UTM bağlantısı kopyalandı.', socialNotice))
    addMenuItem(menu, 'book', 'Günlük Taslağına Aktar', () => window.pinsetTransferToJournal(post))
    if (socialState.owner && postizReady) {
      addMenuItem(menu, 'clock', 'Zamanla (Postiz)', () => openSocialForm(post, { focusSchedule: true }))
    }
    if (socialState.owner && hookReady) {
      addMenuItem(menu, 'webhook', 'Webhook ile Tetikle', () => {
        if (!confirm(`"${post.title}" için ${PLATFORM_LABELS[profileKey]} webhook gönderilsin mi?`)) return
        runAction('social', socialNotice, async () => {
          await callSocial({ action: 'trigger_webhook', id: post.id })
          await refreshSocial()
          socialNotice('Webhook başarıyla tetiklendi.')
        })
      })
    }
    const divider = document.createElement('div')
    divider.className = 'mui-menu-divider'
    divider.setAttribute('role', 'separator')
    menu.append(divider)
    addMenuItem(menu, 'trash', 'Sil', () => {
      if (!confirm(`"${post.title}" gönderisi silinsin mi?`)) return
      runAction('social', socialNotice, async () => {
        await callSocial({ action: 'delete_post', id: post.id })
        await refreshSocial()
        socialNotice('Gönderi silindi.')
      })
    }, true)
    try { menu.showPopover() } catch {}
    positionMenuUnder(menu, trigger)
    menu.querySelector('[role="menuitem"]')?.focus()
  }

  function renderSocialPosts() {
    const box = $('social-posts')
    box.replaceChildren()
    box.classList.toggle('post-grid', socialViewMode === 'grid')
    box.classList.toggle('post-list-compact', socialViewMode === 'list')
    const st = $('social-filter-status').value
    const pl = $('social-filter-platform').value
    const q = $('social-filter-search').value.trim().toLowerCase()
    const profileMap = new Map((socialState.profiles || []).map(p => [p.platform, p]))

    const postizReady = isPostizConnected()
    const filtered = (socialState.posts || []).filter(p => {
      if (st && p.status !== st) return false
      if (pl) {
        const targets = Array.isArray(p.target_platforms) && p.target_platforms.length ? p.target_platforms : [p.platform]
        if (p.platform !== pl && !targets.includes(pl)) return false
      }
      if (q && ![p.title, p.hook, p.pillar, p.caption, p.campaign_slug].join(' ').toLowerCase().includes(q)) return false
      return true
    })

    if (!filtered.length) {
      add(box, 'p', 'Bu filtreye uygun gönderi yok. "Yeni Gönderi" veya stüdyo menüsünden "Başlangıç Paketi" ile başlayabilirsiniz.', null, 'muted')
      return
    }

    for (const post of filtered) {
      const targets = Array.isArray(post.target_platforms) && post.target_platforms.length
        ? post.target_platforms
        : [post.platform]
      const card = add(box, 'article', '', null, 'social-post-card')
      const thumbUrl = isSafeHttps(post.cover_url)
        ? post.cover_url
        : (isSafeHttps(post.media_url) && detectMediaType(post.media_url, post.media_type) === 'image' ? post.media_url : '')
      if (thumbUrl) {
        const thumb = add(card, 'div', '', null, 'post-card-thumb')
        const img = add(thumb, 'img')
        img.src = thumbUrl
        img.alt = ''
        img.loading = 'lazy'
      }

      const main = add(card, 'div', '', null, 'post-card-main')
      const top = add(main, 'div', '', null, 'social-post-top')
      const badges = add(top, 'div', '', null, 'badge-row')
      add(badges, 'span', POST_PLATFORM_LABELS[post.platform] || post.platform, null, 'pill gold')
      if (targets.length > 1) {
        add(badges, 'span', `+${targets.length - 1}`, null, 'pill').title = targets.map(t => PLATFORM_SHORT_LABELS[t] || t).join(', ')
      }
      const pubResults = post.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
      const pubEntries = Object.values(pubResults).filter(Boolean)
      let statusLabel = STATUS_LABELS[post.status] || post.status
      let statusCls = post.status === 'yayimlandi' ? 'ok' : (post.status === 'hazir' || post.status === 'planlandi' ? 'warn' : '')
      if (pubEntries.length) {
        const hasPub = pubEntries.some(r => r?.ok && (!r.status || r.status === 'published'))
        const hasProc = pubEntries.some(r => String(r?.status || '').toLowerCase() === 'processing')
        const hasErr = pubEntries.some(r => r?.ok === false && String(r?.status || '').toLowerCase() !== 'processing')
        if (hasProc && !hasPub) { statusLabel = 'İşleniyor'; statusCls = 'warn' }
        else if (hasPub && hasProc) { statusLabel = 'Kısmen · İşleniyor'; statusCls = 'warn' }
        else if (hasPub && hasErr) { statusLabel = 'Kısmen · Hata Var'; statusCls = 'warn' }
        else if (hasErr && !hasPub) { statusLabel = 'Yayın Hatası'; statusCls = 'danger' }
        else if (!hasPub && post.status === 'yayimlandi') { statusLabel = 'Hazır'; statusCls = 'warn' }
      }
      add(badges, 'span', statusLabel, null, 'pill ' + statusCls)
      if (post.featured_on_site) add(badges, 'span', 'Sitede', null, 'pill ok')

      const metaBits = []
      if (post.week) metaBits.push(`H${post.week}${post.day ? '·G' + post.day : ''}`)
      if (post.scheduled_date) metaBits.push(post.scheduled_date)
      if (metaBits.length) add(top, 'span', metaBits.join(' · '), null, 'social-post-meta')

      add(main, 'h3', post.title)
      if (post.hook) add(main, 'p', '“' + post.hook + '”', null, 'social-post-hook')

      if (post.publish_results && Object.keys(post.publish_results).length) {
        const resultRow = add(main, 'div', '', null, 'badge-row post-publish-results')
        renderPublishResultBadges(resultRow, post)
      }

      const profileKey = PLATFORM_TO_PROFILE[post.platform] || 'instagram'
      const hookReady = Boolean(profileMap.get(profileKey)?.webhook_configured)
      const actions = add(card, 'div', '', null, 'social-post-actions')
      const editBtn = add(actions, 'button', '', () => openSocialForm(post), 'btn secondary sm')
      editBtn.append(createIcon('edit', 15))
      add(editBtn, 'span', 'Düzenle')

      if (socialState.owner) {
        const pubBtn = add(actions, 'button', '', () => {
          const labels = targets.map(p => PLATFORM_SHORT_LABELS[p] || p).join(', ')
          if (!confirm(`"${post.title}" şu platformlara şimdi yayınlansın mı?\n${labels}`)) return
          runAction('social', socialNotice, async () => {
            await publishMulti(post.id, targets, 'auto')
          })
        }, 'btn primary sm')
        pubBtn.append(createIcon('send', 15))
        add(pubBtn, 'span', 'Yayınla')
      }

      const moreBtn = add(actions, 'button', '', () => openPostMenu(moreBtn, post, targets, profileKey, hookReady, postizReady), 'icon-btn')
      moreBtn.setAttribute('aria-label', `${post.title} diğer işlemler`)
      moreBtn.setAttribute('aria-haspopup', 'menu')
      moreBtn.append(createIcon('more', 18))
    }
  }
})()
