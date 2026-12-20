import { createHash, createHmac, randomBytes } from 'node:crypto'
import { response } from './access.mjs'
import { authorizeEditor, loadDecryptedConnections, validateHttpsUrl } from './social.mjs'
import { DEFAULT_AD_ACCOUNT_ID, META_ADS_API_VERSION, resolveAdAccountConfig } from './ads.mjs'
import { fetchGoogleAdsOverview } from './google-ads.mjs'

export const DEFAULT_USD_TRY_RATE = 51.0

export const SUBSCRIPTION_CATEGORIES = ['altyapi', 'veritabani', 'ai', 'reklam', 'sosyal', 'yazilim', 'diger']
export const BILLING_CYCLES = ['free', 'monthly', 'yearly', 'payg', 'prepaid']
export const SUBSCRIPTION_STATUSES = ['active', 'free', 'paused', 'needs_attention']
export const LEDGER_TYPES = ['expense', 'income']
export const LEDGER_CATEGORIES = ['reklam', 'abonelik', 'api_ai', 'tesis_egitim', 'sponsorluk', 'icerik_geliri', 'diger']
export const CURRENCIES = ['TRY', 'USD']

export const DEFAULT_MANUAL_METERS = Object.freeze({
  netlify_credits_used: 0,
  firebase_reads_daily: 0,
  firebase_storage_mb: 0,
  gcp_free_credits_used_try: 0,
  gcp_paid_spend_try: 85.08,
  gcp_paid_budget_try: 500,
  google_ads_api_requests_today: 0
})

const EDITABLE_METER_KEYS = new Set(Object.keys(DEFAULT_MANUAL_METERS))

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const TRT_OFFSET_MS = 3 * 60 * 60 * 1000
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTH_RE = /^\d{4}-\d{2}$/
const ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/

const TR_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

const CATEGORY_LABELS = Object.freeze({
  reklam: 'Reklam',
  abonelik: 'Abonelik & Altyapı',
  api_ai: 'API & Yapay Zeka',
  tesis_egitim: 'Tesis & Eğitim',
  sponsorluk: 'Sponsorluk',
  icerik_geliri: 'İçerik Geliri',
  diger: 'Diğer'
})

const SERVICE_GROUP_META = Object.freeze([
  { category: 'altyapi', label: 'Altyapı & CDN' },
  { category: 'veritabani', label: 'Veritabanı & Kimlik' },
  { category: 'ai', label: 'Google Cloud & AI' },
  { category: 'reklam', label: 'Reklam & Analitik' },
  { category: 'sosyal', label: 'Kanallar, Kod & Canlı Site' }
])

export const EXTERNAL_SERVICES = Object.freeze([
  // Altyapı & CDN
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
  },

  // Veritabanı & Kimlik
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
    links: [
      { label: 'Neon Konsolu', url: 'https://console.neon.tech/app/projects/green-forest-23816632' }
    ],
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
  },

  // Google Cloud & AI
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
  },

  // Reklam & Analitik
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
  },

  // Kanallar, Kod & Canlı Site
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
])

export const DEFAULT_SUBSCRIPTIONS = Object.freeze([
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
    quota_used: 0,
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
    quota_used: null,
    quota_limit: 10240,
    quota_unit: 'MB',
    notes: 'pinset-game-assets bucket (cdn.pinsetmantar.com); çıkış trafiği ücretsiz.'
  },
  {
    id: 'neon-postgres',
    name: 'Neon Postgres Veritabanı',
    provider: 'Neon',
    category: 'veritabani',
    plan_name: 'Free Tier (512 MB)',
    billing_cycle: 'free',
    amount: 0,
    currency: 'USD',
    status: 'free',
    renewal_date: null,
    console_url: 'https://console.neon.tech/app/projects/green-forest-23816632',
    quota_label: 'Veritabanı Boyutu',
    quota_used: null,
    quota_limit: 512,
    quota_unit: 'MB',
    notes: 'green-forest-23816632; canlı pg_database_size ölçümü ile takip edilir.'
  },
  {
    id: 'firebase-spark',
    name: 'Firebase Auth & Firestore',
    provider: 'Firebase',
    category: 'veritabani',
    plan_name: 'Spark (Ücretsiz)',
    billing_cycle: 'free',
    amount: 0,
    currency: 'USD',
    status: 'free',
    renewal_date: null,
    console_url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/usage',
    quota_label: 'Günlük Okuma',
    quota_used: 0,
    quota_limit: 50000,
    quota_unit: 'okuma/gün',
    notes: '1 GB Firestore depolama ve 50K/gün okuma sınırı.'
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
    quota_label: 'Promosyon Kredisi',
    quota_used: 0,
    quota_limit: 2027.1,
    quota_unit: 'TRY',
    notes: 'Proje: pinset-mushroom-empire · Hesap: 01EAE5-0A08CB-6EE077 (Aktif, 19 Ara 2027 tarihine kadar geçerli).'
  },
  {
    id: 'gcp-gemini-paid',
    name: 'GCP Gemini Paid (Tier 1)',
    provider: 'Google Cloud',
    category: 'ai',
    plan_name: 'AI Studio Tier 1 (PAYG)',
    billing_cycle: 'payg',
    amount: 0,
    currency: 'TRY',
    status: 'active',
    renewal_date: null,
    console_url: 'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61',
    quota_label: 'Aylık AI Harcama Hedefi',
    quota_used: 85.08,
    quota_limit: 500,
    quota_unit: 'TRY',
    notes: 'Proje: pinset-gemini-paid · Hesap: 016152-AE0DD3-E15C61 (Aktif, AI Studio Tier 1).'
  },
  {
    id: 'meta-ads',
    name: 'Meta Ads (Instagram / Facebook)',
    provider: 'Meta',
    category: 'reklam',
    plan_name: 'Ön Ödemeli / PAYG (Duraklatıldı)',
    billing_cycle: 'payg',
    amount: 0,
    currency: 'USD',
    status: 'paused',
    renewal_date: null,
    console_url: 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1505473848188480',
    quota_label: 'Reklam Bakiyesi',
    quota_used: null,
    quota_limit: null,
    quota_unit: 'USD',
    notes: 'act_1505473848188480; canlı harcama ve bakiye Graph API v23.0 üzerinden okunur.'
  },
  {
    id: 'google-ads',
    name: 'Google Ads (YouTube Video)',
    provider: 'Google Ads',
    category: 'reklam',
    plan_name: 'Kampanya Toplamı (₺500)',
    billing_cycle: 'prepaid',
    amount: 0,
    currency: 'TRY',
    status: 'active',
    renewal_date: null,
    console_url: 'https://ads.google.com/aw/overview',
    quota_label: 'Kampanya Bütçesi',
    quota_used: null,
    quota_limit: 500,
    quota_unit: 'TRY',
    notes: '630-633-3245 · Google Ads API v26 Explorer (2.880 istek/gün).'
  },
  {
    id: 'ga4-gsc',
    name: 'GA4 & Search Console',
    provider: 'Google Analytics',
    category: 'sosyal',
    plan_name: 'Ücretsiz (14 ay saklama)',
    billing_cycle: 'free',
    amount: 0,
    currency: 'TRY',
    status: 'free',
    renewal_date: null,
    console_url: 'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome',
    quota_label: 'Veri Saklama',
    quota_used: 14,
    quota_limit: 14,
    quota_unit: 'ay',
    notes: 'GA4 #571045154 ve sc-domain:pinsetmantar.com canlı bağlı.'
  },
  {
    id: 'youtube-api',
    name: 'YouTube Studio & Data API',
    provider: 'YouTube',
    category: 'sosyal',
    plan_name: 'Ücretsiz (10.000 birim/gün)',
    billing_cycle: 'free',
    amount: 0,
    currency: 'TRY',
    status: 'free',
    renewal_date: null,
    console_url: 'https://studio.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',
    quota_label: 'Günlük API Birimi',
    quota_used: 0,
    quota_limit: 10000,
    quota_unit: 'birim/gün',
    notes: 'Video yükleme başına yaklaşık 1.600 birim tüketilir.'
  },
  {
    id: 'github-repo',
    name: 'GitHub Kod Deposu',
    provider: 'GitHub',
    category: 'yazilim',
    plan_name: 'Free',
    billing_cycle: 'free',
    amount: 0,
    currency: 'USD',
    status: 'free',
    renewal_date: null,
    console_url: 'https://github.com/cannmatik/Pinset',
    quota_label: 'Repo',
    quota_used: null,
    quota_limit: null,
    quota_unit: '',
    notes: 'Ana oyun, web ve Komuta Merkezi kaynak kodu.'
  }
])

function readEnv(key, envOverride) {
  if (envOverride && typeof envOverride === 'object' && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    const v = envOverride[key]
    return typeof v === 'string' ? v.trim() : ''
  }
  const val = (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined) ?? process.env[key]
  return typeof val === 'string' ? val.trim() : ''
}

function round2(n) {
  const num = Number(n)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100) / 100
}

