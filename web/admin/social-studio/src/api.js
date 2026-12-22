let cachedUser = null

export function setAuthUser(user) {
  cachedUser = user || null
}

export function getAuthUser() {
  if (cachedUser) return cachedUser
  try {
    if (typeof window !== 'undefined' && window.__pinsetSocialUser) {
      return window.__pinsetSocialUser
    }
    if (typeof window !== 'undefined' && window.firebase?.app) {
      const u = window.firebase.app('pinset-panel')?.auth?.()?.currentUser
      if (u) return u
    }
  } catch {
    // ignore before firebase init
  }
  return null
}

async function requireToken() {
  const user = getAuthUser()
  if (!user || typeof user.getIdToken !== 'function') {
    throw new Error('Oturum bulunamadı. Lütfen yeniden giriş yapın.')
  }
  return user.getIdToken()
}

export async function callSocial(body) {
  const token = await requireToken()
  const r = await fetch('/.netlify/functions/pinset-social', {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(
      err.error || (r.status === 409 ? 'Gönderi başka biri tarafından güncellendi.' : 'Sosyal medya işlemi tamamlanamadı.')
    )
  }
  if (r.status !== 204) return r.json()
  return null
}

export async function callOAuth(body) {
  const token = await requireToken()
  const r = await fetch('/.netlify/functions/pinset-social-oauth', {
    method: 'POST',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'OAuth başlatılamadı. Ortam değişkenlerini kontrol edin.')
  }
  return r.json()
}

export async function setupYoutubeBranding() {
  return callSocial({ action: 'setup_youtube_branding' })
}

export async function syncR2Catalog() {
  return callSocial({ action: 'sync_r2_catalog' })
}

export async function runSchedulerNow() {
  return callSocial({ action: 'run_scheduler_now' })
}

export async function deleteRemoteVideo({ id, platform }) {
  return callSocial({ action: 'delete_remote_video', id, platform })
}

export async function applySeason1Release() {
  return callSocial({ action: 'apply_md_s01_release' })
}

export async function callAds(body) {
  const token = await requireToken()
  const r = await fetch('/.netlify/functions/pinset-ads', {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Meta Ads işlemi tamamlanamadı.')
  }
  if (r.status !== 204) return r.json()
  return null
}

export async function fetchAdsOverview() {
  return callAds()
}

export async function updateAdStatus({ entity_id, status }) {
  return callAds({
    action: 'update_status',
    entity_id,
    status
  })
}

export async function updateAdBudget({ adset_id, daily_budget_usd, confirm_budget }) {
  return callAds({
    action: 'update_budget',
    adset_id,
    daily_budget_usd: Number(daily_budget_usd),
    confirm_budget: Boolean(confirm_budget)
  })
}

export async function createPausedReelAd(payload) {
  return callAds({
    action: 'create_paused_reel_ad',
    ...payload
  })
}

export async function updateGoogleCampaignStatus({ campaign_id, status }) {
  return callAds({
    action: 'google_update_status',
    campaign_id,
    status
  })
}

export async function updateGoogleCampaignBudget({ budget_resource_name, amount, budget_type }) {
  return callAds({
    action: 'google_update_budget',
    budget_resource_name,
    amount: Number(amount),
    budget_type
  })
}

export async function fetchHubOverview() {
  const token = await requireToken()
  const r = await fetch('/.netlify/functions/pinset-hub', {
    method: 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token
    }
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Komuta Merkezi özeti yüklenemedi.')
  }
  return r.json()
}

export async function callComments(body) {
  const token = await requireToken()
  const r = await fetch('/.netlify/functions/pinset-comments', {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Yorum işlemi tamamlanamadı.')
  }
  if (r.status !== 204) return r.json()
  return null
}

export async function fetchComments() {
  return callComments()
}

export async function replyComment({ platform, comment_id, text }) {
  return callComments({
    action: 'reply',
    platform,
    comment_id,
    text
  })
}

export async function hideIgComment({ comment_id, hide }) {
  return callComments({
    action: 'hide_ig',
    comment_id,
    hide: Boolean(hide)
  })
}

export const FALLBACK_EXTERNAL_SERVICE_GROUPS = [
  {
    category: 'altyapi',
    label: 'Altyapı & CDN',
    items: [
      {
        id: 'netlify-site',
        group: 'Altyapı & CDN',
        category: 'altyapi',
        name: 'Netlify · Pinset Sitesi',
        provider: 'Netlify',
        plan: 'Free (300 kredi/ay)',
        status: 'free',
        account_label: 'pinset (879834e3)',
        url: 'https://app.netlify.com/projects/pinset/overview',
        links: [
          { label: 'Genel Bakış', url: 'https://app.netlify.com/projects/pinset/overview' },
          { label: 'Yayınlar', url: 'https://app.netlify.com/projects/pinset/deploys' },
          { label: 'Env Değişkenleri', url: 'https://app.netlify.com/projects/pinset/configuration/env' },
          { label: 'Kullanım & Fatura', url: 'https://app.netlify.com/projects/pinset/usage' }
        ],
        notes: 'Ana site, /links/, /admin/ ve 15 Netlify Function barındırma'
      },
      {
        id: 'cloudflare-r2',
        group: 'Altyapı & CDN',
        category: 'altyapi',
        name: 'Cloudflare · R2 & DNS',
        provider: 'Cloudflare',
        plan: 'Free Tier (10 GB · $0 egress)',
        status: 'free',
        account_label: 'pinset-game-assets · cdn.pinsetmantar.com',
        url: 'https://dash.cloudflare.com/?to=/:account/r2/default/buckets/pinset-game-assets',
        links: [
          { label: 'Dashboard', url: 'https://dash.cloudflare.com/' },
          { label: 'R2 Bucket', url: 'https://dash.cloudflare.com/?to=/:account/r2/default/buckets/pinset-game-assets' },
          { label: 'DNS Kayıtları', url: 'https://dash.cloudflare.com/?to=/:account/pinsetmantar.com/dns/records' },
          { label: 'CDN Uç Noktası', url: 'https://cdn.pinsetmantar.com' }
        ],
        notes: 'Oyun .pck/.wasm parçaları ve sosyal medya MP4 varlıkları ($0 çıkış maliyeti)'
      }
    ]
  },
  {
    category: 'veritabani',
    label: 'Veritabanı & Kimlik',
    items: [
      {
        id: 'neon-postgres',
        group: 'Veritabanı & Kimlik',
        category: 'veritabani',
        name: 'Neon Postgres',
        provider: 'Neon',
        plan: 'Free Tier (512 MB)',
        status: 'free',
        account_label: 'green-forest-23816632',
        url: 'https://console.neon.tech/app/projects/green-forest-23816632',
        links: [{ label: 'Neon Konsolu', url: 'https://console.neon.tech/app/projects/green-forest-23816632' }],
        notes: 'Sosyal takvim, OAuth bağlantıları, finans defteri ve açılış sayaçları'
      },
      {
        id: 'firebase-console',
        group: 'Veritabanı & Kimlik',
        category: 'veritabani',
        name: 'Firebase · pinset-mushroom-empire',
        provider: 'Firebase',
        plan: 'Spark (Ücretsiz)',
        status: 'free',
        account_label: 'pinset-mushroom-empire',
        url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/overview',
        links: [
          { label: 'Genel Bakış', url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/overview' },
          { label: 'Kullanım & Firestore', url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/usage' }
        ],
        notes: 'Google oturumu, bulut oyun kaydı (Firestore) ve GA4 bağlantısı'
      }
    ]
  },
  {
    category: 'ai',
    label: 'Google Cloud & AI',
    items: [
      {
        id: 'gcp-free-credits',
        group: 'Google Cloud & AI',
        category: 'ai',
        name: 'GCP Free Credits · pinset-mushroom-empire',
        provider: 'Google Cloud',
        plan: 'Developer Program Kredisi (₺2.027,10)',
        status: 'active',
        account_label: '01EAE5-0A08CB-6EE077 · Aktif',
        url: 'https://console.cloud.google.com/home/dashboard?project=pinset-mushroom-empire',
        links: [
          { label: 'Proje Paneli', url: 'https://console.cloud.google.com/home/dashboard?project=pinset-mushroom-empire' },
          { label: 'Faturalandırma', url: 'https://console.cloud.google.com/billing/01EAE5-0A08CB-6EE077' },
          { label: 'Google Ads API', url: 'https://console.cloud.google.com/google/ads-apis/overview?project=pinset-mushroom-empire' }
        ],
        notes: 'Birincil GEMINI_API_KEY_FREE_CREDITS + YouTube/GA4/GSC/Ads API projesi'
      },
      {
        id: 'gcp-paid',
        group: 'Google Cloud & AI',
        category: 'ai',
        name: 'GCP Paid · pinset-gemini-paid',
        provider: 'Google Cloud',
        plan: 'AI Studio Tier 1 (Ödemeli PAYG)',
        status: 'active',
        account_label: '016152-AE0DD3-E15C61 · Aktif',
        url: 'https://console.cloud.google.com/home/dashboard?project=pinset-gemini-paid',
        links: [
          { label: 'Proje Paneli', url: 'https://console.cloud.google.com/home/dashboard?project=pinset-gemini-paid' },
          { label: 'Faturalandırma', url: 'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61' }
        ],
        notes: 'Yedek/yüksek kota GEMINI_API_KEY_PAID (AI Studio Tier 1) projesi'
      },
      {
        id: 'google-ai-studio',
        group: 'Google Cloud & AI',
        category: 'ai',
        name: 'Google AI Studio · API Anahtarları',
        provider: 'Google AI Studio',
        plan: 'Free Credits + Tier 1 Paid',
        status: 'active',
        account_label: 'pinsetmantar@gmail.com',
        url: 'https://aistudio.google.com/app/api-keys',
        links: [
          { label: 'API Anahtarları', url: 'https://aistudio.google.com/app/api-keys' },
          { label: 'Kullanım & Kota', url: 'https://aistudio.google.com/app/usage' }
        ],
        notes: 'Pinset Gemini Free Credits ve Pinset Gemini Paid anahtar yönetimi'
      }
    ]
  },
  {
    category: 'reklam',
    label: 'Reklam & Analitik',
    items: [
      {
        id: 'meta-ads-manager',
        group: 'Reklam & Analitik',
        category: 'reklam',
        name: 'Meta Ads & Business Portfolio',
        provider: 'Meta',
        plan: 'Graph API v23.0 (Duraklatıldı)',
        status: 'paused',
        account_label: 'act_1505473848188480',
        url: 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1505473848188480',
        links: [
          { label: 'Reklam Yöneticisi', url: 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1505473848188480' },
          { label: 'Business Portfolio', url: 'https://business.facebook.com/latest/home?business_id=1847831342188581' }
        ],
        notes: 'Instagram Reels ve oyun trafik kampanyaları (aktif kampanya şu an duraklatıldı)'
      },
      {
        id: 'google-ads-console',
        group: 'Reklam & Analitik',
        category: 'reklam',
        name: 'Google Ads · 630-633-3245',
        provider: 'Google Ads',
        plan: 'YouTube Video (₺500 Toplam)',
        status: 'active',
        account_label: '630-633-3245 · API v26',
        url: 'https://ads.google.com/aw/overview',
        links: [
          { label: 'Google Ads Paneli', url: 'https://ads.google.com/aw/overview' },
          { label: 'API Explorer Erişimi', url: 'https://console.cloud.google.com/google/ads-apis/overview?project=pinset-mushroom-empire' }
        ],
        notes: 'PINSET_YT_VideoViews_TR_2026-12 kampanyası ve Explorer API erişimi (2.880 istek/gün)'
      },
      {
        id: 'ga4-search-console',
        group: 'Reklam & Analitik',
        category: 'reklam',
        name: 'GA4 & Google Search Console',
        provider: 'Google Analytics',
        plan: 'Ücretsiz (14 ay saklama)',
        status: 'free',
        account_label: 'GA4 #571045154 · G-0SJPHFD1Z8',
        url: 'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome',
        links: [
          { label: 'GA4 Raporları', url: 'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome' },
          { label: 'Search Console', url: 'https://search.google.com/search-console?resource_id=sc-domain%3Apinsetmantar.com' }
        ],
        notes: '5 Key Event dönüşüm hunisi ve pinsetmantar.com organik arama verileri'
      }
    ]
  },
  {
    category: 'sosyal',
    label: 'Kanallar, Kod & Canlı Site',
    items: [
      {
        id: 'youtube-channel',
        group: 'Kanallar, Kod & Canlı Site',
        category: 'sosyal',
        name: 'YouTube · Pinset Mantar',
        provider: 'YouTube',
        plan: 'Kanal & Studio (10K birim/gün)',
        status: 'active',
        account_label: '@PinsetMantar · UC4FJ3IXzpO-1_ZOP7TckNVg',
        url: 'https://studio.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',
        links: [
          { label: 'YouTube Studio', url: 'https://studio.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg' },
          { label: 'Kanal Sayfası', url: 'https://www.youtube.com/@PinsetMantar' }
        ],
        notes: 'Sezon 1 Mini Dizi, Pinset Macerası ve Mantar Bilimi oynatma listeleri'
      },
      {
        id: 'instagram-tiktok-profiles',
        group: 'Kanallar, Kod & Canlı Site',
        category: 'sosyal',
        name: 'Instagram & TikTok · @pinset.mantar',
        provider: 'Instagram / TikTok',
        plan: 'İşletme Hesabı (AI Ban Kalkanı 1/gün)',
        status: 'active',
        account_label: '@pinset.mantar',
        url: 'https://www.instagram.com/pinset.mantar/',
        links: [
          { label: 'Instagram', url: 'https://www.instagram.com/pinset.mantar/' },
          { label: 'TikTok', url: 'https://www.tiktok.com/@pinset.mantar' }
        ],
        notes: 'Resmi sosyal medya profilleri (Temmuz 2026 AI Ban Kalkanı MAX 1/gün)'
      },
      {
        id: 'github-live-site',
        group: 'Kanallar, Kod & Canlı Site',
        category: 'sosyal',
        name: 'GitHub Deposu & Canlı Web',
        provider: 'GitHub / Pinset',
        plan: 'Canlı Yayın (v1.5.3+)',
        status: 'active',
        account_label: 'cannmatik/Pinset · pinsetmantar.com',
        url: 'https://github.com/cannmatik/Pinset',
        links: [
          { label: 'GitHub Repo', url: 'https://github.com/cannmatik/Pinset' },
          { label: 'Canlı Site', url: 'https://pinsetmantar.com/' },
          { label: 'Link-in-Bio', url: 'https://pinsetmantar.com/links/' },
          { label: 'Tarayıcı Oyunu', url: 'https://pinsetmantar.com/game/' }
        ],
        notes: 'Kaynak kod deposu ve üretim web uç noktaları'
      }
    ]
  }
]

function isLocalPreviewHost() {
  if (typeof window === 'undefined') return false
  const h = window.location.hostname
  const isLocal = h === '127.0.0.1' || h === 'localhost'
  return isLocal && new URLSearchParams(window.location.search).get('preview') === '1'
}

let previewFinanceState = null

function createPreviewFinanceState() {
  const flatServices = FALLBACK_EXTERNAL_SERVICE_GROUPS.flatMap((g) => g.items)
  return {
    selected_month: '2026-12',
    settings: {
      usd_try_rate: 51,
      manual_meters: {
        netlify_credits_used: 48,
        firebase_reads_daily: 3200,
        firebase_storage_mb: 14,
        gcp_free_credits_used_try: 120,
        gcp_paid_spend_try: 85.08,
        gcp_paid_budget_try: 500,
        google_ads_api_requests_today: 42
      }
    },
    subscriptions: [
      {
        id: 'netlify-free',
        name: 'Netlify Web & Fonksiyonlar',
        provider: 'Netlify',
        category: 'altyapi',
        plan_name: 'Free (300 kredi/ay)',
        billing_cycle: 'free',
        amount: 0,
        currency: 'USD',
        status: 'free',
        renewal_date: null,
        console_url: 'https://app.netlify.com/projects/pinset/usage',
        quota_label: 'Aylık Kredi',
        quota_used: 48,
        quota_limit: 300,
        quota_unit: 'kredi',
        notes: 'Ağır oyun/video varlıkları Cloudflare R2 CDN üzerinden sunulduğu için bant genişliği korunur.'
      },
      {
        id: 'cloudflare-r2',
        name: 'Cloudflare R2 & DNS',
        provider: 'Cloudflare',
        category: 'altyapi',
        plan_name: 'Free Tier (10 GB · $0 egress)',
        billing_cycle: 'free',
        amount: 0,
        currency: 'USD',
        status: 'free',
        renewal_date: null,
        console_url: 'https://dash.cloudflare.com/?to=/:account/r2/default/buckets/pinset-game-assets',
        quota_label: 'R2 Depolama',
        quota_used: 1349,
        quota_limit: 10240,
        quota_unit: 'MB',
        notes: 'pinset-game-assets bucket (cdn.pinsetmantar.com); çıkış trafiği ücretsiz.'
      },
      {
        id: 'gcp-gemini-free',
        name: 'GCP Gemini Free Credits',
        provider: 'Google Cloud',
        category: 'ai',
        plan_name: 'Developer Program Kredisi (₺2.027,10)',
        billing_cycle: 'prepaid',
        amount: 0,
        currency: 'TRY',
        status: 'active',
        renewal_date: '2027-12-19',
        console_url: 'https://console.cloud.google.com/billing/01EAE5-0A08CB-6EE077',
        quota_label: 'Kredi Havuzu',
        quota_used: 120,
        quota_limit: 2027.1,
        quota_unit: 'TRY',
        notes: 'pinset-mushroom-empire projesi; öncelikli ücretsiz kredi anahtarı.'
      },
      {
        id: 'gcp-gemini-paid',
        name: 'GCP Gemini Paid (Tier 1)',
        provider: 'Google Cloud',
        category: 'ai',
        plan_name: 'AI Studio Tier 1 (PAYG)',
        billing_cycle: 'payg',
        amount: 85.08,
        currency: 'TRY',
        status: 'active',
        renewal_date: null,
        console_url: 'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61',
        quota_label: 'Aylık Bütçe',
        quota_used: 85.08,
        quota_limit: 500,
        quota_unit: 'TRY',
        notes: 'pinset-gemini-paid projesi; yüksek kota yedek anahtarı.'
      },
      {
        id: 'domain-pinset',
        name: 'pinsetmantar.com Alan Adı',
        provider: 'Cloudflare Registrar',
        category: 'altyapi',
        plan_name: 'Yıllık .com Yenileme',
        billing_cycle: 'yearly',
        amount: 10.44,
        currency: 'USD',
        status: 'active',
        renewal_date: '2027-12-10',
        console_url: 'https://dash.cloudflare.com/',
        quota_label: '',
        quota_used: null,
        quota_limit: null,
        quota_unit: '',
        notes: 'Yıllık alan adı yenileme maliyeti.'
      }
    ],
    ledger: [
      {
        id: 'fin_prev_1',
        entry_type: 'expense',
        category: 'reklam',
        title: 'Google Ads YouTube Video Kampanya Ön Ödeme',
        platform: 'Google Ads',
        amount: 500,
        currency: 'TRY',
        entry_date: '2026-12-19',
        notes: 'PINSET_YT_VideoViews_TR_2026-12 kampanya bütçesi'
      },
      {
        id: 'fin_prev_2',
        entry_type: 'expense',
        category: 'api_ai',
        title: 'Gemini Video & TTS Üretim Kredisi',
        platform: 'Google Cloud',
        amount: 85.08,
        currency: 'TRY',
        entry_date: '2026-12-18',
        notes: 'Sezon 1 bölüm üretimi ve seslendirme testleri'
      },
      {
        id: 'fin_prev_3',
        entry_type: 'expense',
        category: 'tesis_egitim',
        title: 'Beşiktaş Tesis Keşif & Numune Masrafı',
        platform: 'Saha',
        amount: 420,
        currency: 'TRY',
        entry_date: '2026-12-15',
        notes: 'Ulaşım ve yer inceleme notları'
      }
    ],
    external_services: flatServices,
    external_service_groups: FALLBACK_EXTERNAL_SERVICE_GROUPS
  }
}

function buildPreviewFinancePayload(monthOverride = '') {
  if (!previewFinanceState) previewFinanceState = createPreviewFinanceState()
  const st = previewFinanceState
  const rate = Number(st.settings.usd_try_rate || 51)
  const selectedMonth = monthOverride || st.selected_month || '2026-12'
  const toTry = (amt, cur) => (cur === 'USD' ? Number(amt || 0) * rate : Number(amt || 0))
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

  let monthlyFixedTry = 0
  for (const sub of st.subscriptions) {
    if (sub.status !== 'active') continue
    const t = toTry(sub.amount, sub.currency)
    if (sub.billing_cycle === 'monthly') monthlyFixedTry += t
    else if (sub.billing_cycle === 'yearly') monthlyFixedTry += t / 12
  }
  const metaSpendUsd = 3.75
  const metaBalanceUsd = 0.34
  const googleSpendTry = 42.5
  const adSpendTry = round2(metaSpendUsd * rate + googleSpendTry)

  let ledgerExpTry = 0
  let ledgerIncTry = 0
  let monthExpTry = 0
  let monthIncTry = 0
  const catMap = new Map()
  for (const e of st.ledger) {
    const t = toTry(e.amount, e.currency)
    if (e.entry_type === 'income') {
      ledgerIncTry += t
      if (String(e.entry_date || '').startsWith(selectedMonth)) monthIncTry += t
    } else {
      ledgerExpTry += t
      if (String(e.entry_date || '').startsWith(selectedMonth)) monthExpTry += t
      catMap.set(e.category, (catMap.get(e.category) || 0) + t)
    }
  }
  const totalExpTry = round2(ledgerExpTry + adSpendTry + monthlyFixedTry)
  const totalIncTry = round2(ledgerIncTry)
  const netTry = round2(totalIncTry - totalExpTry)
  const m = st.settings.manual_meters
  const quotas = [
    {
      id: 'cloudflare_r2',
      name: 'Cloudflare R2 Depolama',
      provider: 'Cloudflare R2',
      category: 'altyapi',
      source: 'live',
      used: 1349,
      limit: 10240,
      remaining: 8891,
      unit: 'MB',
      pct: 13.17,
      level: 'ok',
      status: 'free',
      detail: '75 dosya · 1.349 / 10.240 MB (10 GB ücretsiz) · $0 egress',
      console_url: 'https://dash.cloudflare.com/?to=/:account/r2/default/buckets/pinset-game-assets',
      editable_key: null
    },
    {
      id: 'neon_storage',
      name: 'Neon Postgres Depolama',
      provider: 'Neon',
      category: 'veritabani',
      source: 'live',
      used: 28.4,
      limit: 512,
      remaining: 483.6,
      unit: 'MB',
      pct: 5.55,
      level: 'ok',
      status: 'free',
      detail: 'Canlı DB boyutu: 28,4 / 512 MB (0,5 GB Free Tier)',
      console_url: 'https://console.neon.tech/app/projects/green-forest-23816632',
      editable_key: null
    },
    {
      id: 'netlify_credits',
      name: 'Netlify Free Kredisi',
      provider: 'Netlify',
      category: 'altyapi',
      source: 'tracked',
      used: m.netlify_credits_used,
      limit: 300,
      remaining: Math.max(0, 300 - m.netlify_credits_used),
      unit: 'kredi/ay',
      pct: round2((m.netlify_credits_used / 300) * 100),
      level: m.netlify_credits_used >= 270 ? 'critical' : m.netlify_credits_used >= 210 ? 'warn' : 'ok',
      status: 'free',
      detail: 'Son 30g açılış: 1.420 · Ağır oyun/video varlıkları R2 CDN üzerinden aktarılır',
      console_url: 'https://app.netlify.com/projects/pinset/usage',
      editable_key: 'netlify_credits_used'
    },
    {
      id: 'firebase_firestore',
      name: 'Firebase Spark (Firestore)',
      provider: 'Firebase',
      category: 'veritabani',
      source: 'tracked',
      used: m.firebase_reads_daily,
      limit: 50000,
      remaining: Math.max(0, 50000 - m.firebase_reads_daily),
      unit: 'okuma/gün',
      pct: round2((m.firebase_reads_daily / 50000) * 100),
      level: 'ok',
      status: 'free',
      detail: `Günlük okuma kotası (50K/gün) · Depolama: ${m.firebase_storage_mb} / 1.024 MB`,
      console_url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/usage',
      editable_key: 'firebase_reads_daily'
    },
    {
      id: 'gcp_gemini_free',
      name: 'GCP Gemini Free Credits',
      provider: 'Google Cloud',
      category: 'ai',
      source: 'tracked',
      used: m.gcp_free_credits_used_try,
      limit: 2027.1,
      remaining: round2(Math.max(0, 2027.1 - m.gcp_free_credits_used_try)),
      unit: 'TRY',
      pct: round2((m.gcp_free_credits_used_try / 2027.1) * 100),
      level: 'ok',
      status: 'active',
      detail: "01EAE5-0A08CB-6EE077 (Aktif) · ₺2.027,10 Developer Program kredisi (19 Ara 2027'ye dek) · Anahtar: Hazır",
      console_url: 'https://console.cloud.google.com/billing/01EAE5-0A08CB-6EE077',
      editable_key: 'gcp_free_credits_used_try'
    },
    {
      id: 'gcp_gemini_paid',
      name: 'GCP Gemini Paid (Tier 1)',
      provider: 'Google Cloud',
      category: 'ai',
      source: 'tracked',
      used: m.gcp_paid_spend_try,
      limit: m.gcp_paid_budget_try,
      remaining: round2(Math.max(0, m.gcp_paid_budget_try - m.gcp_paid_spend_try)),
      unit: 'TRY',
      pct: round2((m.gcp_paid_spend_try / Math.max(1, m.gcp_paid_budget_try)) * 100),
      level: 'ok',
      status: 'active',
      detail: '016152-AE0DD3-E15C61 (Aktif · AI Studio Tier 1) · Anahtar: Hazır',
      console_url: 'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61',
      editable_key: 'gcp_paid_spend_try'
    },
    {
      id: 'meta_ads_balance',
      name: 'Meta Ads Bakiye & Harcama',
      provider: 'Meta Ads',
      category: 'reklam',
      source: 'live',
      used: metaSpendUsd,
      limit: round2(metaSpendUsd + metaBalanceUsd),
      remaining: metaBalanceUsd,
      unit: 'USD',
      pct: round2((metaSpendUsd / (metaSpendUsd + metaBalanceUsd)) * 100),
      level: 'warn',
      status: 'paused',
      detail: 'Toplam harcama $3.75 · Kalan bakiye $0.34 ($2 altı düşük bakiye uyarısı · kampanyalar PAUSED)',
      console_url: 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1505473848188480',
      editable_key: null
    },
    {
      id: 'google_ads_budget',
      name: 'Google Ads Kampanya Bütçesi',
      provider: 'Google Ads',
      category: 'reklam',
      source: 'live',
      used: googleSpendTry,
      limit: 500,
      remaining: round2(500 - googleSpendTry),
      unit: 'TRY',
      pct: round2((googleSpendTry / 500) * 100),
      level: 'ok',
      status: 'active',
      detail: 'PINSET_YT_VideoViews_TR_2026-12 · ₺42,50 / ₺500,00 toplam kampanya bütçesi',
      console_url: 'https://ads.google.com/aw/overview',
      editable_key: null
    },
    {
      id: 'youtube_api_quota',
      name: 'YouTube Data API v3',
      provider: 'YouTube',
      category: 'sosyal',
      source: 'calculated',
      used: 1650,
      limit: 10000,
      remaining: 8350,
      unit: 'birim/gün',
      pct: 16.5,
      level: 'ok',
      status: 'active',
      detail: 'Bugün 1 Shorts yüklemesi (~1.600 birim) + kanal okumaları · Günlük limit 10.000 birim',
      console_url: 'https://console.cloud.google.com/apis/api/youtube.googleapis.com/quotas?project=pinset-mushroom-empire',
      editable_key: null
    },
    {
      id: 'instagram_antiban',
      name: 'Instagram AI Ban Kalkanı',
      provider: 'Instagram',
      category: 'sosyal',
      source: 'calculated',
      used: 0,
      limit: 1,
      remaining: 1,
      unit: 'video/gün',
      pct: 0,
      level: 'ok',
      status: 'active',
      detail: 'Temmuz 2026 Anti-Ban kuralı: insan yüzüsüz içeriklerde platform başına MAX 1/gün',
      console_url: 'https://www.instagram.com/pinset.mantar/',
      editable_key: null
    },
    {
      id: 'google_ads_api_quota',
      name: 'Google Ads API Explorer',
      provider: 'Google Ads API',
      category: 'reklam',
      source: 'tracked',
      used: m.google_ads_api_requests_today,
      limit: 2880,
      remaining: Math.max(0, 2880 - m.google_ads_api_requests_today),
      unit: 'istek/gün',
      pct: round2((m.google_ads_api_requests_today / 2880) * 100),
      level: 'ok',
      status: 'active',
      detail: 'Explorer erişimi günlük 2.880 salt-okunur istek limiti',
      console_url: 'https://console.cloud.google.com/google/ads-apis/overview?project=pinset-mushroom-empire',
      editable_key: 'google_ads_api_requests_today'
    },
    {
      id: 'ga4_retention',
      name: 'GA4 Veri Saklama',
      provider: 'Google Analytics',
      category: 'reklam',
      source: 'tracked',
      used: 1,
      limit: 14,
      remaining: 13,
      unit: 'ay',
      pct: 7.14,
      level: 'ok',
      status: 'free',
      detail: 'GA4 #571045154 · Etkinlik verisi 14 ay saklama politikası',
      console_url: 'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome',
      editable_key: null
    }
  ]

  const alerts = quotas
    .filter((q) => q.level === 'warn' || q.level === 'critical')
    .map((q) => ({
      id: q.id,
      severity: q.level === 'critical' ? 'error' : 'warning',
      level: q.level,
      source: q.source,
      title: `${q.name} dikkat gerektiriyor`,
      detail: q.detail,
      pct: q.pct,
      console_url: q.console_url
    }))

  const catLabels = {
    reklam: 'Reklam',
    abonelik: 'Abonelik & Altyapı',
    api_ai: 'API & Yapay Zeka',
    tesis_egitim: 'Tesis & Eğitim',
    sponsorluk: 'Sponsorluk',
    icerik_geliri: 'İçerik Geliri',
    diger: 'Diğer'
  }
  const catBaseTotal = [...catMap.values()].reduce((s, v) => s + v, 0) || 1
  const category_breakdown = [...catMap.entries()].map(([cat, amt]) => ({
    category: cat,
    label: catLabels[cat] || cat,
    entry_type: 'expense',
    amount_try: round2(amt),
    amount_usd: round2(amt / rate),
    share_pct: round2((amt / catBaseTotal) * 100)
  }))

  return {
    ok: true,
    owner: true,
    selected_month: selectedMonth,
    settings: st.settings,
    summary: {
      usd_try_rate: rate,
      selected_month: selectedMonth,
      totals_try: {
        total_expense: totalExpTry,
        total_income: totalIncTry,
        net_cashflow: netTry,
        monthly_fixed: round2(monthlyFixedTry),
        ad_spend: adSpendTry,
        ledger_expense: round2(ledgerExpTry),
        ledger_income: round2(ledgerIncTry),
        month_ledger_expense: round2(monthExpTry),
        month_ledger_income: round2(monthIncTry)
      },
      totals_usd: {
        total_expense: round2(totalExpTry / rate),
        total_income: round2(totalIncTry / rate),
        net_cashflow: round2(netTry / rate),
        monthly_fixed: round2(monthlyFixedTry / rate),
        ad_spend: round2(adSpendTry / rate),
        ledger_expense: round2(ledgerExpTry / rate),
        ledger_income: round2(ledgerIncTry / rate),
        month_ledger_expense: round2(monthExpTry / rate),
        month_ledger_income: round2(monthIncTry / rate)
      },
      net_cashflow_try: netTry,
      monthly_fixed_try: round2(monthlyFixedTry),
      ad_spend_try: adSpendTry,
      active_subscriptions_count: st.subscriptions.filter((s) => s.status === 'active').length,
      ledger_entries_count: st.ledger.length,
      alerts_count: alerts.length
    },
    live_ads: {
      meta: {
        connected: true,
        account_id: 'act_1505473848188480',
        account_status: 1,
        currency: 'USD',
        amount_spent_usd: metaSpendUsd,
        account_balance_usd: metaBalanceUsd,
        spend_cap_usd: null,
        error: null
      },
      google: {
        ok: true,
        configured: true,
        customer_id: '6306333245',
        currency: 'TRY',
        total_spend_try: googleSpendTry,
        total_budget_try: 500,
        remaining_budget_try: round2(500 - googleSpendTry),
        error_code: null,
        error: null
      }
    },
    quotas,
    alerts,
    subscriptions: st.subscriptions,
    ledger: st.ledger,
    monthly_series: [
      { month: '2026-07', label: 'Tem 2026', expense_try: 0, income_try: 0, net_try: 0, expense_usd: 0, income_usd: 0, net_usd: 0 },
      { month: '2026-08', label: 'Ağu 2026', expense_try: 0, income_try: 0, net_try: 0, expense_usd: 0, income_usd: 0, net_usd: 0 },
      { month: '2026-09', label: 'Eyl 2026', expense_try: 0, income_try: 0, net_try: 0, expense_usd: 0, income_usd: 0, net_usd: 0 },
      { month: '2026-10', label: 'Eki 2026', expense_try: 350, income_try: 0, net_try: -350, expense_usd: 6.86, income_usd: 0, net_usd: -6.86 },
      { month: '2026-11', label: 'Kas 2026', expense_try: 520, income_try: 0, net_try: -520, expense_usd: 10.2, income_usd: 0, net_usd: -10.2 },
      {
        month: '2026-12',
        label: 'Ara 2026',
        expense_try: round2(monthExpTry + adSpendTry),
        income_try: round2(monthIncTry),
        net_try: round2(monthIncTry - (monthExpTry + adSpendTry)),
        expense_usd: round2((monthExpTry + adSpendTry) / rate),
        income_usd: round2(monthIncTry / rate),
        net_usd: round2((monthIncTry - (monthExpTry + adSpendTry)) / rate)
      }
    ],
    category_breakdown,
    external_services: st.external_services,
    external_service_groups: st.external_service_groups,
    fetched_at: new Date().toISOString()
  }
}

function applyPreviewFinanceMutation(body) {
  if (!previewFinanceState) previewFinanceState = createPreviewFinanceState()
  const st = previewFinanceState
  const action = body?.action
  if (action === 'add_entry') {
    const entry = {
      id: `fin_prev_${Date.now()}`,
      entry_type: body.entry_type || 'expense',
      category: body.category || 'diger',
      title: String(body.title || '').trim(),
      platform: String(body.platform || '').trim(),
      amount: Number(body.amount || 0),
      currency: body.currency || 'TRY',
      entry_date: body.entry_date || '2026-12-20',
      notes: String(body.notes || '').trim()
    }
    st.ledger = [entry, ...st.ledger]
    return { ok: true, entry }
  }
  if (action === 'update_entry') {
    st.ledger = st.ledger.map((e) => (e.id === body.id ? { ...e, ...body, amount: Number(body.amount || 0) } : e))
    return { ok: true, entry: st.ledger.find((e) => e.id === body.id) }
  }
  if (action === 'delete_entry') {
    st.ledger = st.ledger.filter((e) => e.id !== body.id)
    return { ok: true, id: body.id }
  }
  if (action === 'upsert_subscription') {
    const id = body.id || `sub_${Date.now()}`
    const sub = { ...body, id, amount: Number(body.amount || 0) }
    const exists = st.subscriptions.some((s) => s.id === id)
    st.subscriptions = exists
      ? st.subscriptions.map((s) => (s.id === id ? { ...s, ...sub } : s))
      : [...st.subscriptions, sub]
    return { ok: true, subscription: sub }
  }
  if (action === 'delete_subscription') {
    st.subscriptions = st.subscriptions.filter((s) => s.id !== body.id)
    return { ok: true, id: body.id }
  }
  if (action === 'update_settings') {
    if (body.usd_try_rate !== undefined) st.settings.usd_try_rate = Number(body.usd_try_rate)
    if (body.manual_meters && typeof body.manual_meters === 'object') {
      st.settings.manual_meters = { ...st.settings.manual_meters, ...body.manual_meters }
    }
    return { ok: true, settings: st.settings }
  }
  return { ok: true }
}

export async function fetchFinanceOverview(month = '') {
  const token = await requireToken()
  const qs = month && /^\d{4}-\d{2}$/.test(month) ? `?month=${encodeURIComponent(month)}` : ''
  const r = await fetch(`/.netlify/functions/pinset-finance${qs}`, {
    method: 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token
    }
  })
  if (r.status === 404 && isLocalPreviewHost()) {
    return buildPreviewFinancePayload(month)
  }
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Finans ve limit verileri yüklenemedi.')
  }
  return r.json()
}

export async function mutateFinance(body) {
  const token = await requireToken()
  const r = await fetch('/.netlify/functions/pinset-finance', {
    method: 'POST',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body || {})
  })
  if (r.status === 404 && isLocalPreviewHost()) {
    return applyPreviewFinanceMutation(body)
  }
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Finans işlemi tamamlanamadı.')
  }
  if (r.status !== 204) return r.json()
  return null
}

export async function callMail(body, query = null) {
  const token = await requireToken()
  let qs = ''
  if (query && typeof query === 'object') {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        params.set(k, String(v))
      }
    }
    const str = params.toString()
    if (str) qs = `?${str}`
  }
  const hasBody = body !== undefined && body !== null
  const r = await fetch(`/.netlify/functions/pinset-mail${qs}`, {
    method: hasBody ? 'POST' : 'GET',
    cache: 'no-store',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(hasBody ? { 'Content-Type': 'application/json' } : {})
    },
    body: hasBody ? JSON.stringify(body) : undefined
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'E-posta işlemi tamamlanamadı.')
  }
  if (r.status !== 204) return r.json()
  return null
}

