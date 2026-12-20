export const PLATFORM_LABELS = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube Shorts',
  x: 'X'
}

export const OAUTH_DEFAULTS = {
  instagram: {
    label: 'Instagram',
    handle: '@pinset.mantar',
    note: 'Instagram Login (Facebook Sayfası gerekmez)'
  },
  tiktok: {
    label: 'TikTok',
    handle: '@pinset.mantar',
    note: 'Content Posting API (Taslak / Doğrudan)'
  },
  youtube: {
    label: 'YouTube',
    handle: 'Pinset Mantar',
    note: 'YouTube Data API v3 (Shorts otomatik)'
  }
}

export const POST_PLATFORM_LABELS = {
  instagram_reels: 'Instagram Reels',
  tiktok: 'TikTok',
  youtube_shorts: 'YouTube Shorts',
  instagram_carousel: 'IG Karusel',
  instagram_story: 'IG Hikâye',
  x_post: 'X Gönderisi'
}

export const PLATFORM_SHORT_LABELS = {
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

export const POST_PLATFORMS = Object.keys(POST_PLATFORM_LABELS)

export const PRIMARY_VIDEO_PLATFORMS = ['instagram_reels', 'tiktok', 'youtube_shorts']

export const CAPTION_LIMITS = {
  instagram_reels: 2200,
  instagram_carousel: 2200,
  instagram_story: 2200,
  tiktok: 2200,
  youtube_shorts: 5000,
  x_post: 280
}

export const PLATFORM_TO_PROFILE = {
  instagram_reels: 'instagram',
  instagram_carousel: 'instagram',
  instagram_story: 'instagram',
  tiktok: 'tiktok',
  youtube_shorts: 'youtube',
  x_post: 'x'
}

export const STATUS_LABELS = {
  taslak: 'Taslak',
  cekilecek: 'Çekilecek',
  hazir: 'Hazır',
  planlandi: 'Planlandı',
  yayimlandi: 'Yayımlandı'
}

export const PILLAR_OPTIONS = [
  'Gerçek Tesis',
  'Oyun vs Gerçek',
  'Karakter Skeçi',
  'Mantar Bilimi',
  'Topluluk'
]

export const ALLOWED_MEDIA_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'image/jpeg',
  'image/png',
  'image/webp'
])
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024