function toNumOrNull(raw) {
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

function parseJsonObject(raw) {
  if (!raw) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

export function getTrtDateParts(now = new Date()) {
  const d = new Date(now.getTime() + TRT_OFFSET_MS)
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return {
    date: `${year}-${month}-${day}`,
    month: `${year}-${month}`,
    year,
    monthIndex: d.getUTCMonth()
  }
}

export function sanitizeFinanceSecrets(msg, secrets = []) {
  let text = String(msg || '').trim()
  for (const s of secrets) {
    if (typeof s === 'string' && s.length >= 6 && text.includes(s)) {
      text = text.split(s).join('[REDACTED]')
    }
  }
  text = text
    .replace(/AIzaSy[A-Za-z0-9_-]{10,}/g, '[REDACTED_API_KEY]')
    .replace(/ya29\.[A-Za-z0-9._-]+/g, '[REDACTED_GOOGLE_TOKEN]')
    .replace(/postgres(?:ql)?:\/\/[^\s"'<>]+/gi, '[REDACTED_DB_URL]')
    .replace(/(?:access_token|refresh_token|secret|password|apikey|api_key)=[^&\s"']+/gi, '[REDACTED_PARAM]')
    .replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, 'Bearer [REDACTED]')
  return text.slice(0, 400)
}

export function computeQuotaLevel(pct, { warnAt = 70, criticalAt = 90, forceLevel = null } = {}) {
  if (forceLevel === 'critical' || forceLevel === 'warn' || forceLevel === 'ok') return forceLevel
  if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return 'ok'
  const val = Number(pct)
  if (val >= criticalAt) return 'critical'
  if (val >= warnAt) return 'warn'
  return 'ok'
}

export function buildExternalServices() {
  return EXTERNAL_SERVICES.map(item => ({
    ...item,
    links: item.links.map(l => ({ ...l }))
  }))
}

export function groupExternalServices(services = buildExternalServices()) {
  const map = new Map()
  for (const meta of SERVICE_GROUP_META) {
    map.set(meta.category, { category: meta.category, label: meta.label, items: [] })
  }
  for (const svc of services) {
    if (!map.has(svc.category)) {
      map.set(svc.category, { category: svc.category, label: svc.group || svc.category, items: [] })
    }
    map.get(svc.category).items.push(svc)
  }
  return Array.from(map.values()).filter(g => g.items.length > 0)
}

function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex')
}

function hmac(key, data) {
  return createHmac('sha256', key).update(data).digest()
}

function encodeRfc3986(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
}

export function signR2GetRequest({
  host,
  canonicalUri,
  queryParams = {},
  accessKeyId,
  secretAccessKey,
  date = new Date()
}) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const amzDate = iso
  const dateStamp = iso.slice(0, 8)
  const region = 'auto'
  const service = 's3'

  const canonicalQuery = Object.keys(queryParams)
    .filter(k => queryParams[k] !== undefined && queryParams[k] !== null)
    .sort()
    .map(k => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&')

  const headersToSign = {
    host,
    'x-amz-content-sha256': EMPTY_SHA256,
    'x-amz-date': amzDate
  }
  const sortedNames = Object.keys(headersToSign).sort()
  const canonicalHeaders = sortedNames.map(name => `${name}:${headersToSign[name]}\n`).join('')
  const signedHeaders = sortedNames.join(';')

  const canonicalRequest = ['GET', canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, EMPTY_SHA256].join('\n')
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n')

  const kDate = hmac('AWS4' + secretAccessKey, dateStamp)
  const kRegion = hmac(kDate, region)
  const kService = hmac(kRegion, service)
  const kSigning = hmac(kService, 'aws4_request')
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  return {
    canonicalQuery,
    url: `https://${host}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`,
    headers: {
      'x-amz-content-sha256': EMPTY_SHA256,
      'x-amz-date': amzDate,
      Authorization: authorization
    }
  }
}

export function parseR2ListObjectsXml(xml) {
  const text = String(xml || '')
  let totalBytes = 0
  let objectCount = 0
  const sizeRe = /<Contents>[\s\S]*?<Size>(\d+)<\/Size>[\s\S]*?<\/Contents>/g
  let match
  while ((match = sizeRe.exec(text)) !== null) {
    const bytes = Number(match[1])
    if (Number.isFinite(bytes) && bytes >= 0) {
      totalBytes += bytes
    }
    objectCount += 1
  }
  const truncMatch = /<IsTruncated>\s*(true|false)\s*<\/IsTruncated>/i.exec(text)
  const isTruncated = truncMatch ? truncMatch[1].toLowerCase() === 'true' : false
  const nextTokenMatch = /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(text)
  const nextContinuationToken = nextTokenMatch ? decodeXmlEntities(nextTokenMatch[1].trim()) : ''
  return { totalBytes, objectCount, isTruncated, nextContinuationToken }
}

export async function fetchR2StorageQuota({ env = null, fetchImpl = globalThis.fetch, timeoutMs = 5000, maxPages = 10 } = {}) {
  const accountId = readEnv('R2_ACCOUNT_ID', env)
  const accessKeyId = readEnv('R2_ACCESS_KEY_ID', env)
  const secretAccessKey = readEnv('R2_SECRET_ACCESS_KEY', env)
  const bucket = readEnv('R2_BUCKET', env) || 'pinset-game-assets'
  const secrets = [accessKeyId, secretAccessKey]

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return {
      ok: false,
      source: 'tracked',
      bucket,
      used_bytes: null,
      used_mb: null,
      object_count: null,
      truncated: false,
      error: 'R2 kimlik bilgileri tanımlı değil.'
    }
  }

  const host = `${accountId}.r2.cloudflarestorage.com`
  const canonicalUri = `/${encodeRfc3986(bucket)}`
  let totalBytes = 0
  let objectCount = 0
  let continuationToken = ''
  let truncated = false

  try {
    for (let page = 0; page < maxPages; page++) {
      const queryParams = {
        'list-type': '2',
        'max-keys': '1000',
        ...(continuationToken ? { 'continuation-token': continuationToken } : {})
      }
      const signed = signR2GetRequest({
        host,
        canonicalUri,
        queryParams,
        accessKeyId,
        secretAccessKey
      })
      const res = await fetchImpl(signed.url, {
        method: 'GET',
        headers: signed.headers,
        signal: AbortSignal.timeout(timeoutMs)
      })
      const bodyText = await res.text()
      if (!res.ok) {
        return {
          ok: false,
          source: 'tracked',
          bucket,
          used_bytes: null,
          used_mb: null,
          object_count: null,
          truncated: false,
          error: sanitizeFinanceSecrets(`R2 ListObjectsV2 HTTP ${res.status}`, secrets)
        }
      }
      const parsed = parseR2ListObjectsXml(bodyText)
      totalBytes += parsed.totalBytes
      objectCount += parsed.objectCount
      if (!parsed.isTruncated || !parsed.nextContinuationToken) {
        truncated = false
        break
      }
      continuationToken = parsed.nextContinuationToken
      truncated = page === maxPages - 1
    }

    const usedMb = round2(totalBytes / (1024 * 1024))
    return {
      ok: true,
      source: 'live',
      bucket,
      used_bytes: totalBytes,
      used_mb: usedMb,
      object_count: objectCount,
      truncated,
      error: null
    }
  } catch (err) {
    return {
      ok: false,
      source: 'tracked',
      bucket,
      used_bytes: null,
      used_mb: null,
      object_count: null,
      truncated: false,
      error: sanitizeFinanceSecrets(err?.message || 'R2 sorgu zaman aşımı', secrets)
    }
  }
}

export async function fetchNeonStorageBytes(sql) {
  try {
    const rows = await sql`SELECT pg_database_size(current_database())::bigint AS bytes`
    const bytes = toNumOrNull(rows?.[0]?.bytes)
    if (bytes === null || bytes < 0) return { ok: false, bytes: null, used_mb: null }
    return { ok: true, bytes, used_mb: round2(bytes / (1024 * 1024)) }
  } catch {
    return { ok: false, bytes: null, used_mb: null }
  }
}

export async function fetchOpenEvents30d(sql) {
  try {
    const rows = await sql`
      SELECT COALESCE(SUM(launches), 0)::int AS total
      FROM pinset_opens
      WHERE opened_on >= CURRENT_DATE - INTERVAL '30 days'
    `
    return Number(rows?.[0]?.total || 0) || 0
  } catch {
    return 0
  }
}

export async function fetchSocialDailyCounts(sql, now = new Date()) {
  const { date: todayTrt } = getTrtDateParts(now)
  const counts = {
    today_trt: todayTrt,
    instagram_today: 0,
    youtube_today: 0,
    youtube_units_est: 0
  }
  try {
    const rows = await sql`
      SELECT platform, status, scheduled_date, publish_results, edited
      FROM pinset_social_posts
      WHERE status = 'yayimlandi' OR publish_results <> '{}'::jsonb
      LIMIT 250
    `
    for (const row of rows || []) {
      const results = parseJsonObject(row?.publish_results)
      let countedIg = false
      let countedYt = false

      for (const [target, info] of Object.entries(results)) {
        if (!info || typeof info !== 'object') continue
        const st = String(info.status || '').toLowerCase()
        const isPub = st === 'published' || (!st && Boolean(info.ok))
        if (!isPub) continue
        const pubAt = info.published_at || row?.edited
        if (!pubAt) continue
        const parsedTime = Date.parse(String(pubAt))
        if (!Number.isFinite(parsedTime)) continue
        const pubDayTrt = getTrtDateParts(new Date(parsedTime)).date
        if (pubDayTrt !== todayTrt) continue

        if ((target === 'instagram_reels' || target === 'instagram_story') && !countedIg) {
          counts.instagram_today += 1
          countedIg = true
        }
        if (target === 'youtube_shorts' && !countedYt) {
          counts.youtube_today += 1
          countedYt = true
        }
      }

      if (!countedIg && !countedYt && row?.status === 'yayimlandi' && row?.edited) {
        const parsedTime = Date.parse(String(row.edited))
        if (Number.isFinite(parsedTime) && getTrtDateParts(new Date(parsedTime)).date === todayTrt) {
          if (row.platform === 'instagram_reels' || row.platform === 'instagram_story') {
            counts.instagram_today += 1
          } else if (row.platform === 'youtube_shorts') {
            counts.youtube_today += 1
          }
        }
      }
    }
    counts.youtube_units_est = counts.youtube_today * 1600
    return counts
  } catch {
    return counts
  }
}

async function resolveMetaAdsToken(sql, envOverride, deps = {}) {
  if (typeof deps.metaAccessToken === 'string' && deps.metaAccessToken.trim()) {
    return deps.metaAccessToken.trim()
  }
  const candidates = [
    'pinset_meta_admin_api_key',
    'PINSET_META_ADMIN_API_KEY',
    'META_ADS_ACCESS_TOKEN',
    'META_SYSTEM_USER_TOKEN'
  ]
  for (const key of candidates) {
    const val = readEnv(key, envOverride)
    if (val) return val
  }
  try {
    const conns = await loadDecryptedConnections(sql, deps)
    const igTok = String(conns?.instagram?.access_token || '').trim()
    if (igTok) return igTok
  } catch {
    // Bağlantı tablosu yoksa veya çözülemezse devam et.
  }
  return readEnv('META_ACCESS_TOKEN', envOverride)
}

export async function fetchLiveMetaAdsSummary({ sql, env = null, fetchImpl = globalThis.fetch, timeoutMs = 5000, deps = {} } = {}) {
  const resolved = resolveAdAccountConfig(
    deps.metaAdAccountId ?? readEnv('META_AD_ACCOUNT_ID', env),
    deps.metaAdminApiId ?? (readEnv('pinset_meta_admin_api_id', env) || readEnv('PINSET_META_ADMIN_API_ID', env))
  )
  const accountId = resolved.accountId || DEFAULT_AD_ACCOUNT_ID
  const token = await resolveMetaAdsToken(sql, env, deps)
  if (!token) {
    return {
      connected: false,
      account_id: accountId,
      account_status: null,
      currency: 'USD',
      amount_spent_usd: null,
      account_balance_usd: null,
      spend_cap_usd: null,
      error: null
    }
  }

  const graphBase = String(deps.metaGraphBase || `https://graph.facebook.com/${META_ADS_API_VERSION}`).replace(/\/+$/, '')
  const url = `${graphBase}/${encodeURIComponent(accountId)}?fields=id,name,account_status,currency,amount_spent,balance,spend_cap`

  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(timeoutMs)
    })
    const json = await res.json().catch(() => null)
    if (!res.ok || json?.error) {
      const msg = sanitizeFinanceSecrets(json?.error?.message || `HTTP ${res.status}`, [token])
      return {
        connected: false,
        account_id: accountId,
        account_status: null,
        currency: 'USD',
        amount_spent_usd: null,
        account_balance_usd: null,
        spend_cap_usd: null,
        error: msg
      }
    }
    const centsToUnits = v => {
      const n = toNumOrNull(v)
      return n === null ? null : round2(n / 100)
    }
    return {
      connected: true,
      account_id: json?.id ? String(json.id) : accountId,
      account_status: toNumOrNull(json?.account_status),
      currency: json?.currency ? String(json.currency) : 'USD',
      amount_spent_usd: centsToUnits(json?.amount_spent),
      account_balance_usd: centsToUnits(json?.balance),
      spend_cap_usd: centsToUnits(json?.spend_cap),
      error: null
    }
  } catch (err) {
    return {
      connected: false,
      account_id: accountId,
      account_status: null,
      currency: 'USD',
      amount_spent_usd: null,
      account_balance_usd: null,
      spend_cap_usd: null,
      error: sanitizeFinanceSecrets(err?.message || 'Meta Ads zaman aşımı', [token])
    }
  }
}

