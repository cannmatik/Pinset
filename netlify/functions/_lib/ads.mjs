import { response } from './access.mjs'
import { authorizeEditor, loadDecryptedConnections, validateHttpsUrl } from './social.mjs'
import {
  fetchGoogleAdsOverview,
  updateGoogleAdsCampaignBudget,
  updateGoogleAdsCampaignStatus
} from './google-ads.mjs'

export const DEFAULT_AD_ACCOUNT_ID = 'act_1505473848188480'
export const DEFAULT_PORTFOLIO_ID = '1847831342188581'
export const DEFAULT_PAGE_ID = '1504405679429157'
export const DEFAULT_IG_USER_ID = '17841447513795642'
export const META_ADS_API_VERSION = 'v23.0'
export const META_ADS_GRAPH_SUNSET = '2027-10-08'
export const REQUIRED_ADS_PERMISSIONS = ['ads_read', 'ads_management', 'instagram_manage_insights']

const DEFAULT_GRAPH_BASE = `https://graph.facebook.com/${META_ADS_API_VERSION}`
const META_REQUEST_TIMEOUT_MS = 6500
const NUMERIC_ID_RE = /^\d{5,30}$/
const OBJECT_STORY_ID_RE = /^\d{5,30}_\d{5,30}$/
const MIN_DAILY_BUDGET_USD = 1
const MAX_DAILY_BUDGET_USD = 50
const LEARNING_RESET_RATIO = 1.25

function readEnv(key) {
  const val = (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined) ?? process.env[key]
  return typeof val === 'string' ? val.trim() : ''
}

export function normalizeAdAccountId(raw) {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return ''
  const actMatch = /^act_(\d{5,30})$/i.exec(trimmed)
  if (actMatch) return `act_${actMatch[1]}`
  if (NUMERIC_ID_RE.test(trimmed)) return `act_${trimmed}`
  return ''
}

export function resolveAdAccountConfig(rawMetaAdAccountId, rawAdminApiId) {
  const explicit = normalizeAdAccountId(rawMetaAdAccountId)
  const adminRaw = String(rawAdminApiId || '').trim()
  const adminMatchesAct = /^act_(\d{5,30})$/i.test(adminRaw)
  const adminIsKnownAccount = adminRaw === DEFAULT_AD_ACCOUNT_ID.slice(4)

  let accountId = DEFAULT_AD_ACCOUNT_ID
  let systemUserId = null
  let accountIdSource = 'default'

  if (explicit) {
    accountId = explicit
    accountIdSource = 'META_AD_ACCOUNT_ID'
    if (adminRaw && !adminMatchesAct && !adminIsKnownAccount && NUMERIC_ID_RE.test(adminRaw)) {
      systemUserId = adminRaw
    }
  } else if (adminMatchesAct) {
    accountId = normalizeAdAccountId(adminRaw)
    accountIdSource = 'pinset_meta_admin_api_id'
  } else if (adminIsKnownAccount) {
    accountId = DEFAULT_AD_ACCOUNT_ID
    accountIdSource = 'pinset_meta_admin_api_id'
  } else {
    accountId = DEFAULT_AD_ACCOUNT_ID
    accountIdSource = 'default'
    if (adminRaw && NUMERIC_ID_RE.test(adminRaw)) {
      systemUserId = adminRaw
    }
  }

  return { accountId, systemUserId, accountIdSource }
}

export function isAccountDiscoveryError(metaErrorCode, httpStatus) {
  const code = Number(metaErrorCode || 0)
  return code === 100 || code === 200 || code === 803 || httpStatus === 400 || httpStatus === 404
}

export function formatDiscoveredAdAccounts(json) {
  const rows = Array.isArray(json?.data) ? json.data : []
  return rows
    .map(row => ({
      id: row?.id ? (normalizeAdAccountId(row.id) || String(row.id).trim()) : '',
      name: row?.name ? String(row.name) : '',
      account_status: toNumberOrNull(row?.account_status),
      currency: row?.currency ? String(row.currency) : ''
    }))
    .filter(row => row.id)
}

export function pickBestAdAccount(accounts, preferredId = DEFAULT_AD_ACCOUNT_ID) {
  if (!Array.isArray(accounts) || !accounts.length) return null
  return (
    accounts.find(a => a.id === preferredId) ||
    accounts.find(a => a.account_status === 1) ||
    accounts[0] ||
    null
  )
}

export function buildAdsSetupSteps() {
  return [
    `Meta Business Portfolio (${DEFAULT_PORTFOLIO_ID}) -> Ayarlar -> Kullanıcılar -> Sistem Kullanıcıları ekranını aç.`,
    'Yönetici rolünde bir Sistem Kullanıcısı oluştur ve ona Reklam Hesabı (act_1505473848188480), Facebook Sayfası (1504405679429157) ile Instagram Hesabı (@pinset.mantar) varlıklarını tam erişimle ata.',
    'Token Oluştur adımında uygulamayı seç, geçerlilik süresini "Asla" yap ve ads_read, ads_management, instagram_manage_insights izinlerini işaretle.',
    'Oluşturulan token değerini Netlify -> Site configuration -> Environment variables altına pinset_meta_admin_api_key (tercih edilen) veya META_ADS_ACCESS_TOKEN olarak ekle (isteğe bağlı META_AD_ACCOUNT_ID = act_1505473848188480; pinset_meta_admin_api_id sistem kullanıcısı kimliği olarak da kullanılabilir).',
    'Değişikliklerin geçerli olması için Netlify üzerinden üretim yayınını yenile ve bu sekmede Yenile butonuna bas.'
  ]
}

