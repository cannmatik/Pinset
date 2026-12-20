#!/usr/bin/env node
/**
 * Pinset Agent CLI — Unified zero-dependency CLI for AI agents & founders.
 *
 * Covers:
 *   - posts     (list, recent, create, retry, sync-metrics)
 *   - videos    (list, inspect)
 *   - comments  (list, reply, hide)
 *   - ads       (status, draft-meta, toggle-meta)
 *   - analytics (overview)
 *   - youtube   (videos, playlists list|create|add|reorder, video update)
 *   - finance   (overview, quotas, links, add, sub-upsert, delete-entry)
 *
 * Security & Safety:
 *   - Zero external npm dependencies (Node.js built-ins only: fs, path, crypto, url, child_process, fetch).
 *   - Supports Admin API mode (PINSET_ADMIN_BEARER) and Direct Local Env/DB mode (Neon HTTP SQL + AES-256-GCM).
 *   - Every mutating command requires explicit --confirm (or --dry-run to preview safely).
 *   - Meta draft ads ALWAYS enforce status: "PAUSED".
 *   - Temmuz 2026 AI Ban Shield validation (MAX 1/day per platform TRT for non-human, <= 18h YT pre-schedule).
 *   - Automatic secret redaction across stdout, stderr, and JSON errors.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')

export const CLI_VERSION = '1.0.0'
export const DEFAULT_API_BASE_URL = 'https://pinsetmantar.com'
export const DEFAULT_AD_ACCOUNT_ID = 'act_1505473848188480'
export const DEFAULT_ADSET_ID = '120252559679620189'
export const DEFAULT_PORTFOLIO_ID = '1847831342188581'
export const DEFAULT_PAGE_ID = '1504405679429157'
export const DEFAULT_IG_USER_ID = '17841447513795642'
export const DEFAULT_YOUTUBE_CHANNEL_ID = 'UC4FJ3IXzpO-1_ZOP7TckNVg'
export const DEFAULT_GA4_MEASUREMENT_ID = 'G-0SJPHFD1Z8'
export const META_GRAPH_VERSION = 'v23.0'
export const FB_GRAPH_BASE = `https://graph.facebook.com/${META_GRAPH_VERSION}`
export const IG_GRAPH_BASE = `https://graph.instagram.com/${META_GRAPH_VERSION}`
export const YT_API_BASE = 'https://www.googleapis.com/youtube/v3'
export const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token'
export const GOOGLE_ADS_API_VERSION = 'v26'
export const GOOGLE_ADS_BASE = `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}`
export const GA4_API_VERSION = 'v1beta'
export const GA4_BASE = `https://analyticsdata.googleapis.com/${GA4_API_VERSION}`
export const GSC_BASE = 'https://searchconsole.googleapis.com/webmasters/v3'

export const POST_PLATFORMS = [
  'instagram_reels',
  'instagram_story',
  'instagram_carousel',
  'youtube_shorts',
  'tiktok',
  'x_post'
]
export const POST_STATUSES = ['taslak', 'cekilecek', 'hazir', 'planlandi', 'yayimlandi']
export const CONTENT_FORMATS = ['real_human_camera', 'hybrid_gameplay', 'animation_story']
export const BAN_SHIELD_MAX_AUTOMATED_PER_DAY = 1
export const YT_PRESCHEDULE_MAX_HOURS = 18
export const MIN_DAILY_BUDGET_USD = 1
export const MAX_DAILY_BUDGET_USD = 50
export const DEFAULT_USD_TRY_RATE = 51.0
export const FINANCE_LEDGER_TYPES = ['expense', 'income']
export const FINANCE_LEDGER_CATEGORIES = ['reklam', 'abonelik', 'api_ai', 'tesis_egitim', 'sponsorluk', 'icerik_geliri', 'diger']
export const FINANCE_SUB_CATEGORIES = ['altyapi', 'veritabani', 'ai', 'reklam', 'sosyal', 'yazilim', 'diger']
export const FINANCE_BILLING_CYCLES = ['free', 'monthly', 'yearly', 'payg', 'prepaid']
export const FINANCE_SUB_STATUSES = ['active', 'free', 'paused', 'needs_attention']
export const FINANCE_CURRENCIES = ['TRY', 'USD']
export const DEFAULT_FINANCE_MANUAL_METERS = Object.freeze({
  netlify_credits_used: 0,
  firebase_reads_daily: 0,
  firebase_storage_mb: 0,
  gcp_free_credits_used_try: 0,
  gcp_paid_spend_try: 85.08,
  gcp_paid_budget_try: 500,
  google_ads_api_requests_today: 0
})

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const MONTH_RE = /^\d{4}-\d{2}$/
const FINANCE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/
const TR_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
const FINANCE_CATEGORY_LABELS = Object.freeze({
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

export const DEFAULT_FINANCE_SUBSCRIPTIONS = Object.freeze([
  { id: 'netlify-free', name: 'Netlify Web & Fonksiyonlar', provider: 'Netlify', category: 'altyapi', plan_name: 'Free (300 kredi/ay)', billing_cycle: 'free', amount: 0, currency: 'USD', status: 'free', renewal_date: null, console_url: 'https://app.netlify.com/projects/pinset/usage', quota_label: 'Aylık Kredi', quota_used: 0, quota_limit: 300, quota_unit: 'kredi', notes: 'Ağır oyun/video varlıkları Cloudflare R2 CDN üzerinden sunulduğu için bant genişliği korunur.' },
  { id: 'cloudflare-r2', name: 'Cloudflare R2 & DNS', provider: 'Cloudflare', category: 'altyapi', plan_name: 'Free Tier (10 GB · $0 egress)', billing_cycle: 'free', amount: 0, currency: 'USD', status: 'free', renewal_date: null, console_url: 'https://dash.cloudflare.com/?to=/:account/r2/default/buckets/pinset-game-assets', quota_label: 'R2 Depolama', quota_used: null, quota_limit: 10240, quota_unit: 'MB', notes: 'pinset-game-assets bucket (cdn.pinsetmantar.com); çıkış trafiği ücretsiz.' },
  { id: 'neon-postgres', name: 'Neon Postgres Veritabanı', provider: 'Neon', category: 'veritabani', plan_name: 'Free Tier (512 MB)', billing_cycle: 'free', amount: 0, currency: 'USD', status: 'free', renewal_date: null, console_url: 'https://console.neon.tech/app/projects/green-forest-23816632', quota_label: 'Veritabanı Boyutu', quota_used: null, quota_limit: 512, quota_unit: 'MB', notes: 'green-forest-23816632; canlı pg_database_size ölçümü ile takip edilir.' },
  { id: 'firebase-spark', name: 'Firebase Auth & Firestore', provider: 'Firebase', category: 'veritabani', plan_name: 'Spark (Ücretsiz)', billing_cycle: 'free', amount: 0, currency: 'USD', status: 'free', renewal_date: null, console_url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/usage', quota_label: 'Günlük Okuma', quota_used: 0, quota_limit: 50000, quota_unit: 'okuma/gün', notes: '1 GB Firestore depolama ve 50K/gün okuma sınırı.' },
  { id: 'gcp-gemini-free', name: 'GCP Gemini Free Credits', provider: 'Google Cloud', category: 'ai', plan_name: 'Developer Program Kredisi (₺2.027,10)', billing_cycle: 'prepaid', amount: 0, currency: 'TRY', status: 'active', renewal_date: '2027-12-19', console_url: 'https://console.cloud.google.com/billing/01EAE5-0A08CB-6EE077', quota_label: 'Promosyon Kredisi', quota_used: 0, quota_limit: 2027.1, quota_unit: 'TRY', notes: 'Proje: pinset-mushroom-empire · Hesap: 01EAE5-0A08CB-6EE077 (Aktif).' },
  { id: 'gcp-gemini-paid', name: 'GCP Gemini Paid (Tier 1)', provider: 'Google Cloud', category: 'ai', plan_name: 'AI Studio Tier 1 (PAYG)', billing_cycle: 'payg', amount: 0, currency: 'TRY', status: 'active', renewal_date: null, console_url: 'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61', quota_label: 'Aylık AI Harcama Hedefi', quota_used: 85.08, quota_limit: 500, quota_unit: 'TRY', notes: 'Proje: pinset-gemini-paid · Hesap: 016152-AE0DD3-E15C61 (Aktif, AI Studio Tier 1).' },
  { id: 'meta-ads', name: 'Meta Ads (Instagram / Facebook)', provider: 'Meta', category: 'reklam', plan_name: 'Ön Ödemeli / PAYG (Duraklatıldı)', billing_cycle: 'payg', amount: 0, currency: 'USD', status: 'paused', renewal_date: null, console_url: 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1505473848188480', quota_label: 'Reklam Bakiyesi', quota_used: null, quota_limit: null, quota_unit: 'USD', notes: 'act_1505473848188480; Graph API v23.0.' },
  { id: 'google-ads', name: 'Google Ads (YouTube Video)', provider: 'Google Ads', category: 'reklam', plan_name: 'Kampanya Toplamı (₺500)', billing_cycle: 'prepaid', amount: 0, currency: 'TRY', status: 'active', renewal_date: null, console_url: 'https://ads.google.com/aw/overview', quota_label: 'Kampanya Bütçesi', quota_used: null, quota_limit: 500, quota_unit: 'TRY', notes: '630-633-3245 · Google Ads API v26 Explorer (2.880 istek/gün).' },
  { id: 'ga4-gsc', name: 'GA4 & Search Console', provider: 'Google Analytics', category: 'sosyal', plan_name: 'Ücretsiz (14 ay saklama)', billing_cycle: 'free', amount: 0, currency: 'TRY', status: 'free', renewal_date: null, console_url: 'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome', quota_label: 'Veri Saklama', quota_used: 14, quota_limit: 14, quota_unit: 'ay', notes: 'GA4 #571045154 ve sc-domain:pinsetmantar.com canlı bağlı.' },
  { id: 'youtube-api', name: 'YouTube Studio & Data API', provider: 'YouTube', category: 'sosyal', plan_name: 'Ücretsiz (10.000 birim/gün)', billing_cycle: 'free', amount: 0, currency: 'TRY', status: 'free', renewal_date: null, console_url: 'https://studio.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg', quota_label: 'Günlük API Birimi', quota_used: 0, quota_limit: 10000, quota_unit: 'birim/gün', notes: 'Video yükleme başına yaklaşık 1.600 birim tüketilir.' },
  { id: 'github-repo', name: 'GitHub Kod Deposu', provider: 'GitHub', category: 'yazilim', plan_name: 'Free', billing_cycle: 'free', amount: 0, currency: 'USD', status: 'free', renewal_date: null, console_url: 'https://github.com/cannmatik/Pinset', quota_label: 'Repo', quota_used: null, quota_limit: null, quota_unit: '', notes: 'Ana oyun, web ve Komuta Merkezi kaynak kodu.' }
])

const TRT_OFFSET_MS = 3 * 60 * 60 * 1000
const UUID_RE = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const NUMERIC_ID_RE = /^\d{5,30}$/
const OBJECT_STORY_ID_RE = /^\d{5,30}_\d{5,30}$/
const COMMENT_ID_RE = /^[A-Za-z0-9._-]{3,160}$/
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,80}$/
const DIGITS_ONLY_RE = /^\d{8,15}$/
const PROPERTY_ID_RE = /^\d{6,15}$/

const ANIMATED_SLUG_PREFIXES = ['md-s01-', 'ad01-', 'ad02-', 'ad03-', 'ns0', 'rek0', 'live-']
const REAL_HUMAN_PILLAR_RE = /gerçek|belgesel|kamera arkası|kurucu/i

export const V2_REMASTERED_SLUGS = new Set([
  'md-s01-intro-story',
  'md-s01-b1-tesis-acildi',
  'md-s01-b2-yari-fiyatina-sabotaj',
  'md-s01-b3-sef-masasi',
  'md-s01-b4-kamyondan-sizan',
  'md-s01-b5-tekel-kiriliyor',
  'md-s01-b6-imparatorluk-coker',
  'rek02-rifki-gizli-gorev'
])

export const PINSET_FUNNEL_EVENTS = [
  { event_name: 'site_play_cta_click', label: 'Siteden Oyna Tıklaması' },
  { event_name: 'game_shell_open', label: 'Oyun Kabuğu Açılışı' },
  { event_name: 'game_launch_ready', label: 'Oyun Hazır (Açıldı)' },
  { event_name: 'first_harvest', label: 'İlk Mantar Hasadı' },
  { event_name: 'first_sale', label: 'İlk Satış' },
  { event_name: 'google_signin', label: 'Google Bulut Girişi' },
  { event_name: 'site_social_click', label: 'Sosyal Medya Tıklaması' },
  { event_name: 'pwa_install_accepted', label: 'PWA Kurulumu' }
]

const PLATFORM_ALIASES = {
  ig: 'instagram_reels',
  instagram: 'instagram_reels',
  reels: 'instagram_reels',
  instagram_reels: 'instagram_reels',
  story: 'instagram_story',
  ig_story: 'instagram_story',
  instagram_story: 'instagram_story',
  carousel: 'instagram_carousel',
  ig_carousel: 'instagram_carousel',
  instagram_carousel: 'instagram_carousel',
  yt: 'youtube_shorts',
  youtube: 'youtube_shorts',
  shorts: 'youtube_shorts',
  youtube_shorts: 'youtube_shorts',
  tt: 'tiktok',
  tiktok: 'tiktok',
  x: 'x_post',
  x_post: 'x_post'
}

const TARGET_TO_PROVIDER = {
  instagram_reels: 'instagram',
  instagram_story: 'instagram',
  instagram_carousel: 'instagram',
  instagram: 'instagram',
  youtube_shorts: 'youtube',
  youtube: 'youtube',
  tiktok: 'tiktok',
  x_post: 'x',
  x: 'x'
}

const BOOLEAN_FLAGS = new Set([
  'json',
  'dry-run',
  'confirm',
  'help',
  'has-real-human',
  'ai-disclosure',
  'unanswered',
  'check-urls',
  'unhide',
  'force',
  'with-items',
  'add-missing',
  'no-netlify-env',
  'allow-override-ban-shield',
  'live',
  'warnings-only'
])

const SHORT_FLAGS = {
  h: 'help',
  j: 'json'
}

// ---------------------------------------------------------------------------
// 1. CLI Argument Parser
// ---------------------------------------------------------------------------

export function parseArgs(argv = []) {
  const args = Array.isArray(argv) ? argv.map(String) : []
  const positionals = []
  const flags = {}

  for (let i = 0; i < args.length; i++) {
    const raw = args[i]
    if (raw === '--') {
      positionals.push(...args.slice(i + 1))
      break
    }
    if (raw.startsWith('--')) {
      const stripped = raw.slice(2)
      const eqIdx = stripped.indexOf('=')
      if (eqIdx !== -1) {
        const key = stripped.slice(0, eqIdx).trim()
        const val = stripped.slice(eqIdx + 1)
        if (BOOLEAN_FLAGS.has(key)) {
          flags[key] = !/^(false|0|no|off)$/i.test(val.trim())
        } else {
          flags[key] = val
        }
        continue
      }
      if (stripped.startsWith('no-') && BOOLEAN_FLAGS.has(stripped.slice(3))) {
        flags[stripped.slice(3)] = false
        continue
      }
      if (BOOLEAN_FLAGS.has(stripped)) {
        flags[stripped] = true
        continue
      }
      const next = args[i + 1]
      if (next !== undefined && !next.startsWith('--')) {
        flags[stripped] = next
        i++
      } else {
        flags[stripped] = true
      }
      continue
    }
    if (raw.startsWith('-') && raw.length === 2) {
      const mapped = SHORT_FLAGS[raw[1]]
      if (mapped) {
        flags[mapped] = true
        continue
      }
    }
    positionals.push(raw)
  }

  return {
    group: (positionals[0] || '').toLowerCase(),
    action: (positionals[1] || '').toLowerCase(),
    subaction: (positionals[2] || '').toLowerCase(),
    positionals,
    flags
  }
}

// ---------------------------------------------------------------------------
// 2. Security: Secret Redaction, .env Parser & AES-256-GCM Crypto
// ---------------------------------------------------------------------------

export function redactSecrets(input, extraSecrets = []) {
  let out = typeof input === 'string' ? input : JSON.stringify(input)
  if (!out) return ''
  for (const s of extraSecrets) {
    if (typeof s === 'string' && s.length >= 6 && out.includes(s)) {
      out = out.split(s).join('[REDACTED]')
    }
  }
  out = out.replace(/(access_token|refresh_token|client_secret|api_key)=[^&\s"'`]+/gi, '$1=[REDACTED]')
  out = out.replace(/Bearer\s+[A-Za-z0-9._~+/-]{8,}=*/gi, 'Bearer [REDACTED]')
  out = out.replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, 'postgresql://[REDACTED]')
  out = out.replace(/ya29\.[A-Za-z0-9._-]+/g, '[REDACTED_GOOGLE_TOKEN]')
  out = out.replace(/\b1\/\/[A-Za-z0-9._-]{12,}\b/g, '[REDACTED_GOOGLE_REFRESH]')
  out = out.replace(/\bEAA[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_FB_TOKEN]')
  out = out.replace(/\bIG[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_IG_TOKEN]')
  out = out.replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, '[REDACTED_API_KEY]')
  out = out.replace(/Credential=[^/\s,"']+/g, 'Credential=[REDACTED]')
  out = out.replace(/Signature=[a-f0-9]{16,}/gi, 'Signature=[REDACTED]')
  out = out.replace(/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]')
  out = out.replace(/\bv1\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_CIPHERTEXT]')
  return out
}

export function parseDotEnv(rawText) {
  const out = {}
  if (typeof rawText !== 'string' || !rawText) return out
  const clean = rawText.replace(/^\uFEFF/, '')
  for (const line of clean.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).replace(/^export\s+/, '').trim()
    if (!key) continue
    let val = trimmed.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    out[key] = val
  }
  return out
}

function loadEnvMap(deps = {}) {
  if (deps.env && typeof deps.env === 'object') {
    return { ...deps.env }
  }
  const envPath = deps.envPath || path.join(ROOT_DIR, '.env')
  let fileEnv = {}
  if (fs.existsSync(envPath)) {
    try {
      fileEnv = parseDotEnv(fs.readFileSync(envPath, 'utf8'))
    } catch {
      fileEnv = {}
    }
  }
  return { ...fileEnv, ...process.env }
}

function getEnvValue(envMap, key) {
  const val = envMap?.[key]
  return typeof val === 'string' ? val.trim() : ''
}

const ALLOWED_NETLIFY_KEYS = new Set([
  'NETLIFY_DATABASE_URL',
  'NETLIFY_DB_URL',
  'SOCIAL_TOKEN_SECRET',
  'YOUTUBE_CLIENT_ID',
  'YOUTUBE_CLIENT_SECRET',
  'pinset_meta_admin_api_key',
  'PINSET_META_ADMIN_API_KEY',
  'META_AD_ACCOUNT_ID',
  'META_LOGIN_CONFIG_ID',
  'GA4_PROPERTY_ID',
  'GSC_SITE_URL',
  'GOOGLE_ADS_CUSTOMER_ID',
  'GOOGLE_ADS_LOGIN_CUSTOMER_ID',
  'GOOGLE_ADS_DEVELOPER_TOKEN',
  'GOOGLE_ADS_USE_YT_OAUTH',
  'GA4_USE_YT_OAUTH',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'GEMINI_API_KEY_FREE_CREDITS',
  'GEMINI_API_KEY_PAID'
])

function readNetlifyEnvFallback(key, disabled = false) {
  if (disabled || !ALLOWED_NETLIFY_KEYS.has(key)) return ''
  try {
    const out = process.platform === 'win32'
      ? execFileSync('cmd.exe', ['/d', '/s', '/c', 'npx.cmd', '-y', 'netlify-cli', 'env:get', key], {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 20000
        })
      : execFileSync('npx', ['-y', 'netlify-cli', 'env:get', key], {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 20000
        })
    const lines = String(out || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    const last = lines[lines.length - 1] || ''
    if (!last || /^no value set/i.test(last)) return ''
    return last
  } catch {
    return ''
  }
}

export function encryptJson(obj, secret) {
  if (typeof secret !== 'string' || secret.trim().length < 8) {
    throw new Error('SOCIAL_TOKEN_SECRET en az 8 karakter olmalıdır.')
  }
  const key = createHash('sha256').update(secret, 'utf8').digest()
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const plaintext = Buffer.from(JSON.stringify(obj), 'utf8')
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`
}

export function decryptJson(ciphertext, secret) {
  if (typeof secret !== 'string' || secret.trim().length < 8) {
    throw new Error('Eksik veya geçersiz SOCIAL_TOKEN_SECRET.')
  }
  if (typeof ciphertext !== 'string' || !ciphertext) {
    throw new Error('Geçersiz şifreli veri.')
  }
  const parts = ciphertext.split('.')
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Desteklenmeyen şifreleme biçimi.')
  }
  const key = createHash('sha256').update(secret, 'utf8').digest()
  const iv = Buffer.from(parts[1], 'base64url')
  const tag = Buffer.from(parts[2], 'base64url')
  const data = Buffer.from(parts[3], 'base64url')
  if (iv.length !== 12 || tag.length !== 16) {
    throw new Error('Bozuk şifreli veri başlığı.')
  }
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()])
  return JSON.parse(decrypted.toString('utf8'))
}

// ---------------------------------------------------------------------------
// 3. Zero-Dependency Neon SQL-over-HTTP Client
// ---------------------------------------------------------------------------

export function buildNeonSqlEndpoint(connectionString) {
  const parsed = new URL(connectionString)
  const rawHost = parsed.hostname
  const host = rawHost.includes('.neon.tech') ? rawHost.replace(/^[^.]+\./, 'api.') : rawHost
  return `https://${host}/sql`
}

function coerceNeonRowValue(val, dataTypeID) {
  if (val === null || val === undefined) return null
  // PostgreSQL JSON / JSONB OIDs: 114, 3802
  if ((dataTypeID === 114 || dataTypeID === 3802) && typeof val === 'string') {
    try {
      return JSON.parse(val)
    } catch {
      return val
    }
  }
  // PostgreSQL bool OID: 16
  if (dataTypeID === 16 && typeof val === 'string') {
    return val === 't' || val === 'true'
  }
  // PostgreSQL int2/int4 OIDs: 21, 23
  if ((dataTypeID === 21 || dataTypeID === 23) && typeof val === 'string' && /^-?\d+$/.test(val)) {
    return Number(val)
  }
  // PostgreSQL text[] OID: 1009
  if (dataTypeID === 1009 && typeof val === 'string' && val.startsWith('{') && val.endsWith('}')) {
    const inner = val.slice(1, -1)
    if (!inner) return []
    return inner.split(',').map(item => item.replace(/^"|"$/g, '').trim()).filter(Boolean)
  }
  return val
}

function serializePgParam(val) {
  if (val === null || val === undefined) return null
  if (val instanceof Date) return val.toISOString()
  if (Array.isArray(val)) {
    const escaped = val.map(item =>
      item === null || item === undefined
        ? 'NULL'
        : `"${String(item).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
    )
    return `{${escaped.join(',')}}`
  }
  if (typeof val === 'object') return JSON.stringify(val)
  return val
}

export function createNeonHttpClient(connectionString, fetchImpl = globalThis.fetch, secrets = []) {
  const endpoint = buildNeonSqlEndpoint(connectionString)
  secrets.push(connectionString)

  return async function querySql(query, params = []) {
    const serializedParams = Array.isArray(params) ? params.map(serializePgParam) : []
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Neon-Connection-String': connectionString,
        'Neon-Raw-Text-Output': 'false',
        'Neon-Array-Mode': 'true'
      },
      body: JSON.stringify({ query, params: serializedParams }),
      signal: AbortSignal.timeout(15000)
    })
    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      throw new Error(redactSecrets(`Neon SQL HTTP ${res.status}: ${errText.slice(0, 240)}`, secrets))
    }
    const payload = await res.json()
    const fields = Array.isArray(payload?.fields) ? payload.fields : []
    const rows = Array.isArray(payload?.rows) ? payload.rows : []
    return rows.map(row => {
      if (!Array.isArray(row) && row && typeof row === 'object') {
        const out = { ...row }
        for (const f of fields) {
          if (f?.name && Object.prototype.hasOwnProperty.call(out, f.name)) {
            out[f.name] = coerceNeonRowValue(out[f.name], f.dataTypeID)
          }
        }
        return out
      }
      const obj = {}
      for (let i = 0; i < fields.length; i++) {
        const f = fields[i]
        obj[f.name] = coerceNeonRowValue(row[i], f.dataTypeID)
      }
      return obj
    })
  }
}

// ---------------------------------------------------------------------------
// 4. Shared Helpers & Temmuz 2026 Ban Shield Validator
// ---------------------------------------------------------------------------

export function parseJsonObject(raw) {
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

export function normalizePlatform(raw) {
  const key = String(raw || '').trim().toLowerCase()
  return PLATFORM_ALIASES[key] || ''
}

export function mapTargetToProvider(target) {
  return TARGET_TO_PROVIDER[String(target || '').trim().toLowerCase()] || ''
}

export function extractIgShortcode(url) {
  if (!url || typeof url !== 'string') return ''
  const m = /\/(?:reel|reels|p)\/([A-Za-z0-9_-]+)/i.exec(url)
  return m ? m[1] : ''
}

export function validateHttpsUrl(raw, maxLen = 600) {
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > maxLen) return ''
  try {
    const u = new URL(trimmed)
    if (u.protocol !== 'https:') return ''
    if (u.username || u.password) return ''
    return u.toString()
  } catch {
    return ''
  }
}

export function toTrtDate(input) {
  if (input === null || input === undefined || input === '') return ''
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return ''
    if (DATE_RE.test(trimmed)) return trimmed
    const ms = Date.parse(trimmed)
    if (!Number.isFinite(ms)) return ''
    const d = new Date(ms + TRT_OFFSET_MS)
    const pad = n => String(n).padStart(2, '0')
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  }
  if (typeof input === 'number' && Number.isFinite(input)) {
    const d = new Date(input + TRT_OFFSET_MS)
    const pad = n => String(n).padStart(2, '0')
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  }
  return ''
}

export function parseIsoDurationSeconds(iso) {
  if (typeof iso !== 'string' || !iso) return null
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/i.exec(iso.trim())
  if (!m) return null
  const h = Number(m[1] || 0)
  const min = Number(m[2] || 0)
  const sec = Number(m[3] || 0)
  return Math.round((h * 3600 + min * 60 + sec) * 10) / 10
}

export function isRealHumanPost(post) {
  if (!post || typeof post !== 'object') return false
  const ov = parseJsonObject(post.platform_overrides)
  if (
    ov.has_real_human === true ||
    ov.content_format === 'real_human_camera' ||
    ov.content_format === 'hybrid_gameplay'
  ) {
    return true
  }
  if (ov.has_real_human === false || ov.content_format === 'animation_story') {
    return false
  }
  const slug = String(post.slug || '').trim().toLowerCase()
  const mediaFile = String(post.media_url || '').split('/').pop().split('?')[0].toLowerCase()
  const isKnownAnimated =
    ANIMATED_SLUG_PREFIXES.some(prefix => slug.startsWith(prefix)) ||
    (!slug && ANIMATED_SLUG_PREFIXES.some(prefix => mediaFile.startsWith(prefix)))
  if (isKnownAnimated) return false
  const pillar = String(post.pillar || '').trim()
  return REAL_HUMAN_PILLAR_RE.test(pillar)
}

function isPublishedEntry(entry) {
  if (!entry || typeof entry !== 'object') return false
  const st = String(entry.status || '').trim().toLowerCase()
  return st === 'published' || (!st && Boolean(entry.ok))
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

function centsToUsd(raw) {
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? Math.round(n) / 100 : null
}

function microsToUnits(raw) {
  if (raw === null || raw === undefined || raw === '') return 0
  const n = Number(raw)
  return Number.isFinite(n) ? Math.round((n / 1_000_000) * 100) / 100 : 0
}

function inferMediaTypeFromUrl(url) {
  if (!url) return ''
  try {
    const pathname = new URL(url).pathname.toLowerCase()
    if (pathname.endsWith('.mp4') || pathname.endsWith('.mov')) return 'video'
    if (/\.(jpe?g|png|webp)$/.test(pathname)) return 'image'
  } catch {}
  return ''
}

function sanitizeYouTubeTags(rawTags, baseTags = ['Shorts', 'pinset', 'mantar']) {
  const list = []
  const extras = Array.isArray(rawTags)
    ? rawTags
    : (typeof rawTags === 'string' ? rawTags.split(',') : [])
  for (const t of [...baseTags, ...extras]) {
    const clean = String(t || '').replace(/[<>,#]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
    if (!clean) continue
    if (list.some(x => x.toLowerCase() === clean.toLowerCase())) continue
    if (list.length >= 15) break
    if (list.reduce((sum, x) => sum + x.length, 0) + clean.length > 400) break
    list.push(clean)
  }
  return list
}

function collectPostActiveDateProviders(post) {
  const out = []
  const status = String(post?.status || '').trim().toLowerCase()
  if (status === 'deleted' || status === 'arsiv') return out

  const pr = parseJsonObject(post?.publish_results)
  const ov = parseJsonObject(post?.platform_overrides)
  const targets = Array.isArray(post?.target_platforms) && post.target_platforms.length
    ? post.target_platforms
    : (post?.platform ? [post.platform] : [])

  const fallbackDate = toTrtDate(ov.scheduled_at) || toTrtDate(post?.scheduled_date)
  const seen = new Set()

  for (const [target, entry] of Object.entries(pr)) {
    const provider = mapTargetToProvider(target)
    if (!provider || !entry || typeof entry !== 'object') continue
    const st = String(entry.status || '').toLowerCase()
    const active = st === 'published' || st === 'scheduled' || st === 'preparing' || st === 'processing' || (!st && Boolean(entry.ok))
    if (!active) continue
    const d = toTrtDate(entry.published_at) || toTrtDate(entry.publish_at) || fallbackDate
    if (d) {
      const k = `${provider}:${d}`
      if (!seen.has(k)) {
        seen.add(k)
        out.push({ provider, date: d, slug: post.slug || post.id || '' })
      }
    }
  }

  const hasScheduleSignal =
    status === 'planlandi' ||
    status === 'yayimlandi' ||
    Boolean(ov.scheduled_at) ||
    (Boolean(post?.scheduled_date) && status !== 'taslak' && status !== 'cekilecek')

  if (hasScheduleSignal && fallbackDate) {
    for (const target of targets) {
      const provider = mapTargetToProvider(target)
      if (!provider) continue
      const k = `${provider}:${fallbackDate}`
      if (!seen.has(k)) {
        seen.add(k)
        out.push({ provider, date: fallbackDate, slug: post.slug || post.id || '' })
      }
    }
  }

  return out
}

/**
 * Validates a candidate post against Temmuz 2026 AI Ban Shield rules:
 *  - Non-real-human vertical content: strict MAX 1/day per platform (TRT UTC+3).
 *  - YouTube Shorts pre-schedule lookahead: <= 18 hours from now.
 *  - Recommends ai_disclosure: true when non-real-human targets YouTube.
 */
export function validateBanShield({ candidate, existingPosts = [], nowMs = Date.now() }) {
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now()
  const violations = []
  const warnings = []

  const ov = parseJsonObject(candidate?.platform_overrides)
  const hasRealHuman = Boolean(
    candidate?.has_real_human === true ||
    ov.has_real_human === true ||
    ov.content_format === 'real_human_camera' ||
    ov.content_format === 'hybrid_gameplay'
  )
  const aiDisclosure = Boolean(candidate?.ai_disclosure === true || ov.ai_disclosure === true)
  const contentFormat = CONTENT_FORMATS.includes(ov.content_format)
    ? ov.content_format
    : (hasRealHuman ? 'real_human_camera' : 'animation_story')

  const targets = Array.isArray(candidate?.target_platforms) && candidate.target_platforms.length
    ? candidate.target_platforms
    : (candidate?.platform ? [candidate.platform] : [])

  const scheduledAtRaw = candidate?.scheduled_at ?? ov.scheduled_at ?? ''
  let scheduledAtIso = ''
  let ytPrescheduleHours = null

  if (scheduledAtRaw) {
    const schedMs = Date.parse(String(scheduledAtRaw))
    if (!Number.isFinite(schedMs)) {
      violations.push({
        code: 'INVALID_SCHEDULED_AT',
        message: `Geçersiz scheduled_at ISO tarihi: ${scheduledAtRaw}`
      })
    } else {
      scheduledAtIso = new Date(schedMs).toISOString()
      const diffHours = (schedMs - safeNowMs) / (3600 * 1000)
      if (diffHours < -0.05) {
        violations.push({
          code: 'SCHEDULED_AT_IN_PAST',
          hours_ahead: round2(diffHours),
          message: 'Planlanan tarih geçmişte olamaz.'
        })
      }
      if (targets.includes('youtube_shorts')) {
        ytPrescheduleHours = round2(diffHours)
        if (diffHours > YT_PRESCHEDULE_MAX_HOURS) {
          violations.push({
            code: 'YT_PRESCHEDULE_WINDOW_EXCEEDED',
            platform: 'youtube_shorts',
            hours_ahead: ytPrescheduleHours,
            max_hours: YT_PRESCHEDULE_MAX_HOURS,
            message: `YouTube ön zamanlama penceresi aşıldı (${ytPrescheduleHours} saat > maksimum ${YT_PRESCHEDULE_MAX_HOURS} saat).`
          })
        }
      }
    }
  }

  const targetTrtDate = toTrtDate(scheduledAtIso) || toTrtDate(candidate?.scheduled_date) || toTrtDate(safeNowMs)

  // Check MAX 1/day per platform (provider) for non-real-human posts
  const providers = [...new Set(targets.map(mapTargetToProvider).filter(Boolean))]
  const providerCounts = {}

  if (!hasRealHuman) {
    const safePosts = Array.isArray(existingPosts) ? existingPosts : []
    for (const post of safePosts) {
      if (!post || typeof post !== 'object') continue
      if (candidate?.slug && post.slug && String(post.slug).toLowerCase() === String(candidate.slug).toLowerCase()) {
        continue
      }
      if (isRealHumanPost(post)) continue
      for (const hit of collectPostActiveDateProviders(post)) {
        if (hit.date === targetTrtDate) {
          if (!providerCounts[hit.provider]) providerCounts[hit.provider] = []
          providerCounts[hit.provider].push(hit.slug || post.title || 'post')
        }
      }
    }

    for (const provider of providers) {
      const existingOnDay = providerCounts[provider] || []
      if (existingOnDay.length >= BAN_SHIELD_MAX_AUTOMATED_PER_DAY) {
        violations.push({
          code: 'ANTIBAN_MAX_1_PER_DAY',
          platform: provider,
          date_trt: targetTrtDate,
          existing_count: existingOnDay.length,
          max_per_day: BAN_SHIELD_MAX_AUTOMATED_PER_DAY,
          conflicting_posts: existingOnDay,
          message: `Temmuz 2026 Ban Kalkanı ihlali: ${targetTrtDate} (TRT) tarihinde "${provider}" için zaten ${existingOnDay.length} insan yüzüsüz/animasyon gönderi var (maks. ${BAN_SHIELD_MAX_AUTOMATED_PER_DAY}/gün).`
        })
      }
    }

    if (!aiDisclosure && targets.includes('youtube_shorts')) {
      warnings.push({
        code: 'YT_AI_DISCLOSURE_RECOMMENDED',
        message: 'İnsan yüzüsüz/animasyon YouTube videosunda Ban Kalkanı #4 gereği --ai-disclosure bayrağı önerilir.'
      })
    }
  }

  return {
    ok: violations.length === 0,
    has_real_human: hasRealHuman,
    ai_disclosure: aiDisclosure,
    content_format: contentFormat,
    target_trt_date: targetTrtDate,
    scheduled_at: scheduledAtIso || null,
    yt_preschedule_hours: ytPrescheduleHours,
    max_automated_per_day: BAN_SHIELD_MAX_AUTOMATED_PER_DAY,
    yt_preschedule_max_hours: YT_PRESCHEDULE_MAX_HOURS,
    violations,
    warnings
  }
}

// ---------------------------------------------------------------------------
// 5. Auth & Data Context (Admin API Mode + Direct Local Env/DB Mode)
// ---------------------------------------------------------------------------

function createContext(flags, deps = {}) {
  const envMap = loadEnvMap(deps)
  const fetchImpl = deps.fetchImpl || globalThis.fetch
  const nowMs = Number.isFinite(deps.nowMs) ? deps.nowMs : Date.now()
  const secrets = []
  const disableNetlifyCli = Boolean(
    deps.disableNetlifyCli ||
    flags['no-netlify-env'] ||
    getEnvValue(envMap, 'PINSET_NO_NETLIFY_CLI') === '1' ||
    deps.env ||
    deps.fetchImpl ||
    deps.sql
  )

  const readEnv = (key, allowNetlifyFallback = false) => {
    let val = getEnvValue(envMap, key)
    if (!val && allowNetlifyFallback && !disableNetlifyCli) {
      val = readNetlifyEnvFallback(key, disableNetlifyCli)
      if (val) envMap[key] = val
    }
    if (val && /(SECRET|TOKEN|KEY|DATABASE_URL|DB_URL|BEARER|PASSWORD)/i.test(key)) {
      secrets.push(val)
    }
    return val
  }

  const baseUrl = String(flags['base-url'] || readEnv('PINSET_API_BASE_URL') || DEFAULT_API_BASE_URL).replace(/\/+$/, '')
  const bearer = String(
    (typeof flags.bearer === 'string' ? flags.bearer : '') ||
    readEnv('PINSET_ADMIN_BEARER') ||
    readEnv('PINSET_FIREBASE_ID_TOKEN') ||
    ''
  ).trim()
  if (bearer) secrets.push(bearer)

  const requestedMode = String(flags.mode || 'auto').trim().toLowerCase()
  let sqlClient = deps.sql || null
  let cachedConnections = null

  const getSql = (optional = false) => {
    if (sqlClient) return sqlClient
    const dbUrl = readEnv('NETLIFY_DATABASE_URL', true) || readEnv('NETLIFY_DB_URL', true)
    if (!dbUrl) {
      if (optional) return null
      throw new Error('Doğrudan DB modu için NETLIFY_DATABASE_URL bulunamadı (.env veya ortam değişkeni ekleyin).')
    }
    sqlClient = createNeonHttpClient(dbUrl, fetchImpl, secrets)
    return sqlClient
  }

  const loadConnections = async (optional = false) => {
    if (cachedConnections) return cachedConnections
    const sql = getSql(optional)
    if (!sql) return {}
    const secret = readEnv('SOCIAL_TOKEN_SECRET', true)
    let rows = []
    try {
      rows = await sql(
        'SELECT provider, mode, base_url, account_id, account_name, encrypted_tokens, scopes, token_expires_at, updated_at FROM pinset_social_connections',
        []
      )
    } catch (err) {
      if (optional) return {}
      throw err
    }
    const out = {}
    for (const row of Array.isArray(rows) ? rows : []) {
      let tok = {}
      if (row.encrypted_tokens && secret.length >= 8) {
        secrets.push(row.encrypted_tokens)
        try {
          tok = decryptJson(row.encrypted_tokens, secret)
          if (tok.access_token) secrets.push(String(tok.access_token))
          if (tok.refresh_token) secrets.push(String(tok.refresh_token))
          if (tok.api_key) secrets.push(String(tok.api_key))
        } catch {
          tok = {}
        }
      }
      out[row.provider] = {
        provider: row.provider,
        mode: row.mode || 'oauth',
        account_id: row.account_id || '',
        account_name: row.account_name || '',
        scopes: row.scopes || '',
        token_expires_at: row.token_expires_at || null,
        updated_at: row.updated_at || null,
        access_token: typeof tok.access_token === 'string' ? tok.access_token.trim() : '',
        refresh_token: typeof tok.refresh_token === 'string' ? tok.refresh_token.trim() : '',
        api_base: typeof tok.api_base === 'string' ? tok.api_base.trim() : ''
      }
    }
    cachedConnections = out
    return out
  }

  const callAdminApi = async (fnName, method = 'GET', body = null, queryString = '') => {
    if (!bearer) {
      throw new Error('Admin API modu için PINSET_ADMIN_BEARER (veya --bearer) gerekli.')
    }
    const qs = queryString ? (queryString.startsWith('?') ? queryString : `?${queryString}`) : ''
    const url = `${baseUrl}/.netlify/functions/${fnName}${qs}`
    const headers = {
      Authorization: `Bearer ${bearer}`,
      Accept: 'application/json'
    }
    const init = {
      method,
      headers,
      signal: AbortSignal.timeout(25000)
    }
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json'
      headers.Origin = new URL(baseUrl).origin
      init.body = JSON.stringify(body || {})
    }
    const res = await fetchImpl(url, init)
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      const msg = json?.error || `HTTP ${res.status}`
      throw new Error(redactSecrets(`Admin API (${fnName}) hatası (${res.status}): ${msg}`, secrets))
    }
    return json
  }

  const useAdminApi = (supportsAdminApi = true) => {
    if (!supportsAdminApi) return false
    if (requestedMode === 'direct') return false
    if (requestedMode === 'api') return true
    return Boolean(bearer)
  }

  const resolveMetaAuth = async () => {
    for (const key of ['pinset_meta_admin_api_key', 'PINSET_META_ADMIN_API_KEY', 'META_ADS_ACCESS_TOKEN', 'META_SYSTEM_USER_TOKEN']) {
      const val = readEnv(key, key === 'pinset_meta_admin_api_key')
      if (val) {
        return {
          token: val,
          source: `env:${key}`,
          apiBase: FB_GRAPH_BASE,
          igUserId: readEnv('META_IG_USER_ID') || DEFAULT_IG_USER_ID
        }
      }
    }
    const conns = await loadConnections(true)
    const igConn = conns?.instagram
    if (igConn?.access_token) {
      const isIgTok = igConn.access_token.startsWith('IG')
      return {
        token: igConn.access_token,
        source: 'neon:instagram',
        apiBase: isIgTok ? IG_GRAPH_BASE : FB_GRAPH_BASE,
        igUserId: igConn.account_id || readEnv('META_IG_USER_ID') || DEFAULT_IG_USER_ID,
        handle: (igConn.account_name || 'pinset.mantar').replace(/^@+/, '').toLowerCase()
      }
    }
    for (const key of ['META_ACCESS_TOKEN', 'FB_ACCESS_TOKEN']) {
      const val = readEnv(key)
      if (val) {
        return {
          token: val,
          source: `env:${key}`,
          apiBase: val.startsWith('IG') ? IG_GRAPH_BASE : FB_GRAPH_BASE,
          igUserId: readEnv('META_IG_USER_ID') || DEFAULT_IG_USER_ID,
          handle: 'pinset.mantar'
        }
      }
    }
    return { token: '', source: null, apiBase: FB_GRAPH_BASE, igUserId: DEFAULT_IG_USER_ID, handle: 'pinset.mantar' }
  }

  const refreshGoogleToken = async (refreshToken) => {
    const clientId = readEnv('YOUTUBE_CLIENT_ID', true)
    const clientSecret = readEnv('YOUTUBE_CLIENT_SECRET', true)
    if (!refreshToken || !clientId || !clientSecret) {
      throw new Error('YouTube OAuth yenileme için YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET ve refresh_token gerekli.')
    }
    const res = await fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      }).toString(),
      signal: AbortSignal.timeout(12000)
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json?.access_token) {
      throw new Error(redactSecrets(`Google OAuth yenileme hatası (${res.status}): ${json?.error_description || json?.error || 'bilinmiyor'}`, secrets))
    }
    const tok = String(json.access_token)
    secrets.push(tok)
    return tok
  }

  const resolveYouTubeAuth = async () => {
    const conns = await loadConnections(true)
    const yt = conns?.youtube || {}
    let token = yt.access_token || readEnv('YOUTUBE_ACCESS_TOKEN')
    const refreshToken = yt.refresh_token || readEnv('YOUTUBE_REFRESH_TOKEN')
    const channelId = /^UC[A-Za-z0-9_-]{10,40}$/.test(String(yt.account_id || readEnv('YOUTUBE_CHANNEL_ID')))
      ? String(yt.account_id || readEnv('YOUTUBE_CHANNEL_ID'))
      : DEFAULT_YOUTUBE_CHANNEL_ID

    const expiresMs = yt.token_expires_at ? Date.parse(yt.token_expires_at) : NaN
    const expired = Number.isFinite(expiresMs) && expiresMs <= nowMs + 60_000

    if ((!token || expired) && refreshToken) {
      token = await refreshGoogleToken(refreshToken)
      return { token, refreshToken, channelId, source: 'oauth:youtube_refreshed' }
    }
    if (!token) {
      throw new Error('YouTube erişim jetonu bulunamadı (Neon pinset_social_connections.youtube veya YOUTUBE_ACCESS_TOKEN/YOUTUBE_REFRESH_TOKEN gerekli).')
    }
    return { token, refreshToken, channelId, source: yt.access_token ? 'neon:youtube' : 'env:YOUTUBE_ACCESS_TOKEN' }
  }

  const ytFetch = async (url, options = {}) => {
    let auth = await resolveYouTubeAuth()
    const send = (tok) => fetchImpl(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${tok}`,
        Accept: 'application/json',
        ...(options.headers || {})
      },
      signal: AbortSignal.timeout(20000)
    })
    let res = await send(auth.token)
    if (res.status === 401 && auth.refreshToken) {
      const fresh = await refreshGoogleToken(auth.refreshToken)
      auth = { ...auth, token: fresh }
      res = await send(fresh)
    }
    const json = await res.json().catch(() => ({}))
    return { res, json, auth }
  }

  const loadLocalPostsSnapshot = () => {
    if (deps.snapshotData) return deps.snapshotData
    const statePath = path.join(ROOT_DIR, '.secrets', 'local-social-state.json')
    if (fs.existsSync(statePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'))
        if (Array.isArray(parsed?.socialPosts)) {
          return { source: '.secrets/local-social-state.json', posts: parsed.socialPosts }
        }
      } catch {}
    }
    const invPath = path.join(ROOT_DIR, 'data', 'social_live_inventory.json')
    if (!fs.existsSync(invPath)) return { source: 'none', posts: [] }
    const inv = JSON.parse(fs.readFileSync(invPath, 'utf8'))
    const posts = (inv.rendered_videos_matrix || []).map(item => {
      const publish_results = {}
      for (const [plat, info] of Object.entries(item.platforms || {})) {
        if (info?.status === 'published' && info?.external_id) {
          publish_results[plat] = {
            ok: true,
            status: 'published',
            url: info.url || '',
            external_id: String(info.external_id),
            published_at: info.published_at || inv.audited_at || null,
            metrics: info.metrics || null
          }
        }
      }
      return {
        id: item.id,
        slug: item.id,
        title: item.title,
        pillar: item.category,
        platform: Object.keys(publish_results)[0] || 'instagram_reels',
        target_platforms: Object.keys(item.platforms || {}),
        status: Object.keys(publish_results).length ? 'yayimlandi' : 'hazir',
        publish_results,
        platform_overrides: {}
      }
    })
    return { source: 'data/social_live_inventory.json', posts }
  }

  const loadCatalog = () => {
    if (deps.catalogData) return deps.catalogData
    const catalogPath = path.join(ROOT_DIR, 'data', 'video_catalog.json')
    return JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
  }

  return {
    envMap,
    fetchImpl,
    nowMs,
    secrets,
    baseUrl,
    bearer,
    requestedMode,
    readEnv,
    getSql,
    loadConnections,
    callAdminApi,
    useAdminApi,
    resolveMetaAuth,
    refreshGoogleToken,
    resolveYouTubeAuth,
    ytFetch,
    loadLocalPostsSnapshot,
    loadCatalog
  }
}