export async function fetchLiveGoogleAdsSummary({ sql, env = null, fetchImpl = globalThis.fetch, timeoutMs = 6000, deps = {} } = {}) {
  const loader = deps.fetchGoogleAdsOverviewFn || fetchGoogleAdsOverview
  try {
    const res = await Promise.race([
      loader({ sql, env, fetchImpl }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Google Ads sorgu zaman aşımı')), timeoutMs))
    ])
    const s = res?.summary || null
    const budgetTotal = toNumOrNull(s?.total_budget_total) || toNumOrNull(s?.daily_budget_total) || 500
    const spendTotal = toNumOrNull(s?.total_spend) ?? 0
    const remainingBudget = s?.total_budget_total > 0
      ? (toNumOrNull(s?.remaining_total_budget) ?? round2(Math.max(0, budgetTotal - spendTotal)))
      : (toNumOrNull(s?.remaining_daily_budget) ?? round2(Math.max(0, budgetTotal - spendTotal)))
    return {
      ok: Boolean(res?.ok && res?.configured && !res?.error),
      configured: Boolean(res?.configured),
      customer_id: res?.customer_id || readEnv('GOOGLE_ADS_CUSTOMER_ID', env).replace(/[\s-]+/g, '') || '6306333245',
      currency: s?.currency || 'TRY',
      total_spend_try: round2(spendTotal),
      total_budget_try: round2(budgetTotal),
      remaining_budget_try: round2(remainingBudget),
      error_code: res?.error_code || null,
      error: res?.error ? sanitizeFinanceSecrets(res.error) : null
    }
  } catch (err) {
    return {
      ok: false,
      configured: Boolean(readEnv('GOOGLE_ADS_CUSTOMER_ID', env)),
      customer_id: readEnv('GOOGLE_ADS_CUSTOMER_ID', env).replace(/[\s-]+/g, '') || '6306333245',
      currency: 'TRY',
      total_spend_try: 0,
      total_budget_try: 500,
      remaining_budget_try: 500,
      error_code: 'TIMEOUT',
      error: sanitizeFinanceSecrets(err?.message || 'Google Ads zaman aşımı')
    }
  }
}

export async function ensureFinanceTables(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS pinset_finance_subscriptions (
      id text PRIMARY KEY CHECK (char_length(id) >= 1 AND char_length(id) <= 80),
      name text NOT NULL CHECK (char_length(name) >= 1 AND char_length(name) <= 120),
      provider text NOT NULL DEFAULT '' CHECK (char_length(provider) <= 80),
      category text NOT NULL CHECK (category IN ('altyapi','veritabani','ai','reklam','sosyal','yazilim','diger')),
      plan_name text NOT NULL DEFAULT '' CHECK (char_length(plan_name) <= 80),
      billing_cycle text NOT NULL DEFAULT 'free' CHECK (billing_cycle IN ('free','monthly','yearly','payg','prepaid')),
      amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
      currency text NOT NULL DEFAULT 'TRY' CHECK (currency IN ('TRY','USD')),
      status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','free','paused','needs_attention')),
      renewal_date text CHECK (renewal_date IS NULL OR renewal_date ~ '^\d{4}-\d{2}-\d{2}$'),
      console_url text NOT NULL DEFAULT '' CHECK (char_length(console_url) <= 500),
      quota_label text NOT NULL DEFAULT '' CHECK (char_length(quota_label) <= 120),
      quota_used numeric(14,2),
      quota_limit numeric(14,2),
      quota_unit text NOT NULL DEFAULT '' CHECK (char_length(quota_unit) <= 40),
      notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 800),
      updated_at timestamptz NOT NULL DEFAULT now(),
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS pinset_finance_ledger (
      id text PRIMARY KEY CHECK (char_length(id) >= 1 AND char_length(id) <= 80),
      entry_type text NOT NULL CHECK (entry_type IN ('expense','income')),
      category text NOT NULL CHECK (category IN ('reklam','abonelik','api_ai','tesis_egitim','sponsorluk','icerik_geliri','diger')),
      title text NOT NULL CHECK (char_length(title) >= 1 AND char_length(title) <= 160),
      platform text NOT NULL DEFAULT '' CHECK (char_length(platform) <= 80),
      amount numeric(12,2) NOT NULL CHECK (amount >= 0),
      currency text NOT NULL DEFAULT 'TRY' CHECK (currency IN ('TRY','USD')),
      entry_date text NOT NULL CHECK (entry_date ~ '^\d{4}-\d{2}-\d{2}$'),
      notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 800),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `
  await sql`
    CREATE INDEX IF NOT EXISTS pinset_finance_ledger_date_idx
      ON pinset_finance_ledger (entry_date DESC, created_at DESC)
  `
  await sql`
    CREATE TABLE IF NOT EXISTS pinset_finance_settings (
      key text PRIMARY KEY CHECK (char_length(key) >= 1 AND char_length(key) <= 80),
      value_json jsonb NOT NULL DEFAULT '{}'::jsonb,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `
}

export async function seedDefaultFinanceData(sql) {
  const seedRows = await sql`
    SELECT value_json FROM pinset_finance_settings WHERE key = 'seeded_defaults_v1' LIMIT 1
  `
  const subCountRows = await sql`
    SELECT COUNT(*)::int AS cnt FROM pinset_finance_subscriptions
  `
  const alreadySeeded = Boolean(parseJsonObject(seedRows?.[0]?.value_json)?.seeded)
  const subCount = Number(subCountRows?.[0]?.cnt || 0)

  if (!alreadySeeded || subCount === 0) {
    for (const sub of DEFAULT_SUBSCRIPTIONS) {
      await sql`
        INSERT INTO pinset_finance_subscriptions (
          id, name, provider, category, plan_name, billing_cycle,
          amount, currency, status, renewal_date, console_url,
          quota_label, quota_used, quota_limit, quota_unit, notes
        ) VALUES (
          ${sub.id}, ${sub.name}, ${sub.provider}, ${sub.category}, ${sub.plan_name}, ${sub.billing_cycle},
          ${sub.amount}, ${sub.currency}, ${sub.status}, ${sub.renewal_date}, ${sub.console_url},
          ${sub.quota_label}, ${sub.quota_used}, ${sub.quota_limit}, ${sub.quota_unit}, ${sub.notes}
        )
        ON CONFLICT (id) DO NOTHING
      `
    }
    const markerJson = JSON.stringify({ seeded: true, version: 1, seeded_at: new Date().toISOString() })
    await sql`
      INSERT INTO pinset_finance_settings (key, value_json, updated_at)
      VALUES ('seeded_defaults_v1', ${markerJson}::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = now()
    `
  }

  const defaultConfigJson = JSON.stringify({
    usd_try_rate: DEFAULT_USD_TRY_RATE,
    manual_meters: { ...DEFAULT_MANUAL_METERS }
  })
  await sql`
    INSERT INTO pinset_finance_settings (key, value_json, updated_at)
    VALUES ('finance_config', ${defaultConfigJson}::jsonb, now())
    ON CONFLICT (key) DO NOTHING
  `
}

function normalizeSubscriptionRow(row) {
  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    provider: String(row.provider || ''),
    category: String(row.category || 'diger'),
    plan_name: String(row.plan_name || ''),
    billing_cycle: String(row.billing_cycle || 'free'),
    amount: round2(Number(row.amount || 0)),
    currency: row.currency === 'USD' ? 'USD' : 'TRY',
    status: String(row.status || 'active'),
    renewal_date: row.renewal_date ? String(row.renewal_date) : null,
    console_url: String(row.console_url || ''),
    quota_label: String(row.quota_label || ''),
    quota_used: toNumOrNull(row.quota_used),
    quota_limit: toNumOrNull(row.quota_limit),
    quota_unit: String(row.quota_unit || ''),
    notes: String(row.notes || ''),
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : null
  }
}

function normalizeLedgerRow(row) {
  return {
    id: String(row.id || ''),
    entry_type: row.entry_type === 'income' ? 'income' : 'expense',
    category: String(row.category || 'diger'),
    title: String(row.title || ''),
    platform: String(row.platform || ''),
    amount: round2(Number(row.amount || 0)),
    currency: row.currency === 'USD' ? 'USD' : 'TRY',
    entry_date: String(row.entry_date || ''),
    notes: String(row.notes || ''),
    created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null
  }
}

function normalizeSettings(rawConfig) {
  const cfg = parseJsonObject(rawConfig)
  const rateNum = Number(cfg.usd_try_rate)
  const usd_try_rate = Number.isFinite(rateNum) && rateNum >= 1 && rateNum <= 1000
    ? round2(rateNum)
    : DEFAULT_USD_TRY_RATE

  const rawMeters = parseJsonObject(cfg.manual_meters)
  const manual_meters = { ...DEFAULT_MANUAL_METERS }
  for (const key of EDITABLE_METER_KEYS) {
    if (Object.prototype.hasOwnProperty.call(rawMeters, key)) {
      const n = Number(rawMeters[key])
      if (Number.isFinite(n) && n >= 0) {
        manual_meters[key] = round2(n)
      }
    }
  }
  return { usd_try_rate, manual_meters }
}

function convertToTry(amount, currency, rate) {
  const val = Number(amount || 0)
  if (!Number.isFinite(val)) return 0
  return currency === 'USD' ? val * rate : val
}

function monthLabelTr(ym) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''))
  if (!m) return String(ym || '')
  const idx = Number(m[2]) - 1
  return `${TR_MONTHS[idx] || m[2]} ${m[1]}`
}

function buildTrailingMonths(anchorMonth, count = 6) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(anchorMonth || ''))
  const nowParts = getTrtDateParts()
  const baseYear = m ? Number(m[1]) : nowParts.year
  const baseMonthIdx = m ? Number(m[2]) - 1 : nowParts.monthIndex
  const out = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(baseYear, baseMonthIdx - i, 1))
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    out.push(ym)
  }
  return out
}

export function buildQuotasAndAlerts({
  r2,
  neon,
  opens30d,
  socialDaily,
  liveAds,
  settings,
  subscriptions,
  env = null
}) {
  const meters = settings.manual_meters
  const quotas = []

  // 1. Cloudflare R2 (LIVE)
  {
    const limitMb = 10240
    const usedMb = r2.ok ? r2.used_mb : null
    const pct = usedMb !== null ? round2((usedMb / limitMb) * 100) : null
    const level = computeQuotaLevel(pct)
    quotas.push({
      id: 'cloudflare_r2',
      name: 'Cloudflare R2 Depolama',
      provider: 'Cloudflare R2',
      category: 'altyapi',
      source: r2.ok ? 'live' : 'tracked',
      used: usedMb,
      limit: limitMb,
      remaining: usedMb !== null ? round2(Math.max(0, limitMb - usedMb)) : null,
      unit: 'MB',
      pct,
      level,
      status: 'free',
      detail: r2.ok
        ? `${r2.object_count} dosya · ${usedMb} / 10.240 MB (10 GB ücretsiz) · $0 egress${r2.truncated ? ' (ilk 10K nesne)' : ''}`
        : `Canlı R2 ölçümü alınamadı (${r2.error || 'env eksik'}) · 10 GB ücretsiz, $0 egress`,
      console_url: 'https://dash.cloudflare.com/?to=/:account/r2/default/buckets/pinset-game-assets',
      editable_key: null,
      meta: {
        bucket: r2.bucket,
        used_bytes: r2.used_bytes,
        object_count: r2.object_count,
        egress_cost: '$0',
        truncated: r2.truncated
      }
    })
  }

  // 2. Neon Postgres (LIVE)
  {
    const limitMb = 512
    const usedMb = neon.ok ? neon.used_mb : null
    const pct = usedMb !== null ? round2((usedMb / limitMb) * 100) : null
    const level = computeQuotaLevel(pct)
    quotas.push({
      id: 'neon_storage',
      name: 'Neon Postgres Depolama',
      provider: 'Neon',
      category: 'veritabani',
      source: neon.ok ? 'live' : 'tracked',
      used: usedMb,
      limit: limitMb,
      remaining: usedMb !== null ? round2(Math.max(0, limitMb - usedMb)) : null,
      unit: 'MB',
      pct,
      level,
      status: 'free',
      detail: neon.ok
        ? `Canlı DB boyutu: ${usedMb} / 512 MB (0,5 GB Free Tier)`
        : 'pg_database_size okunamadı · 512 MB Free Tier',
      console_url: 'https://console.neon.tech/app/projects/green-forest-23816632',
      editable_key: null,
      meta: { used_bytes: neon.bytes, project_id: 'green-forest-23816632' }
    })
  }

  // 3. Netlify Free Tier (300 credits/mo)
  {
    const used = round2(meters.netlify_credits_used ?? 0)
    const limit = 300
    const pct = round2((used / limit) * 100)
    quotas.push({
      id: 'netlify_credits',
      name: 'Netlify Free Kredisi',
      provider: 'Netlify',
      category: 'altyapi',
      source: 'tracked',
      used,
      limit,
      remaining: round2(Math.max(0, limit - used)),
      unit: 'kredi/ay',
      pct,
      level: computeQuotaLevel(pct),
      status: 'free',
      detail: `Son 30g açılış: ${opens30d} · Ağır oyun/video varlıkları R2 CDN üzerinden aktarılır`,
      console_url: 'https://app.netlify.com/projects/pinset/usage',
      editable_key: 'netlify_credits_used',
      meta: { opens_30d: opens30d, r2_offloaded: true }
    })
  }

  // 4. Firebase Spark (50K reads/day, 1024 MB storage)
  {
    const used = round2(meters.firebase_reads_daily ?? 0)
    const limit = 50000
    const pct = round2((used / limit) * 100)
    const storageMb = round2(meters.firebase_storage_mb ?? 0)
    quotas.push({
      id: 'firebase_firestore',
      name: 'Firebase Spark (Firestore)',
      provider: 'Firebase',
      category: 'veritabani',
      source: 'tracked',
      used,
      limit,
      remaining: round2(Math.max(0, limit - used)),
      unit: 'okuma/gün',
      pct,
      level: computeQuotaLevel(pct),
      status: 'free',
      detail: `Günlük okuma kotası (50K/gün) · Depolama: ${storageMb} / 1.024 MB`,
      console_url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/usage',
      editable_key: 'firebase_reads_daily',
      meta: { storage_mb: storageMb, storage_limit_mb: 1024, project_id: 'pinset-mushroom-empire' }
    })
  }

  // 5. GCP Gemini Free Credits (pinset-mushroom-empire)
  {
    const used = round2(meters.gcp_free_credits_used_try ?? 0)
    const limit = 2027.1
    const pct = round2((used / limit) * 100)
    const keyConfigured = Boolean(readEnv('GEMINI_API_KEY_FREE_CREDITS', env))
    quotas.push({
      id: 'gcp_gemini_free',
      name: 'GCP Gemini Free Credits',
      provider: 'Google Cloud',
      category: 'ai',
      source: 'tracked',
      used,
      limit,
      remaining: round2(Math.max(0, limit - used)),
      unit: 'TRY',
      pct,
      level: computeQuotaLevel(pct),
      status: 'active',
      detail: `01EAE5-0A08CB-6EE077 (Aktif) · ₺2.027,10 Developer Program kredisi (19 Ara 2027'ye dek) · Anahtar: ${keyConfigured ? 'Hazır' : 'Eksik'}`,
      console_url: 'https://console.cloud.google.com/billing/01EAE5-0A08CB-6EE077',
      editable_key: 'gcp_free_credits_used_try',
      meta: {
        project_id: 'pinset-mushroom-empire',
        billing_account_id: '01EAE5-0A08CB-6EE077',
        key_configured: keyConfigured,
        valid_until: '2027-12-19'
      }
    })
  }

  // 6. GCP Gemini Paid (pinset-gemini-paid)
  {
    const used = round2(meters.gcp_paid_spend_try ?? 85.08)
    const limit = round2(Math.max(1, meters.gcp_paid_budget_try ?? 500))
    const pct = round2((used / limit) * 100)
    const keyConfigured = Boolean(readEnv('GEMINI_API_KEY_PAID', env))
    quotas.push({
      id: 'gcp_gemini_paid',
      name: 'GCP Gemini Paid (Tier 1)',
      provider: 'Google Cloud',
      category: 'ai',
      source: 'tracked',
      used,
      limit,
      remaining: round2(Math.max(0, limit - used)),
      unit: 'TRY',
      pct,
      level: computeQuotaLevel(pct),
      status: 'active',
      detail: `016152-AE0DD3-E15C61 (Aktif · AI Studio Tier 1) · Anahtar: ${keyConfigured ? 'Hazır' : 'Eksik'}`,
      console_url: 'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61',
      editable_key: 'gcp_paid_spend_try',
      meta: {
        project_id: 'pinset-gemini-paid',
        billing_account_id: '016152-AE0DD3-E15C61',
        key_configured: keyConfigured,
        tier: 'Tier 1'
      }
    })
  }

  // 7. Meta Ads Balance & Spend (LIVE)
  {
    const meta = liveAds.meta
    const spent = meta.amount_spent_usd
    const bal = meta.account_balance_usd
    const lowBalance = meta.connected && bal !== null && bal < 2
    const pool = (spent !== null && bal !== null && (spent + bal) > 0) ? round2(spent + bal) : (meta.spend_cap_usd || null)
    const pct = (spent !== null && pool && pool > 0) ? round2((spent / pool) * 100) : null
    const level = lowBalance ? 'warn' : computeQuotaLevel(pct)
    quotas.push({
      id: 'meta_ads_balance',
      name: 'Meta Ads Bakiye & Harcama',
      provider: 'Meta Ads',
      category: 'reklam',
      source: meta.connected ? 'live' : 'tracked',
      used: spent,
      limit: pool,
      remaining: bal,
      unit: meta.currency || 'USD',
      pct,
      level,
      status: lowBalance ? 'needs_attention' : (meta.connected && meta.account_status === 1 ? 'active' : 'paused'),
      detail: meta.connected
        ? `Toplam harcama: $${spent ?? 0} · Kalan bakiye: $${bal ?? 0}${lowBalance ? ' (Bakiye $2 altında — kampanya açmadan kontrol edin)' : ''}`
        : `Canlı Meta Ads verisi yok${meta.error ? ` (${meta.error})` : ''}`,
      console_url: `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${String(meta.account_id || DEFAULT_AD_ACCOUNT_ID).replace(/^act_/, '')}`,
      editable_key: null,
      meta: {
        account_id: meta.account_id,
        account_status: meta.account_status,
        low_balance: lowBalance
      }
    })
  }

  // 8. Google Ads Campaign Budget (LIVE)
  {
    const gads = liveAds.google
    const spent = gads.total_spend_try
    const limit = gads.total_budget_try || 500
    const pct = limit > 0 ? round2((spent / limit) * 100) : 0
    const isNotEnabled = gads.error_code === 'CUSTOMER_NOT_ENABLED'
    const level = isNotEnabled
      ? 'warn'
      : computeQuotaLevel(pct, { warnAt: 80, criticalAt: 95 })
    quotas.push({
      id: 'google_ads_budget',
      name: 'Google Ads Kampanya Bütçesi',
      provider: 'Google Ads',
      category: 'reklam',
      source: gads.ok ? 'live' : 'tracked',
      used: spent,
      limit,
      remaining: round2(Math.max(0, limit - spent)),
      unit: gads.currency || 'TRY',
      pct,
      level,
      status: isNotEnabled ? 'needs_attention' : 'active',
      detail: gads.ok
        ? `Harcanan: ₺${spent} / ₺${limit} · Kalan: ₺${gads.remaining_budget_try}`
        : isNotEnabled
          ? 'Hesap etkinleştirme / ön ödeme bakiyesi (CUSTOMER_NOT_ENABLED) bekleniyor · Hedef bütçe: ₺500'
          : `Google Ads özeti alınamadı${gads.error ? ` (${gads.error})` : ''}`,
      console_url: 'https://ads.google.com/aw/overview',
      editable_key: null,
      meta: {
        customer_id: gads.customer_id,
        error_code: gads.error_code
      }
    })
  }

  // 9. YouTube Data API (10,000 units/day — CALCULATED)
  {
    const usedUnits = socialDaily.youtube_units_est
    const limitUnits = 10000
    const pct = round2((usedUnits / limitUnits) * 100)
    quotas.push({
      id: 'youtube_api_quota',
      name: 'YouTube Data API Kotası',
      provider: 'YouTube',
      category: 'sosyal',
      source: 'calculated',
      used: usedUnits,
      limit: limitUnits,
      remaining: Math.max(0, limitUnits - usedUnits),
      unit: 'birim/gün',
      pct,
      level: computeQuotaLevel(pct),
      status: 'free',
      detail: `Bugün (TRT ${socialDaily.today_trt}): ${socialDaily.youtube_today} YT yayını (~${usedUnits} / 10.000 birim)`,
      console_url: 'https://studio.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',
      editable_key: null,
      meta: { youtube_today: socialDaily.youtube_today, today_trt: socialDaily.today_trt }
    })
  }

  // 10. Instagram Anti-Ban Daily Cap (1/day — CALCULATED)
  {
    const used = socialDaily.instagram_today
    const limit = 1
    const pct = round2((used / limit) * 100)
    const level = used > 1 ? 'critical' : used >= 1 ? 'warn' : 'ok'
    quotas.push({
      id: 'instagram_antiban',
      name: 'Instagram AI Ban Kalkanı',
      provider: 'Instagram',
      category: 'sosyal',
      source: 'calculated',
      used,
      limit,
      remaining: Math.max(0, limit - used),
      unit: 'gönderi/gün',
      pct,
      level,
      status: used > 1 ? 'needs_attention' : 'active',
      detail: used >= 1
        ? `Bugün (TRT ${socialDaily.today_trt}) ${used}/1 yayın yapıldı — Temmuz 2026 Ban Kalkanı gereği ek otomatik yayın yarına ertelenmeli`
        : `Bugün (TRT ${socialDaily.today_trt}) 0/1 yayın · Günlük kota müsait`,
      console_url: 'https://www.instagram.com/pinset.mantar/',
      editable_key: null,
      meta: { instagram_today: used, today_trt: socialDaily.today_trt }
    })
  }

  // 11. Google Ads API Explorer (2,880 req/day)
  {
    const used = round2(meters.google_ads_api_requests_today ?? 0)
    const limit = 2880
    const pct = round2((used / limit) * 100)
    quotas.push({
      id: 'google_ads_api_quota',
      name: 'Google Ads API Explorer',
      provider: 'Google Cloud',
      category: 'reklam',
      source: 'tracked',
      used,
      limit,
      remaining: round2(Math.max(0, limit - used)),
      unit: 'istek/gün',
      pct,
      level: computeQuotaLevel(pct),
      status: 'active',
      detail: `Explorer erişimi aktif (${used} / 2.880 canlı istek/gün)`,
      console_url: 'https://console.cloud.google.com/google/ads-apis/overview?project=pinset-mushroom-empire',
      editable_key: 'google_ads_api_requests_today',
      meta: { project_id: 'pinset-mushroom-empire', tier: 'Explorer' }
    })
  }

  // 12. GA4 Retention (14 months)
  {
    quotas.push({
      id: 'ga4_retention',
      name: 'GA4 Veri Saklama',
      provider: 'Google Analytics',
      category: 'reklam',
      source: 'tracked',
      used: 14,
      limit: 14,
      remaining: 0,
      unit: 'ay',
      pct: null,
      level: 'ok',
      status: 'free',
      detail: 'GA4 #571045154 · 14 ay veri saklama ve 5 dönüşüm Key Event aktif',
      console_url: 'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome',
      editable_key: null,
      meta: { property_id: '571045154', retention_months: 14 }
    })
  }

  // Build alerts automatically from quotas & subscriptions
  const alerts = []
  const seenAlertIds = new Set()

  for (const q of quotas) {
    if (q.level === 'warn' || q.level === 'critical') {
      seenAlertIds.add(q.id)
      alerts.push({
        id: q.id,
        severity: q.level === 'critical' ? 'error' : 'warning',
        level: q.level,
        source: q.source,
        title: q.name,
        detail: q.detail,
        pct: q.pct,
        console_url: q.console_url
      })
    }
  }

  for (const sub of subscriptions || []) {
    if (sub.status === 'needs_attention' && !seenAlertIds.has(`sub_${sub.id}`)) {
      seenAlertIds.add(`sub_${sub.id}`)
      alerts.push({
        id: `sub_${sub.id}`,
        severity: 'warning',
        level: 'warn',
        source: 'tracked',
        title: `${sub.name} · Dikkat Gerekiyor`,
        detail: sub.notes || `${sub.plan_name} abonelik/faturalandırma durumunu kontrol edin.`,
        pct: null,
        console_url: sub.console_url || ''
      })
    }
  }

  return { quotas, alerts }
}

export function computeFinancialSummary({
  subscriptions = [],
  entries = [],
  liveAds = { meta: {}, google: {} },
  settings = { usd_try_rate: DEFAULT_USD_TRY_RATE, manual_meters: DEFAULT_MANUAL_METERS },
  selectedMonth = null,
  alertsCount = 0,
  now = new Date()
}) {
  const rate = settings.usd_try_rate || DEFAULT_USD_TRY_RATE
  const currentMonth = getTrtDateParts(now).month
  const activeMonth = selectedMonth && MONTH_RE.test(selectedMonth) ? selectedMonth : currentMonth

  // Recurring subscriptions monthly fixed cost (only status === 'active')
  let monthlyFixedTry = 0
  let activeSubscriptionsCount = 0
  for (const sub of subscriptions) {
    if (sub.status === 'active') activeSubscriptionsCount += 1
    if (sub.status !== 'active') continue
    const baseTry = convertToTry(sub.amount, sub.currency, rate)
    if (sub.billing_cycle === 'monthly') {
      monthlyFixedTry += baseTry
    } else if (sub.billing_cycle === 'yearly') {
      monthlyFixedTry += baseTry / 12
    }
  }
  monthlyFixedTry = round2(monthlyFixedTry)

  // Live ad spend (Meta USD + Google Ads TRY)
  const metaSpendUsd = liveAds?.meta?.connected && Number.isFinite(Number(liveAds.meta.amount_spent_usd))
    ? Number(liveAds.meta.amount_spent_usd)
    : 0
  const googleSpendTry = liveAds?.google?.ok && Number.isFinite(Number(liveAds.google.total_spend_try))
    ? Number(liveAds.google.total_spend_try)
    : 0
  const adSpendTry = round2(metaSpendUsd * rate + googleSpendTry)

  // Manual ledger totals (all-time & selected month)
  let ledgerExpenseTry = 0
  let ledgerIncomeTry = 0
  let monthLedgerExpenseTry = 0
  let monthLedgerIncomeTry = 0

  const monthBuckets = new Map()
  const trailingMonths = buildTrailingMonths(activeMonth, 6)
  for (const ym of trailingMonths) {
    monthBuckets.set(ym, { month: ym, label: monthLabelTr(ym), expense_try: 0, income_try: 0 })
  }

  const categoryMap = new Map()
  const addCategory = (category, entry_type, amountTry) => {
    if (amountTry <= 0) return
    const key = `${entry_type}:${category}`
    if (!categoryMap.has(key)) {
      categoryMap.set(key, {
        category,
        label: CATEGORY_LABELS[category] || category,
        entry_type,
        amount_try: 0
      })
    }
    categoryMap.get(key).amount_try += amountTry
  }

  for (const entry of entries) {
    const amtTry = convertToTry(entry.amount, entry.currency, rate)
    const entryMonth = String(entry.entry_date || '').slice(0, 7)
    if (entry.entry_type === 'income') {
      ledgerIncomeTry += amtTry
      if (entryMonth === activeMonth) monthLedgerIncomeTry += amtTry
      if (monthBuckets.has(entryMonth)) monthBuckets.get(entryMonth).income_try += amtTry
      addCategory(entry.category, 'income', amtTry)
    } else {
      ledgerExpenseTry += amtTry
      if (entryMonth === activeMonth) monthLedgerExpenseTry += amtTry
      if (monthBuckets.has(entryMonth)) monthBuckets.get(entryMonth).expense_try += amtTry
      addCategory(entry.category, 'expense', amtTry)
    }
  }

  ledgerExpenseTry = round2(ledgerExpenseTry)
  ledgerIncomeTry = round2(ledgerIncomeTry)
  monthLedgerExpenseTry = round2(monthLedgerExpenseTry)
  monthLedgerIncomeTry = round2(monthLedgerIncomeTry)

  // Include live ad spend & active fixed subscriptions in current month series + category breakdown
  if (adSpendTry > 0) {
    addCategory('reklam', 'expense', adSpendTry)
    if (monthBuckets.has(currentMonth)) {
      monthBuckets.get(currentMonth).expense_try += adSpendTry
    }
  }
  if (monthlyFixedTry > 0) {
    addCategory('abonelik', 'expense', monthlyFixedTry)
    if (monthBuckets.has(currentMonth)) {
      monthBuckets.get(currentMonth).expense_try += monthlyFixedTry
    }
  }

  const totalExpenseTry = round2(ledgerExpenseTry + adSpendTry + monthlyFixedTry)
  const totalIncomeTry = round2(ledgerIncomeTry)
  const netCashflowTry = round2(totalIncomeTry - totalExpenseTry)

  const toUsd = v => round2(v / rate)

  const totals_try = {
    total_expense: totalExpenseTry,
    total_income: totalIncomeTry,
    net_cashflow: netCashflowTry,
    monthly_fixed: monthlyFixedTry,
    ad_spend: adSpendTry,
    ledger_expense: ledgerExpenseTry,
    ledger_income: ledgerIncomeTry,
    month_ledger_expense: monthLedgerExpenseTry,
    month_ledger_income: monthLedgerIncomeTry
  }

  const totals_usd = {
    total_expense: toUsd(totalExpenseTry),
    total_income: toUsd(totalIncomeTry),
    net_cashflow: toUsd(netCashflowTry),
    monthly_fixed: toUsd(monthlyFixedTry),
    ad_spend: toUsd(adSpendTry),
    ledger_expense: toUsd(ledgerExpenseTry),
    ledger_income: toUsd(ledgerIncomeTry),
    month_ledger_expense: toUsd(monthLedgerExpenseTry),
    month_ledger_income: toUsd(monthLedgerIncomeTry)
  }

  const monthly_series = trailingMonths.map(ym => {
    const b = monthBuckets.get(ym)
    const expTry = round2(b.expense_try)
    const incTry = round2(b.income_try)
    const netTry = round2(incTry - expTry)
    return {
      month: ym,
      label: b.label,
      expense_try: expTry,
      income_try: incTry,
      net_try: netTry,
      expense_usd: toUsd(expTry),
      income_usd: toUsd(incTry),
      net_usd: toUsd(netTry)
    }
  })

  const totalExpForShare = totalExpenseTry > 0 ? totalExpenseTry : 1
  const totalIncForShare = totalIncomeTry > 0 ? totalIncomeTry : 1
  const category_breakdown = Array.from(categoryMap.values())
    .map(c => {
      const amt = round2(c.amount_try)
      const denom = c.entry_type === 'income' ? totalIncForShare : totalExpForShare
      return {
        category: c.category,
        label: c.label,
        entry_type: c.entry_type,
        amount_try: amt,
        amount_usd: toUsd(amt),
        share_pct: round2((amt / denom) * 100)
      }
    })
    .sort((a, b) => b.amount_try - a.amount_try)

  return {
    summary: {
      usd_try_rate: rate,
      selected_month: activeMonth,
      totals_try,
      totals_usd,
      net_cashflow_try: netCashflowTry,
      monthly_fixed_try: monthlyFixedTry,
      ad_spend_try: adSpendTry,
      active_subscriptions_count: activeSubscriptionsCount,
      ledger_entries_count: entries.length,
      alerts_count: alertsCount
    },
    monthly_series,
    category_breakdown
  }
}

function validateEntryPayload(body, { requireId = false } = {}) {
  const id = body?.id !== undefined && body?.id !== null ? String(body.id).trim() : ''
  if (requireId && (!id || !ID_RE.test(id))) {
    return { error: 'Geçerli bir kayıt kimliği (id) gerekli.' }
  }
  const entry_type = String(body?.entry_type || '').trim().toLowerCase()
  if (!LEDGER_TYPES.includes(entry_type)) {
    return { error: 'entry_type yalnızca expense veya income olabilir.' }
  }
  const category = String(body?.category || '').trim().toLowerCase()
  if (!LEDGER_CATEGORIES.includes(category)) {
    return { error: `Geçersiz kategori. İzin verilenler: ${LEDGER_CATEGORIES.join(', ')}` }
  }
  const title = String(body?.title || '').trim()
  if (!title || title.length > 160) {
    return { error: 'Başlık 1–160 karakter arasında olmalıdır.' }
  }
  const platform = String(body?.platform || '').trim().slice(0, 80)
  const amount = Number(body?.amount)
  if (!Number.isFinite(amount) || amount < 0 || amount > 999_999_999) {
    return { error: 'Tutar 0 veya daha büyük geçerli bir sayı olmalıdır.' }
  }
  const currency = String(body?.currency || 'TRY').trim().toUpperCase()
  if (!CURRENCIES.includes(currency)) {
    return { error: 'Para birimi yalnızca TRY veya USD olabilir.' }
  }
  const entry_date = String(body?.entry_date || getTrtDateParts().date).trim()
  if (!DATE_RE.test(entry_date)) {
    return { error: 'entry_date YYYY-MM-DD biçiminde olmalıdır.' }
  }
  const notes = String(body?.notes || '').trim().slice(0, 800)

  return {
    data: {
      id: id || `fin_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`,
      entry_type,
      category,
      title,
      platform,
      amount: round2(amount),
      currency,
      entry_date,
      notes
    }
  }
}

function slugifyId(text) {
  const slug = String(text || '')
    .toLowerCase()
    .replaceAll('ğ', 'g').replaceAll('ü', 'u').replaceAll('ş', 's')
    .replaceAll('ı', 'i').replaceAll('ö', 'o').replaceAll('ç', 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || `sub-${randomBytes(4).toString('hex')}`
}

function validateSubscriptionPayload(body) {
  const name = String(body?.name || '').trim()
  if (!name || name.length > 120) {
    return { error: 'Abonelik adı 1–120 karakter arasında olmalıdır.' }
  }
  const rawId = body?.id !== undefined && body?.id !== null ? String(body.id).trim() : ''
  const id = rawId || slugifyId(name)
  if (!ID_RE.test(id)) {
    return { error: 'Abonelik kimliği (id) yalnızca harf, rakam, tire ve alt çizgi içerebilir.' }
  }
  const provider = String(body?.provider || '').trim().slice(0, 80)
  const category = String(body?.category || 'diger').trim().toLowerCase()
  if (!SUBSCRIPTION_CATEGORIES.includes(category)) {
    return { error: `Geçersiz abonelik kategorisi. İzin verilenler: ${SUBSCRIPTION_CATEGORIES.join(', ')}` }
  }
  const plan_name = String(body?.plan_name || '').trim().slice(0, 80)
  const billing_cycle = String(body?.billing_cycle || 'free').trim().toLowerCase()
  if (!BILLING_CYCLES.includes(billing_cycle)) {
    return { error: `Geçersiz fatura döngüsü. İzin verilenler: ${BILLING_CYCLES.join(', ')}` }
  }
  const amount = body?.amount === undefined || body?.amount === null || body?.amount === '' ? 0 : Number(body.amount)
  if (!Number.isFinite(amount) || amount < 0 || amount > 999_999_999) {
    return { error: 'Tutar 0 veya daha büyük geçerli bir sayı olmalıdır.' }
  }
  const currency = String(body?.currency || 'TRY').trim().toUpperCase()
  if (!CURRENCIES.includes(currency)) {
    return { error: 'Para birimi yalnızca TRY veya USD olabilir.' }
  }
  const status = String(body?.status || 'active').trim().toLowerCase()
  if (!SUBSCRIPTION_STATUSES.includes(status)) {
    return { error: `Geçersiz durum. İzin verilenler: ${SUBSCRIPTION_STATUSES.join(', ')}` }
  }
  const rawRenewal = body?.renewal_date === undefined || body?.renewal_date === null ? '' : String(body.renewal_date).trim()
  if (rawRenewal && !DATE_RE.test(rawRenewal)) {
    return { error: 'renewal_date YYYY-MM-DD biçiminde olmalıdır.' }
  }
  const rawUrl = body?.console_url === undefined || body?.console_url === null ? '' : String(body.console_url).trim()
  let console_url = ''
  if (rawUrl) {
    const validUrl = validateHttpsUrl(rawUrl, { maxLen: 500, allowEmpty: false })
    if (!validUrl) {
      return { error: 'console_url geçerli bir https:// adresi olmalıdır.' }
    }
    console_url = validUrl
  }
  const quota_label = String(body?.quota_label || '').trim().slice(0, 120)
  const quota_used = toNumOrNull(body?.quota_used)
  const quota_limit = toNumOrNull(body?.quota_limit)
  if (quota_used !== null && quota_used < 0) {
    return { error: 'quota_used negatif olamaz.' }
  }
  if (quota_limit !== null && quota_limit < 0) {
    return { error: 'quota_limit negatif olamaz.' }
  }
  const quota_unit = String(body?.quota_unit || '').trim().slice(0, 40)
  const notes = String(body?.notes || '').trim().slice(0, 800)

  return {
    data: {
      id,
      name,
      provider,
      category,
      plan_name,
      billing_cycle,
      amount: round2(amount),
      currency,
      status,
      renewal_date: rawRenewal || null,
      console_url,
      quota_label,
      quota_used: quota_used !== null ? round2(quota_used) : null,
      quota_limit: quota_limit !== null ? round2(quota_limit) : null,
      quota_unit,
      notes
    }
  }
}

async function handleGet(sql, auth, request, deps = {}) {
  await ensureFinanceTables(sql)
  await seedDefaultFinanceData(sql)

  const env = deps.env || null
  const fetchImpl = deps.fetchFn || globalThis.fetch
  const now = deps.now instanceof Date ? deps.now : new Date()

  let requestedMonth = ''
  try {
    const u = request?.url ? new URL(request.url) : null
    requestedMonth = String(u?.searchParams?.get('month') || '').trim()
  } catch {
    requestedMonth = ''
  }
  const selectedMonth = MONTH_RE.test(requestedMonth) ? requestedMonth : getTrtDateParts(now).month

  const [
    subRows,
    ledgerRows,
    settingsRows,
    r2Settled,
    neonSettled,
    opensSettled,
    socialDailySettled,
    metaAdsSettled,
    googleAdsSettled
  ] = await Promise.all([
    sql`SELECT * FROM pinset_finance_subscriptions ORDER BY category ASC, name ASC`,
    sql`SELECT * FROM pinset_finance_ledger ORDER BY entry_date DESC, created_at DESC LIMIT 500`,
    sql`SELECT value_json FROM pinset_finance_settings WHERE key = 'finance_config' LIMIT 1`,
    Promise.resolve()
      .then(() => (deps.fetchR2StorageQuotaFn || fetchR2StorageQuota)({ env, fetchImpl, timeoutMs: deps.r2TimeoutMs ?? 5000 }))
      .catch(err => ({ ok: false, source: 'tracked', bucket: 'pinset-game-assets', used_bytes: null, used_mb: null, object_count: null, truncated: false, error: sanitizeFinanceSecrets(err?.message) })),
    Promise.resolve()
      .then(() => (deps.fetchNeonStorageBytesFn || fetchNeonStorageBytes)(sql))
      .catch(() => ({ ok: false, bytes: null, used_mb: null })),
    Promise.resolve()
      .then(() => fetchOpenEvents30d(sql))
      .catch(() => 0),
    Promise.resolve()
      .then(() => fetchSocialDailyCounts(sql, now))
      .catch(() => ({ today_trt: getTrtDateParts(now).date, instagram_today: 0, youtube_today: 0, youtube_units_est: 0 })),
    Promise.resolve()
      .then(() => (deps.fetchLiveMetaAdsFn || fetchLiveMetaAdsSummary)({ sql, env, fetchImpl, timeoutMs: deps.adsTimeoutMs ?? 5000, deps }))
      .catch(err => ({ connected: false, account_id: DEFAULT_AD_ACCOUNT_ID, account_status: null, currency: 'USD', amount_spent_usd: null, account_balance_usd: null, spend_cap_usd: null, error: sanitizeFinanceSecrets(err?.message) })),
    Promise.resolve()
      .then(() => (deps.fetchLiveGoogleAdsFn || fetchLiveGoogleAdsSummary)({ sql, env, fetchImpl, timeoutMs: deps.adsTimeoutMs ?? 6000, deps }))
      .catch(err => ({ ok: false, configured: false, customer_id: '6306333245', currency: 'TRY', total_spend_try: 0, total_budget_try: 500, remaining_budget_try: 500, error_code: 'ERROR', error: sanitizeFinanceSecrets(err?.message) }))
  ])

  const subscriptions = (subRows || []).map(normalizeSubscriptionRow)
  const ledger = (ledgerRows || []).map(normalizeLedgerRow)
  const settings = normalizeSettings(settingsRows?.[0]?.value_json)
  const live_ads = { meta: metaAdsSettled, google: googleAdsSettled }

  const { quotas, alerts } = buildQuotasAndAlerts({
    r2: r2Settled,
    neon: neonSettled,
    opens30d: opensSettled,
    socialDaily: socialDailySettled,
    liveAds: live_ads,
    settings,
    subscriptions,
    env
  })

  const { summary, monthly_series, category_breakdown } = computeFinancialSummary({
    subscriptions,
    entries: ledger,
    liveAds: live_ads,
    settings,
    selectedMonth,
    alertsCount: alerts.length,
    now
  })

  const external_services = buildExternalServices()
  const external_service_groups = groupExternalServices(external_services)

  return response(200, {
    ok: true,
    owner: auth.owner === true,
    selected_month: selectedMonth,
    settings,
    summary,
    live_ads,
    quotas,
    alerts,
    subscriptions,
    ledger,
    monthly_series,
    category_breakdown,
    external_services,
    external_service_groups,
    fetched_at: now.toISOString()
  })
}

async function handlePost(sql, body) {
  await ensureFinanceTables(sql)
  await seedDefaultFinanceData(sql)

  const action = String(body?.action || '').trim()

  if (action === 'add_entry') {
    const validated = validateEntryPayload(body, { requireId: false })
    if (validated.error) return response(400, { error: validated.error })
    const d = validated.data
    const rows = await sql`
      INSERT INTO pinset_finance_ledger (
        id, entry_type, category, title, platform, amount, currency, entry_date, notes
      ) VALUES (
        ${d.id}, ${d.entry_type}, ${d.category}, ${d.title}, ${d.platform},
        ${d.amount}, ${d.currency}, ${d.entry_date}, ${d.notes}
      )
      RETURNING *
    `
    return response(200, { ok: true, entry: normalizeLedgerRow(rows?.[0] || d) })
  }

  if (action === 'update_entry') {
    const validated = validateEntryPayload(body, { requireId: true })
    if (validated.error) return response(400, { error: validated.error })
    const d = validated.data
    const rows = await sql`
      UPDATE pinset_finance_ledger
      SET
        entry_type = ${d.entry_type},
        category = ${d.category},
        title = ${d.title},
        platform = ${d.platform},
        amount = ${d.amount},
        currency = ${d.currency},
        entry_date = ${d.entry_date},
        notes = ${d.notes},
        updated_at = now()
      WHERE id = ${d.id}
      RETURNING *
    `
    if (!rows?.length) {
      return response(404, { error: 'Güncellenecek gelir/gider kaydı bulunamadı.' })
    }
    return response(200, { ok: true, entry: normalizeLedgerRow(rows[0]) })
  }

  if (action === 'delete_entry') {
    const id = String(body?.id || '').trim()
    if (!id || !ID_RE.test(id)) {
      return response(400, { error: 'Geçerli bir kayıt kimliği (id) gerekli.' })
    }
    const rows = await sql`
      DELETE FROM pinset_finance_ledger WHERE id = ${id} RETURNING id
    `
    if (!rows?.length) {
      return response(404, { error: 'Silinecek gelir/gider kaydı bulunamadı.' })
    }
    return response(200, { ok: true, id })
  }

  if (action === 'upsert_subscription') {
    const validated = validateSubscriptionPayload(body)
    if (validated.error) return response(400, { error: validated.error })
    const d = validated.data
    const rows = await sql`
      INSERT INTO pinset_finance_subscriptions (
        id, name, provider, category, plan_name, billing_cycle,
        amount, currency, status, renewal_date, console_url,
        quota_label, quota_used, quota_limit, quota_unit, notes
      ) VALUES (
        ${d.id}, ${d.name}, ${d.provider}, ${d.category}, ${d.plan_name}, ${d.billing_cycle},
        ${d.amount}, ${d.currency}, ${d.status}, ${d.renewal_date}, ${d.console_url},
        ${d.quota_label}, ${d.quota_used}, ${d.quota_limit}, ${d.quota_unit}, ${d.notes}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        provider = EXCLUDED.provider,
        category = EXCLUDED.category,
        plan_name = EXCLUDED.plan_name,
        billing_cycle = EXCLUDED.billing_cycle,
        amount = EXCLUDED.amount,
        currency = EXCLUDED.currency,
        status = EXCLUDED.status,
        renewal_date = EXCLUDED.renewal_date,
        console_url = EXCLUDED.console_url,
        quota_label = EXCLUDED.quota_label,
        quota_used = EXCLUDED.quota_used,
        quota_limit = EXCLUDED.quota_limit,
        quota_unit = EXCLUDED.quota_unit,
        notes = EXCLUDED.notes,
        updated_at = now()
      RETURNING *
    `
    return response(200, { ok: true, subscription: normalizeSubscriptionRow(rows?.[0] || d) })
  }

  if (action === 'delete_subscription') {
    const id = String(body?.id || '').trim()
    if (!id || !ID_RE.test(id)) {
      return response(400, { error: 'Geçerli bir abonelik kimliği (id) gerekli.' })
    }
    const rows = await sql`
      DELETE FROM pinset_finance_subscriptions WHERE id = ${id} RETURNING id
    `
    if (!rows?.length) {
      return response(404, { error: 'Silinecek abonelik bulunamadı.' })
    }
    return response(200, { ok: true, id })
  }

  if (action === 'update_settings') {
    const existingRows = await sql`
      SELECT value_json FROM pinset_finance_settings WHERE key = 'finance_config' LIMIT 1
    `
    const current = normalizeSettings(existingRows?.[0]?.value_json)
    let nextRate = current.usd_try_rate
    const nextMeters = { ...current.manual_meters }

    if (body?.usd_try_rate !== undefined && body?.usd_try_rate !== null && body?.usd_try_rate !== '') {
      const r = Number(body.usd_try_rate)
      if (!Number.isFinite(r) || r < 1 || r > 1000) {
        return response(400, { error: 'usd_try_rate 1 ile 1000 arasında geçerli bir sayı olmalıdır.' })
      }
      nextRate = round2(r)
    }

    if (body?.manual_meters !== undefined && body?.manual_meters !== null) {
      if (typeof body.manual_meters !== 'object' || Array.isArray(body.manual_meters)) {
        return response(400, { error: 'manual_meters geçerli bir nesne olmalıdır.' })
      }
      for (const [k, rawVal] of Object.entries(body.manual_meters)) {
        if (!EDITABLE_METER_KEYS.has(k)) {
          return response(400, { error: `Desteklenmeyen sayaç anahtarı: ${k}` })
        }
        const n = Number(rawVal)
        if (!Number.isFinite(n) || n < 0 || n > 100_000_000) {
          return response(400, { error: `${k} 0 veya daha büyük geçerli bir sayı olmalıdır.` })
        }
        nextMeters[k] = round2(n)
      }
    }

    const updated = { usd_try_rate: nextRate, manual_meters: nextMeters }
    const jsonStr = JSON.stringify(updated)
    await sql`
      INSERT INTO pinset_finance_settings (key, value_json, updated_at)
      VALUES ('finance_config', ${jsonStr}::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET value_json = EXCLUDED.value_json, updated_at = now()
    `
    return response(200, { ok: true, settings: updated })
  }

  return response(400, { error: 'Geçersiz finans işlemi.' })
}

export async function financeHandler(sql, user, method, body, _probe, request, deps = {}) {
  const auth = await authorizeEditor(sql, user)
  if (!auth) return response(403)

  if (method === 'POST' && auth.owner !== true) {
    return response(403, { error: 'Finans ve abonelik değişiklikleri yalnızca hesap sahibi tarafından yapılabilir.' })
  }

  if (method === 'GET') {
    return handleGet(sql, auth, request, deps)
  }
  if (method === 'POST') {
    return handlePost(sql, body || {})
  }
  return response(405)
}