function centsToUsd(raw) {
  if (raw === null || raw === undefined || raw === '') return null
  const num = Number(raw)
  if (!Number.isFinite(num)) return null
  return Math.round(num) / 100
}

function toNumberOrNull(raw) {
  if (raw === null || raw === undefined || raw === '') return null
  const num = Number(raw)
  return Number.isFinite(num) ? num : null
}

function sanitizeErrorMessage(msg, token) {
  let text = String(msg || '').trim()
  if (token && text.includes(token)) {
    text = text.split(token).join('[REDACTED]')
  }
  return text.slice(0, 400)
}

function formatMetaError(json, status, token, fallbackMsg) {
  const err = json?.error && typeof json.error === 'object' ? json.error : null
  const code = Number(err?.code || 0) || null
  const subcode = Number(err?.error_subcode || 0) || null
  const baseMsg = sanitizeErrorMessage(err?.message || fallbackMsg || `HTTP ${status || 0}`, token)
  const userTitle = err?.error_user_title ? sanitizeErrorMessage(err.error_user_title, token) : ''
  const userMsg = err?.error_user_msg ? sanitizeErrorMessage(err.error_user_msg, token) : ''

  const codeParts = []
  if (code) codeParts.push(`kod ${code}`)
  if (subcode) codeParts.push(`alt kod ${subcode}`)
  const codeSuffix = codeParts.length ? ` (${codeParts.join(', ')})` : ''

  const extraParts = []
  if (userTitle && !baseMsg.includes(userTitle)) extraParts.push(userTitle)
  if (userMsg && !baseMsg.includes(userMsg) && userMsg !== userTitle) extraParts.push(userMsg)
  const extraSuffix = extraParts.length ? ` — ${extraParts.join(': ')}` : ''

  return sanitizeErrorMessage(`${baseMsg}${codeSuffix}${extraSuffix}`, token)
}

function metaErrorHttpStatus(json, status) {
  if (isPermissionError(json, status)) return 403
  if (status >= 400 && status < 500) return 400
  return 502
}

function logMetaError(action, res) {
  const err = res?.json?.error && typeof res.json.error === 'object' ? res.json.error : null
  const code = Number(err?.code || 0) || null
  const subcode = Number(err?.error_subcode || 0) || null
  console.error('[pinset-ads]', action, res?.status ?? 0, code, subcode)
}

function isPermissionError(json, httpStatus) {
  const code = Number(json?.error?.code || 0)
  return httpStatus === 401 || httpStatus === 403 || code === 10 || code === 190 || code === 200 || code === 294
}

function buildEmptyPermissions() {
  return {
    ads_read: false,
    ads_management: false,
    instagram_manage_insights: false
  }
}

function parsePermissions(json) {
  const permissions = buildEmptyPermissions()
  const rows = Array.isArray(json?.data) ? json.data : []
  for (const row of rows) {
    const name = typeof row?.permission === 'string' ? row.permission.trim() : ''
    if (!name) continue
    if (row?.status === 'granted') {
      permissions[name] = true
    } else if (Object.prototype.hasOwnProperty.call(permissions, name)) {
      permissions[name] = false
    }
  }
  const missing_permissions = REQUIRED_ADS_PERMISSIONS.filter(perm => !permissions[perm])
  return { permissions, missing_permissions }
}

function emptyOverview(accountId, portfolioId, pageId, igUserId, extra = {}) {
  return {
    connected: false,
    api_version: META_ADS_API_VERSION,
    graph_version: META_ADS_API_VERSION,
    graph_sunset: META_ADS_GRAPH_SUNSET,
    token_source: null,
    configured_account_id: accountId,
    account_id: accountId,
    portfolio_id: portfolioId,
    page_id: pageId,
    ig_user_id: igUserId,
    account: null,
    amount_spent_usd: null,
    account_balance_usd: null,
    permissions: buildEmptyPermissions(),
    missing_permissions: [...REQUIRED_ADS_PERMISSIONS],
    setup_steps: buildAdsSetupSteps(),
    campaigns: [],
    adsets: [],
    ads: [],
    insights: { today: null, last_7d: null, by_ad: [] },
    daily_series: [],
    google_ads: null,
    fetched_at: new Date().toISOString(),
    ...extra
  }
}