// ---------------------------------------------------------------------------
// 6. Safety Guard Helper
// ---------------------------------------------------------------------------

function requireConfirmOrDryRun(flags, actionDesc) {
  if (flags['dry-run']) return 'dry-run'
  if (flags.confirm === true) return 'confirm'
  const err = new Error(
    `Güvenlik kilidi: "${actionDesc}" canlı yazma/değişiklik işlemidir. Önizleme için --dry-run, gerçekten uygulamak için --confirm ekleyin.`
  )
  err.code = 'CONFIRM_REQUIRED'
  err.exitCode = 2
  throw err
}

// ---------------------------------------------------------------------------
// 7. Command Handlers
// ---------------------------------------------------------------------------

async function fetchAllPosts(ctx) {
  if (ctx.useAdminApi(true)) {
    const data = await ctx.callAdminApi('pinset-social', 'GET')
    return { mode: 'api', source: `${ctx.baseUrl}/.netlify/functions/pinset-social`, posts: Array.isArray(data?.posts) ? data.posts : [] }
  }
  const sql = ctx.getSql(true)
  if (sql) {
    const rows = await sql(
      `SELECT id, slug, week, day, platform, pillar, title, hook, caption, hashtags,
              campaign_slug, scheduled_date::text AS scheduled_date, status, live_url,
              featured_on_site, revision, edited, target_platforms, media_url, media_type,
              cover_url, platform_overrides, publish_results
       FROM pinset_social_posts
       ORDER BY scheduled_date DESC NULLS LAST, edited DESC`,
      []
    )
    return { mode: 'direct', source: 'neon:pinset_social_posts', posts: rows }
  }
  const snap = ctx.loadLocalPostsSnapshot()
  return { mode: 'snapshot', source: snap.source, posts: snap.posts }
}