export const STARTER_SEED = [
  {
    id: 'ps-w1-d1-ad01-gercek-vs-oyun',
    week: 1,
    day: 1,
    platform: 'instagram_reels',
    pillar: 'Oyun vs Gerçek',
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
    week: 1,
    day: 2,
    platform: 'instagram_carousel',
    pillar: 'Mantar Bilimi',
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
    week: 1,
    day: 3,
    platform: 'tiktok',
    pillar: 'Karakter Skeçi',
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
    week: 1,
    day: 5,
    platform: 'instagram_reels',
    pillar: 'Gerçek Tesis',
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
    week: 2,
    day: 1,
    platform: 'instagram_reels',
    pillar: 'Karakter Skeçi',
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
    week: 2,
    day: 5,
    platform: 'instagram_reels',
    pillar: 'Topluluk',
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

export function slugify(value) {
  return String(value || '')
    .trim()
    .replaceAll('İ', 'i')
    .replaceAll('I', 'i')
    .replaceAll('Ğ', 'g')
    .replaceAll('ğ', 'g')
    .replaceAll('Ü', 'u')
    .replaceAll('ü', 'u')
    .replaceAll('Ş', 's')
    .replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('Ö', 'o')
    .replaceAll('ö', 'o')
    .replaceAll('Ç', 'c')
    .replaceAll('ç', 'c')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

export function computeUtm(platform, slug, medium = 'social') {
  const source = PLATFORM_TO_PROFILE[platform] || platform || 'site'
  const url = new URL('https://pinsetmantar.com/game/')
  url.searchParams.set('utm_source', source)
  url.searchParams.set('utm_medium', slugify(medium) || 'social')
  const camp = slugify(slug)
  if (camp) url.searchParams.set('utm_campaign', camp)
  return url.toString()
}

export function isSafeHttps(url) {
  return typeof url === 'string' && /^https?:\/\/\S+$/i.test(url.trim())
    ? /^https:\/\//i.test(url.trim()) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(url.trim())
    : false
}

export function isStrictHttps(url) {
  return typeof url === 'string' && /^https:\/\/\S+$/i.test(url.trim())
}

export function detectMediaType(url, explicit = '') {
  if (explicit === 'video' || explicit === 'image') return explicit
  const clean = String(url || '').split('?')[0].split('#')[0].toLowerCase()
  if (/\.(mp4|mov|m4v|webm)$/.test(clean)) return 'video'
  if (/\.(jpg|jpeg|png|webp|gif)$/.test(clean)) return 'image'
  return ''
}

export function formatCopyBundle(post, platformKey = null) {
  const custom = platformKey ? post?.platform_overrides?.captions?.[platformKey] : ''
  const caption = String(custom || post?.caption || '').trim()
  const hashtags = String(post?.hashtags || '').trim()
  return [caption, hashtags].filter(Boolean).join('\n\n')
}

export function formatCompactNumber(num) {
  const n = Number(num || 0)
  if (!Number.isFinite(n) || n <= 0) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace('.0', '')}B`
  return String(Math.round(n))
}

export function getPostTargets(post) {
  const arr = Array.isArray(post?.target_platforms) && post.target_platforms.length
    ? post.target_platforms
    : [post?.platform || 'instagram_reels']
  return [...new Set(arr.filter(Boolean))]
}

export const IG_PLATFORM_KEYS = ['instagram_reels', 'instagram_carousel', 'instagram_story']

export const IG_TARGET_SUBLABELS = {
  instagram_reels: 'Reels',
  instagram_carousel: 'Karusel',
  instagram_story: 'Hikâye'
}

export function getPrimaryIgTarget(post) {
  const targets = getPostTargets(post)
  const resultKeys =
    post?.publish_results && typeof post.publish_results === 'object'
      ? Object.keys(post.publish_results)
      : []

  if (IG_PLATFORM_KEYS.includes(post?.platform)) {
    if (targets.includes(post.platform) || resultKeys.includes(post.platform)) {
      return post.platform
    }
  }
  for (const key of IG_PLATFORM_KEYS) {
    if (resultKeys.includes(key)) return key
  }
  for (const key of IG_PLATFORM_KEYS) {
    if (targets.includes(key)) return key
  }
  return 'instagram_reels'
}

export function getPlatformPublishInfo(post, platformKey) {
  const results = post?.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
  const entry = results[platformKey]
  const targets = getPostTargets(post)
  const isTargeted = targets.includes(platformKey) || post?.platform === platformKey

  if (entry) {
    const st = String(entry.status || '').toLowerCase()
    if (st === 'uploading') return { state: 'uploading', label: 'Yükleniyor', entry }
    if (st === 'preparing' || st === 'processing') return { state: 'preparing', label: 'Hazırlanıyor', entry }
    if (st === 'scheduled') return { state: 'scheduled', label: 'Planlandı', entry }
    if (st === 'inbox' || st === 'inbox_draft' || st === 'draft') return { state: 'draft_box', label: 'Taslak', entry }
    if (entry.ok) return { state: 'published', label: 'Yayında', entry }
    return { state: 'error', label: 'Hata', entry }
  }
  if (!isTargeted) return { state: 'none', label: 'Yok', entry: null }
  const hasAnyResult = Object.keys(results).length > 0
  if (!hasAnyResult && post?.status === 'yayimlandi' && post?.platform === platformKey) {
    return { state: 'published', label: 'Yayında', entry: null }
  }
  if (post?.status === 'planlandi') {
    return { state: 'scheduled', label: 'Planlandı', entry: null }
  }
  if (post?.status === 'hazir') {
    return { state: 'ready', label: 'Hazır', entry: null }
  }
  return { state: 'draft', label: 'Taslak', entry: null }
}

export function getPostStatusSummary(post) {
  const results = post?.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
  const resultKeys = Object.keys(results)
  if (!resultKeys.length) return STATUS_LABELS[post?.status] || post?.status || 'Taslak'

  const targets = getPostTargets(post)
  const allKeys = [...new Set([...targets, ...resultKeys])]
  const infos = allKeys.map((t) => getPlatformPublishInfo(post, t))
  const targetPublishedCount = targets.filter((t) => getPlatformPublishInfo(post, t).state === 'published').length
  const pubCount = infos.filter((i) => i.state === 'published').length
  const uploadingCount = infos.filter((i) => i.state === 'uploading').length
  const preparingCount = infos.filter((i) => i.state === 'preparing').length
  const errCount = infos.filter((i) => i.state === 'error').length
  const draftBoxCount = infos.filter((i) => i.state === 'draft_box').length
  const scheduledCount = infos.filter((i) => i.state === 'scheduled').length

  if (uploadingCount > 0 && pubCount === 0) return 'Yükleniyor'
  if (pubCount > 0 && uploadingCount > 0) return 'Kısmen · Yükleniyor'
  if (preparingCount > 0 && pubCount === 0) return 'Hazırlanıyor'
  if (pubCount > 0 && preparingCount > 0) return 'Kısmen · Hazırlanıyor'
  if (pubCount > 0 && errCount > 0) return 'Kısmen · Hata Var'
  if (targets.length > 0 && targetPublishedCount >= targets.length) return STATUS_LABELS.yayimlandi
  if (pubCount > 0) return 'Kısmen Yayında'
  if (errCount > 0 && pubCount === 0) return 'Yayın Hatası'
  if (scheduledCount > 0 && pubCount === 0) return 'Planlandı'
  if (draftBoxCount > 0 && pubCount === 0) return 'Taslak Kutusunda'
  return STATUS_LABELS[post?.status] || post?.status || 'Taslak'
}

export function isInFlightStatus(status) {
  const st = String(status || '').toLowerCase()
  return st === 'uploading' || st === 'preparing' || st === 'processing'
}

export function hasProcessingInstagram(post) {
  const results = post?.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
  return IG_PLATFORM_KEYS.some((k) => isInFlightStatus(results[k]?.status))
}

export function getFailedTargets(post) {
  const results = post?.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
  const allKeys = [...new Set([...getPostTargets(post), ...Object.keys(results)])]
  return allKeys.filter((k) => getPlatformPublishInfo(post, k).state === 'error')
}

const TR_MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
const TR_MONTHS_FULL = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const TR_WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']
const TRT_OFFSET_MS = 3 * 60 * 60 * 1000

function toTrtParts(iso) {
  if (!iso) return null
  const ms = typeof iso === 'number' ? iso : Date.parse(String(iso))
  if (!Number.isFinite(ms)) return null
  const d = new Date(ms + TRT_OFFSET_MS)
  const pad = (n) => String(n).padStart(2, '0')
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
    dateKey: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    timeStr: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  }
}

export function formatTrtDateTime(iso) {
  const p = toTrtParts(iso)
  if (!p) return ''
  return `${String(p.day).padStart(2, '0')} ${TR_MONTHS_SHORT[p.month]} ${p.timeStr} TRT`
}

export function formatTrtTime(iso) {
  const p = toTrtParts(iso)
  if (!p) return ''
  return `${p.timeStr} TRT`
}

export function formatTrtDateKey(iso) {
  const p = toTrtParts(iso)
  return p ? p.dateKey : ''
}

export function formatTrtDayLabel(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return 'Tarihsiz / Taslak'
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return `${d} ${TR_MONTHS_FULL[m - 1]} ${y} · ${TR_WEEKDAYS[dt.getUTCDay()]}`
}

export function getTodayTrtDateKey(offsetDays = 0) {
  const nowMs = Date.now() + offsetDays * 86_400_000
  return formatTrtDateKey(nowMs)
}

export function isoToLocalInput(iso) {
  const p = toTrtParts(iso)
  if (!p) return ''
  return `${p.dateKey}T${p.timeStr}`
}

export function localInputToIso(val) {
  const s = String(val || '').trim()
  if (!s) return ''
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/.exec(s)
  if (!match) {
    const parsed = Date.parse(s)
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : ''
  }
  const secs = match[3] || '00'
  const ms = Date.parse(`${match[1]}T${match[2]}:${secs}+03:00`)
  return Number.isFinite(ms) ? new Date(ms).toISOString() : ''
}

export function getPlatformMetrics(post, platformKey) {
  const m = post?.publish_results?.[platformKey]?.metrics
  if (!m || typeof m !== 'object') return null
  return {
    views: Number(m.views || 0),
    likes: Number(m.likes || 0),
    comments: Number(m.comments || 0),
    shares: Number(m.shares || 0),
    fetched_at: m.fetched_at || null
  }
}

export function getPostTotals(post) {
  const results = post?.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
  let views = 0
  let likes = 0
  let comments = 0
  let shares = 0
  let hasMetrics = false
  for (const info of Object.values(results)) {
    const m = info?.metrics
    if (m && typeof m === 'object') {
      hasMetrics = true
      views += Number(m.views || 0)
      likes += Number(m.likes || 0)
      comments += Number(m.comments || 0)
      shares += Number(m.shares || 0)
    }
  }
  return { views, likes, comments, shares, hasMetrics }
}

export function getPostPublishBucket(post) {
  const results = post?.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
  const entries = Object.values(results).filter(Boolean)
  const targets = getPostTargets(post)
  const targetPublishedCount = targets.filter((t) => getPlatformPublishInfo(post, t).state === 'published').length
  const anyPublished = entries.some((r) => {
    const st = String(r.status || '').toLowerCase()
    return r.ok && (st === 'published' || !st)
  })
  const hasExtraPending = entries.some((r) => isInFlightStatus(r.status))
  if (targets.length > 0 && targetPublishedCount >= targets.length && !hasExtraPending) return 'published'
  if (anyPublished) return 'partial'
  if (entries.length > 0) return 'unpublished'
  if (post?.status === 'yayimlandi') return 'published'
  return 'unpublished'
}

export function hasCustomCaptions(post) {
  const caps = post?.platform_overrides?.captions
  if (!caps || typeof caps !== 'object') return false
  return Object.values(caps).some(v => typeof v === 'string' && v.trim().length > 0)
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    document.body.append(area)
    area.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    area.remove()
    return ok
  }
}