async function resolveAccessToken(sql, deps = {}) {
  if (typeof deps.accessToken === 'string' && deps.accessToken.trim()) {
    return { token: deps.accessToken.trim(), source: 'deps' }
  }
  const envPinsetAdminLower = readEnv('pinset_meta_admin_api_key')
  if (envPinsetAdminLower) return { token: envPinsetAdminLower, source: 'env:pinset_meta_admin_api_key' }

  const envPinsetAdminUpper = readEnv('PINSET_META_ADMIN_API_KEY')
  if (envPinsetAdminUpper) return { token: envPinsetAdminUpper, source: 'env:PINSET_META_ADMIN_API_KEY' }

  const envAdsToken = readEnv('META_ADS_ACCESS_TOKEN')
  if (envAdsToken) return { token: envAdsToken, source: 'env:META_ADS_ACCESS_TOKEN' }

  const envSystemToken = readEnv('META_SYSTEM_USER_TOKEN')
  if (envSystemToken) return { token: envSystemToken, source: 'env:META_SYSTEM_USER_TOKEN' }

  try {
    const conns = await loadDecryptedConnections(sql, deps)
    const igToken = String(conns?.instagram?.access_token || '').trim()
    if (igToken) return { token: igToken, source: 'oauth:instagram' }
  } catch {
    // Bağlantı tablosu henüz yoksa veya şifre çözülemezse env fallback'ine geç.
  }

  const envMetaToken = readEnv('META_ACCESS_TOKEN')
  if (envMetaToken) return { token: envMetaToken, source: 'env:META_ACCESS_TOKEN' }

  return { token: '', source: null }
}

async function graphRequest(fetchFn, url, token, options = {}) {
  const method = options.method || 'GET'
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    ...(options.headers || {})
  }
  const init = {
    method,
    headers,
    signal: AbortSignal.timeout(options.timeoutMs || META_REQUEST_TIMEOUT_MS)
  }
  if (options.body !== undefined) {
    init.body = options.body
  }
  let res
  try {
    res = await fetchFn(url, init)
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return {
        ok: false,
        status: 504,
        json: { error: { message: 'Meta API zaman aşımına uğradı (6.5 sn).' } }
      }
    }
    return {
      ok: false,
      status: 0,
      json: { error: { message: sanitizeErrorMessage(err?.message || 'Ağ hatası', token) } }
    }
  }
  let json = null
  try {
    json = await res.json()
  } catch {
    json = null
  }
  return { ok: res.ok && !json?.error, status: res.status, json }
}

function formatAccount(raw) {
  if (!raw || typeof raw !== 'object') return null
  const balUsd = centsToUsd(raw.balance)
  return {
    id: raw.id ? String(raw.id) : '',
    name: raw.name ? String(raw.name) : '',
    account_status: toNumberOrNull(raw.account_status),
    currency: raw.currency ? String(raw.currency) : '',
    amount_spent: raw.amount_spent !== undefined && raw.amount_spent !== null ? String(raw.amount_spent) : null,
    amount_spent_usd: centsToUsd(raw.amount_spent),
    spend_cap: raw.spend_cap !== undefined && raw.spend_cap !== null ? String(raw.spend_cap) : null,
    spend_cap_usd: centsToUsd(raw.spend_cap),
    balance: raw.balance !== undefined && raw.balance !== null ? String(raw.balance) : null,
    balance_usd: balUsd,
    account_balance_usd: balUsd
  }
}

function formatCampaign(raw) {
  return {
    id: raw?.id ? String(raw.id) : '',
    name: raw?.name ? String(raw.name) : '',
    objective: raw?.objective ? String(raw.objective) : '',
    status: raw?.status ? String(raw.status) : '',
    effective_status: raw?.effective_status ? String(raw.effective_status) : '',
    daily_budget: raw?.daily_budget !== undefined && raw?.daily_budget !== null ? String(raw.daily_budget) : null,
    daily_budget_usd: centsToUsd(raw?.daily_budget),
    lifetime_budget: raw?.lifetime_budget !== undefined && raw?.lifetime_budget !== null ? String(raw.lifetime_budget) : null,
    lifetime_budget_usd: centsToUsd(raw?.lifetime_budget),
    created_time: raw?.created_time ? String(raw.created_time) : null
  }
}

function formatAdset(raw) {
  return {
    id: raw?.id ? String(raw.id) : '',
    name: raw?.name ? String(raw.name) : '',
    campaign_id: raw?.campaign_id ? String(raw.campaign_id) : '',
    status: raw?.status ? String(raw.status) : '',
    effective_status: raw?.effective_status ? String(raw.effective_status) : '',
    daily_budget: raw?.daily_budget !== undefined && raw?.daily_budget !== null ? String(raw.daily_budget) : null,
    daily_budget_usd: centsToUsd(raw?.daily_budget),
    lifetime_budget: raw?.lifetime_budget !== undefined && raw?.lifetime_budget !== null ? String(raw.lifetime_budget) : null,
    lifetime_budget_usd: centsToUsd(raw?.lifetime_budget),
    optimization_goal: raw?.optimization_goal ? String(raw.optimization_goal) : '',
    billing_event: raw?.billing_event ? String(raw.billing_event) : '',
    destination_type: raw?.destination_type ? String(raw.destination_type) : '',
    targeting: raw?.targeting && typeof raw.targeting === 'object' ? raw.targeting : null,
    learning_stage_info: raw?.learning_stage_info && typeof raw.learning_stage_info === 'object'
      ? raw.learning_stage_info
      : null
  }
}