async function handlePosts(parsed, ctx) {
  const { action, flags } = parsed

  if (action === 'list') {
    const { mode, source, posts } = await fetchAllPosts(ctx)
    const statusFilter = flags.status ? String(flags.status).trim().toLowerCase() : ''
    const platformFilter = flags.platform ? normalizePlatform(flags.platform) : ''
    if (statusFilter && !POST_STATUSES.includes(statusFilter)) {
      throw new Error(`Geçersiz --status "${statusFilter}". Geçerliler: ${POST_STATUSES.join(', ')}`)
    }
    if (flags.platform && !platformFilter) {
      throw new Error(`Geçersiz --platform "${flags.platform}". Geçerliler: ${POST_PLATFORMS.join(', ')}`)
    }
    const limit = flags.limit ? Math.max(1, Math.min(200, Number(flags.limit) || 50)) : 100

    let filtered = posts
    if (statusFilter) {
      filtered = filtered.filter(p => String(p.status || '').toLowerCase() === statusFilter)
    }
    if (platformFilter) {
      filtered = filtered.filter(p => {
        const targets = Array.isArray(p.target_platforms) ? p.target_platforms : []
        const pr = parseJsonObject(p.publish_results)
        return p.platform === platformFilter || targets.includes(platformFilter) || Boolean(pr[platformFilter])
      })
    }

    const items = filtered.slice(0, limit).map(p => {
      const ov = parseJsonObject(p.platform_overrides)
      const pr = parseJsonObject(p.publish_results)
      const platformsSummary = {}
      for (const [k, v] of Object.entries(pr)) {
        if (!v || typeof v !== 'object') continue
        platformsSummary[k] = {
          status: v.status || (v.ok ? 'published' : 'error'),
          url: v.url || '',
          external_id: v.external_id || '',
          views: Number(v.metrics?.views || 0),
          likes: Number(v.metrics?.likes || 0),
          comments: Number(v.metrics?.comments || 0),
          ...(v.retry_after ? { retry_after: v.retry_after } : {})
        }
      }
      return {
        id: p.id || null,
        slug: p.slug || '',
        title: p.title || '',
        status: p.status || '',
        platform: p.platform || '',
        target_platforms: Array.isArray(p.target_platforms) ? p.target_platforms : [p.platform].filter(Boolean),
        scheduled_date: p.scheduled_date || '',
        scheduled_at: ov.scheduled_at || null,
        media_url: p.media_url || '',
        has_real_human: isRealHumanPost(p),
        ai_disclosure: Boolean(ov.ai_disclosure),
        publish_results: platformsSummary
      }
    })

    return {
      ok: true,
      command: 'posts list',
      mode,
      source,
      count: items.length,
      total_matched: filtered.length,
      items
    }
  }

  if (action === 'recent') {
    const limit = Math.max(1, Math.min(100, Number(flags.limit) || 10))
    const { mode, source, posts } = await fetchAllPosts(ctx)
    const uploads = []

    for (const p of posts) {
      const pr = parseJsonObject(p.publish_results)
      for (const [plat, info] of Object.entries(pr)) {
        if (!isPublishedEntry(info)) continue
        const provider = mapTargetToProvider(plat)
        if (provider !== 'instagram' && provider !== 'youtube' && provider !== 'tiktok') continue
        uploads.push({
          post_id: p.id || null,
          slug: p.slug || '',
          title: p.title || '',
          platform: plat,
          provider,
          external_id: String(info.external_id || ''),
          url: String(info.url || p.live_url || ''),
          published_at: info.published_at || p.edited || null,
          metrics: {
            views: Number(info.metrics?.views || 0),
            likes: Number(info.metrics?.likes || 0),
            comments: Number(info.metrics?.comments || 0),
            shares: Number(info.metrics?.shares || 0),
            fetched_at: info.metrics?.fetched_at || null
          }
        })
      }
    }

    uploads.sort((a, b) => (Date.parse(b.published_at || '') || 0) - (Date.parse(a.published_at || '') || 0))
    const sliced = uploads.slice(0, limit)
    const totals = sliced.reduce(
      (acc, u) => {
        acc.views += u.metrics.views
        acc.likes += u.metrics.likes
        acc.comments += u.metrics.comments
        if (u.provider === 'instagram') acc.ig_views += u.metrics.views
        if (u.provider === 'youtube') acc.yt_views += u.metrics.views
        return acc
      },
      { views: 0, likes: 0, comments: 0, ig_views: 0, yt_views: 0 }
    )

    return {
      ok: true,
      command: 'posts recent',
      mode,
      source,
      count: sliced.length,
      totals,
      items: sliced
    }
  }

  if (action === 'create') {
    const execMode = requireConfirmOrDryRun(flags, 'posts create')

    const slug = String(flags.slug || '').trim().toLowerCase()
    const title = String(flags.title || '').trim()
    const caption = String(flags.caption || '').trim()
    const rawPlatforms = String(flags.platforms || '').trim()

    if (!slug || !SLUG_RE.test(slug)) {
      throw new Error('Geçerli bir --slug gerekli (küçük harf, rakam, tire veya alt çizgi, maks 80 karakter).')
    }
    if (!title || title.length > 140) {
      throw new Error('--title 1–140 karakter arasında olmalıdır.')
    }
    if (!caption || caption.length > 2200) {
      throw new Error('--caption 1–2200 karakter arasında olmalıdır.')
    }
    if (!rawPlatforms) {
      throw new Error('En az bir platform gerekli: --platforms instagram_reels,youtube_shorts')
    }

    const targetPlatforms = []
    for (const part of rawPlatforms.split(',')) {
      const norm = normalizePlatform(part)
      if (!norm) {
        throw new Error(`Geçersiz platform "${part.trim()}". Geçerliler: ${POST_PLATFORMS.join(', ')}`)
      }
      if (!targetPlatforms.includes(norm)) targetPlatforms.push(norm)
    }

    const mediaUrl = flags['media-url'] ? validateHttpsUrl(String(flags['media-url']), 600) : ''
    if (flags['media-url'] && !mediaUrl) {
      throw new Error('--media-url geçerli bir https:// adresi olmalıdır.')
    }

    const scheduledAtRaw = flags['scheduled-at'] ? String(flags['scheduled-at']).trim() : ''
    const scheduledDateRaw = flags['scheduled-date'] ? String(flags['scheduled-date']).trim() : ''
    if (scheduledDateRaw && !DATE_RE.test(scheduledDateRaw)) {
      throw new Error('--scheduled-date YYYY-AA-GG biçiminde olmalıdır.')
    }

    const hasRealHuman = Boolean(flags['has-real-human'])
    const aiDisclosure = Boolean(flags['ai-disclosure'])
    const contentFormat = flags['content-format']
      ? String(flags['content-format']).trim()
      : (hasRealHuman ? 'real_human_camera' : 'animation_story')
    if (!CONTENT_FORMATS.includes(contentFormat)) {
      throw new Error(`Geçersiz --content-format. Geçerliler: ${CONTENT_FORMATS.join(', ')}`)
    }

    const status = flags.status
      ? String(flags.status).trim().toLowerCase()
      : (scheduledAtRaw ? 'planlandi' : 'hazir')
    if (!POST_STATUSES.includes(status)) {
      throw new Error(`Geçersiz --status "${status}". Geçerliler: ${POST_STATUSES.join(', ')}`)
    }

    const pillar = String(flags.pillar || (hasRealHuman ? 'Gerçek Tesis' : 'Kısa Film')).trim().slice(0, 48)
    const hashtags = String(flags.hashtags || '').trim().slice(0, 600)
    const ytTitle = flags['youtube-title'] ? String(flags['youtube-title']).trim().slice(0, 100) : ''
    const ytTags = flags['youtube-tags'] ? sanitizeYouTubeTags(String(flags['youtube-tags']), []) : []

    let existingPosts = []
    try {
      const loaded = await fetchAllPosts(ctx)
      existingPosts = loaded.posts
    } catch {
      existingPosts = []
    }

    const parsedSchedMs = scheduledAtRaw ? Date.parse(scheduledAtRaw) : NaN
    const normalizedScheduledAt = Number.isFinite(parsedSchedMs) ? new Date(parsedSchedMs).toISOString() : ''
    const scheduledDate = scheduledDateRaw || (normalizedScheduledAt ? toTrtDate(normalizedScheduledAt) : '') || null
    const platformOverrides = {
      has_real_human: hasRealHuman,
      ai_disclosure: aiDisclosure,
      content_format: contentFormat,
      ...(normalizedScheduledAt ? { scheduled_at: normalizedScheduledAt } : {}),
      ...(ytTitle ? { youtube_title: ytTitle } : {}),
      ...(ytTags.length ? { youtube_tags: ytTags } : {})
    }

    const candidatePayload = {
      action: 'save_post',
      slug,
      platform: targetPlatforms[0],
      target_platforms: targetPlatforms,
      pillar,
      title,
      caption,
      hashtags,
      campaign_slug: slug,
      scheduled_date: scheduledDate,
      status,
      media_url: mediaUrl,
      media_type: mediaUrl ? inferMediaTypeFromUrl(mediaUrl) : '',
      platform_overrides: platformOverrides
    }

    const banShield = validateBanShield({
      candidate: {
        ...candidatePayload,
        has_real_human: hasRealHuman,
        ai_disclosure: aiDisclosure,
        scheduled_at: scheduledAtRaw || null
      },
      existingPosts,
      nowMs: ctx.nowMs
    })

    if (!banShield.ok && !flags['allow-override-ban-shield']) {
      return {
        ok: false,
        exitCode: 3,
        command: 'posts create',
        dry_run: execMode === 'dry-run',
        error: banShield.violations.map(v => v.message).join(' | '),
        ban_shield: banShield,
        planned_payload: candidatePayload
      }
    }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'posts create',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        ban_shield: banShield,
        planned_payload: candidatePayload
      }
    }

    if (ctx.useAdminApi(true)) {
      const created = await ctx.callAdminApi('pinset-social', 'POST', candidatePayload)
      return {
        ok: true,
        command: 'posts create',
        mode: 'api',
        ban_shield: banShield,
        post: created
      }
    }

    const sql = ctx.getSql(false)
    const rows = await sql(
      `INSERT INTO pinset_social_posts (
         slug, platform, pillar, title, hook, visual_brief, script,
         caption, hashtags, campaign_slug, scheduled_date, status, live_url,
         featured_on_site, target_platforms, media_url, media_type, cover_url, platform_overrides
       ) VALUES (
         $1, $2, $3, $4, '', '', '',
         $5, $6, $7, $8, $9, '',
         false, $10, $11, $12, '', $13::jsonb
       )
       RETURNING id, slug, platform, target_platforms, pillar, title, status, scheduled_date::text AS scheduled_date, media_url, platform_overrides`,
      [
        candidatePayload.slug,
        candidatePayload.platform,
        candidatePayload.pillar,
        candidatePayload.title,
        candidatePayload.caption,
        candidatePayload.hashtags,
        candidatePayload.campaign_slug,
        candidatePayload.scheduled_date,
        candidatePayload.status,
        candidatePayload.target_platforms,
        candidatePayload.media_url,
        candidatePayload.media_type,
        JSON.stringify(candidatePayload.platform_overrides)
      ]
    )
    return {
      ok: true,
      command: 'posts create',
      mode: 'direct',
      ban_shield: banShield,
      post: rows[0] || candidatePayload
    }
  }

  if (action === 'retry') {
    const execMode = requireConfirmOrDryRun(flags, 'posts retry')
    const id = String(flags.id || '').trim()
    const platform = normalizePlatform(flags.platform)
    if (!id || !UUID_RE.test(id)) {
      throw new Error('Geçerli bir UUID --id gerekli.')
    }
    if (!platform) {
      throw new Error(`Geçerli bir --platform gerekli (${POST_PLATFORMS.join(', ')}).`)
    }

    const force = Boolean(flags.force)
    let existingPost = null
    try {
      const loaded = await fetchAllPosts(ctx)
      existingPost = loaded.posts.find(p => String(p.id) === id) || null
    } catch {
      existingPost = null
    }

    if (existingPost && !force) {
      const entry = parseJsonObject(existingPost.publish_results)[platform]
      if (entry?.status === 'deferred_quota' && entry?.retry_after) {
        const retryMs = Date.parse(entry.retry_after)
        if (Number.isFinite(retryMs) && retryMs > ctx.nowMs) {
          return {
            ok: false,
            exitCode: 3,
            command: 'posts retry',
            dry_run: execMode === 'dry-run',
            code: 'DEFERRED_QUOTA_ACTIVE',
            error: `Bu gönderi ${entry.retry_after} tarihine kadar kota soğumasında (deferred_quota). Zorlamak için --force ekleyin.`,
            post_id: id,
            platform,
            retry_after: entry.retry_after
          }
        }
      }
    }

    const planned = {
      action: 'publish_multi',
      id,
      targets: [platform],
      mode: 'auto',
      force_republish: force
    }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'posts retry',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        post_slug: existingPost?.slug || null,
        planned_payload: planned
      }
    }

    if (ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-social', 'POST', planned)
      return {
        ok: Boolean(res?.ok !== false),
        command: 'posts retry',
        mode: 'api',
        result: res
      }
    }

    // Direct DB + Platform API retry
    const sql = ctx.getSql(false)
    const rows = await sql(
      'SELECT id, slug, title, caption, hashtags, media_url, media_type, platform_overrides, publish_results, status, live_url FROM pinset_social_posts WHERE id = $1 LIMIT 1',
      [id]
    )
    const post = rows[0]
    if (!post) throw new Error(`Gönderi bulunamadı: ${id}`)
    if (!post.media_url) throw new Error('Yeniden denemek için gönderide media_url tanımlı olmalıdır.')

    const ov = parseJsonObject(post.platform_overrides)
    const pr = parseJsonObject(post.publish_results)
    let entry

    if (platform === 'youtube_shorts') {
      const mediaRes = await ctx.fetchImpl(post.media_url, { method: 'GET', signal: AbortSignal.timeout(20000) })
      if (!mediaRes.ok) throw new Error(`Video R2 üzerinden indirilemedi (HTTP ${mediaRes.status}).`)
      const bytes = Buffer.from(await mediaRes.arrayBuffer())
      const ytTitleBase = String(ov.youtube_title || post.title || 'Pinset Mantar').trim()
      const ytTitle = /#shorts\b/i.test(ytTitleBase) ? ytTitleBase.slice(0, 100) : `${ytTitleBase} #Shorts`.slice(0, 100)
      const ytDescBase = String(ov.captions?.youtube_shorts || post.caption || post.title || '').trim()
      const ytDesc = [ytDescBase, post.hashtags || '', '#Shorts'].filter(Boolean).join('\n\n').slice(0, 5000)
      const meta = {
        snippet: {
          title: ytTitle,
          description: ytDesc,
          tags: sanitizeYouTubeTags(ov.youtube_tags || []),
          categoryId: '22'
        },
        status: {
          privacyStatus: ['public', 'unlisted', 'private'].includes(ov.youtube_privacy) ? ov.youtube_privacy : 'public',
          selfDeclaredMadeForKids: false
        }
      }
      const { res: initRes, json: initJson, auth } = await ctx.ytFetch(
        'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=UTF-8',
            'X-Upload-Content-Type': mediaRes.headers?.get?.('content-type') || 'video/mp4',
            'X-Upload-Content-Length': String(bytes.byteLength)
          },
          body: JSON.stringify(meta)
        }
      )
      const uploadUrl = initRes.headers?.get?.('location')
      if (!initRes.ok || !uploadUrl) {
        throw new Error(redactSecrets(`YouTube yükleme oturumu açılamadı (${initRes.status}): ${initJson?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      const putRes = await ctx.fetchImpl(uploadUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': mediaRes.headers?.get?.('content-type') || 'video/mp4',
          'Content-Length': String(bytes.byteLength)
        },
        body: bytes,
        signal: AbortSignal.timeout(30000)
      })
      const putJson = await putRes.json().catch(() => ({}))
      if (!putRes.ok || !putJson?.id) {
        throw new Error(redactSecrets(`YouTube video yüklemesi başarısız (${putRes.status}): ${putJson?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      const vid = String(putJson.id)
      entry = {
        ok: true,
        status: 'published',
        external_id: vid,
        url: `https://youtube.com/shorts/${vid}`,
        published_at: new Date(ctx.nowMs).toISOString(),
        error: ''
      }
    } else if (platform === 'instagram_reels' || platform === 'instagram_story') {
      const igAuth = await ctx.resolveMetaAuth()
      if (!igAuth.token) throw new Error('Instagram erişim anahtarı bulunamadı.')
      const isStory = platform === 'instagram_story'
      const params = new URLSearchParams({
        media_type: isStory ? 'STORIES' : 'REELS',
        video_url: post.media_url
      })
      if (!isStory) {
        params.set('caption', [post.caption || post.title, post.hashtags || ''].filter(Boolean).join('\n\n').slice(0, 2200))
        params.set('share_to_feed', ov.instagram_share_to_feed === false ? 'false' : 'true')
      }
      const cRes = await ctx.fetchImpl(`${igAuth.apiBase}/${encodeURIComponent(igAuth.igUserId)}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${igAuth.token}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: params.toString(),
        signal: AbortSignal.timeout(15000)
      })
      const cJson = await cRes.json().catch(() => ({}))
      if (!cRes.ok || !cJson?.id) {
        throw new Error(redactSecrets(`Instagram kapsayıcı hatası (${cRes.status}): ${cJson?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      const pRes = await ctx.fetchImpl(`${igAuth.apiBase}/${encodeURIComponent(igAuth.igUserId)}/media_publish`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${igAuth.token}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({ creation_id: String(cJson.id) }).toString(),
        signal: AbortSignal.timeout(15000)
      })
      const pJson = await pRes.json().catch(() => ({}))
      if (!pRes.ok || !pJson?.id) {
        entry = {
          ok: true,
          status: 'preparing',
          container_id: String(cJson.id),
          external_id: String(cJson.id),
          url: '',
          published_at: null,
          warning: redactSecrets(pJson?.error?.message || 'Meta video işleme sürüyor.', ctx.secrets)
        }
      } else {
        entry = {
          ok: true,
          status: 'published',
          external_id: String(pJson.id),
          url: String(pJson.permalink || ''),
          published_at: new Date(ctx.nowMs).toISOString(),
          error: ''
        }
      }
    } else {
      throw new Error(`Doğrudan retry şu an youtube_shorts, instagram_reels ve instagram_story için desteklenir; ${platform} için Admin API (--bearer) kullanın.`)
    }

    const nextResults = { ...pr, [platform]: entry }
    await sql(
      'UPDATE pinset_social_posts SET publish_results = $1::jsonb, edited = now() WHERE id = $2',
      [JSON.stringify(nextResults), id]
    )
    return {
      ok: true,
      command: 'posts retry',
      mode: 'direct',
      post_id: id,
      platform,
      result: entry
    }
  }

  if (action === 'sync-metrics') {
    const execMode = requireConfirmOrDryRun(flags, 'posts sync-metrics')
    const singleId = flags.id ? String(flags.id).trim() : ''
    if (singleId && !UUID_RE.test(singleId)) {
      throw new Error('Geçersiz UUID --id.')
    }

    const planned = { action: 'sync_metrics', ...(singleId ? { id: singleId } : {}) }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'posts sync-metrics',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        planned_payload: planned
      }
    }

    if (ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-social', 'POST', planned)
      return {
        ok: true,
        command: 'posts sync-metrics',
        mode: 'api',
        updated_count: res.updated_count ?? 0,
        finalized_targets: res.finalized_targets || [],
        warnings: res.warnings || []
      }
    }

    // Direct mode: sync YouTube + Instagram metrics for published posts in Neon DB
    const sql = ctx.getSql(false)
    const rows = singleId
      ? await sql('SELECT id, slug, title, publish_results FROM pinset_social_posts WHERE id = $1', [singleId])
      : await sql("SELECT id, slug, title, publish_results FROM pinset_social_posts WHERE publish_results::text LIKE '%external_id%' LIMIT 40", [])

    const warnings = []
    let updatedCount = 0
    const ytIds = []
    const igEntries = []

    for (const row of rows) {
      const pr = parseJsonObject(row.publish_results)
      if (pr.youtube_shorts?.external_id && isPublishedEntry(pr.youtube_shorts)) {
        ytIds.push({ row, id: String(pr.youtube_shorts.external_id) })
      }
      for (const k of ['instagram_reels', 'instagram_story', 'instagram_carousel']) {
        if (pr[k]?.external_id && isPublishedEntry(pr[k])) {
          igEntries.push({ row, target: k, id: String(pr[k].external_id) })
        }
      }
    }

    const ytStats = new Map()
    if (ytIds.length) {
      try {
        const idsParam = [...new Set(ytIds.map(x => x.id))].slice(0, 50).join(',')
        const { res, json } = await ctx.ytFetch(`${YT_API_BASE}/videos?part=statistics&id=${encodeURIComponent(idsParam)}`)
        if (res.ok && Array.isArray(json?.items)) {
          for (const item of json.items) {
            ytStats.set(String(item.id), {
              views: Number(item.statistics?.viewCount || 0),
              likes: Number(item.statistics?.likeCount || 0),
              comments: Number(item.statistics?.commentCount || 0),
              shares: 0,
              fetched_at: new Date(ctx.nowMs).toISOString()
            })
          }
        } else {
          warnings.push(`YouTube metrikleri alınamadı (HTTP ${res.status}).`)
        }
      } catch (err) {
        warnings.push(`YouTube metrik hatası: ${redactSecrets(err.message, ctx.secrets)}`)
      }
    }

    const igStats = new Map()
    if (igEntries.length) {
      const igAuth = await ctx.resolveMetaAuth()
      if (igAuth.token) {
        await Promise.all(igEntries.slice(0, 15).map(async item => {
          try {
            const url = `${igAuth.apiBase}/${encodeURIComponent(item.id)}?fields=like_count,comments_count`
            const r = await ctx.fetchImpl(url, {
              headers: { Authorization: `Bearer ${igAuth.token}`, Accept: 'application/json' },
              signal: AbortSignal.timeout(10000)
            })
            const j = await r.json().catch(() => ({}))
            if (r.ok && !j?.error) {
              igStats.set(item.id, {
                likes: Number(j.like_count || 0),
                comments: Number(j.comments_count || 0),
                fetched_at: new Date(ctx.nowMs).toISOString()
              })
            }
          } catch {}
        }))
      } else {
        warnings.push('Instagram erişim anahtarı bulunamadı; IG metrikleri atlandı.')
      }
    }

    for (const row of rows) {
      const pr = parseJsonObject(row.publish_results)
      let changed = false
      const ytId = String(pr.youtube_shorts?.external_id || '')
      if (ytId && ytStats.has(ytId)) {
        pr.youtube_shorts = { ...pr.youtube_shorts, metrics: ytStats.get(ytId) }
        changed = true
      }
      for (const k of ['instagram_reels', 'instagram_story', 'instagram_carousel']) {
        const igId = String(pr[k]?.external_id || '')
        if (igId && igStats.has(igId)) {
          const prevM = pr[k].metrics || {}
          pr[k] = { ...pr[k], metrics: { ...prevM, ...igStats.get(igId) } }
          changed = true
        }
      }
      if (changed) {
        await sql(
          'UPDATE pinset_social_posts SET publish_results = $1::jsonb, edited = now() WHERE id = $2',
          [JSON.stringify(pr), row.id]
        )
        updatedCount++
      }
    }

    return {
      ok: true,
      command: 'posts sync-metrics',
      mode: 'direct',
      checked_posts: rows.length,
      updated_count: updatedCount,
      warnings
    }
  }

  throw new Error(`Bilinmeyen posts alt komutu: "${action}". Kullanılabilir: list, recent, create, retry, sync-metrics`)
}