export async function fetchMailOverview(params = null) {
  return callMail(null, params)
}

export async function fetchMailMessage(id) {
  return callMail(null, { messageId: id })
}

export async function sendMail(payload) {
  return callMail({ action: 'send', ...(payload || {}) })
}

export async function upsertMailAlias(payload) {
  return callMail({ action: 'upsert_alias', ...(payload || {}) })
}

export async function deleteMailAlias(address) {
  return callMail({ action: 'delete_alias', address })
}

export async function syncInboundMail() {
  return callMail({ action: 'sync_inbound' })
}

export async function sendTestForwardMail(address) {
  return callMail({ action: 'test_forward', address })
}

export function attachPinsetAuthListener(onAuth) {
  const notify = (account) => {
    setAuthUser(account)
    window.__pinsetSocialUser = account || null
    onAuth(account || null)
  }

  // Wrap global studioLogin / studioLogout lexical bindings from editor.js
  try {
    // eslint-disable-next-line no-undef
    if (typeof studioLogin === 'function' && !window.__pinsetStudioLoginWrapped) {
      window.__pinsetStudioLoginWrapped = true
      // eslint-disable-next-line no-undef
      const origLogin = studioLogin
      // eslint-disable-next-line no-undef
      studioLogin = async (account) => {
        const res = await origLogin(account)
        notify(account || null)
        return res
      }
    }
  } catch {
    // editor.js not loaded yet
  }

  try {
    // eslint-disable-next-line no-undef
    if (typeof studioLogout === 'function' && !window.__pinsetStudioLogoutWrapped) {
      window.__pinsetStudioLogoutWrapped = true
      // eslint-disable-next-line no-undef
      const origLogout = studioLogout
      // eslint-disable-next-line no-undef
      studioLogout = () => {
        notify(null)
        return origLogout()
      }
    }
  } catch {
    // editor.js not loaded yet
  }

  const onCustomAuth = (e) => {
    notify(e?.detail?.user || null)
  }
  window.addEventListener('pinset:social-auth', onCustomAuth)

  // Check if user is already signed in (e.g. ?preview=1 auto-login before bundle mount)
  const existing = getAuthUser()
  if (existing) {
    notify(existing)
  }

  // Fallback short poll in case panel.js signed in while bundle was parsing
  const poll = setInterval(() => {
    const current = getAuthUser()
    if (current && current !== cachedUser) {
      notify(current)
    }
    try {
      // eslint-disable-next-line no-undef
      if (typeof auth !== 'undefined' && auth?.currentUser && auth.currentUser !== cachedUser) {
        // eslint-disable-next-line no-undef
        notify(auth.currentUser)
      }
    } catch {
      // ignore
    }
  }, 600)

  return () => {
    window.removeEventListener('pinset:social-auth', onCustomAuth)
    clearInterval(poll)
  }
}