function formatAd(raw) {
  const creative = raw?.creative && typeof raw.creative === 'object'
    ? {
        id: raw.creative.id ? String(raw.creative.id) : '',
        name: raw.creative.name ? String(raw.creative.name) : '',
        object_story_id: raw.creative.object_story_id ? String(raw.creative.object_story_id) : '',
        instagram_permalink_url: raw.creative.instagram_permalink_url ? String(raw.creative.instagram_permalink_url) : ''
      }
    : null
  return {
    id: raw?.id ? String(raw.id) : '',
    name: raw?.name ? String(raw.name) : '',
    adset_id: raw?.adset_id ? String(raw.adset_id) : '',
    status: raw?.status ? String(raw.status) : '',
    effective_status: raw?.effective_status ? String(raw.effective_status) : '',
    configured_status: raw?.configured_status ? String(raw.configured_status) : '',
    issues_info: Array.isArray(raw?.issues_info) ? raw.issues_info : [],
    creative
  }
}

function formatInsightRow(raw) {
  if (!raw || typeof raw !== 'object') return null
  return {
    ...(raw.ad_id ? { ad_id: String(raw.ad_id) } : {}),
    ...(raw.ad_name ? { ad_name: String(raw.ad_name) } : {}),
    spend: toNumberOrNull(raw.spend),
    impressions: toNumberOrNull(raw.impressions),
    reach: toNumberOrNull(raw.reach),
    clicks: toNumberOrNull(raw.clicks),
    inline_link_clicks: toNumberOrNull(raw.inline_link_clicks),
    ctr: toNumberOrNull(raw.ctr),
    cpc: toNumberOrNull(raw.cpc),
    cpm: toNumberOrNull(raw.cpm),
    actions: Array.isArray(raw.actions) ? raw.actions : []
  }
}

function extractActionCount(actions, actionType) {
  if (!Array.isArray(actions)) return 0
  const hit = actions.find(a => a?.action_type === actionType)
  const val = Number(hit?.value || 0)
  return Number.isFinite(val) ? val : 0
}

function formatDailySeriesRow(raw) {
  if (!raw || typeof raw !== 'object') return null
  const date = raw.date_start ? String(raw.date_start).trim() : ''
  if (!date) return null
  const videoViews =
    extractActionCount(raw.actions, 'video_view') ||
    extractActionCount(raw.video_thruplay_watched_actions, 'video_view') ||
    extractActionCount(raw.video_p25_watched_actions, 'video_view') ||
    0
  return {
    date,
    spend: toNumberOrNull(raw.spend) ?? 0,
    impressions: toNumberOrNull(raw.impressions) ?? 0,
    clicks: toNumberOrNull(raw.clicks) ?? 0,
    link_clicks: toNumberOrNull(raw.inline_link_clicks) ?? extractActionCount(raw.actions, 'link_click'),
    video_views: videoViews,
    ctr: toNumberOrNull(raw.ctr) ?? 0
  }
}

async function fetchAccountOverview(graphBase, fetchFn, targetAccountId, token) {
  const encAcct = encodeURIComponent(targetAccountId)
  const [
    accountRes,
    campaignsRes,
    adsetsRes,
    adsRes,
    todayRes,
    last7dRes,
    byAdRes,
    daily14dRes
  ] = await Promise.all([
    graphRequest(fetchFn, `${graphBase}/${encAcct}?fields=name,account_status,currency,amount_spent,spend_cap,balance`, token),
    graphRequest(fetchFn, `${graphBase}/${encAcct}/campaigns?fields=id,name,objective,status,effective_status,daily_budget,lifetime_budget,created_time&limit=50`, token),
    graphRequest(fetchFn, `${graphBase}/${encAcct}/adsets?fields=id,name,campaign_id,status,effective_status,daily_budget,optimization_goal,billing_event,destination_type,targeting,learning_stage_info&limit=50`, token),
    graphRequest(fetchFn, `${graphBase}/${encAcct}/ads?fields=id,name,adset_id,status,effective_status,configured_status,issues_info,creative{id,name,object_story_id,instagram_permalink_url}&limit=100`, token),
    graphRequest(fetchFn, `${graphBase}/${encAcct}/insights?date_preset=today&level=account&fields=spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,actions`, token),
    graphRequest(fetchFn, `${graphBase}/${encAcct}/insights?date_preset=last_7d&level=account&fields=spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,actions`, token),
    graphRequest(fetchFn, `${graphBase}/${encAcct}/insights?date_preset=last_7d&level=ad&fields=ad_id,ad_name,spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,actions`, token),
    graphRequest(fetchFn, `${graphBase}/${encAcct}/insights?date_preset=last_14d&time_increment=1&level=account&fields=date_start,spend,impressions,clicks,inline_link_clicks,ctr,actions,video_p25_watched_actions,video_thruplay_watched_actions`, token)
  ])
  return { accountRes, campaignsRes, adsetsRes, adsRes, todayRes, last7dRes, byAdRes, daily14dRes }
}