// ---------------------------------------------------------------------------
// Videos & Catalog
// ---------------------------------------------------------------------------

async function headCheckUrl(url, fetchImpl) {
  if (!url) return { ok: false, status: 0, error: 'URL tanımlı değil' }
  try {
    const res = await fetchImpl(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) })
    const len = res.headers?.get?.('content-length')
    return {
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      content_length: len ? Number(len) : null,
      content_type: res.headers?.get?.('content-type') || null,
      etag: res.headers?.get?.('etag') || null
    }
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || 'HEAD isteği başarısız' }
  }
}

function enrichCatalogVideo(item) {
  const isV2Remaster = V2_REMASTERED_SLUGS.has(item.id)
  const cdnUrl = item.cdn_url || null
  const catalogHasV2 = Boolean(cdnUrl && cdnUrl.includes('?v=2'))
  const effectiveUrl = cdnUrl
    ? (isV2Remaster && !catalogHasV2 ? `${cdnUrl}?v=2` : cdnUrl)
    : null
  return {
    id: item.id,
    episode_code: item.episode_code || null,
    title: item.title,
    series_slug: item.series_slug,
    series_label: item.series_label,
    category: item.category,
    season: item.season ?? null,
    duration_sec: item.duration_sec ?? null,
    size_bytes: item.size_bytes ?? 0,
    size_mb: item.size_bytes ? round2(item.size_bytes / (1024 * 1024)) : 0,
    virality_score: item.virality_score ?? null,
    qa_status: item.qa_status || '',
    r2_key: item.r2_key || null,
    r2_uploaded: Boolean(cdnUrl),
    cdn_url: cdnUrl,
    v2_remastered: isV2Remaster,
    catalog_has_v2_query: catalogHasV2,
    effective_r2_url: effectiveUrl
  }
}

async function handleVideos(parsed, ctx) {
  const { action, positionals, flags } = parsed
  const catalog = ctx.loadCatalog()
  const rawItems = Array.isArray(catalog?.items) ? catalog.items : []

  if (action === 'list') {
    const seriesFilter = flags.series ? String(flags.series).trim().toLowerCase() : ''
    const catFilter = flags.category ? String(flags.category).trim().toLowerCase() : ''
    let items = rawItems.map(enrichCatalogVideo)
    if (seriesFilter) {
      items = items.filter(v => v.series_slug.toLowerCase() === seriesFilter || v.series_slug.toLowerCase().includes(seriesFilter))
    }
    if (catFilter) {
      items = items.filter(v => v.category.toLowerCase() === catFilter)
    }
    if (flags['check-urls']) {
      const checks = await Promise.all(items.map(v => headCheckUrl(v.effective_r2_url, ctx.fetchImpl)))
      items = items.map((v, i) => ({ ...v, url_check: checks[i] }))
    }
    return {
      ok: true,
      command: 'videos list',
      generated_at: catalog?.generated_at || null,
      count: items.length,
      r2_uploaded_count: items.filter(v => v.r2_uploaded).length,
      v2_remastered_count: items.filter(v => v.v2_remastered).length,
      items
    }
  }

  if (action === 'inspect') {
    const slugQuery = String(positionals[2] || flags.slug || '').trim().toLowerCase()
    if (!slugQuery) {
      throw new Error('Kullanım: videos inspect <slug> [--check-urls]')
    }
    const found = rawItems.find(
      v => v.id.toLowerCase() === slugQuery || String(v.episode_code || '').toLowerCase() === slugQuery
    )
    if (!found) {
      throw new Error(`Katalogda video bulunamadı: "${slugQuery}"`)
    }
    const video = enrichCatalogVideo(found)
    if (flags['check-urls']) {
      video.url_check = await headCheckUrl(video.effective_r2_url, ctx.fetchImpl)
    }
    return {
      ok: true,
      command: 'videos inspect',
      video
    }
  }

  throw new Error(`Bilinmeyen videos alt komutu: "${action}". Kullanılabilir: list, inspect`)
}

// ---------------------------------------------------------------------------
// Comments (Instagram + YouTube)
// ---------------------------------------------------------------------------