async function handleGet(sql, deps, config) {
  const { graphBase, fetchFn, accountId: configuredAccountId, systemUserId, portfolioId, pageId, igUserId } = config
  const baseMeta = systemUserId ? { system_user_id: systemUserId } : {}
  const googleAdsPromise = fetchGoogleAdsOverview({ sql, env: deps.env || null, fetchImpl: fetchFn }).catch(err => ({
    ok: false,
    configured: false,
    api_version: 'v19',
    missing_env: [],
    error: sanitizeErrorMessage(err?.message || 'Google Ads durumu alınamadı.', ''),
    setup_steps: [],
    campaigns: [],
    daily_series: [],
    summary: null
  }))
  const { token, source: tokenSource } = await resolveAccessToken(sql, deps)
  if (!token) {
    const google_ads = await googleAdsPromise
    return response(200, emptyOverview(configuredAccountId, portfolioId, pageId, igUserId, { ...baseMeta, google_ads }))
  }

  const permResult = await graphRequest(fetchFn, `${graphBase}/me/permissions`, token)
  if (!permResult.ok) {
    const google_ads = await googleAdsPromise
    const code = Number(permResult.json?.error?.code || 0) || null
    const rawMsg = permResult.json?.error?.message || 'Meta izinleri kontrol edilemedi.'
    return response(200, emptyOverview(configuredAccountId, portfolioId, pageId, igUserId, {
      ...baseMeta,
      token_source: tokenSource,
      meta_error_code: code,
      google_ads,
      error: isPermissionError(permResult.json, permResult.status)
        ? `Meta token izin hatası (${code || permResult.status}): ${sanitizeErrorMessage(rawMsg, token)}. pinset_meta_admin_api_key / META_ADS_ACCESS_TOKEN ile System User Token tanımlayın.`
        : sanitizeErrorMessage(rawMsg, token)
    }))
  }

  const { permissions, missing_permissions } = parsePermissions(permResult.json)
  if (!permissions.ads_read) {
    const google_ads = await googleAdsPromise
    return response(200, emptyOverview(configuredAccountId, portfolioId, pageId, igUserId, {
      ...baseMeta,
      token_source: tokenSource,
      permissions,
      missing_permissions,
      google_ads,
      error: 'Mevcut token üzerinde ads_read izni eksik. Meta Business Portfolio Sistem Kullanıcısından ads_read, ads_management ve instagram_manage_insights izinli bir token oluşturup pinset_meta_admin_api_key / META_ADS_ACCESS_TOKEN olarak ekleyin.'
    }))
  }

  let activeAccountId = configuredAccountId
  let discoveredAccounts = []
  let overview = await fetchAccountOverview(graphBase, fetchFn, activeAccountId, token)

  if (!overview.accountRes.ok) {
    const initialCode = Number(overview.accountRes.json?.error?.code || 0) || null
    if (isAccountDiscoveryError(initialCode, overview.accountRes.status)) {
      const discoverRes = await graphRequest(
        fetchFn,
        `${graphBase}/me/adaccounts?fields=id,name,account_status,currency&limit=25`,
        token
      )
      if (discoverRes.ok) {
        discoveredAccounts = formatDiscoveredAdAccounts(discoverRes.json)
        const picked = pickBestAdAccount(discoveredAccounts, DEFAULT_AD_ACCOUNT_ID)
        if (picked && picked.id !== activeAccountId) {
          activeAccountId = picked.id
          overview = await fetchAccountOverview(graphBase, fetchFn, activeAccountId, token)
        }
      }
    }
  }

  const { accountRes, campaignsRes, adsetsRes, adsRes, todayRes, last7dRes, byAdRes, daily14dRes } = overview
  const discoveryMeta = discoveredAccounts.length ? { discovered_ad_accounts: discoveredAccounts } : {}

  if (!accountRes.ok) {
    const google_ads = await googleAdsPromise
    const code = Number(accountRes.json?.error?.code || 0) || null
    const rawMsg = accountRes.json?.error?.message || 'Reklam hesabı okunamadı.'
    return response(200, emptyOverview(configuredAccountId, portfolioId, pageId, igUserId, {
      ...baseMeta,
      ...discoveryMeta,
      account_id: activeAccountId,
      token_source: tokenSource,
      permissions,
      missing_permissions,
      meta_error_code: code,
      google_ads,
      error: isPermissionError(accountRes.json, accountRes.status)
        ? `Reklam hesabı erişim/izin hatası (${code || accountRes.status}): ${sanitizeErrorMessage(rawMsg, token)}. System User Token'ın ${activeAccountId} hesabına atandığından emin olun.`
        : sanitizeErrorMessage(rawMsg, token)
    }))
  }

  const warnings = []
  const recordWarning = (label, res) => {
    if (!res.ok) {
      const msg = sanitizeErrorMessage(res.json?.error?.message || `HTTP ${res.status}`, token)
      warnings.push(`${label}: ${msg}`)
    }
  }
  recordWarning('campaigns', campaignsRes)
  recordWarning('adsets', adsetsRes)
  recordWarning('ads', adsRes)
  recordWarning('insights_today', todayRes)
  recordWarning('insights_last_7d', last7dRes)
  recordWarning('insights_by_ad', byAdRes)

  const campaigns = campaignsRes.ok && Array.isArray(campaignsRes.json?.data)
    ? campaignsRes.json.data.map(formatCampaign)
    : []
  const adsets = adsetsRes.ok && Array.isArray(adsetsRes.json?.data)
    ? adsetsRes.json.data.map(formatAdset)
    : []
  const ads = adsRes.ok && Array.isArray(adsRes.json?.data)
    ? adsRes.json.data.map(formatAd)
    : []

  const todayRow = todayRes.ok && Array.isArray(todayRes.json?.data) && todayRes.json.data.length
    ? formatInsightRow(todayRes.json.data[0])
    : null
  const last7dRow = last7dRes.ok && Array.isArray(last7dRes.json?.data) && last7dRes.json.data.length
    ? formatInsightRow(last7dRes.json.data[0])
    : null
  const byAdRows = byAdRes.ok && Array.isArray(byAdRes.json?.data)
    ? byAdRes.json.data.map(formatInsightRow).filter(Boolean)
    : []
  const daily_series = daily14dRes?.ok && Array.isArray(daily14dRes.json?.data)
    ? daily14dRes.json.data
        .map(formatDailySeriesRow)
        .filter(Boolean)
        .sort((a, b) => a.date.localeCompare(b.date))
    : []
  const google_ads = await googleAdsPromise

  const formattedAccount = formatAccount(accountRes.json)

  return response(200, {
    connected: true,
    api_version: META_ADS_API_VERSION,
    graph_version: META_ADS_API_VERSION,
    graph_sunset: META_ADS_GRAPH_SUNSET,
    token_source: tokenSource,
    configured_account_id: configuredAccountId,
    account_id: activeAccountId,
    ...baseMeta,
    ...discoveryMeta,
    portfolio_id: portfolioId,
    page_id: pageId,
    ig_user_id: igUserId,
    account: formattedAccount,
    amount_spent_usd: formattedAccount?.amount_spent_usd ?? null,
    account_balance_usd: formattedAccount?.account_balance_usd ?? null,
    permissions,
    missing_permissions,
    setup_steps: buildAdsSetupSteps(),
    campaigns,
    adsets,
    ads,
    insights: {
      today: todayRow,
      last_7d: last7dRow,
      by_ad: byAdRows
    },
    daily_series,
    google_ads,
    ...(warnings.length ? { warnings } : {}),
    fetched_at: new Date().toISOString()
  })
}