async function handleComments(parsed, ctx) {
  const { action, flags } = parsed

  if (action === 'list') {
    const platform = String(flags.platform || 'all').trim().toLowerCase()
    if (!['all', 'instagram', 'youtube'].includes(platform)) {
      throw new Error('--platform yalnızca instagram, youtube veya all olabilir.')
    }
    const unansweredOnly = Boolean(flags.unanswered)
    const limit = Math.max(1, Math.min(100, Number(flags.limit) || 30))

    let comments = []
    let warnings = []
    let mode = 'direct'

    if (ctx.useAdminApi(true)) {
      mode = 'api'
      const data = await ctx.callAdminApi('pinset-comments', 'GET')
      comments = Array.isArray(data?.comments) ? data.comments : []
      warnings = Array.isArray(data?.warnings) ? data.warnings : []
    } else {
      const conns = await ctx.loadConnections(true)
      const igAuth = await ctx.resolveMetaAuth()
      const handle = igAuth.handle || 'pinset.mantar'

      if (platform === 'all' || platform === 'instagram') {
        const sql = ctx.getSql(true)
        let igMediaList = []
        if (sql) {
          const rows = await sql(
            'SELECT title, live_url, publish_results FROM pinset_social_posts ORDER BY edited DESC LIMIT 40',
            []
          )
          const seen = new Set()
          for (const row of rows) {
            const pr = parseJsonObject(row.publish_results)
            for (const k of ['instagram_reels', 'instagram_carousel', 'instagram']) {
              const info = pr[k]
              const id = String(info?.external_id || '').trim()
              if (id && !seen.has(id) && isPublishedEntry(info)) {
                seen.add(id)
                igMediaList.push({ media_id: id, media_title: row.title || 'IG', media_url: info.url || row.live_url || '' })
              }
            }
          }
          igMediaList = igMediaList.slice(0, 10)
        }
        if (!igAuth.token) {
          warnings.push('Instagram erişim anahtarı bulunamadı.')
        } else {
          if (!igMediaList.length) {
            try {
              const mRes = await ctx.fetchImpl(
                `${igAuth.apiBase}/${encodeURIComponent(igAuth.igUserId)}/media?fields=id,caption,permalink&limit=10`,
                { headers: { Authorization: `Bearer ${igAuth.token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) }
              )
              const mJson = await mRes.json().catch(() => ({}))
              if (mRes.ok && Array.isArray(mJson?.data)) {
                igMediaList = mJson.data.map(m => ({
                  media_id: String(m.id),
                  media_title: String(m.caption || 'Instagram').split(/\r?\n/)[0].slice(0, 60),
                  media_url: String(m.permalink || '')
                }))
              }
            } catch {}
          }
          if (igMediaList.length) {
            const settled = await Promise.all(igMediaList.map(async media => {
              const url = `${igAuth.apiBase}/${encodeURIComponent(media.media_id)}/comments?fields=id,text,username,timestamp,like_count,hidden,replies{id,text,username,timestamp,like_count}&limit=25`
              const res = await ctx.fetchImpl(url, {
                headers: { Authorization: `Bearer ${igAuth.token}`, Accept: 'application/json' },
                signal: AbortSignal.timeout(10000)
              })
              const json = await res.json().catch(() => ({}))
              if (!res.ok || json?.error) return []
              return (Array.isArray(json?.data) ? json.data : []).map(item => {
                const replies = (Array.isArray(item?.replies?.data) ? item.replies.data : []).map(r => ({
                  id: String(r.id || ''),
                  author: String(r.username || ''),
                  text: String(r.text || ''),
                  timestamp: String(r.timestamp || '')
                }))
                const repliedByOwner = replies.some(r => {
                  const a = r.author.replace(/^@+/, '').toLowerCase()
                  return a === handle || a === 'pinset.mantar'
                })
                return {
                  id: String(item.id || ''),
                  platform: 'instagram',
                  media_id: media.media_id,
                  media_title: media.media_title,
                  media_url: media.media_url,
                  author: String(item.username || ''),
                  text: String(item.text || ''),
                  timestamp: String(item.timestamp || ''),
                  like_count: Number(item.like_count || 0),
                  hidden: Boolean(item.hidden),
                  replied_by_owner: repliedByOwner,
                  replies
                }
              })
            }))
            for (const list of settled) comments.push(...list)
          }
        }
      }

      if (platform === 'all' || platform === 'youtube') {
        try {
          const ytChannelId = conns?.youtube?.account_id || ctx.readEnv('YOUTUBE_CHANNEL_ID') || DEFAULT_YOUTUBE_CHANNEL_ID
          const url = `${YT_API_BASE}/commentThreads?part=snippet,replies&allThreadsRelatedToChannelId=${encodeURIComponent(ytChannelId)}&maxResults=${Math.min(50, limit)}&order=time`
          const { res, json } = await ctx.ytFetch(url)
          if (res.ok && !json?.error) {
            for (const th of Array.isArray(json?.items) ? json.items : []) {
              const top = th?.snippet?.topLevelComment
              const sn = top?.snippet || {}
              const vid = String(th?.snippet?.videoId || sn?.videoId || '')
              const replies = (Array.isArray(th?.replies?.comments) ? th.replies.comments : []).map(r => ({
                id: String(r.id || ''),
                author: String(r.snippet?.authorDisplayName || ''),
                text: String(r.snippet?.textOriginal ?? r.snippet?.textDisplay ?? ''),
                timestamp: String(r.snippet?.publishedAt || ''),
                _channelId: String(r.snippet?.authorChannelId?.value || '')
              }))
              const repliedByOwner = replies.some(
                r => r._channelId === ytChannelId || r.author.toLowerCase().trim() === 'pinset mantar'
              )
              comments.push({
                id: String(top?.id || th?.id || ''),
                platform: 'youtube',
                media_id: vid,
                media_title: 'YouTube Videosu',
                media_url: vid ? `https://www.youtube.com/watch?v=${vid}` : '',
                author: String(sn.authorDisplayName || ''),
                text: String(sn.textOriginal ?? sn.textDisplay ?? ''),
                timestamp: String(sn.publishedAt || ''),
                like_count: Number(sn.likeCount || 0),
                hidden: false,
                replied_by_owner: repliedByOwner,
                replies: replies.map(({ _channelId, ...rest }) => rest)
              })
            }
          } else {
            warnings.push(`YouTube yorumları okunamadı (HTTP ${res.status}): ${redactSecrets(json?.error?.message || '', ctx.secrets)}`)
          }
        } catch (err) {
          warnings.push(redactSecrets(err.message, ctx.secrets))
        }
      }
    }

    comments.sort((a, b) => (Date.parse(b.timestamp || '') || 0) - (Date.parse(a.timestamp || '') || 0))
    if (platform !== 'all') {
      comments = comments.filter(c => c.platform === platform)
    }
    if (unansweredOnly) {
      comments = comments.filter(c => !c.replied_by_owner && !c.hidden)
    }
    const sliced = comments.slice(0, limit)
    return {
      ok: true,
      command: 'comments list',
      mode,
      count: sliced.length,
      total_matched: comments.length,
      unanswered_count: sliced.filter(c => !c.replied_by_owner && !c.hidden).length,
      warnings,
      comments: sliced
    }
  }

  if (action === 'reply') {
    const execMode = requireConfirmOrDryRun(flags, 'comments reply')
    const platform = String(flags.platform || '').trim().toLowerCase()
    const commentId = String(flags.id || '').trim()
    const text = String(flags.text || '').trim()

    if (platform !== 'instagram' && platform !== 'youtube') {
      throw new Error('--platform yalnızca instagram veya youtube olabilir.')
    }
    if (!COMMENT_ID_RE.test(commentId)) {
      throw new Error('Geçerli bir --id (yorum kimliği) gerekli.')
    }
    if (!text || text.length > 1000) {
      throw new Error('--text 1–1000 karakter arasında olmalıdır.')
    }

    const planned = { action: 'reply', platform, comment_id: commentId, text }
    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'comments reply',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        planned_payload: planned
      }
    }

    if (ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-comments', 'POST', planned)
      return { ok: true, command: 'comments reply', mode: 'api', ...res }
    }

    if (platform === 'instagram') {
      const igAuth = await ctx.resolveMetaAuth()
      if (!igAuth.token) throw new Error('Instagram erişim anahtarı bulunamadı.')
      const res = await ctx.fetchImpl(`${igAuth.apiBase}/${encodeURIComponent(commentId)}/replies`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${igAuth.token}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json'
        },
        body: new URLSearchParams({ message: text }).toString(),
        signal: AbortSignal.timeout(12000)
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || json?.error) {
        throw new Error(redactSecrets(`Instagram yanıt hatası (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      return { ok: true, command: 'comments reply', mode: 'direct', platform: 'instagram', comment_id: commentId, reply_id: String(json.id || '') }
    }

    const { res, json } = await ctx.ytFetch(`${YT_API_BASE}/comments?part=snippet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snippet: { parentId: commentId, textOriginal: text } })
    })
    if (!res.ok || json?.error) {
      throw new Error(redactSecrets(`YouTube yanıt hatası (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }
    return { ok: true, command: 'comments reply', mode: 'direct', platform: 'youtube', comment_id: commentId, reply_id: String(json.id || '') }
  }

  if (action === 'hide') {
    const execMode = requireConfirmOrDryRun(flags, 'comments hide')
    const platform = String(flags.platform || '').trim().toLowerCase()
    const commentId = String(flags.id || '').trim()
    const hide = !flags.unhide

    if (platform !== 'instagram' && platform !== 'youtube') {
      throw new Error('--platform yalnızca instagram veya youtube olabilir.')
    }
    if (!COMMENT_ID_RE.test(commentId)) {
      throw new Error('Geçerli bir --id (yorum kimliği) gerekli.')
    }

    const planned = platform === 'instagram'
      ? { action: 'hide_ig', platform: 'instagram', comment_id: commentId, hide }
      : { action: 'setModerationStatus', platform: 'youtube', comment_id: commentId, moderationStatus: hide ? 'heldForReview' : 'published' }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'comments hide',
        dry_run: true,
        mode: ctx.useAdminApi(platform === 'instagram') ? 'api' : 'direct',
        planned_payload: planned
      }
    }

    if (platform === 'instagram' && ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-comments', 'POST', { action: 'hide_ig', comment_id: commentId, hide })
      return { ok: true, command: 'comments hide', mode: 'api', ...res }
    }

    if (platform === 'instagram') {
      const igAuth = await ctx.resolveMetaAuth()
      if (!igAuth.token) throw new Error('Instagram erişim anahtarı bulunamadı.')
      const res = await ctx.fetchImpl(`${igAuth.apiBase}/${encodeURIComponent(commentId)}?hide=${hide ? 'true' : 'false'}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${igAuth.token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(12000)
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || json?.error) {
        throw new Error(redactSecrets(`Instagram gizleme hatası (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      return { ok: true, command: 'comments hide', mode: 'direct', platform: 'instagram', comment_id: commentId, hidden: hide }
    }

    // YouTube comment moderation in Direct mode
    const modStatus = hide ? 'heldForReview' : 'published'
    const { res, json } = await ctx.ytFetch(
      `${YT_API_BASE}/comments/setModerationStatus?id=${encodeURIComponent(commentId)}&moderationStatus=${modStatus}`,
      { method: 'POST' }
    )
    if (!res.ok && res.status !== 204) {
      throw new Error(redactSecrets(`YouTube gizleme hatası (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }
    return { ok: true, command: 'comments hide', mode: 'direct', platform: 'youtube', comment_id: commentId, hidden: hide, moderation_status: modStatus }
  }

  throw new Error(`Bilinmeyen comments alt komutu: "${action}". Kullanılabilir: list, reply, hide`)
}

// ---------------------------------------------------------------------------
// Ads (Meta v23.0 + Google Ads v26)
// ---------------------------------------------------------------------------

async function fetchDirectMetaStatus(ctx) {
  const metaAuth = await ctx.resolveMetaAuth()
  const rawAcct = ctx.readEnv('META_AD_ACCOUNT_ID', true)
  const accountId = /^act_\d{5,30}$/i.test(rawAcct)
    ? `act_${rawAcct.slice(4)}`
    : (NUMERIC_ID_RE.test(rawAcct) ? `act_${rawAcct}` : DEFAULT_AD_ACCOUNT_ID)

  if (!metaAuth.token) {
    return {
      connected: false,
      api_version: META_GRAPH_VERSION,
      account_id: accountId,
      error: 'Meta erişim anahtarı bulunamadı (pinset_meta_admin_api_key / META_ADS_ACCESS_TOKEN).'
    }
  }

  const getJson = async (pathname) => {
    const res = await ctx.fetchImpl(`${FB_GRAPH_BASE}${pathname}`, {
      headers: { Authorization: `Bearer ${metaAuth.token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000)
    })
    const json = await res.json().catch(() => ({}))
    return { ok: res.ok && !json?.error, status: res.status, json }
  }

  const enc = encodeURIComponent(accountId)
  const [permRes, acctRes, campsRes, adsetsRes, adsRes, ins7dRes] = await Promise.all([
    getJson('/me/permissions'),
    getJson(`/${enc}?fields=name,account_status,currency,amount_spent,spend_cap,balance`),
    getJson(`/${enc}/campaigns?fields=id,name,objective,status,effective_status,daily_budget,lifetime_budget&limit=50`),
    getJson(`/${enc}/adsets?fields=id,name,campaign_id,status,effective_status,daily_budget&limit=50`),
    getJson(`/${enc}/ads?fields=id,name,adset_id,status,effective_status,creative{id,instagram_permalink_url}&limit=50`),
    getJson(`/${enc}/insights?date_preset=last_7d&level=account&fields=spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm`)
  ])

  const grantedPerms = permRes.ok && Array.isArray(permRes.json?.data)
    ? permRes.json.data.filter(p => p.status === 'granted').map(p => p.permission)
    : []

  if (!acctRes.ok) {
    return {
      connected: false,
      api_version: META_GRAPH_VERSION,
      token_source: metaAuth.source,
      account_id: accountId,
      granted_permissions: grantedPerms,
      error: redactSecrets(acctRes.json?.error?.message || `HTTP ${acctRes.status}`, ctx.secrets)
    }
  }

  const campaigns = (campsRes.ok && Array.isArray(campsRes.json?.data) ? campsRes.json.data : []).map(c => ({
    id: String(c.id),
    name: String(c.name || ''),
    objective: String(c.objective || ''),
    status: String(c.status || ''),
    effective_status: String(c.effective_status || ''),
    daily_budget_usd: centsToUsd(c.daily_budget)
  }))

  const adsets = (adsetsRes.ok && Array.isArray(adsetsRes.json?.data) ? adsetsRes.json.data : []).map(s => ({
    id: String(s.id),
    name: String(s.name || ''),
    campaign_id: String(s.campaign_id || ''),
    status: String(s.status || ''),
    effective_status: String(s.effective_status || ''),
    daily_budget_usd: centsToUsd(s.daily_budget)
  }))

  const ads = (adsRes.ok && Array.isArray(adsRes.json?.data) ? adsRes.json.data : []).map(a => ({
    id: String(a.id),
    name: String(a.name || ''),
    adset_id: String(a.adset_id || ''),
    status: String(a.status || ''),
    effective_status: String(a.effective_status || ''),
    permalink: a.creative?.instagram_permalink_url || ''
  }))

  return {
    connected: true,
    api_version: META_GRAPH_VERSION,
    token_source: metaAuth.source,
    account_id: accountId,
    account_name: acctRes.json?.name || '',
    currency: acctRes.json?.currency || 'USD',
    amount_spent_usd: centsToUsd(acctRes.json?.amount_spent),
    balance_usd: centsToUsd(acctRes.json?.balance),
    active_campaigns: campaigns.filter(c => c.status === 'ACTIVE').length,
    active_ads: ads.filter(a => a.status === 'ACTIVE').length,
    granted_permissions: grantedPerms,
    campaigns,
    adsets,
    ads,
    insights_last_7d: ins7dRes.ok && Array.isArray(ins7dRes.json?.data) ? (ins7dRes.json.data[0] || null) : null
  }
}

async function fetchDirectGoogleAdsStatus(ctx) {
  const rawCust = ctx.readEnv('GOOGLE_ADS_CUSTOMER_ID', true)
  const customerId = rawCust.replace(/[\s-]+/g, '')
  const loginCustomerId = ctx.readEnv('GOOGLE_ADS_LOGIN_CUSTOMER_ID', true).replace(/[\s-]+/g, '')
  const devToken = ctx.readEnv('GOOGLE_ADS_DEVELOPER_TOKEN', true)
  const useYtOAuth = ctx.readEnv('GOOGLE_ADS_USE_YT_OAUTH', true) === '1'
  let refreshToken = ctx.readEnv('GOOGLE_ADS_REFRESH_TOKEN')

  if (!refreshToken && useYtOAuth) {
    const conns = await ctx.loadConnections(true)
    refreshToken = conns?.youtube?.refresh_token || ctx.readEnv('YOUTUBE_REFRESH_TOKEN')
  }

  const missing = []
  if (!customerId || !DIGITS_ONLY_RE.test(customerId)) missing.push('GOOGLE_ADS_CUSTOMER_ID')
  if (!refreshToken) missing.push(useYtOAuth ? 'YouTube/Google OAuth refresh_token' : 'GOOGLE_ADS_REFRESH_TOKEN')
  if (!ctx.readEnv('YOUTUBE_CLIENT_ID', true)) missing.push('YOUTUBE_CLIENT_ID')
  if (!ctx.readEnv('YOUTUBE_CLIENT_SECRET', true)) missing.push('YOUTUBE_CLIENT_SECRET')

  if (missing.length) {
    return {
      ok: true,
      configured: false,
      api_version: GOOGLE_ADS_API_VERSION,
      missing_env: missing,
      campaigns: [],
      summary: null
    }
  }

  let accessToken = ''
  try {
    accessToken = await ctx.refreshGoogleToken(refreshToken)
  } catch (err) {
    return {
      ok: false,
      configured: true,
      api_version: GOOGLE_ADS_API_VERSION,
      customer_id: customerId,
      error: redactSecrets(err.message, ctx.secrets),
      campaigns: []
    }
  }

  const query = [
    'SELECT',
    '  campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type,',
    '  campaign_budget.amount_micros, campaign_budget.total_amount_micros, customer.currency_code,',
    '  metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.video_trueview_views',
    'FROM campaign',
    "WHERE segments.date DURING LAST_14_DAYS AND campaign.status != 'REMOVED'"
  ].join('\n')

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
  if (devToken) headers['developer-token'] = devToken
  if (loginCustomerId && DIGITS_ONLY_RE.test(loginCustomerId)) headers['login-customer-id'] = loginCustomerId

  const res = await ctx.fetchImpl(`${GOOGLE_ADS_BASE}/customers/${customerId}/googleAds:searchStream`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(15000)
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    const rawErr = JSON.stringify(json || {})
    const isNotEnabled = /CUSTOMER_NOT_ENABLED/i.test(rawErr)
    const msg = isNotEnabled
      ? 'Google Ads hesabı henüz etkinleştirilmemiş (CUSTOMER_NOT_ENABLED).'
      : redactSecrets(json?.error?.message || `HTTP ${res.status}`, ctx.secrets)
    return {
      ok: false,
      configured: true,
      api_version: GOOGLE_ADS_API_VERSION,
      customer_id: customerId,
      error_code: isNotEnabled ? 'CUSTOMER_NOT_ENABLED' : `HTTP_${res.status}`,
      error: msg,
      campaigns: []
    }
  }

  const rows = Array.isArray(json)
    ? json.flatMap(chunk => (Array.isArray(chunk?.results) ? chunk.results : []))
    : (Array.isArray(json?.results) ? json.results : [])

  const campaigns = rows.map(r => ({
    id: String(r?.campaign?.id || ''),
    name: String(r?.campaign?.name || ''),
    status: String(r?.campaign?.status || ''),
    channel_type: String(r?.campaign?.advertisingChannelType || ''),
    daily_budget: microsToUnits(r?.campaignBudget?.amountMicros ?? r?.campaignBudget?.totalAmountMicros),
    spend: microsToUnits(r?.metrics?.costMicros),
    impressions: Number(r?.metrics?.impressions || 0),
    clicks: Number(r?.metrics?.clicks || 0),
    video_views: Number(r?.metrics?.videoTrueviewViews || 0),
    currency: String(r?.customer?.currencyCode || 'TRY')
  }))

  return {
    ok: true,
    configured: true,
    api_version: GOOGLE_ADS_API_VERSION,
    customer_id: customerId,
    campaigns,
    summary: {
      total_spend: round2(campaigns.reduce((s, c) => s + c.spend, 0)),
      total_impressions: campaigns.reduce((s, c) => s + c.impressions, 0),
      total_clicks: campaigns.reduce((s, c) => s + c.clicks, 0),
      total_video_views: campaigns.reduce((s, c) => s + c.video_views, 0)
    }
  }
}

async function handleAds(parsed, ctx) {
  const { action, flags } = parsed

  if (action === 'status') {
    const platform = String(flags.platform || 'all').trim().toLowerCase()
    if (!['all', 'meta', 'google'].includes(platform)) {
      throw new Error('--platform yalnızca meta, google veya all olabilir.')
    }

    if (ctx.useAdminApi(true)) {
      const data = await ctx.callAdminApi('pinset-ads', 'GET')
      return {
        ok: true,
        command: 'ads status',
        mode: 'api',
        platform,
        ...(platform === 'all' || platform === 'meta'
          ? {
              meta: {
                connected: Boolean(data.connected),
                api_version: data.api_version || META_GRAPH_VERSION,
                account_id: data.account_id,
                amount_spent_usd: data.amount_spent_usd,
                balance_usd: data.account_balance_usd,
                campaigns: data.campaigns || [],
                adsets: data.adsets || [],
                ads: data.ads || [],
                insights: data.insights || null,
                error: data.error || null
              }
            }
          : {}),
        ...(platform === 'all' || platform === 'google' ? { google: data.google_ads || null } : {})
      }
    }

    const [meta, google] = await Promise.all([
      platform === 'all' || platform === 'meta' ? fetchDirectMetaStatus(ctx) : Promise.resolve(undefined),
      platform === 'all' || platform === 'google' ? fetchDirectGoogleAdsStatus(ctx) : Promise.resolve(undefined)
    ])

    return {
      ok: true,
      command: 'ads status',
      mode: 'direct',
      platform,
      ...(meta !== undefined ? { meta } : {}),
      ...(google !== undefined ? { google } : {})
    }
  }

  if (action === 'draft-meta') {
    if (flags.status && String(flags.status).trim().toUpperCase() !== 'PAUSED') {
      const err = new Error('Güvenlik kilidi: ads draft-meta YALNIZCA PAUSED taslak reklam oluşturur; ACTIVE kesinlikle yasaktır.')
      err.code = 'DRAFT_MUST_BE_PAUSED'
      err.exitCode = 2
      throw err
    }

    const execMode = requireConfirmOrDryRun(flags, 'ads draft-meta')

    const reelUrl = validateHttpsUrl(String(flags['reel-url'] || ''), 500)
    const name = String(flags.name || '').trim()
    const dailyBudgetUsd = Number(flags['daily-budget-usd'])
    const adsetId = String(flags['adset-id'] || DEFAULT_ADSET_ID).trim()
    const igMediaIdInput = String(flags['ig-media-id'] || '').trim()
    const objectStoryId = String(flags['object-story-id'] || '').trim()
    const utmUrl = flags['utm-url'] ? validateHttpsUrl(String(flags['utm-url']), 500) : ''

    if (!reelUrl) {
      throw new Error('Geçerli bir https:// --reel-url gerekli.')
    }
    if (!name || name.length > 120) {
      throw new Error('--name 1–120 karakter arasında olmalıdır.')
    }
    if (!Number.isFinite(dailyBudgetUsd) || dailyBudgetUsd < MIN_DAILY_BUDGET_USD || dailyBudgetUsd > MAX_DAILY_BUDGET_USD) {
      throw new Error(`--daily-budget-usd $${MIN_DAILY_BUDGET_USD} ile $${MAX_DAILY_BUDGET_USD} arasında olmalıdır.`)
    }
    if (!NUMERIC_ID_RE.test(adsetId)) {
      throw new Error('Geçerli bir sayısal --adset-id gerekli.')
    }
    if (igMediaIdInput && !NUMERIC_ID_RE.test(igMediaIdInput)) {
      throw new Error('--ig-media-id sayısal olmalıdır.')
    }
    if (objectStoryId && !OBJECT_STORY_ID_RE.test(objectStoryId)) {
      throw new Error('--object-story-id SAYI_SAYI biçiminde olmalıdır.')
    }
    if (flags['utm-url'] && !utmUrl) {
      throw new Error('--utm-url geçerli bir https:// adresi olmalıdır.')
    }

    const shortcode = extractIgShortcode(reelUrl)
    const planned = {
      action: 'create_paused_reel_ad',
      adset_id: adsetId,
      name,
      reel_url: reelUrl,
      shortcode: shortcode || null,
      daily_budget_usd: round2(dailyBudgetUsd),
      daily_budget_cents: Math.round(dailyBudgetUsd * 100),
      ...(igMediaIdInput ? { source_instagram_media_id: igMediaIdInput } : {}),
      ...(objectStoryId ? { object_story_id: objectStoryId } : {}),
      ...(utmUrl ? { utm_url: utmUrl } : {}),
      status: 'PAUSED'
    }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'ads draft-meta',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        enforced_status: 'PAUSED',
        planned_payload: planned
      }
    }

    // Resolve IG media ID from shortcode if not explicitly supplied
    let resolvedIgMediaId = igMediaIdInput
    if (!resolvedIgMediaId && !objectStoryId && shortcode) {
      try {
        const metaAuth = await ctx.resolveMetaAuth()
        if (metaAuth.token) {
          const listRes = await ctx.fetchImpl(
            `${metaAuth.apiBase}/${encodeURIComponent(metaAuth.igUserId)}/media?fields=id,permalink&limit=30`,
            { headers: { Authorization: `Bearer ${metaAuth.token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) }
          )
          const listJson = await listRes.json().catch(() => ({}))
          const hit = (Array.isArray(listJson?.data) ? listJson.data : []).find(
            m => extractIgShortcode(m?.permalink || '') === shortcode
          )
          if (hit?.id) resolvedIgMediaId = String(hit.id)
        }
      } catch {}
    }

    if (!resolvedIgMediaId && !objectStoryId) {
      throw new Error(
        `Reel URL (${reelUrl}) için IG media ID çözümlenemedi. --ig-media-id <id> veya --object-story-id <page_post> belirtin.`
      )
    }

    if (ctx.useAdminApi(true)) {
      const apiBody = {
        action: 'create_paused_reel_ad',
        adset_id: adsetId,
        name,
        ...(objectStoryId ? { object_story_id: objectStoryId } : { source_instagram_media_id: resolvedIgMediaId }),
        ...(utmUrl ? { utm_url: utmUrl } : {})
      }
      const res = await ctx.callAdminApi('pinset-ads', 'POST', apiBody)
      return {
        ok: true,
        command: 'ads draft-meta',
        mode: 'api',
        enforced_status: 'PAUSED',
        requested_daily_budget_usd: round2(dailyBudgetUsd),
        ...res,
        status: 'PAUSED'
      }
    }

    const metaAuth = await ctx.resolveMetaAuth()
    if (!metaAuth.token) throw new Error('Meta erişim anahtarı bulunamadı.')
    const rawAcct = ctx.readEnv('META_AD_ACCOUNT_ID', true)
    const accountId = /^act_\d{5,30}$/i.test(rawAcct)
      ? `act_${rawAcct.slice(4)}`
      : (NUMERIC_ID_RE.test(rawAcct) ? `act_${rawAcct}` : DEFAULT_AD_ACCOUNT_ID)
    const encAcct = encodeURIComponent(accountId)

    const creativePayload = objectStoryId
      ? { name: `${name} - Creative`.slice(0, 140), object_story_id: objectStoryId }
      : {
          name: `${name} - Creative`.slice(0, 140),
          object_id: ctx.readEnv('META_PAGE_ID') || DEFAULT_PAGE_ID,
          instagram_user_id: metaAuth.igUserId || DEFAULT_IG_USER_ID,
          source_instagram_media_id: resolvedIgMediaId
        }
    if (utmUrl) {
      creativePayload.call_to_action = { type: 'LEARN_MORE', value: { link: utmUrl } }
    }

    const crRes = await ctx.fetchImpl(`${FB_GRAPH_BASE}/${encAcct}/adcreatives`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${metaAuth.token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(creativePayload),
      signal: AbortSignal.timeout(15000)
    })
    const crJson = await crRes.json().catch(() => ({}))
    if (!crRes.ok || !crJson?.id) {
      throw new Error(redactSecrets(`Meta kreatif oluşturma hatası (${crRes.status}): ${crJson?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }

    const adPayload = {
      name,
      adset_id: adsetId,
      creative: { creative_id: String(crJson.id) },
      status: 'PAUSED'
    }
    const adRes = await ctx.fetchImpl(`${FB_GRAPH_BASE}/${encAcct}/ads`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${metaAuth.token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(adPayload),
      signal: AbortSignal.timeout(15000)
    })
    const adJson = await adRes.json().catch(() => ({}))
    if (!adRes.ok || !adJson?.id) {
      throw new Error(redactSecrets(`Meta taslak reklam oluşturma hatası (${adRes.status}): ${adJson?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }

    return {
      ok: true,
      command: 'ads draft-meta',
      mode: 'direct',
      enforced_status: 'PAUSED',
      ad_id: String(adJson.id),
      creative_id: String(crJson.id),
      adset_id: adsetId,
      name,
      requested_daily_budget_usd: round2(dailyBudgetUsd),
      status: 'PAUSED'
    }
  }

  if (action === 'toggle-meta') {
    const execMode = requireConfirmOrDryRun(flags, 'ads toggle-meta')
    const entity = String(flags.entity || '').trim().toLowerCase()
    const id = String(flags.id || '').trim()
    const status = String(flags.status || '').trim().toUpperCase()

    if (!['campaign', 'adset', 'ad'].includes(entity)) {
      throw new Error('--entity yalnızca campaign, adset veya ad olabilir.')
    }
    if (!NUMERIC_ID_RE.test(id)) {
      throw new Error('Geçerli bir sayısal --id gerekli.')
    }
    if (status !== 'PAUSED' && status !== 'ACTIVE') {
      throw new Error('--status yalnızca PAUSED veya ACTIVE olabilir.')
    }

    const planned = { action: 'update_status', entity, entity_id: id, status }
    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'ads toggle-meta',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        ...(status === 'ACTIVE' ? { warning: 'DİKKAT: ACTIVE gerçek reklam harcaması başlatır!' } : {}),
        planned_payload: planned
      }
    }

    if (ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-ads', 'POST', { action: 'update_status', entity_id: id, status })
      return { ok: true, command: 'ads toggle-meta', mode: 'api', entity, ...res }
    }

    const metaAuth = await ctx.resolveMetaAuth()
    if (!metaAuth.token) throw new Error('Meta erişim anahtarı bulunamadı.')
    const res = await ctx.fetchImpl(`${FB_GRAPH_BASE}/${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${metaAuth.token}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json'
      },
      body: new URLSearchParams({ status }).toString(),
      signal: AbortSignal.timeout(15000)
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || json?.error) {
      throw new Error(redactSecrets(`Meta durum güncelleme hatası (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }
    return { ok: true, command: 'ads toggle-meta', mode: 'direct', entity, entity_id: id, status }
  }

  throw new Error(`Bilinmeyen ads alt komutu: "${action}". Kullanılabilir: status, draft-meta, toggle-meta`)
}

// ---------------------------------------------------------------------------
// Analytics & Hub (GA4 14d + Realtime + 8-step Funnel + GSC 28d)
// ---------------------------------------------------------------------------

function formatGa4Date(raw) {
  const s = String(raw || '').trim()
  return /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s
}

function isoDateDaysAgo(days, nowMs) {
  return new Date(nowMs - days * 86400 * 1000).toISOString().slice(0, 10)
}

async function handleAnalytics(parsed, ctx) {
  const { action } = parsed
  if (action !== 'overview') {
    throw new Error(`Bilinmeyen analytics alt komutu: "${action}". Kullanılabilir: overview`)
  }

  if (ctx.useAdminApi(true)) {
    const hub = await ctx.callAdminApi('pinset-hub', 'GET')
    return {
      ok: true,
      command: 'analytics overview',
      mode: 'api',
      generated_at: hub.generated_at || new Date(ctx.nowMs).toISOString(),
      ga4: hub.reports?.ga4 || null,
      search_console: hub.reports?.search_console || null,
      social_totals: hub.reports?.social_totals || null,
      game_downloads_7d: hub.reports?.game_downloads_7d || [],
      site_opens_7d: hub.reports?.site_opens_7d || [],
      human_coach: hub.human_coach || null,
      optimization_checks: hub.optimization_checks || []
    }
  }

  // Direct read-only GA4 v1beta + GSC v3
  const rawProp = ctx.readEnv('GA4_PROPERTY_ID', true).replace(/^properties\//i, '').replace(/\s+/g, '')
  const propertyId = PROPERTY_ID_RE.test(rawProp) ? rawProp : ''
  const measurementId = ctx.readEnv('GA4_MEASUREMENT_ID') || DEFAULT_GA4_MEASUREMENT_ID
  const gscSiteUrl = ctx.readEnv('GSC_SITE_URL', true)
  const useYtOAuth = ctx.readEnv('GA4_USE_YT_OAUTH', true) === '1' || ctx.readEnv('GOOGLE_ADS_USE_YT_OAUTH', true) === '1'

  let refreshToken = ctx.readEnv('GOOGLE_ANALYTICS_REFRESH_TOKEN') || ctx.readEnv('GOOGLE_ADS_REFRESH_TOKEN')
  if (!refreshToken && useYtOAuth) {
    const conns = await ctx.loadConnections(true)
    refreshToken = conns?.youtube?.refresh_token || ctx.readEnv('YOUTUBE_REFRESH_TOKEN')
  }

  let ga4 = {
    ok: true,
    configured: false,
    api_version: GA4_API_VERSION,
    property_id: propertyId,
    measurement_id: measurementId,
    realtime_active_users: null,
    summary: null,
    daily_series: [],
    funnel_events: PINSET_FUNNEL_EVENTS.map(e => ({ ...e, count: 0, users: 0 }))
  }
  let search_console = {
    ok: true,
    configured: false,
    site_url: gscSiteUrl,
    summary: null,
    top_queries: []
  }

  if ((propertyId || gscSiteUrl) && refreshToken && ctx.readEnv('YOUTUBE_CLIENT_ID', true) && ctx.readEnv('YOUTUBE_CLIENT_SECRET', true)) {
    const accessToken = await ctx.refreshGoogleToken(refreshToken)
    const postJson = async (url, body) => {
      const res = await ctx.fetchImpl(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12000)
      })
      const json = await res.json().catch(() => null)
      return { ok: res.ok && !json?.error, status: res.status, json }
    }

    if (propertyId) {
      const reportUrl = `${GA4_BASE}/properties/${propertyId}:runReport`
      const realtimeUrl = `${GA4_BASE}/properties/${propertyId}:runRealtimeReport`
      const [dailyRes, eventsRes, realtimeRes] = await Promise.all([
        postJson(reportUrl, {
          dateRanges: [{ startDate: '13daysAgo', endDate: 'today' }],
          dimensions: [{ name: 'date' }],
          metrics: [
            { name: 'activeUsers' },
            { name: 'sessions' },
            { name: 'screenPageViews' },
            { name: 'eventCount' },
            { name: 'keyEvents' }
          ],
          orderBys: [{ dimension: { dimensionName: 'date' }, desc: false }]
        }),
        postJson(reportUrl, {
          dateRanges: [{ startDate: '13daysAgo', endDate: 'today' }],
          dimensions: [{ name: 'eventName' }],
          metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
          dimensionFilter: {
            filter: { fieldName: 'eventName', inListFilter: { values: PINSET_FUNNEL_EVENTS.map(e => e.event_name) } }
          },
          limit: 20
        }),
        postJson(realtimeUrl, { metrics: [{ name: 'activeUsers' }] })
      ])

      if (!dailyRes.ok) {
        ga4 = { ...ga4, ok: false, configured: true, error: redactSecrets(dailyRes.json?.error?.message || `HTTP ${dailyRes.status}`, ctx.secrets) }
      } else {
        const daily_series = (dailyRes.json?.rows || []).map(r => {
          const m = r?.metricValues || []
          return {
            date: formatGa4Date(r?.dimensionValues?.[0]?.value),
            active_users: Number(m[0]?.value || 0),
            sessions: Number(m[1]?.value || 0),
            page_views: Number(m[2]?.value || 0),
            event_count: Number(m[3]?.value || 0),
            key_events: Number(m[4]?.value || 0)
          }
        })
        const summary = daily_series.reduce(
          (acc, d) => ({
            active_users: acc.active_users + d.active_users,
            sessions: acc.sessions + d.sessions,
            page_views: acc.page_views + d.page_views,
            event_count: acc.event_count + d.event_count,
            key_events: acc.key_events + d.key_events
          }),
          { active_users: 0, sessions: 0, page_views: 0, event_count: 0, key_events: 0 }
        )
        const evMap = new Map()
        for (const r of eventsRes.ok ? (eventsRes.json?.rows || []) : []) {
          const name = String(r?.dimensionValues?.[0]?.value || '')
          if (name) {
            evMap.set(name, {
              count: Number(r?.metricValues?.[0]?.value || 0),
              users: Number(r?.metricValues?.[1]?.value || 0)
            })
          }
        }
        const funnel_events = PINSET_FUNNEL_EVENTS.map(e => ({
          ...e,
          count: evMap.get(e.event_name)?.count || 0,
          users: evMap.get(e.event_name)?.users || 0
        }))
        const realtimeActive = realtimeRes.ok
          ? (realtimeRes.json?.rows || []).reduce((sum, r) => sum + Number(r?.metricValues?.[0]?.value || 0), 0)
          : null

        ga4 = {
          ok: true,
          configured: true,
          api_version: GA4_API_VERSION,
          property_id: propertyId,
          measurement_id: measurementId,
          realtime_active_users: realtimeActive,
          summary,
          daily_series,
          funnel_events
        }
      }
    }

    if (gscSiteUrl) {
      const qUrl = `${GSC_BASE}/sites/${encodeURIComponent(gscSiteUrl)}/searchAnalytics/query`
      const startDate = isoDateDaysAgo(28, ctx.nowMs)
      const endDate = isoDateDaysAgo(0, ctx.nowMs)
      const [totRes, qRes] = await Promise.all([
        postJson(qUrl, { startDate, endDate }),
        postJson(qUrl, { startDate, endDate, dimensions: ['query'], rowLimit: 8 })
      ])
      if (!totRes.ok) {
        search_console = {
          ok: false,
          configured: true,
          site_url: gscSiteUrl,
          error: redactSecrets(totRes.json?.error?.message || `HTTP ${totRes.status}`, ctx.secrets),
          summary: null,
          top_queries: []
        }
      } else {
        const row = totRes.json?.rows?.[0] || null
        search_console = {
          ok: true,
          configured: true,
          site_url: gscSiteUrl,
          summary: {
            clicks: Number(row?.clicks || 0),
            impressions: Number(row?.impressions || 0),
            ctr: round2(Number(row?.ctr || 0) * 100),
            position: round2(Number(row?.position || 0))
          },
          top_queries: (qRes.ok ? (qRes.json?.rows || []) : []).map(r => ({
            query: String(r?.keys?.[0] || ''),
            clicks: Number(r?.clicks || 0),
            impressions: Number(r?.impressions || 0),
            ctr: round2(Number(r?.ctr || 0) * 100),
            position: round2(Number(r?.position || 0))
          }))
        }
      }
    }
  } else {
    const missing = []
    if (!propertyId) missing.push('GA4_PROPERTY_ID')
    if (!gscSiteUrl) missing.push('GSC_SITE_URL')
    if (!refreshToken) missing.push('GOOGLE_ANALYTICS_REFRESH_TOKEN (veya GA4_USE_YT_OAUTH=1)')
    ga4.missing_env = missing
    search_console.missing_env = missing
  }

  let game_downloads_7d = []
  let site_opens_7d = []
  const sql = ctx.getSql(true)
  if (sql) {
    try {
      game_downloads_7d = await sql(
        `SELECT (started AT TIME ZONE 'Europe/Istanbul')::date::text AS date, release,
                count(*) FILTER(WHERE mode!='cached')::int AS starts,
                count(*) FILTER(WHERE stage=3)::int AS played
         FROM pinset_downloads
         WHERE (started AT TIME ZONE 'Europe/Istanbul')::date >= (now() AT TIME ZONE 'Europe/Istanbul')::date - 6
         GROUP BY 1, 2 ORDER BY 1 DESC`,
        []
      )
    } catch {}
    try {
      site_opens_7d = await sql(
        `SELECT opened_on::text AS date, source, campaign, medium, sum(launches)::int AS launches
         FROM pinset_campaign_opens
         WHERE opened_on >= (now() AT TIME ZONE 'Europe/Istanbul')::date - 6
         GROUP BY 1, 2, 3, 4 ORDER BY 1 DESC, 5 DESC`,
        []
      )
    } catch {}
  }

  return {
    ok: true,
    command: 'analytics overview',
    mode: 'direct',
    generated_at: new Date(ctx.nowMs).toISOString(),
    ga4,
    search_console,
    game_downloads_7d,
    site_opens_7d
  }
}

// ---------------------------------------------------------------------------
// YouTube Channel & Playlists (YouTube Data API v3)
// ---------------------------------------------------------------------------

async function fetchAllPlaylistItems(ctx, playlistId, maxItems = 100) {
  const items = []
  let pageToken = ''
  while (items.length < maxItems) {
    const pageSize = Math.min(50, maxItems - items.length)
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
    const { res, json } = await ctx.ytFetch(
      `${YT_API_BASE}/playlistItems?part=id,snippet,contentDetails&playlistId=${encodeURIComponent(playlistId)}&maxResults=${pageSize}${tokenParam}`
    )
    if (!res.ok || json?.error) {
      throw new Error(redactSecrets(`YouTube playlistItems hatası (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }
    const batch = Array.isArray(json?.items) ? json.items : []
    items.push(...batch)
    pageToken = json?.nextPageToken || ''
    if (!pageToken || !batch.length) break
  }
  return items
}

async function handleYouTube(parsed, ctx) {
  const { action, subaction, flags } = parsed

  // 1) youtube videos [--limit 50]
  if (action === 'videos') {
    const limit = Math.max(1, Math.min(200, Number(flags.limit) || 50))
    const { res: chRes, json: chJson } = await ctx.ytFetch(
      `${YT_API_BASE}/channels?part=id,snippet,contentDetails,statistics&mine=true`
    )
    if (!chRes.ok || chJson?.error) {
      throw new Error(redactSecrets(`YouTube kanalı okunamadı (${chRes.status}): ${chJson?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }
    const ch = chJson?.items?.[0]
    const uploadsId = ch?.contentDetails?.relatedPlaylists?.uploads
    if (!uploadsId) {
      return { ok: true, command: 'youtube videos', channel_id: ch?.id || '', count: 0, videos: [] }
    }

    const rawPlaylistItems = await fetchAllPlaylistItems(ctx, uploadsId, limit)
    const videoIds = rawPlaylistItems.map(it => String(it?.contentDetails?.videoId || '')).filter(Boolean)

    const detailsMap = new Map()
    for (let i = 0; i < videoIds.length; i += 50) {
      const chunk = videoIds.slice(i, i + 50)
      const { res: detRes, json: detJson } = await ctx.ytFetch(
        `${YT_API_BASE}/videos?part=snippet,contentDetails,statistics,status&id=${encodeURIComponent(chunk.join(','))}`
      )
      if (detRes.ok && Array.isArray(detJson?.items)) {
        for (const v of detJson.items) {
          if (v?.id) detailsMap.set(String(v.id), v)
        }
      }
    }

    const videos = videoIds.map(id => {
      const det = detailsMap.get(id) || {}
      const sn = det.snippet || {}
      const st = det.status || {}
      const stats = det.statistics || {}
      const cd = det.contentDetails || {}
      const publishAt = st.publishAt || null
      const publishAtMs = publishAt ? Date.parse(publishAt) : NaN
      const isScheduled = st.privacyStatus === 'private' && Number.isFinite(publishAtMs) && publishAtMs > ctx.nowMs - 60_000
      return {
        video_id: id,
        title: String(sn.title || ''),
        privacy_status: String(st.privacyStatus || ''),
        is_scheduled: isScheduled,
        published_at: sn.publishedAt || null,
        publish_at: publishAt,
        duration_iso: cd.duration || null,
        duration_sec: parseIsoDurationSeconds(cd.duration || ''),
        views: Number(stats.viewCount || 0),
        likes: Number(stats.likeCount || 0),
        comments: Number(stats.commentCount || 0),
        tags: Array.isArray(sn.tags) ? sn.tags : [],
        url: `https://www.youtube.com/watch?v=${id}`
      }
    })

    return {
      ok: true,
      command: 'youtube videos',
      mode: 'direct',
      channel_id: String(ch?.id || ''),
      channel_title: String(ch?.snippet?.title || ''),
      uploads_playlist_id: uploadsId,
      count: videos.length,
      videos
    }
  }

  // 2) youtube playlists <list|create|add|reorder>
  if (action === 'playlists') {
    if (subaction === 'list') {
      const limit = Math.max(1, Math.min(50, Number(flags.limit) || 50))
      const { res, json } = await ctx.ytFetch(
        `${YT_API_BASE}/playlists?part=id,snippet,status,contentDetails&mine=true&maxResults=${limit}`
      )
      if (!res.ok || json?.error) {
        throw new Error(redactSecrets(`YouTube oynatma listeleri alınamadı (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      const playlists = []
      for (const pl of Array.isArray(json?.items) ? json.items : []) {
        const entry = {
          id: String(pl.id || ''),
          title: String(pl.snippet?.title || ''),
          description: String(pl.snippet?.description || ''),
          privacy_status: String(pl.status?.privacyStatus || ''),
          item_count: Number(pl.contentDetails?.itemCount || 0),
          published_at: pl.snippet?.publishedAt || null,
          url: `https://www.youtube.com/playlist?list=${pl.id}`
        }
        if (flags['with-items'] && entry.id) {
          const plItems = await fetchAllPlaylistItems(ctx, entry.id, 50)
          entry.items = plItems.map(it => ({
            playlist_item_id: String(it.id || ''),
            video_id: String(it.contentDetails?.videoId || it.snippet?.resourceId?.videoId || ''),
            position: Number(it.snippet?.position ?? 0),
            title: String(it.snippet?.title || '')
          }))
        }
        playlists.push(entry)
      }
      return {
        ok: true,
        command: 'youtube playlists list',
        mode: 'direct',
        count: playlists.length,
        playlists
      }
    }

    if (subaction === 'create') {
      const execMode = requireConfirmOrDryRun(flags, 'youtube playlists create')
      const title = String(flags.title || '').trim()
      const description = String(flags.description || '').trim()
      const privacy = String(flags.privacy || 'public').trim().toLowerCase()

      if (!title || title.length > 150) {
        throw new Error('--title 1–150 karakter arasında olmalıdır.')
      }
      if (description.length > 5000) {
        throw new Error('--description en fazla 5000 karakter olabilir.')
      }
      if (!['public', 'unlisted', 'private'].includes(privacy)) {
        throw new Error('--privacy yalnızca public, unlisted veya private olabilir.')
      }

      const body = {
        snippet: { title, description, defaultLanguage: 'tr' },
        status: { privacyStatus: privacy }
      }

      if (execMode === 'dry-run') {
        return {
          ok: true,
          command: 'youtube playlists create',
          dry_run: true,
          mode: 'direct',
          planned_payload: body
        }
      }

      const { res, json } = await ctx.ytFetch(`${YT_API_BASE}/playlists?part=snippet,status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      if (!res.ok || json?.error) {
        throw new Error(redactSecrets(`Oynatma listesi oluşturulamadı (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      return {
        ok: true,
        command: 'youtube playlists create',
        mode: 'direct',
        playlist: {
          id: String(json.id || ''),
          title: String(json.snippet?.title || title),
          privacy_status: String(json.status?.privacyStatus || privacy),
          url: `https://www.youtube.com/playlist?list=${json.id}`
        }
      }
    }

    if (subaction === 'add') {
      const execMode = requireConfirmOrDryRun(flags, 'youtube playlists add')
      const playlistId = String(flags['playlist-id'] || '').trim()
      const videoId = String(flags['video-id'] || '').trim()
      const hasPosition = flags.position !== undefined && flags.position !== true && String(flags.position).trim() !== ''
      const position = hasPosition ? Number(flags.position) : null

      if (!YOUTUBE_ID_RE.test(playlistId)) {
        throw new Error('Geçerli bir --playlist-id gerekli.')
      }
      if (!YOUTUBE_ID_RE.test(videoId)) {
        throw new Error('Geçerli bir --video-id gerekli.')
      }
      if (hasPosition && (!Number.isInteger(position) || position < 0)) {
        throw new Error('--position 0 veya daha büyük tam sayı olmalıdır.')
      }

      const body = {
        snippet: {
          playlistId,
          resourceId: { kind: 'youtube#video', videoId },
          ...(hasPosition ? { position } : {})
        }
      }

      if (execMode === 'dry-run') {
        return {
          ok: true,
          command: 'youtube playlists add',
          dry_run: true,
          mode: 'direct',
          planned_payload: body
        }
      }

      const { res, json } = await ctx.ytFetch(`${YT_API_BASE}/playlistItems?part=snippet`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      if (!res.ok || json?.error) {
        throw new Error(redactSecrets(`Oynatma listesine video eklenemedi (${res.status}): ${json?.error?.message || 'bilinmiyor'}`, ctx.secrets))
      }
      return {
        ok: true,
        command: 'youtube playlists add',
        mode: 'direct',
        playlist_item_id: String(json.id || ''),
        playlist_id: playlistId,
        video_id: videoId,
        position: json.snippet?.position ?? position
      }
    }

    if (subaction === 'reorder') {
      const execMode = requireConfirmOrDryRun(flags, 'youtube playlists reorder')
      const playlistId = String(flags['playlist-id'] || '').trim()
      const rawIds = String(flags['video-ids'] || '').trim()

      if (!YOUTUBE_ID_RE.test(playlistId)) {
        throw new Error('Geçerli bir --playlist-id gerekli.')
      }
      const desiredIds = [...new Set(rawIds.split(',').map(s => s.trim()).filter(Boolean))]
      if (!desiredIds.length || desiredIds.some(id => !YOUTUBE_ID_RE.test(id))) {
        throw new Error('Geçerli virgülle ayrılmış --video-ids id1,id2,... gerekli.')
      }

      const existingItems = await fetchAllPlaylistItems(ctx, playlistId, 100)
      const byVideoId = new Map()
      for (const it of existingItems) {
        const vid = String(it.contentDetails?.videoId || it.snippet?.resourceId?.videoId || '')
        if (vid && !byVideoId.has(vid)) {
          byVideoId.set(vid, {
            playlist_item_id: String(it.id),
            video_id: vid,
            current_position: Number(it.snippet?.position ?? 0)
          })
        }
      }

      const missingVideoIds = desiredIds.filter(vid => !byVideoId.has(vid))
      if (missingVideoIds.length && !flags['add-missing']) {
        throw new Error(
          `Bu videolar oynatma listesinde henüz yok: ${missingVideoIds.join(', ')}. Önce ekleyin veya --add-missing kullanın.`
        )
      }

      const operations = desiredIds.map((vid, idx) => {
        const existing = byVideoId.get(vid)
        if (existing) {
          return {
            op: 'update',
            playlist_item_id: existing.playlist_item_id,
            video_id: vid,
            from_position: existing.current_position,
            to_position: idx
          }
        }
        return {
          op: 'insert',
          video_id: vid,
          to_position: idx
        }
      })

      if (execMode === 'dry-run') {
        return {
          ok: true,
          command: 'youtube playlists reorder',
          dry_run: true,
          mode: 'direct',
          playlist_id: playlistId,
          operations
        }
      }

      const applied = []
      for (const step of operations) {
        if (step.op === 'insert') {
          const { res, json } = await ctx.ytFetch(`${YT_API_BASE}/playlistItems?part=snippet`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              snippet: {
                playlistId,
                resourceId: { kind: 'youtube#video', videoId: step.video_id },
                position: step.to_position
              }
            })
          })
          if (!res.ok || json?.error) {
            throw new Error(redactSecrets(`Video ekleme hatası (${step.video_id}): ${json?.error?.message || res.status}`, ctx.secrets))
          }
          applied.push({ ...step, playlist_item_id: String(json.id || ''), ok: true })
        } else {
          const { res, json } = await ctx.ytFetch(`${YT_API_BASE}/playlistItems?part=snippet`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: step.playlist_item_id,
              snippet: {
                playlistId,
                resourceId: { kind: 'youtube#video', videoId: step.video_id },
                position: step.to_position
              }
            })
          })
          if (!res.ok || json?.error) {
            throw new Error(redactSecrets(`Sıralama hatası (${step.video_id}): ${json?.error?.message || res.status}`, ctx.secrets))
          }
          applied.push({ ...step, ok: true })
        }
      }

      return {
        ok: true,
        command: 'youtube playlists reorder',
        mode: 'direct',
        playlist_id: playlistId,
        ordered_video_ids: desiredIds,
        applied
      }
    }

    throw new Error(`Bilinmeyen youtube playlists alt komutu: "${subaction}". Kullanılabilir: list, create, add, reorder`)
  }

  // 3) youtube video update --video-id ... [--title ...] [--description ...] [--tags ...] [--privacy ...] [--confirm]
  if (action === 'video' && subaction === 'update') {
    const execMode = requireConfirmOrDryRun(flags, 'youtube video update')
    const videoId = String(flags['video-id'] || '').trim()
    if (!YOUTUBE_ID_RE.test(videoId)) {
      throw new Error('Geçerli bir --video-id gerekli.')
    }

    const hasTitle = typeof flags.title === 'string' && flags.title.trim().length > 0
    const hasDesc = typeof flags.description === 'string'
    const hasTags = typeof flags.tags === 'string'
    const hasPrivacy = typeof flags.privacy === 'string' && flags.privacy.trim().length > 0

    if (!hasTitle && !hasDesc && !hasTags && !hasPrivacy) {
      throw new Error('En az bir güncelleme alanı gerekli: --title, --description, --tags veya --privacy')
    }
    if (hasPrivacy && !['public', 'unlisted', 'private'].includes(flags.privacy.trim().toLowerCase())) {
      throw new Error('--privacy yalnızca public, unlisted veya private olabilir.')
    }

    const { res: getRes, json: getJson } = await ctx.ytFetch(
      `${YT_API_BASE}/videos?part=snippet,status&id=${encodeURIComponent(videoId)}`
    )
    if (!getRes.ok || getJson?.error || !getJson?.items?.[0]) {
      throw new Error(redactSecrets(`Video bilgisi okunamadı (${videoId}): ${getJson?.error?.message || `HTTP ${getRes.status}`}`, ctx.secrets))
    }

    const current = getJson.items[0]
    const curSnip = current.snippet || {}
    const curStat = current.status || {}

    const nextSnippet = {
      title: hasTitle ? flags.title.trim().slice(0, 100) : String(curSnip.title || ''),
      description: hasDesc ? flags.description.trim().slice(0, 5000) : String(curSnip.description || ''),
      categoryId: String(flags['category-id'] || curSnip.categoryId || '22'),
      tags: hasTags ? sanitizeYouTubeTags(flags.tags, []) : (Array.isArray(curSnip.tags) ? curSnip.tags : [])
    }

    const parts = ['snippet']
    const payload = { id: videoId, snippet: nextSnippet }
    if (hasPrivacy) {
      parts.push('status')
      payload.status = {
        ...curStat,
        privacyStatus: flags.privacy.trim().toLowerCase()
      }
    }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'youtube video update',
        dry_run: true,
        mode: 'direct',
        video_id: videoId,
        before: {
          title: curSnip.title || '',
          description: curSnip.description || '',
          tags: curSnip.tags || [],
          privacy_status: curStat.privacyStatus || ''
        },
        planned_payload: payload
      }
    }

    const { res: putRes, json: putJson } = await ctx.ytFetch(
      `${YT_API_BASE}/videos?part=${parts.join(',')}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }
    )
    if (!putRes.ok || putJson?.error) {
      throw new Error(redactSecrets(`YouTube video güncellenemedi (${putRes.status}): ${putJson?.error?.message || 'bilinmiyor'}`, ctx.secrets))
    }

    return {
      ok: true,
      command: 'youtube video update',
      mode: 'direct',
      video_id: videoId,
      title: putJson?.snippet?.title || nextSnippet.title,
      tags_count: Array.isArray(putJson?.snippet?.tags) ? putJson.snippet.tags.length : nextSnippet.tags.length,
      ...(hasPrivacy ? { privacy_status: putJson?.status?.privacyStatus || payload.status.privacyStatus } : {})
    }
  }

  throw new Error(`Bilinmeyen youtube alt komutu: "${action} ${subaction}". Kullanılabilir: videos, playlists list|create|add|reorder, video update`)
}

// ---------------------------------------------------------------------------
// Finance, Quotas, Subscriptions, Ledger & External Services
// ---------------------------------------------------------------------------

function getTrtMonthParts(nowMs) {
  const d = new Date((Number.isFinite(nowMs) ? nowMs : Date.now()) + TRT_OFFSET_MS)
  const year = d.getUTCFullYear()
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return { date: `${year}-${month}-${day}`, month: `${year}-${month}`, year, monthIndex: d.getUTCMonth() }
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

export function computeFinanceQuotaLevel(pct, { warnAt = 70, criticalAt = 90, forceLevel = null } = {}) {
  if (forceLevel === 'critical' || forceLevel === 'warn' || forceLevel === 'ok') return forceLevel
  if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return 'ok'
  const val = Number(pct)
  if (val >= criticalAt) return 'critical'
  if (val >= warnAt) return 'warn'
  return 'ok'
}

export function signR2ListRequest({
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
  const reqHash = createHash('sha256').update(canonicalRequest).digest('hex')
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, reqHash].join('\n')

  const kDate = createHmac('sha256', 'AWS4' + secretAccessKey).update(dateStamp).digest()
  const kRegion = createHmac('sha256', kDate).update(region).digest()
  const kService = createHmac('sha256', kRegion).update(service).digest()
  const kSigning = createHmac('sha256', kService).update('aws4_request').digest()
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  return {
    url: `https://${host}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`,
    headers: {
      'x-amz-content-sha256': EMPTY_SHA256,
      'x-amz-date': amzDate,
      Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
    }
  }
}

export function parseR2ListXml(xml) {
  const text = String(xml || '')
  let totalBytes = 0
  let objectCount = 0
  const sizeRe = /<Contents>[\s\S]*?<Size>(\d+)<\/Size>[\s\S]*?<\/Contents>/g
  let m
  while ((m = sizeRe.exec(text)) !== null) {
    const b = Number(m[1])
    if (Number.isFinite(b) && b >= 0) totalBytes += b
    objectCount += 1
  }
  const truncMatch = /<IsTruncated>\s*(true|false)\s*<\/IsTruncated>/i.exec(text)
  const isTruncated = truncMatch ? truncMatch[1].toLowerCase() === 'true' : false
  const nextMatch = /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(text)
  const nextContinuationToken = nextMatch ? decodeXmlEntities(nextMatch[1].trim()) : ''
  return { totalBytes, objectCount, isTruncated, nextContinuationToken }
}

export function groupExternalServices(services = EXTERNAL_SERVICES) {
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

async function fetchDirectR2StorageQuota(ctx) {
  const accountId = ctx.readEnv('R2_ACCOUNT_ID', true)
  const accessKeyId = ctx.readEnv('R2_ACCESS_KEY_ID', true)
  const secretAccessKey = ctx.readEnv('R2_SECRET_ACCESS_KEY', true)
  const bucket = ctx.readEnv('R2_BUCKET', true) || 'pinset-game-assets'

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return { ok: false, source: 'tracked', bucket, used_bytes: null, used_mb: null, object_count: null, truncated: false, error: 'R2 kimlik bilgileri tanımlı değil.' }
  }

  const host = `${accountId}.r2.cloudflarestorage.com`
  const canonicalUri = `/${encodeRfc3986(bucket)}`
  let totalBytes = 0
  let objectCount = 0
  let continuationToken = ''
  let truncated = false

  try {
    for (let page = 0; page < 10; page++) {
      const signed = signR2ListRequest({
        host,
        canonicalUri,
        queryParams: {
          'list-type': '2',
          'max-keys': '1000',
          ...(continuationToken ? { 'continuation-token': continuationToken } : {})
        },
        accessKeyId,
        secretAccessKey,
        date: new Date(ctx.nowMs)
      })
      const res = await ctx.fetchImpl(signed.url, {
        method: 'GET',
        headers: signed.headers,
        signal: AbortSignal.timeout(6000)
      })
      const xml = await res.text()
      if (!res.ok) {
        return { ok: false, source: 'tracked', bucket, used_bytes: null, used_mb: null, object_count: null, truncated: false, error: `R2 ListObjectsV2 HTTP ${res.status}` }
      }
      const parsed = parseR2ListXml(xml)
      totalBytes += parsed.totalBytes
      objectCount += parsed.objectCount
      if (!parsed.isTruncated || !parsed.nextContinuationToken) {
        truncated = false
        break
      }
      continuationToken = parsed.nextContinuationToken
      truncated = page === 9
    }
    return { ok: true, source: 'live', bucket, used_bytes: totalBytes, used_mb: round2(totalBytes / (1024 * 1024)), object_count: objectCount, truncated, error: null }
  } catch (err) {
    return { ok: false, source: 'tracked', bucket, used_bytes: null, used_mb: null, object_count: null, truncated: false, error: redactSecrets(err?.message || 'R2 zaman aşımı', ctx.secrets) }
  }
}

function slugifyFinanceId(text) {
  const s = String(text || '')
    .toLowerCase()
    .replaceAll('ğ', 'g').replaceAll('ü', 'u').replaceAll('ş', 's')
    .replaceAll('ı', 'i').replaceAll('ö', 'o').replaceAll('ç', 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return s || `sub-${randomBytes(4).toString('hex')}`
}

function buildDirectFinanceSummary({ subscriptions, ledger, liveAds, settings, selectedMonth, alertsCount, nowMs }) {
  const rate = settings.usd_try_rate || DEFAULT_USD_TRY_RATE
  const trtNow = getTrtMonthParts(nowMs)
  const activeMonth = selectedMonth && MONTH_RE.test(selectedMonth) ? selectedMonth : trtNow.month
  const toTry = (amt, cur) => (cur === 'USD' ? Number(amt || 0) * rate : Number(amt || 0))
  const toUsd = v => round2(v / rate)

  let monthlyFixedTry = 0
  let activeSubCount = 0
  for (const sub of subscriptions) {
    if (sub.status === 'active') {
      activeSubCount += 1
      const base = toTry(sub.amount, sub.currency)
      if (sub.billing_cycle === 'monthly') monthlyFixedTry += base
      else if (sub.billing_cycle === 'yearly') monthlyFixedTry += base / 12
    }
  }
  monthlyFixedTry = round2(monthlyFixedTry)

  const metaSpendUsd = liveAds?.meta?.connected && Number.isFinite(Number(liveAds.meta.amount_spent_usd))
    ? Number(liveAds.meta.amount_spent_usd) : 0
  const googleSpendTry = liveAds?.google?.ok && Number.isFinite(Number(liveAds.google.total_spend_try))
    ? Number(liveAds.google.total_spend_try) : 0
  const adSpendTry = round2(metaSpendUsd * rate + googleSpendTry)

  const mMatch = /^(\d{4})-(\d{2})$/.exec(activeMonth)
  const baseY = mMatch ? Number(mMatch[1]) : trtNow.year
  const baseM = mMatch ? Number(mMatch[2]) - 1 : trtNow.monthIndex
  const trailingMonths = []
  const monthBuckets = new Map()
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(baseY, baseM - i, 1))
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    trailingMonths.push(ym)
    monthBuckets.set(ym, { month: ym, label: `${TR_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`, expense_try: 0, income_try: 0 })
  }

  let ledgerExp = 0
  let ledgerInc = 0
  let monthExp = 0
  let monthInc = 0
  const catMap = new Map()
  const addCat = (cat, type, amt) => {
    if (amt <= 0) return
    const k = `${type}:${cat}`
    if (!catMap.has(k)) catMap.set(k, { category: cat, label: FINANCE_CATEGORY_LABELS[cat] || cat, entry_type: type, amount_try: 0 })
    catMap.get(k).amount_try += amt
  }

  for (const e of ledger) {
    const amt = toTry(e.amount, e.currency)
    const em = String(e.entry_date || '').slice(0, 7)
    if (e.entry_type === 'income') {
      ledgerInc += amt
      if (em === activeMonth) monthInc += amt
      if (monthBuckets.has(em)) monthBuckets.get(em).income_try += amt
      addCat(e.category, 'income', amt)
    } else {
      ledgerExp += amt
      if (em === activeMonth) monthExp += amt
      if (monthBuckets.has(em)) monthBuckets.get(em).expense_try += amt
      addCat(e.category, 'expense', amt)
    }
  }

  if (adSpendTry > 0) {
    addCat('reklam', 'expense', adSpendTry)
    if (monthBuckets.has(trtNow.month)) monthBuckets.get(trtNow.month).expense_try += adSpendTry
  }
  if (monthlyFixedTry > 0) {
    addCat('abonelik', 'expense', monthlyFixedTry)
    if (monthBuckets.has(trtNow.month)) monthBuckets.get(trtNow.month).expense_try += monthlyFixedTry
  }

  ledgerExp = round2(ledgerExp)
  ledgerInc = round2(ledgerInc)
  monthExp = round2(monthExp)
  monthInc = round2(monthInc)
  const totalExp = round2(ledgerExp + adSpendTry + monthlyFixedTry)
  const totalInc = round2(ledgerInc)
  const netTry = round2(totalInc - totalExp)

  const totals_try = {
    total_expense: totalExp,
    total_income: totalInc,
    net_cashflow: netTry,
    monthly_fixed: monthlyFixedTry,
    ad_spend: adSpendTry,
    ledger_expense: ledgerExp,
    ledger_income: ledgerInc,
    month_ledger_expense: monthExp,
    month_ledger_income: monthInc
  }
  const totals_usd = Object.fromEntries(Object.entries(totals_try).map(([k, v]) => [k, toUsd(v)]))
  const monthly_series = trailingMonths.map(ym => {
    const b = monthBuckets.get(ym)
    const eTry = round2(b.expense_try)
    const iTry = round2(b.income_try)
    const nTry = round2(iTry - eTry)
    return { month: ym, label: b.label, expense_try: eTry, income_try: iTry, net_try: nTry, expense_usd: toUsd(eTry), income_usd: toUsd(iTry), net_usd: toUsd(nTry) }
  })
  const expDenom = totalExp > 0 ? totalExp : 1
  const incDenom = totalInc > 0 ? totalInc : 1
  const category_breakdown = [...catMap.values()]
    .map(c => ({
      ...c,
      amount_try: round2(c.amount_try),
      amount_usd: toUsd(c.amount_try),
      share_pct: round2((c.amount_try / (c.entry_type === 'income' ? incDenom : expDenom)) * 100)
    }))
    .sort((a, b) => b.amount_try - a.amount_try)

  return {
    summary: {
      usd_try_rate: rate,
      selected_month: activeMonth,
      totals_try,
      totals_usd,
      net_cashflow_try: netTry,
      monthly_fixed_try: monthlyFixedTry,
      ad_spend_try: adSpendTry,
      active_subscriptions_count: activeSubCount,
      ledger_entries_count: ledger.length,
      alerts_count: alertsCount
    },
    monthly_series,
    category_breakdown
  }
}

async function fetchDirectFinanceOverview(ctx, requestedMonth = '') {
  const trtNow = getTrtMonthParts(ctx.nowMs)
  const selectedMonth = requestedMonth && MONTH_RE.test(requestedMonth) ? requestedMonth : trtNow.month
  const sql = ctx.getSql(true)

  const [subRows, ledgerRows, settingsRows, neonRes, opens30d, socialDaily, r2Res, metaRaw, googleRaw] = await Promise.all([
    sql ? sql('SELECT * FROM pinset_finance_subscriptions ORDER BY category ASC, name ASC', []).catch(() => null) : Promise.resolve(null),
    sql ? sql('SELECT * FROM pinset_finance_ledger ORDER BY entry_date DESC, created_at DESC LIMIT 500', []).catch(() => []) : Promise.resolve([]),
    sql ? sql("SELECT value_json FROM pinset_finance_settings WHERE key = 'finance_config' LIMIT 1", []).catch(() => []) : Promise.resolve([]),
    sql
      ? sql('SELECT pg_database_size(current_database())::bigint AS bytes', [])
          .then(rows => {
            const bytes = Number(rows?.[0]?.bytes)
            return Number.isFinite(bytes) && bytes >= 0 ? { ok: true, bytes, used_mb: round2(bytes / (1024 * 1024)) } : { ok: false, bytes: null, used_mb: null }
          })
          .catch(() => ({ ok: false, bytes: null, used_mb: null }))
      : Promise.resolve({ ok: false, bytes: null, used_mb: null }),
    sql
      ? sql("SELECT COALESCE(SUM(launches), 0)::int AS total FROM pinset_opens WHERE opened_on >= CURRENT_DATE - INTERVAL '30 days'", [])
          .then(rows => Number(rows?.[0]?.total || 0))
          .catch(() => 0)
      : Promise.resolve(0),
    sql
      ? sql("SELECT platform, status, publish_results, edited FROM pinset_social_posts WHERE status = 'yayimlandi' OR publish_results <> '{}'::jsonb LIMIT 250", [])
          .then(rows => {
            let ig = 0
            let yt = 0
            for (const row of rows || []) {
              const pr = parseJsonObject(row.publish_results)
              let cIg = false
              let cYt = false
              for (const [target, info] of Object.entries(pr)) {
                if (!isPublishedEntry(info)) continue
                const d = toTrtDate(info.published_at || row.edited)
                if (d !== trtNow.date) continue
                if ((target === 'instagram_reels' || target === 'instagram_story') && !cIg) { ig++; cIg = true }
                if (target === 'youtube_shorts' && !cYt) { yt++; cYt = true }
              }
            }
            return { today_trt: trtNow.date, instagram_today: ig, youtube_today: yt, youtube_units_est: yt * 1600 }
          })
          .catch(() => ({ today_trt: trtNow.date, instagram_today: 0, youtube_today: 0, youtube_units_est: 0 }))
      : Promise.resolve({ today_trt: trtNow.date, instagram_today: 0, youtube_today: 0, youtube_units_est: 0 }),
    fetchDirectR2StorageQuota(ctx),
    fetchDirectMetaStatus(ctx).catch(err => ({ connected: false, account_id: DEFAULT_AD_ACCOUNT_ID, amount_spent_usd: null, balance_usd: null, error: redactSecrets(err?.message, ctx.secrets) })),
    fetchDirectGoogleAdsStatus(ctx).catch(err => ({ ok: false, configured: false, customer_id: '6306333245', error_code: 'ERROR', error: redactSecrets(err?.message, ctx.secrets), summary: null }))
  ])

  const subscriptions = (Array.isArray(subRows) && subRows.length ? subRows : DEFAULT_FINANCE_SUBSCRIPTIONS).map(s => ({
    ...s,
    amount: round2(Number(s.amount || 0)),
    currency: s.currency === 'USD' ? 'USD' : 'TRY'
  }))
  const ledger = (Array.isArray(ledgerRows) ? ledgerRows : []).map(r => ({
    ...r,
    entry_type: r.entry_type === 'income' ? 'income' : 'expense',
    amount: round2(Number(r.amount || 0)),
    currency: r.currency === 'USD' ? 'USD' : 'TRY'
  }))

  const rawCfg = parseJsonObject(settingsRows?.[0]?.value_json)
  const rateNum = Number(rawCfg.usd_try_rate)
  const usd_try_rate = Number.isFinite(rateNum) && rateNum >= 1 && rateNum <= 1000 ? round2(rateNum) : DEFAULT_USD_TRY_RATE
  const manual_meters = { ...DEFAULT_FINANCE_MANUAL_METERS, ...parseJsonObject(rawCfg.manual_meters) }
  const settings = { usd_try_rate, manual_meters }

  const metaAds = {
    connected: Boolean(metaRaw?.connected),
    account_id: metaRaw?.account_id || DEFAULT_AD_ACCOUNT_ID,
    account_status: metaRaw?.connected ? 1 : null,
    currency: metaRaw?.currency || 'USD',
    amount_spent_usd: metaRaw?.amount_spent_usd ?? null,
    account_balance_usd: metaRaw?.balance_usd ?? null,
    spend_cap_usd: null,
    error: metaRaw?.error || null
  }
  const gSpend = Number(googleRaw?.summary?.total_spend || 0)
  const gBudget = (googleRaw?.campaigns || []).reduce((s, c) => s + Number(c.daily_budget || 0), 0) || 500
  const googleAds = {
    ok: Boolean(googleRaw?.ok && googleRaw?.configured && !googleRaw?.error),
    configured: Boolean(googleRaw?.configured),
    customer_id: googleRaw?.customer_id || '6306333245',
    currency: 'TRY',
    total_spend_try: round2(gSpend),
    total_budget_try: round2(gBudget),
    remaining_budget_try: round2(Math.max(0, gBudget - gSpend)),
    error_code: googleRaw?.error_code || null,
    error: googleRaw?.error || null
  }
  const live_ads = { meta: metaAds, google: googleAds }

  const m = manual_meters
  const quotas = []

  // 1. Cloudflare R2
  {
    const used = r2Res.ok ? r2Res.used_mb : null
    const limit = 10240
    const pct = used !== null ? round2((used / limit) * 100) : null
    quotas.push({
      id: 'cloudflare_r2', name: 'Cloudflare R2 Depolama', provider: 'Cloudflare R2', category: 'altyapi',
      source: r2Res.ok ? 'live' : 'tracked', used, limit, remaining: used !== null ? round2(Math.max(0, limit - used)) : null,
      unit: 'MB', pct, level: computeFinanceQuotaLevel(pct), status: 'free',
      detail: r2Res.ok ? `${r2Res.object_count} dosya · ${used} / 10.240 MB · $0 egress` : `Canlı R2 ölçümü alınamadı (${r2Res.error || 'env eksik'})`,
      console_url: 'https://dash.cloudflare.com/?to=/:account/r2/default/buckets/pinset-game-assets', editable_key: null
    })
  }
  // 2. Neon Postgres
  {
    const used = neonRes.ok ? neonRes.used_mb : null
    const limit = 512
    const pct = used !== null ? round2((used / limit) * 100) : null
    quotas.push({
      id: 'neon_storage', name: 'Neon Postgres Depolama', provider: 'Neon', category: 'veritabani',
      source: neonRes.ok ? 'live' : 'tracked', used, limit, remaining: used !== null ? round2(Math.max(0, limit - used)) : null,
      unit: 'MB', pct, level: computeFinanceQuotaLevel(pct), status: 'free',
      detail: neonRes.ok ? `Canlı DB boyutu: ${used} / 512 MB` : 'pg_database_size okunamadı · 512 MB Free Tier',
      console_url: 'https://console.neon.tech/app/projects/green-forest-23816632', editable_key: null
    })
  }
  // 3. Netlify Free Credits
  {
    const used = round2(m.netlify_credits_used ?? 0)
    const pct = round2((used / 300) * 100)
    quotas.push({
      id: 'netlify_credits', name: 'Netlify Free Kredisi', provider: 'Netlify', category: 'altyapi',
      source: 'tracked', used, limit: 300, remaining: round2(Math.max(0, 300 - used)),
      unit: 'kredi/ay', pct, level: computeFinanceQuotaLevel(pct), status: 'free',
      detail: `Son 30g açılış: ${opens30d} · Ağır varlıklar R2 CDN üzerinde`,
      console_url: 'https://app.netlify.com/projects/pinset/usage', editable_key: 'netlify_credits_used'
    })
  }
  // 4. Firebase Spark
  {
    const used = round2(m.firebase_reads_daily ?? 0)
    const pct = round2((used / 50000) * 100)
    quotas.push({
      id: 'firebase_firestore', name: 'Firebase Spark (Firestore)', provider: 'Firebase', category: 'veritabani',
      source: 'tracked', used, limit: 50000, remaining: round2(Math.max(0, 50000 - used)),
      unit: 'okuma/gün', pct, level: computeFinanceQuotaLevel(pct), status: 'free',
      detail: `Günlük okuma kotası (50K/gün) · Depolama: ${round2(m.firebase_storage_mb ?? 0)} / 1.024 MB`,
      console_url: 'https://console.firebase.google.com/project/pinset-mushroom-empire/usage', editable_key: 'firebase_reads_daily'
    })
  }
  // 5. GCP Gemini Free Credits
  {
    const used = round2(m.gcp_free_credits_used_try ?? 0)
    const limit = 2027.1
    const pct = round2((used / limit) * 100)
    const keyOk = Boolean(ctx.readEnv('GEMINI_API_KEY_FREE_CREDITS'))
    quotas.push({
      id: 'gcp_gemini_free', name: 'GCP Gemini Free Credits', provider: 'Google Cloud', category: 'ai',
      source: 'tracked', used, limit, remaining: round2(Math.max(0, limit - used)),
      unit: 'TRY', pct, level: computeFinanceQuotaLevel(pct), status: 'active',
      detail: `01EAE5-0A08CB-6EE077 (Aktif) · Anahtar: ${keyOk ? 'Hazır' : 'Eksik'}`,
      console_url: 'https://console.cloud.google.com/billing/01EAE5-0A08CB-6EE077', editable_key: 'gcp_free_credits_used_try'
    })
  }
  // 6. GCP Gemini Paid
  {
    const used = round2(m.gcp_paid_spend_try ?? 85.08)
    const limit = round2(Math.max(1, m.gcp_paid_budget_try ?? 500))
    const pct = round2((used / limit) * 100)
    const keyOk = Boolean(ctx.readEnv('GEMINI_API_KEY_PAID'))
    quotas.push({
      id: 'gcp_gemini_paid', name: 'GCP Gemini Paid (Tier 1)', provider: 'Google Cloud', category: 'ai',
      source: 'tracked', used, limit, remaining: round2(Math.max(0, limit - used)),
      unit: 'TRY', pct, level: computeFinanceQuotaLevel(pct), status: 'active',
      detail: `016152-AE0DD3-E15C61 (Aktif · Tier 1) · Anahtar: ${keyOk ? 'Hazır' : 'Eksik'}`,
      console_url: 'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61', editable_key: 'gcp_paid_spend_try'
    })
  }
  // 7. Meta Ads Balance
  {
    const spent = metaAds.amount_spent_usd
    const bal = metaAds.account_balance_usd
    const lowBal = metaAds.connected && bal !== null && bal < 2
    const pool = spent !== null && bal !== null && (spent + bal) > 0 ? round2(spent + bal) : null
    const pct = spent !== null && pool ? round2((spent / pool) * 100) : null
    quotas.push({
      id: 'meta_ads_balance', name: 'Meta Ads Bakiye & Harcama', provider: 'Meta Ads', category: 'reklam',
      source: metaAds.connected ? 'live' : 'tracked', used: spent, limit: pool, remaining: bal,
      unit: metaAds.currency || 'USD', pct, level: lowBal ? 'warn' : computeFinanceQuotaLevel(pct),
      status: lowBal ? 'needs_attention' : (metaAds.connected ? 'active' : 'paused'),
      detail: metaAds.connected ? `Harcama: $${spent ?? 0} · Bakiye: $${bal ?? 0}${lowBal ? ' ($2 altında)' : ''}` : `Canlı Meta Ads verisi yok`,
      console_url: `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${String(metaAds.account_id).replace(/^act_/, '')}`,
      editable_key: null
    })
  }
  // 8. Google Ads Budget
  {
    const spent = googleAds.total_spend_try
    const limit = googleAds.total_budget_try || 500
    const pct = limit > 0 ? round2((spent / limit) * 100) : 0
    const isNotEnabled = googleAds.error_code === 'CUSTOMER_NOT_ENABLED'
    quotas.push({
      id: 'google_ads_budget', name: 'Google Ads Kampanya Bütçesi', provider: 'Google Ads', category: 'reklam',
      source: googleAds.ok ? 'live' : 'tracked', used: spent, limit, remaining: round2(Math.max(0, limit - spent)),
      unit: 'TRY', pct, level: isNotEnabled ? 'warn' : computeFinanceQuotaLevel(pct, { warnAt: 80, criticalAt: 95 }),
      status: isNotEnabled ? 'needs_attention' : 'active',
      detail: googleAds.ok ? `Harcanan: ₺${spent} / ₺${limit}` : (isNotEnabled ? 'CUSTOMER_NOT_ENABLED bekliyor · ₺500 bütçe' : 'Google Ads özeti alınamadı'),
      console_url: 'https://ads.google.com/aw/overview', editable_key: null
    })
  }
  // 9. YouTube Data API
  {
    const used = socialDaily.youtube_units_est
    const pct = round2((used / 10000) * 100)
    quotas.push({
      id: 'youtube_api_quota', name: 'YouTube Data API Kotası', provider: 'YouTube', category: 'sosyal',
      source: 'calculated', used, limit: 10000, remaining: Math.max(0, 10000 - used),
      unit: 'birim/gün', pct, level: computeFinanceQuotaLevel(pct), status: 'free',
      detail: `Bugün (TRT ${socialDaily.today_trt}): ${socialDaily.youtube_today} YT yayını (~${used} / 10.000 birim)`,
      console_url: 'https://studio.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg', editable_key: null
    })
  }
  // 10. Instagram Anti-Ban
  {
    const used = socialDaily.instagram_today
    const pct = round2((used / 1) * 100)
    const level = used > 1 ? 'critical' : (used >= 1 ? 'warn' : 'ok')
    quotas.push({
      id: 'instagram_antiban', name: 'Instagram AI Ban Kalkanı', provider: 'Instagram', category: 'sosyal',
      source: 'calculated', used, limit: 1, remaining: Math.max(0, 1 - used),
      unit: 'gönderi/gün', pct, level, status: used > 1 ? 'needs_attention' : 'active',
      detail: `Bugün (TRT ${socialDaily.today_trt}): ${used}/1 yayın`,
      console_url: 'https://www.instagram.com/pinset.mantar/', editable_key: null
    })
  }
  // 11. Google Ads API Explorer
  {
    const used = round2(m.google_ads_api_requests_today ?? 0)
    const pct = round2((used / 2880) * 100)
    quotas.push({
      id: 'google_ads_api_quota', name: 'Google Ads API Explorer', provider: 'Google Cloud', category: 'reklam',
      source: 'tracked', used, limit: 2880, remaining: round2(Math.max(0, 2880 - used)),
      unit: 'istek/gün', pct, level: computeFinanceQuotaLevel(pct), status: 'active',
      detail: `Explorer erişimi (${used} / 2.880 istek/gün)`,
      console_url: 'https://console.cloud.google.com/google/ads-apis/overview?project=pinset-mushroom-empire',
      editable_key: 'google_ads_api_requests_today'
    })
  }
  // 12. GA4 Retention
  {
    quotas.push({
      id: 'ga4_retention', name: 'GA4 Veri Saklama', provider: 'Google Analytics', category: 'reklam',
      source: 'tracked', used: 14, limit: 14, remaining: 0,
      unit: 'ay', pct: null, level: 'ok', status: 'free',
      detail: 'GA4 #571045154 · 14 ay veri saklama aktif',
      console_url: 'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome',
      editable_key: null
    })
  }

  const alerts = []
  const seenAlerts = new Set()
  for (const q of quotas) {
    if (q.level === 'warn' || q.level === 'critical') {
      seenAlerts.add(q.id)
      alerts.push({ id: q.id, severity: q.level === 'critical' ? 'error' : 'warning', level: q.level, source: q.source, title: q.name, detail: q.detail, pct: q.pct, console_url: q.console_url })
    }
  }
  for (const sub of subscriptions) {
    if (sub.status === 'needs_attention' && !seenAlerts.has(`sub_${sub.id}`)) {
      alerts.push({ id: `sub_${sub.id}`, severity: 'warning', level: 'warn', source: 'tracked', title: `${sub.name} · Dikkat Gerekiyor`, detail: sub.notes || sub.plan_name, pct: null, console_url: sub.console_url || '' })
    }
  }

  const { summary, monthly_series, category_breakdown } = buildDirectFinanceSummary({
    subscriptions, ledger, liveAds: live_ads, settings, selectedMonth, alertsCount: alerts.length, nowMs: ctx.nowMs
  })
  const external_services = EXTERNAL_SERVICES.map(s => ({ ...s, links: s.links.map(l => ({ ...l })) }))
  const external_service_groups = groupExternalServices(external_services)

  return {
    ok: true,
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
    fetched_at: new Date(ctx.nowMs).toISOString()
  }
}

async function handleFinance(parsed, ctx) {
  const { action, flags } = parsed

  if (action === 'overview') {
    const month = flags.month ? String(flags.month).trim() : ''
    if (month && !MONTH_RE.test(month)) {
      throw new Error('--month YYYY-AA biçiminde olmalıdır (ör. 2026-12).')
    }
    if (ctx.useAdminApi(true)) {
      const data = await ctx.callAdminApi('pinset-finance', 'GET', null, month ? `month=${encodeURIComponent(month)}` : '')
      return { ok: true, command: 'finance overview', mode: 'api', ...data }
    }
    const data = await fetchDirectFinanceOverview(ctx, month)
    return { ok: true, command: 'finance overview', mode: 'direct', ...data }
  }

  if (action === 'quotas') {
    const warningsOnly = Boolean(flags['warnings-only'])
    let overview
    let mode = 'direct'
    if (ctx.useAdminApi(true)) {
      mode = 'api'
      overview = await ctx.callAdminApi('pinset-finance', 'GET')
    } else {
      overview = await fetchDirectFinanceOverview(ctx)
    }
    const allQuotas = Array.isArray(overview?.quotas) ? overview.quotas : []
    const isWarningQuota = q =>
      q.level === 'warn' ||
      q.level === 'critical' ||
      q.status === 'needs_attention' ||
      (q.pct !== null && q.pct !== undefined && Number(q.pct) >= 70)

    const quotas = warningsOnly ? allQuotas.filter(isWarningQuota) : allQuotas
    return {
      ok: true,
      command: 'finance quotas',
      mode,
      warnings_only: warningsOnly,
      total_quotas: allQuotas.length,
      count: quotas.length,
      warn_count: allQuotas.filter(q => q.level === 'warn').length,
      critical_count: allQuotas.filter(q => q.level === 'critical').length,
      needs_attention_count: allQuotas.filter(q => q.status === 'needs_attention').length,
      alerts: Array.isArray(overview?.alerts) ? overview.alerts : [],
      quotas
    }
  }

  if (action === 'links') {
    const catFilter = flags.category ? String(flags.category).trim().toLowerCase() : ''
    let services
    let mode = 'direct'
    if (ctx.useAdminApi(true)) {
      mode = 'api'
      const data = await ctx.callAdminApi('pinset-finance', 'GET')
      services = Array.isArray(data?.external_services) ? data.external_services : EXTERNAL_SERVICES
    } else {
      services = EXTERNAL_SERVICES.map(s => ({ ...s, links: s.links.map(l => ({ ...l })) }))
    }
    const filtered = catFilter ? services.filter(s => s.category === catFilter) : services
    const groups = groupExternalServices(filtered)
    return {
      ok: true,
      command: 'finance links',
      mode,
      count: filtered.length,
      external_services: filtered,
      external_service_groups: groups
    }
  }

  if (action === 'add') {
    const execMode = requireConfirmOrDryRun(flags, 'finance add')
    const entry_type = String(flags.type || flags['entry-type'] || '').trim().toLowerCase()
    const category = String(flags.category || '').trim().toLowerCase()
    const title = String(flags.title || '').trim()
    const amount = Number(flags.amount)
    const currency = String(flags.currency || 'TRY').trim().toUpperCase()
    const platform = String(flags.platform || '').trim().slice(0, 80)
    const entry_date = String(flags.date || flags['entry-date'] || getTrtMonthParts(ctx.nowMs).date).trim()
    const notes = String(flags.note ?? flags.notes ?? '').trim().slice(0, 800)

    if (!FINANCE_LEDGER_TYPES.includes(entry_type)) {
      throw new Error(`--type yalnızca ${FINANCE_LEDGER_TYPES.join(' veya ')} olabilir.`)
    }
    if (!FINANCE_LEDGER_CATEGORIES.includes(category)) {
      throw new Error(`Geçersiz --category. İzin verilenler: ${FINANCE_LEDGER_CATEGORIES.join(', ')}`)
    }
    if (!title || title.length > 160) {
      throw new Error('--title 1–160 karakter arasında olmalıdır.')
    }
    if (!Number.isFinite(amount) || amount < 0 || amount > 999_999_999) {
      throw new Error('--amount 0 veya daha büyük geçerli bir sayı olmalıdır.')
    }
    if (!FINANCE_CURRENCIES.includes(currency)) {
      throw new Error('--currency yalnızca TRY veya USD olabilir.')
    }
    if (!DATE_RE.test(entry_date)) {
      throw new Error('--date YYYY-AA-GG biçiminde olmalıdır.')
    }

    const planned = {
      action: 'add_entry',
      entry_type,
      category,
      title,
      platform,
      amount: round2(amount),
      currency,
      entry_date,
      notes
    }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'finance add',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        planned_payload: planned
      }
    }

    if (ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-finance', 'POST', planned)
      return { ok: true, command: 'finance add', mode: 'api', ...res }
    }

    const sql = ctx.getSql(false)
    const id = `fin_${ctx.nowMs.toString(36)}_${randomBytes(4).toString('hex')}`
    const rows = await sql(
      `INSERT INTO pinset_finance_ledger (
         id, entry_type, category, title, platform, amount, currency, entry_date, notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [id, entry_type, category, title, platform, round2(amount), currency, entry_date, notes]
    )
    return {
      ok: true,
      command: 'finance add',
      mode: 'direct',
      entry: rows[0] || { id, ...planned }
    }
  }

  if (action === 'sub-upsert') {
    const execMode = requireConfirmOrDryRun(flags, 'finance sub-upsert')
    const name = String(flags.name || '').trim()
    if (!name || name.length > 120) {
      throw new Error('--name 1–120 karakter arasında olmalıdır.')
    }
    const id = String(flags.id || '').trim() || slugifyFinanceId(name)
    if (!FINANCE_ID_RE.test(id)) {
      throw new Error('--id yalnızca harf, rakam, tire ve alt çizgi içerebilir (1–80 karakter).')
    }
    const provider = String(flags.provider || '').trim().slice(0, 80)
    const category = String(flags.category || 'diger').trim().toLowerCase()
    if (!FINANCE_SUB_CATEGORIES.includes(category)) {
      throw new Error(`Geçersiz --category. İzin verilenler: ${FINANCE_SUB_CATEGORIES.join(', ')}`)
    }
    const plan_name = String(flags.plan ?? flags['plan-name'] ?? '').trim().slice(0, 80)
    const billing_cycle = String(flags.cycle ?? flags['billing-cycle'] ?? 'free').trim().toLowerCase()
    if (!FINANCE_BILLING_CYCLES.includes(billing_cycle)) {
      throw new Error(`Geçersiz --cycle. İzin verilenler: ${FINANCE_BILLING_CYCLES.join(', ')}`)
    }
    const amount = flags.amount === undefined || flags.amount === '' ? 0 : Number(flags.amount)
    if (!Number.isFinite(amount) || amount < 0 || amount > 999_999_999) {
      throw new Error('--amount 0 veya daha büyük geçerli bir sayı olmalıdır.')
    }
    const currency = String(flags.currency || 'TRY').trim().toUpperCase()
    if (!FINANCE_CURRENCIES.includes(currency)) {
      throw new Error('--currency yalnızca TRY veya USD olabilir.')
    }
    const status = String(flags.status || 'active').trim().toLowerCase()
    if (!FINANCE_SUB_STATUSES.includes(status)) {
      throw new Error(`Geçersiz --status. İzin verilenler: ${FINANCE_SUB_STATUSES.join(', ')}`)
    }
    const renewal_date = flags['renewal-date'] ? String(flags['renewal-date']).trim() : null
    if (renewal_date && !DATE_RE.test(renewal_date)) {
      throw new Error('--renewal-date YYYY-AA-GG biçiminde olmalıdır.')
    }
    const rawUrl = flags['console-url'] ? String(flags['console-url']).trim() : ''
    const console_url = rawUrl ? validateHttpsUrl(rawUrl, 500) : ''
    if (rawUrl && !console_url) {
      throw new Error('--console-url geçerli bir https:// adresi olmalıdır.')
    }
    const quota_label = String(flags['quota-label'] || '').trim().slice(0, 120)
    const quota_used = flags['quota-used'] !== undefined && flags['quota-used'] !== '' ? Number(flags['quota-used']) : null
    const quota_limit = flags['quota-limit'] !== undefined && flags['quota-limit'] !== '' ? Number(flags['quota-limit']) : null
    if (quota_used !== null && (!Number.isFinite(quota_used) || quota_used < 0)) throw new Error('--quota-used negatif olamaz.')
    if (quota_limit !== null && (!Number.isFinite(quota_limit) || quota_limit < 0)) throw new Error('--quota-limit negatif olamaz.')
    const quota_unit = String(flags['quota-unit'] || '').trim().slice(0, 40)
    const notes = String(flags.note ?? flags.notes ?? '').trim().slice(0, 800)

    const planned = {
      action: 'upsert_subscription',
      id,
      name,
      provider,
      category,
      plan_name,
      billing_cycle,
      amount: round2(amount),
      currency,
      status,
      renewal_date,
      console_url,
      quota_label,
      quota_used: quota_used !== null ? round2(quota_used) : null,
      quota_limit: quota_limit !== null ? round2(quota_limit) : null,
      quota_unit,
      notes
    }

    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'finance sub-upsert',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        planned_payload: planned
      }
    }

    if (ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-finance', 'POST', planned)
      return { ok: true, command: 'finance sub-upsert', mode: 'api', ...res }
    }

    const sql = ctx.getSql(false)
    const rows = await sql(
      `INSERT INTO pinset_finance_subscriptions (
         id, name, provider, category, plan_name, billing_cycle,
         amount, currency, status, renewal_date, console_url,
         quota_label, quota_used, quota_limit, quota_unit, notes
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, provider = EXCLUDED.provider, category = EXCLUDED.category,
         plan_name = EXCLUDED.plan_name, billing_cycle = EXCLUDED.billing_cycle,
         amount = EXCLUDED.amount, currency = EXCLUDED.currency, status = EXCLUDED.status,
         renewal_date = EXCLUDED.renewal_date, console_url = EXCLUDED.console_url,
         quota_label = EXCLUDED.quota_label, quota_used = EXCLUDED.quota_used,
         quota_limit = EXCLUDED.quota_limit, quota_unit = EXCLUDED.quota_unit,
         notes = EXCLUDED.notes, updated_at = now()
       RETURNING *`,
      [id, name, provider, category, plan_name, billing_cycle, round2(amount), currency, status, renewal_date, console_url, quota_label, planned.quota_used, planned.quota_limit, quota_unit, notes]
    )
    return {
      ok: true,
      command: 'finance sub-upsert',
      mode: 'direct',
      subscription: rows[0] || planned
    }
  }

  if (action === 'delete-entry') {
    const execMode = requireConfirmOrDryRun(flags, 'finance delete-entry')
    const id = String(flags.id || '').trim()
    if (!id || !FINANCE_ID_RE.test(id)) {
      throw new Error('Geçerli bir kayıt kimliği (--id) gerekli.')
    }

    const planned = { action: 'delete_entry', id }
    if (execMode === 'dry-run') {
      return {
        ok: true,
        command: 'finance delete-entry',
        dry_run: true,
        mode: ctx.useAdminApi(true) ? 'api' : 'direct',
        planned_payload: planned
      }
    }

    if (ctx.useAdminApi(true)) {
      const res = await ctx.callAdminApi('pinset-finance', 'POST', planned)
      return { ok: true, command: 'finance delete-entry', mode: 'api', ...res }
    }

    const sql = ctx.getSql(false)
    const rows = await sql('DELETE FROM pinset_finance_ledger WHERE id = $1 RETURNING id', [id])
    if (!rows?.length) {
      throw new Error(`Silinecek gelir/gider kaydı bulunamadı: ${id}`)
    }
    return { ok: true, command: 'finance delete-entry', mode: 'direct', id }
  }

  throw new Error(`Bilinmeyen finance alt komutu: "${action}". Kullanılabilir: overview, quotas, links, add, sub-upsert, delete-entry`)
}

// ---------------------------------------------------------------------------
// 8. Help & Human-Readable Formatting
// ---------------------------------------------------------------------------

export function buildHelpText(topic = '') {
  const t = String(topic || '').trim().toLowerCase()
  if (t === 'posts') {
    return [
      'Pinset Agent CLI — posts komutları:',
      '  posts list [--status taslak|cekilecek|hazir|planlandi|yayimlandi] [--platform <p>] [--limit N]',
      '  posts recent [--limit 10]',
      '  posts create --slug <s> --title <t> --caption <c> --platforms <p1,p2> [--media-url <url>]',
      '               [--scheduled-at <ISO>] [--has-real-human] [--ai-disclosure] [--dry-run|--confirm]',
      '  posts retry --id <uuid> --platform <p> [--force] [--dry-run|--confirm]',
      '  posts sync-metrics [--id <uuid>] [--dry-run|--confirm]'
    ].join('\n')
  }
  if (t === 'youtube') {
    return [
      'Pinset Agent CLI — youtube komutları:',
      '  youtube videos [--limit 50]',
      '  youtube playlists list [--limit 50] [--with-items]',
      '  youtube playlists create --title <t> [--description <d>] [--privacy public|unlisted|private] [--dry-run|--confirm]',
      '  youtube playlists add --playlist-id <pl> --video-id <vid> [--position N] [--dry-run|--confirm]',
      '  youtube playlists reorder --playlist-id <pl> --video-ids id1,id2,... [--add-missing] [--dry-run|--confirm]',
      '  youtube video update --video-id <vid> [--title <t>] [--description <d>] [--tags t1,t2] [--privacy <p>] [--dry-run|--confirm]'
    ].join('\n')
  }
  if (t === 'finance') {
    return [
      'Pinset Agent CLI — finance komutları:',
      '  finance overview [--month YYYY-MM] [--json]',
      '  finance quotas [--warnings-only] [--json]',
      '  finance links [--category altyapi|veritabani|ai|reklam|sosyal] [--json]',
      '  finance add --type expense|income --category <cat> --title <t> --amount <n> --currency TRY|USD',
      '              [--platform <p>] [--date YYYY-MM-DD] [--note <n>] [--dry-run|--confirm]',
      '  finance sub-upsert --id <id> --name <n> --provider <p> --category <cat> --plan <plan>',
      '                     --cycle free|monthly|yearly|payg|prepaid --amount <n> --currency TRY|USD',
      '                     [--status active|free|paused|needs_attention] [--console-url <url>] [--dry-run|--confirm]',
      '  finance delete-entry --id <id> [--dry-run|--confirm]'
    ].join('\n')
  }
  return [
    `Pinset Agent CLI v${CLI_VERSION} — Sıfır Bağımlılık Ajan & Kurucu Operasyon Aracı`,
    '',
    'Kullanım:',
    '  node scripts/pinset-agent-cli.mjs <grup> <komut> [seçenekler]',
    '',
    'Genel Bayraklar:',
    '  --json                 Saf JSON çıktı üret (ajan otomasyonu için önerilir)',
    '  --dry-run              Değişiklik yapmadan planlanan isteği ve doğrulamayı göster',
    '  --confirm              Tüm canlı yazma/değişiklik komutlarında zorunlu güvenlik kilidi',
    '  --mode auto|api|direct Admin API (PINSET_ADMIN_BEARER) veya Doğrudan Yerel Env/DB modu',
    '  --base-url <url>       Admin API taban adresi (varsayılan: https://pinsetmantar.com)',
    '  --no-netlify-env       Yerel çalışma için netlify-cli env:get yedeğini kapat',
    '  --help, -h             Yardım metnini göster',
    '',
    'Komut Grupları:',
    '  posts      list | recent | create | retry | sync-metrics',
    '  videos     list [--series <s>] [--check-urls] | inspect <slug> [--check-urls]',
    '  comments   list [--platform instagram|youtube|all] [--unanswered] [--limit 30]',
    '             reply --platform <p> --id <id> --text <txt> --confirm',
    '             hide  --platform <p> --id <id> [--unhide] --confirm',
    '  ads        status [--platform meta|google|all]',
    '             draft-meta --reel-url <url> --name <n> --daily-budget-usd <usd> [--dry-run|--confirm]  (HER ZAMAN PAUSED)',
    '             toggle-meta --entity campaign|adset|ad --id <id> --status PAUSED|ACTIVE --confirm',
    '  analytics  overview    (GA4 14g + realtime + 8 adımlı Pinset hunisi + Search Console 28g)',
    '  youtube    videos [--limit 50]',
    '             playlists list | create | add | reorder',
    '             video update --video-id <id> [--title ...] [--description ...] [--tags ...] --confirm',
    '  finance    overview [--month YYYY-MM] | quotas [--warnings-only] | links [--category <c>]',
    '             add --type expense|income --category <c> --title <t> --amount <n> --currency TRY|USD --confirm',
    '             sub-upsert --id <id> --name <n> --provider <p> --category <c> --plan <pl> --cycle <cy> --amount <n> --currency TRY|USD --confirm',
    '             delete-entry --id <id> --confirm',
    '',
    'Güvenlik & Temmuz 2026 Ban Kalkanı:',
    '  - Tüm yazma komutları --confirm olmadan reddedilir (çıkış kodu 2).',
    '  - posts create insan yüzüsüz içerikte platform başına MAX 1/gün (TRT) ve <= 18 saat YT penceresini doğrular.',
    '  - ads draft-meta hiçbir koşulda ACTIVE reklam açmaz (daima PAUSED).',
    '  - Gizli anahtarlar, tokenlar ve DB adresleri çıktılardan otomatik maskelenir.'
  ].join('\n')
}

function formatHumanOutput(result) {
  const tag = result.dry_run ? '[DRY-RUN]' : (result.ok ? '[OK]' : '[ERR]')
  const lines = [`${tag} ${result.command || 'pinset-agent-cli'}${result.mode ? ` (mod: ${result.mode})` : ''}`]

  if (result.error) {
    lines.push(`Hata: ${result.error}`)
  }
  if (result.ban_shield) {
    const bs = result.ban_shield
    lines.push(
      `Ban Kalkanı: ${bs.ok ? 'UYGUN' : 'ENGEL'} | gercek_insan=${bs.has_real_human} | ai_etiket=${bs.ai_disclosure} | tarih_trt=${bs.target_trt_date}${bs.yt_preschedule_hours !== null ? ` | yt_pencere=${bs.yt_preschedule_hours}s` : ''}`
    )
    for (const w of bs.warnings || []) lines.push(`  [WARN] ${w.message}`)
    for (const v of bs.violations || []) lines.push(`  [VIOLATION] ${v.message}`)
  }
  if (Array.isArray(result.items)) {
    lines.push(`Kayıt sayısı: ${result.items.length}`)
    for (const it of result.items.slice(0, 25)) {
      const id = it.slug || it.id || it.video_id || ''
      const title = String(it.title || '').slice(0, 56)
      const st = it.status || it.qa_status || it.platform || ''
      const views = it.metrics?.views !== undefined ? ` | izlenme=${it.metrics.views}` : ''
      const v2 = it.v2_remastered !== undefined ? ` | r2=${it.r2_uploaded ? 'OK' : '-'} | v2=${it.v2_remastered ? 'EVET' : '-'}` : ''
      lines.push(`  - ${id} | ${st} | ${title}${views}${v2}`)
    }
  }
  if (Array.isArray(result.comments)) {
    lines.push(`Yorum sayısı: ${result.comments.length} (yanıtsız: ${result.unanswered_count ?? 0})`)
    for (const c of result.comments.slice(0, 20)) {
      const state = c.hidden ? 'GIZLI' : (c.replied_by_owner ? 'YANITLI' : 'BEKLIYOR')
      lines.push(`  - [${c.platform}] (${state}) ${c.id} | ${c.author}: ${String(c.text || '').replace(/\s+/g, ' ').slice(0, 70)}`)
    }
  }
  if (Array.isArray(result.videos)) {
    lines.push(`YouTube videoları (${result.channel_title || result.channel_id}): ${result.videos.length}`)
    for (const v of result.videos.slice(0, 30)) {
      lines.push(`  - ${v.video_id} | ${v.privacy_status}${v.is_scheduled ? ' (PLANLI)' : ''} | ${v.views} izlenme | ${v.duration_sec ?? '?'}s | ${v.title}`)
    }
  }
  if (Array.isArray(result.playlists)) {
    lines.push(`Oynatma listeleri: ${result.playlists.length}`)
    for (const pl of result.playlists) {
      lines.push(`  - ${pl.id} | ${pl.privacy_status} | ${pl.item_count} video | ${pl.title}`)
    }
  }
  if (result.video) {
    const v = result.video
    lines.push(`Video: ${v.id} (${v.episode_code || v.category}) — ${v.title}`)
    lines.push(`  Süre: ${v.duration_sec}s | Boyut: ${v.size_mb} MB | Skor: ${v.virality_score ?? '-'} | QA: ${v.qa_status}`)
    lines.push(`  R2 URL: ${v.effective_r2_url || 'YÜKLÜ DEĞİL'} (v2=${v.v2_remastered})`)
    if (v.url_check) lines.push(`  HEAD Kontrolü: HTTP ${v.url_check.status} (${v.url_check.ok ? 'OK' : 'HATA'})`)
  }
  if (result.meta) {
    const m = result.meta
    lines.push(`Meta Ads (${m.api_version}): bağlı=${m.connected} | hesap=${m.account_id} | harcama=$${m.amount_spent_usd ?? '-'} | bakiye=$${m.balance_usd ?? '-'} | kampanya=${(m.campaigns || []).length}`)
  }
  if (result.google) {
    const g = result.google
    lines.push(`Google Ads (${g.api_version}): yapılandırıldı=${g.configured} | ok=${g.ok} | kampanya=${(g.campaigns || []).length}${g.error ? ` | hata=${g.error}` : ''}`)
  }
  if (result.ga4) {
    const ga = result.ga4
    lines.push(`GA4 (${ga.api_version}): yapılandırıldı=${ga.configured} | canlı=${ga.realtime_active_users ?? '-'} | kullanıcı(14g)=${ga.summary?.active_users ?? '-'} | oturum=${ga.summary?.sessions ?? '-'}`)
  }
  if (result.search_console) {
    const sc = result.search_console
    lines.push(`Search Console (28g): yapılandırıldı=${sc.configured} | tıklama=${sc.summary?.clicks ?? '-'} | gösterim=${sc.summary?.impressions ?? '-'}`)
  }
  if (result.summary?.totals_try) {
    const t = result.summary.totals_try
    lines.push(`Finans Özeti (${result.summary.selected_month}, 1 USD = ${result.summary.usd_try_rate} TRY):`)
    lines.push(`  Gider: ${t.total_expense} TRY | Gelir: ${t.total_income} TRY | Net: ${t.net_cashflow} TRY | Sabit: ${t.monthly_fixed} TRY/ay | Reklam: ${t.ad_spend} TRY`)
  }
  if (Array.isArray(result.quotas)) {
    lines.push(`Kullanım Limitleri (${result.quotas.length}):`)
    for (const q of result.quotas) {
      const badge = q.level === 'critical' ? '[CRITICAL]' : (q.level === 'warn' || q.status === 'needs_attention' ? '[WARN]' : '[OK]')
      const pctStr = q.pct !== null && q.pct !== undefined ? `${q.pct}%` : '-'
      const usageStr = q.used !== null && q.used !== undefined ? `${q.used}/${q.limit ?? '-'} ${q.unit || ''}`.trim() : '-'
      lines.push(`  - ${badge} [${q.source}] ${q.name}: ${usageStr} (${pctStr}) | durum=${q.status}`)
    }
  }
  if (Array.isArray(result.external_service_groups) && result.command === 'finance links') {
    for (const grp of result.external_service_groups) {
      lines.push(`  [${grp.label}]`)
      for (const svc of grp.items) {
        lines.push(`    - ${svc.name} (${svc.plan}) -> ${svc.url}`)
      }
    }
  }
  if (result.warning) lines.push(`[WARN] ${result.warning}`)
  if (Array.isArray(result.warnings) && result.warnings.length) {
    for (const w of result.warnings) lines.push(`[WARN] ${w}`)
  }
  if (result.dry_run && result.planned_payload) {
    lines.push(`Planlanan yük: ${JSON.stringify(result.planned_payload)}`)
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// 9. Main Runner (Exported for Programmatic Testing)
// ---------------------------------------------------------------------------

export async function runCli(argv = [], deps = {}) {
  const parsed = parseArgs(argv)
  const wantJson = Boolean(parsed.flags.json)

  if (parsed.flags.help || !parsed.group || parsed.group === 'help') {
    const helpText = buildHelpText(parsed.group === 'help' ? parsed.action : parsed.group)
    if (wantJson) {
      const data = { ok: true, version: CLI_VERSION, help: helpText }
      return { exitCode: 0, data, output: JSON.stringify(data, null, 2), errorOutput: '' }
    }
    return { exitCode: 0, data: { ok: true, help: helpText }, output: helpText, errorOutput: '' }
  }

  const ctx = createContext(parsed.flags, deps)

  try {
    let data
    if (parsed.group === 'posts') {
      data = await handlePosts(parsed, ctx)
    } else if (parsed.group === 'videos') {
      data = await handleVideos(parsed, ctx)
    } else if (parsed.group === 'comments') {
      data = await handleComments(parsed, ctx)
    } else if (parsed.group === 'ads') {
      data = await handleAds(parsed, ctx)
    } else if (parsed.group === 'analytics') {
      data = await handleAnalytics(parsed, ctx)
    } else if (parsed.group === 'youtube') {
      data = await handleYouTube(parsed, ctx)
    } else if (parsed.group === 'finance') {
      data = await handleFinance(parsed, ctx)
    } else {
      throw new Error(`Bilinmeyen komut grubu: "${parsed.group}". Yardım için --help kullanın.`)
    }

    const exitCode = Number.isInteger(data?.exitCode) ? data.exitCode : (data?.ok === false ? 1 : 0)
    const cleanData = JSON.parse(redactSecrets(JSON.stringify(data), ctx.secrets))
    const rawOutput = wantJson ? JSON.stringify(cleanData, null, 2) : formatHumanOutput(cleanData)
    const output = redactSecrets(rawOutput, ctx.secrets)
    return { exitCode, data: cleanData, output, errorOutput: '' }
  } catch (err) {
    const exitCode = Number.isInteger(err?.exitCode) ? err.exitCode : 1
    const safeMsg = redactSecrets(err?.message || String(err), ctx.secrets)
    const errObj = {
      ok: false,
      ...(err?.code ? { code: err.code } : {}),
      error: safeMsg
    }
    if (wantJson) {
      return { exitCode, data: errObj, output: JSON.stringify(errObj, null, 2), errorOutput: '' }
    }
    return { exitCode, data: errObj, output: '', errorOutput: `[ERR] ${safeMsg}` }
  }
}

const isMain = (() => {
  if (!process.argv[1]) return false
  const a = path.resolve(process.argv[1])
  const b = path.resolve(__filename)
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
})()

if (isMain) {
  const result = await runCli(process.argv.slice(2))
  if (result.output) process.stdout.write(result.output + (result.output.endsWith('\n') ? '' : '\n'))
  if (result.errorOutput) process.stderr.write(result.errorOutput + (result.errorOutput.endsWith('\n') ? '' : '\n'))
  process.exitCode = result.exitCode
}