async function handlePost(sql, body, deps, config) {
  const { graphBase, fetchFn, accountId, pageId, igUserId } = config
  const action = String(body?.action || '').trim()

  if (action === 'google_update_status') {
    const res = await updateGoogleAdsCampaignStatus({
      sql,
      env: deps.env || null,
      fetchImpl: fetchFn,
      campaignId: String(body?.campaign_id || '').trim(),
      status: String(body?.status || '').trim().toUpperCase()
    })
    if (!res.ok) {
      return response(res.httpStatus || 502, {
        error: res.error,
        error_code: res.error_code
      })
    }
    return response(200, res)
  }

  if (action === 'google_update_budget') {
    const res = await updateGoogleAdsCampaignBudget({
      sql,
      env: deps.env || null,
      fetchImpl: fetchFn,
      budgetResourceName: String(body?.budget_resource_name || '').trim(),
      amount: Number(body?.amount),
      budgetType: String(body?.budget_type || 'daily').trim().toLowerCase()
    })
    if (!res.ok) {
      return response(res.httpStatus || 502, {
        error: res.error,
        error_code: res.error_code
      })
    }
    return response(200, res)
  }

  const { token } = await resolveAccessToken(sql, deps)
  if (!token) {
    return response(400, {
      error: 'Meta Ads token tanımlı değil. pinset_meta_admin_api_key / META_ADS_ACCESS_TOKEN ortam değişkenini ekleyip yeniden deneyin.',
      missing_permissions: [...REQUIRED_ADS_PERMISSIONS],
      setup_steps: buildAdsSetupSteps()
    })
  }

  const permResult = await graphRequest(fetchFn, `${graphBase}/me/permissions`, token)
  if (!permResult.ok) {
    const code = Number(permResult.json?.error?.code || 0) || null
    const rawMsg = permResult.json?.error?.message || 'İzinler doğrulanamadı.'
    return response(403, {
      error: `ads_management izni doğrulanamadı (${code || permResult.status}): ${sanitizeErrorMessage(rawMsg, token)}. pinset_meta_admin_api_key / META_ADS_ACCESS_TOKEN ile ads_management izinli bir System User Token ekleyin.`,
      setup_steps: buildAdsSetupSteps()
    })
  }

  const { permissions, missing_permissions } = parsePermissions(permResult.json)
  if (!permissions.ads_management) {
    return response(403, {
      error: 'Bu işlem için ads_management izni gerekiyor. pinset_meta_admin_api_key / META_ADS_ACCESS_TOKEN ortam değişkenini ads_management izinli System User Token ile güncelleyin.',
      missing_permissions,
      setup_steps: buildAdsSetupSteps()
    })
  }

  if (action === 'update_status') {
    const entityId = String(body?.entity_id || '').trim()
    const status = String(body?.status || '').trim().toUpperCase()
    if (!NUMERIC_ID_RE.test(entityId)) {
      return response(400, { error: 'Geçerli bir sayısal entity_id gerekli.' })
    }
    if (status !== 'ACTIVE' && status !== 'PAUSED') {
      return response(400, { error: 'status yalnızca ACTIVE veya PAUSED olabilir.' })
    }

    const res = await graphRequest(fetchFn, `${graphBase}/${encodeURIComponent(entityId)}`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ status }).toString()
    })
    if (!res.ok) {
      logMetaError(action, res)
      return response(metaErrorHttpStatus(res.json, res.status), {
        error: `Meta durum güncelleme hatası: ${formatMetaError(res.json, res.status, token, 'Durum güncellenemedi.')}`
      })
    }

    return response(200, { ok: true, entity_id: entityId, status })
  }

  if (action === 'update_budget') {
    const adsetId = String(body?.adset_id || '').trim()
    if (!NUMERIC_ID_RE.test(adsetId)) {
      return response(400, { error: 'Geçerli bir sayısal adset_id gerekli.' })
    }
    const rawBudget = body?.daily_budget_usd
    const dailyBudgetUsd = typeof rawBudget === 'number' ? rawBudget : Number(rawBudget)
    if (!Number.isFinite(dailyBudgetUsd) || dailyBudgetUsd < MIN_DAILY_BUDGET_USD || dailyBudgetUsd > MAX_DAILY_BUDGET_USD) {
      return response(400, {
        error: `Günlük bütçe $${MIN_DAILY_BUDGET_USD} ile $${MAX_DAILY_BUDGET_USD} arasında olmalıdır (güvenlik sınırı).`
      })
    }

    const currentRes = await graphRequest(
      fetchFn,
      `${graphBase}/${encodeURIComponent(adsetId)}?fields=id,name,daily_budget`,
      token
    )
    if (!currentRes.ok) {
      logMetaError('update_budget:read', currentRes)
      return response(metaErrorHttpStatus(currentRes.json, currentRes.status), {
        error: `Reklam seti bütçesi okunamadı: ${formatMetaError(currentRes.json, currentRes.status, token, 'Mevcut bütçe okunamadı.')}`
      })
    }

    const rawDailyBudget = currentRes.json?.daily_budget
    const currentCentsRaw = Number(rawDailyBudget)
    if (rawDailyBudget === undefined || rawDailyBudget === null || rawDailyBudget === '' || !Number.isFinite(currentCentsRaw) || currentCentsRaw <= 0) {
      return response(400, {
        error: 'Bu reklam seti kampanya bütçeli (CBO); bütçe kampanya seviyesinde yönetilir.'
      })
    }
    const currentCents = currentCentsRaw
    const newCents = Math.round(dailyBudgetUsd * 100)
    const learningWarning = currentCents > 0 && newCents > currentCents * LEARNING_RESET_RATIO
    const changePercent = currentCents > 0 ? Math.round(((newCents - currentCents) / currentCents) * 1000) / 10 : null
    const warningMessage = learningWarning
      ? `Yeni bütçe mevcut bütçeden %${changePercent} daha yüksek. %25 üzerindeki artışlar öğrenme aşamasını sıfırlayabilir.`
      : ''

    if (learningWarning && body?.confirm_budget !== true) {
      return response(200, {
        ok: false,
        requires_confirmation: true,
        learning_warning: true,
        adset_id: adsetId,
        current_budget_usd: currentCents / 100,
        requested_budget_usd: newCents / 100,
        change_percent: changePercent,
        message: `${warningMessage} Devam etmek için confirm_budget: true ile onaylayın.`
      })
    }

    const updateRes = await graphRequest(fetchFn, `${graphBase}/${encodeURIComponent(adsetId)}`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ daily_budget: String(newCents) }).toString()
    })
    if (!updateRes.ok) {
      logMetaError('update_budget', updateRes)
      return response(metaErrorHttpStatus(updateRes.json, updateRes.status), {
        error: `Meta bütçe güncelleme hatası: ${formatMetaError(updateRes.json, updateRes.status, token, 'Bütçe güncellenemedi.')}`
      })
    }

    return response(200, {
      ok: true,
      adset_id: adsetId,
      daily_budget: String(newCents),
      daily_budget_usd: newCents / 100,
      previous_budget_usd: currentCents > 0 ? currentCents / 100 : null,
      learning_warning: learningWarning,
      ...(learningWarning ? { warning: warningMessage, change_percent: changePercent } : {})
    })
  }

  if (action === 'create_paused_reel_ad') {
    const adsetId = String(body?.adset_id || '').trim()
    const name = String(body?.name || '').trim()
    const igMediaId = String(body?.source_instagram_media_id || body?.ig_media_id || '').trim()
    const objectStoryId = String(body?.object_story_id || '').trim()
    const rawUtmUrl = body?.utm_url !== undefined && body?.utm_url !== null ? String(body.utm_url).trim() : ''

    if (!NUMERIC_ID_RE.test(adsetId)) {
      return response(400, { error: 'Geçerli bir sayısal adset_id gerekli.' })
    }
    if (!name || name.length > 120) {
      return response(400, { error: 'Reklam adı 1–120 karakter olmalıdır.' })
    }

    const hasIgMedia = Boolean(igMediaId)
    const hasStory = Boolean(objectStoryId)
    if (!hasIgMedia && !hasStory) {
      return response(400, { error: 'source_instagram_media_id (veya ig_media_id) ya da object_story_id gerekli.' })
    }
    if (hasIgMedia && !NUMERIC_ID_RE.test(igMediaId)) {
      return response(400, { error: 'Geçerli bir sayısal ig_media_id / source_instagram_media_id gerekli.' })
    }
    if (hasStory && !OBJECT_STORY_ID_RE.test(objectStoryId)) {
      return response(400, { error: 'object_story_id SAYI_SAYI biçiminde olmalıdır.' })
    }

    let utmUrl = ''
    if (rawUtmUrl) {
      utmUrl = validateHttpsUrl(rawUtmUrl, { maxLen: 500, allowEmpty: false }) || ''
      if (!utmUrl) {
        return response(400, { error: 'utm_url geçerli bir https:// adresi olmalıdır.' })
      }
    }

    const creativePayload = hasStory
      ? {
          name: `${name} - Creative`.slice(0, 140),
          object_story_id: objectStoryId
        }
      : {
          name: `${name} - Creative`.slice(0, 140),
          object_id: pageId,
          instagram_user_id: igUserId,
          source_instagram_media_id: igMediaId
        }
    if (utmUrl) {
      creativePayload.call_to_action = {
        type: 'LEARN_MORE',
        value: { link: utmUrl }
      }
    }

    const encAcct = encodeURIComponent(accountId)
    let creativeRes = await graphRequest(fetchFn, `${graphBase}/${encAcct}/adcreatives`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(creativePayload)
    })

    if (hasIgMedia && !creativeRes.ok) {
      try {
        const pagesRes = await graphRequest(
          fetchFn,
          `${graphBase}/${encAcct}/promote_pages?fields=id,name&limit=10`,
          token
        )
        const pages = pagesRes.ok && Array.isArray(pagesRes.json?.data) ? pagesRes.json.data : []
        const promotePage = pages.find(p => {
          const pid = String(p?.id || '').trim()
          return NUMERIC_ID_RE.test(pid) && pid !== pageId
        })
        const promotePageId = promotePage ? String(promotePage.id).trim() : ''
        if (promotePageId) {
          const retryPayload = { ...creativePayload, object_id: promotePageId }
          creativeRes = await graphRequest(fetchFn, `${graphBase}/${encAcct}/adcreatives`, token, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(retryPayload)
          })
        }
      } catch {
        // promote_pages fallback başarısız olursa ilk kreatif hatasını döndür.
      }
    }

    const creativeId = String(creativeRes.json?.id || '').trim()
    if (!creativeRes.ok || !creativeId) {
      logMetaError('create_paused_reel_ad:creative', creativeRes)
      return response(metaErrorHttpStatus(creativeRes.json, creativeRes.status), {
        error: `Meta kreatif oluşturma hatası: ${formatMetaError(creativeRes.json, creativeRes.status, token, 'Kreatif oluşturulamadı.')}`
      })
    }

    const adPayload = {
      name,
      adset_id: adsetId,
      creative: { creative_id: creativeId },
      status: 'PAUSED'
    }
    const adRes = await graphRequest(fetchFn, `${graphBase}/${encAcct}/ads`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(adPayload)
    })
    const adId = String(adRes.json?.id || '').trim()
    if (!adRes.ok || !adId) {
      logMetaError('create_paused_reel_ad:ad', adRes)
      return response(metaErrorHttpStatus(adRes.json, adRes.status), {
        error: `Meta reklam oluşturma hatası: ${formatMetaError(adRes.json, adRes.status, token, 'Taslak reklam oluşturulamadı.')}`,
        creative_id: creativeId
      })
    }

    return response(200, {
      ok: true,
      ad_id: adId,
      creative_id: creativeId,
      adset_id: adsetId,
      name,
      status: 'PAUSED'
    })
  }

  return response(400, { error: 'Geçersiz işlem.' })
}

export async function adsHandler(sql, user, method, body, _probe, _request, deps = {}) {
  const auth = await authorizeEditor(sql, user)
  if (!auth) return response(403)

  if (method === 'POST' && auth.owner !== true) {
    return response(403, { error: 'Meta Ads değişiklikleri yalnızca hesap sahibi tarafından yapılabilir.' })
  }

  const resolvedAccount = resolveAdAccountConfig(
    deps.adAccountId ?? readEnv('META_AD_ACCOUNT_ID'),
    deps.adminApiId ?? (readEnv('pinset_meta_admin_api_id') || readEnv('PINSET_META_ADMIN_API_ID'))
  )
  const config = {
    graphBase: String(deps.graphBase || DEFAULT_GRAPH_BASE).replace(/\/+$/, ''),
    fetchFn: deps.fetchFn || globalThis.fetch,
    accountId: resolvedAccount.accountId,
    systemUserId: resolvedAccount.systemUserId,
    portfolioId: String(deps.portfolioId ?? (readEnv('META_PORTFOLIO_ID') || DEFAULT_PORTFOLIO_ID)),
    pageId: String(deps.pageId ?? (readEnv('META_PAGE_ID') || DEFAULT_PAGE_ID)),
    igUserId: String(deps.igUserId ?? (readEnv('META_IG_USER_ID') || DEFAULT_IG_USER_ID))
  }

  if (method === 'GET') {
    return handleGet(sql, deps, config)
  }
  if (method === 'POST') {
    return handlePost(sql, body || {}, deps, config)
  }
  return response(405)
}
