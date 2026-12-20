import { decryptJson } from './social-crypto.mjs'

export const GOOGLE_ADS_API_VERSION = 'v26'
export const GOOGLE_ADS_API_SUNSET = '2027-11'
const GOOGLE_ADS_BASE = `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}`
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const DIGITS_ONLY_RE = /^\d{8,15}$/

export function buildGoogleAdsSetupSteps() {
  return [
    'Google Cloud Console (pinset-mushroom-empire) -> Google Ads API -> Access levels ekranından Explorer (veya Basic) erişimini etkinleştirin (Eylül 2026 sonrası Developer Token zorunlu değildir).',
    '10 haneli Google Ads Müşteri Kimliğini (örn. 630-633-3245) Netlify env altına GOOGLE_ADS_CUSTOMER_ID (gerekirse yönetici hesap için GOOGLE_ADS_LOGIN_CUSTOMER_ID) olarak kaydedin.',
    'Netlify env altına GOOGLE_ADS_USE_YT_OAUTH=1 ve GOOGLE_ADS_ENABLE_SCOPE=1 (veya ayrı GOOGLE_ADS_REFRESH_TOKEN) ekleyip yayını yeniledikten sonra Kanallar sekmesinden YouTube / Google hesabını yeniden bağlayın.'
  ]
}

function readEnv(key, envOverride) {
  if (envOverride && typeof envOverride === 'object' && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    const v = envOverride[key]
    return typeof v === 'string' ? v.trim() : ''
  }
  const val = (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined) ?? process.env[key]
  return typeof val === 'string' ? val.trim() : ''
}

function cleanCustomerId(raw) {
  const digits = String(raw || '').replace(/[\s-]+/g, '').trim()
  return DIGITS_ONLY_RE.test(digits) ? digits : ''
}

function sanitizeSecrets(msg, secrets = []) {
  let text = String(msg || '').trim()
  for (const s of secrets) {
    if (typeof s === 'string' && s.length >= 6 && text.includes(s)) {
      text = text.split(s).join('[REDACTED]')
    }
  }
  text = text.replace(/access_token=[^&\s"']+/gi, 'access_token=[REDACTED]')
  text = text.replace(/refresh_token=[^&\s"']+/gi, 'refresh_token=[REDACTED]')
  text = text.replace(/ya29\.[A-Za-z0-9._-]+/g, '[REDACTED_GOOGLE_TOKEN]')
  return text.slice(0, 400)
}

function microsToUnits(raw) {
  if (raw === null || raw === undefined || raw === '') return 0
  const n = Number(raw)
  if (!Number.isFinite(n)) return 0
  return Math.round((n / 1_000_000) * 100) / 100
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

function round4(n) {
  return Math.round((Number(n) || 0) * 10000) / 10000
}

function extractStreamResults(payload) {
  if (Array.isArray(payload)) {
    const rows = []
    for (const chunk of payload) {
      if (Array.isArray(chunk?.results)) {
        rows.push(...chunk.results)
      }
    }
    return rows
  }
  if (Array.isArray(payload?.results)) return payload.results
  return []
}

export function extractGoogleAdsError(json, status, secrets = []) {
  const rootErr = json?.error || (Array.isArray(json) ? json.find(item => item?.error)?.error : null)
  const details = Array.isArray(rootErr?.details) ? rootErr.details : []
  let errorCode = ''
  let detailMessage = ''
  for (const detail of details) {
    const errors = Array.isArray(detail?.errors) ? detail.errors : []
    if (errors.length) {
      const first = errors[0]
      if (first?.errorCode && typeof first.errorCode === 'object') {
        const entry = Object.entries(first.errorCode)[0]
        if (entry) errorCode = `${entry[0]}.${entry[1]}`
      }
      if (first?.message) detailMessage = String(first.message)
      break
    }
  }
  const rawMessage = detailMessage || rootErr?.message || json?.error_description || json?.error || `HTTP ${status}`
  const safeMsg = sanitizeSecrets(rawMessage, secrets)
  const codeText = errorCode || String(rootErr?.status || json?.error || status || '')

  if (/DEVELOPER_TOKEN_NOT_APPROVED|ACCESS_LEVEL_INSUFFICIENT/i.test(codeText) || /only approved for use with test accounts/i.test(safeMsg)) {
    return {
      error_code: errorCode || 'DEVELOPER_TOKEN_NOT_APPROVED',
      error: `Google Ads API erişimi şu an yalnızca test hesaplarında onaylı. Google Cloud Console üzerinden Explorer/Basic erişimi onaylanınca canlı veriler görünecek. (${safeMsg})`
    }
  }
  if (/CUSTOMER_NOT_ENABLED/i.test(codeText) || /not yet enabled or has been deactivated/i.test(safeMsg)) {
    return {
      error_code: errorCode || 'CUSTOMER_NOT_ENABLED',
      error: `Google Ads hesabı henüz etkinleştirilmemiş veya devre dışı bırakılmış (CUSTOMER_NOT_ENABLED). Yeni açılan hesaplarda kurulum/etkinleştirme durumunu ve manuel ön ödemeli bakiye (prepaid) yüklemesini kontrol edin; etkinleştirme sonrası API'ye yansıması kısa bir gecikme alabilir. (${safeMsg})`
    }
  }
  if (/SERVICE_DISABLED|API has not been used|not been enabled/i.test(safeMsg)) {
    return {
      error_code: errorCode || 'SERVICE_DISABLED',
      error: `Google Cloud projesinde Google Ads API etkin değil. API Kitaplığından etkinleştirin. (${safeMsg})`
    }
  }
  if (/invalid_grant/i.test(codeText) || /invalid_grant/i.test(safeMsg)) {
    return {
      error_code: 'invalid_grant',
      error: 'Google Ads refresh token geçersiz veya süresi dolmuş. adwords kapsamıyla yeniden token oluşturun.'
    }
  }
  if (/USER_PERMISSION_DENIED|PERMISSION_DENIED|UNAUTHENTICATED/i.test(codeText) || status === 401 || status === 403) {
    return {
      error_code: errorCode || `HTTP_${status}`,
      error: `Google Ads yetki hatası: Hesabın bu Customer ID üzerinde erişimi ve adwords OAuth kapsamı olduğunu doğrulayın. (${safeMsg})`
    }
  }
  return {
    error_code: errorCode || `HTTP_${status}`,
    error: `Google Ads API hatası (${codeText}): ${safeMsg}`
  }
}

async function resolveYtFallbackRefreshToken(sql, envOverride) {
  if (!sql) return ''
  const secret = readEnv('SOCIAL_TOKEN_SECRET', envOverride)
  if (secret.length < 8) return ''
  try {
    const rows = await sql`
      SELECT encrypted_tokens
      FROM pinset_social_connections
      WHERE provider = 'youtube'
      LIMIT 1
    `
    const encrypted = rows?.[0]?.encrypted_tokens
    if (!encrypted) return ''
    const decrypted = decryptJson(encrypted, secret)
    return typeof decrypted?.refresh_token === 'string' ? decrypted.refresh_token.trim() : ''
  } catch {
    return ''
  }
}

function unconfiguredResponse(missingEnv, extra = {}) {
  return {
    ok: true,
    configured: false,
    api_version: GOOGLE_ADS_API_VERSION,
    missing_env: missingEnv,
    setup_steps: buildGoogleAdsSetupSteps(),
    campaigns: [],
    daily_series: [],
    summary: null,
    ...extra
  }
}

async function searchStream({ customerId, loginCustomerId, developerToken, accessToken, query, fetchImpl }) {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
  if (developerToken) {
    headers['developer-token'] = developerToken
  }
  if (loginCustomerId) {
    headers['login-customer-id'] = loginCustomerId
  }
  const url = `${GOOGLE_ADS_BASE}/customers/${customerId}/googleAds:searchStream`
  const res = await fetchImpl(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(15000)
  })
  const json = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, json }
}

/**
 * STRICTLY READ-ONLY Google Ads REST API v26 overview.
 * Developer token header is optional (retired Sep 9, 2026); access is managed via GCP Explorer/Basic tier.
 * Never mutates campaigns, budgets, or statuses.
 */
export async function fetchGoogleAdsOverview({ sql = null, env = null, fetchImpl = globalThis.fetch } = {}) {
  const developerToken = readEnv('GOOGLE_ADS_DEVELOPER_TOKEN', env)
  const rawCustomerId = readEnv('GOOGLE_ADS_CUSTOMER_ID', env)
  const rawLoginCustomerId = readEnv('GOOGLE_ADS_LOGIN_CUSTOMER_ID', env)
  const useYtOAuth = readEnv('GOOGLE_ADS_USE_YT_OAUTH', env) === '1'
  const clientId = readEnv('YOUTUBE_CLIENT_ID', env)
  const clientSecret = readEnv('YOUTUBE_CLIENT_SECRET', env)

  let refreshToken = readEnv('GOOGLE_ADS_REFRESH_TOKEN', env)
  let refreshTokenSource = refreshToken ? 'env:GOOGLE_ADS_REFRESH_TOKEN' : ''
  if (!refreshToken && useYtOAuth) {
    const ytRefresh = await resolveYtFallbackRefreshToken(sql, env)
    if (ytRefresh) {
      refreshToken = ytRefresh
      refreshTokenSource = 'oauth:youtube'
    }
  }

  const missingEnv = []
  if (!rawCustomerId) missingEnv.push('GOOGLE_ADS_CUSTOMER_ID')
  if (!refreshToken) missingEnv.push(useYtOAuth ? 'GOOGLE_ADS_REFRESH_TOKEN (veya bağlı YouTube OAuth)' : 'GOOGLE_ADS_REFRESH_TOKEN')
  if (!clientId) missingEnv.push('YOUTUBE_CLIENT_ID')
  if (!clientSecret) missingEnv.push('YOUTUBE_CLIENT_SECRET')

  if (missingEnv.length > 0) {
    return unconfiguredResponse(missingEnv)
  }

  const customerId = cleanCustomerId(rawCustomerId)
  if (!customerId) {
    return {
      ok: false,
      configured: true,
      api_version: GOOGLE_ADS_API_VERSION,
      error_code: 'INVALID_CUSTOMER_ID',
      error: 'GOOGLE_ADS_CUSTOMER_ID geçerli bir 10 haneli sayı olmalıdır (tireler otomatik temizlenir).',
      setup_steps: buildGoogleAdsSetupSteps(),
      campaigns: [],
      daily_series: [],
      summary: null
    }
  }
  const loginCustomerId = rawLoginCustomerId ? cleanCustomerId(rawLoginCustomerId) : ''
  const secrets = [developerToken, clientSecret, refreshToken]

  // 1. Exchange refresh token for short-lived OAuth access token
  let accessToken = ''
  try {
    const tokenRes = await fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      }).toString(),
      signal: AbortSignal.timeout(10000)
    })
    const tokenJson = await tokenRes.json().catch(() => ({}))
    if (!tokenRes.ok || !tokenJson?.access_token) {
      const diag = extractGoogleAdsError(tokenJson, tokenRes.status, secrets)
      return {
        ok: false,
        configured: true,
        api_version: GOOGLE_ADS_API_VERSION,
        refresh_token_source: refreshTokenSource,
        ...diag,
        setup_steps: buildGoogleAdsSetupSteps(),
        campaigns: [],
        daily_series: [],
        summary: null
      }
    }
    accessToken = String(tokenJson.access_token)
    secrets.push(accessToken)
  } catch (err) {
    return {
      ok: false,
      configured: true,
      api_version: GOOGLE_ADS_API_VERSION,
      error_code: 'TOKEN_NETWORK_ERROR',
      error: `Google OAuth token bağlantısı kurulamadı: ${sanitizeSecrets(err?.message || 'Ağ hatası', secrets)}`,
      setup_steps: buildGoogleAdsSetupSteps(),
      campaigns: [],
      daily_series: [],
      summary: null
    }
  }

  // 2. Read-only GAQL queries (last 14 days metrics + non-removed campaign budgets)
  const metricsQuery = [
    'SELECT',
    '  campaign.id,',
    '  campaign.name,',
    '  campaign.status,',
    '  campaign.advertising_channel_type,',
    '  campaign_budget.amount_micros,',
    '  campaign_budget.total_amount_micros,',
    '  campaign_budget.period,',
    '  customer.currency_code,',
    '  segments.date,',
    '  metrics.cost_micros,',
    '  metrics.impressions,',
    '  metrics.clicks,',
    '  metrics.video_trueview_views,',
    '  metrics.trueview_average_cpv,',
    '  metrics.ctr',
    'FROM campaign',
    'WHERE segments.date DURING LAST_14_DAYS',
    "  AND campaign.status != 'REMOVED'",
    'ORDER BY segments.date ASC'
  ].join('\n')

  const budgetQuery = [
    'SELECT',
    '  campaign.id,',
    '  campaign.name,',
    '  campaign.status,',
    '  campaign.advertising_channel_type,',
    '  campaign_budget.amount_micros,',
    '  campaign_budget.total_amount_micros,',
    '  campaign_budget.period,',
    '  customer.currency_code',
    'FROM campaign',
    "WHERE campaign.status != 'REMOVED'",
    'ORDER BY campaign.id ASC'
  ].join('\n')

  let metricsRes
  let budgetRes
  try {
    ;[metricsRes, budgetRes] = await Promise.all([
      searchStream({ customerId, loginCustomerId, developerToken, accessToken, query: metricsQuery, fetchImpl }),
      searchStream({ customerId, loginCustomerId, developerToken, accessToken, query: budgetQuery, fetchImpl })
    ])
  } catch (err) {
    return {
      ok: false,
      configured: true,
      api_version: GOOGLE_ADS_API_VERSION,
      error_code: 'GAQL_NETWORK_ERROR',
      error: `Google Ads sorgusu sırasında ağ hatası: ${sanitizeSecrets(err?.message || 'Ağ hatası', secrets)}`,
      setup_steps: buildGoogleAdsSetupSteps(),
      campaigns: [],
      daily_series: [],
      summary: null
    }
  }

  if (!metricsRes.ok) {
    const diag = extractGoogleAdsError(metricsRes.json, metricsRes.status, secrets)
    return {
      ok: false,
      configured: true,
      api_version: GOOGLE_ADS_API_VERSION,
      refresh_token_source: refreshTokenSource,
      ...diag,
      setup_steps: buildGoogleAdsSetupSteps(),
      campaigns: [],
      daily_series: [],
      summary: null
    }
  }

  const metricRows = extractStreamResults(metricsRes.json)
  const budgetRows = budgetRes.ok ? extractStreamResults(budgetRes.json) : []

  const campaignMap = new Map()
  const dailyMap = new Map()
  let currency = ''

  const ensureCampaign = (row) => {
    const c = row?.campaign || {}
    const id = String(c.id || '').trim()
    if (!id) return null
    const rowCurrency = String(row?.customer?.currencyCode || row?.customer?.currency_code || '').trim()
    if (rowCurrency && !currency) currency = rowCurrency
    const cb = row?.campaignBudget || row?.campaign_budget || {}
    const rawDailyBudget = cb.amountMicros ?? cb.amount_micros
    const rawTotalBudget = cb.totalAmountMicros ?? cb.total_amount_micros
    const rawBudgetPeriod = String(cb.period || '').trim().toUpperCase()
    const dailyBudget = microsToUnits(rawDailyBudget)
    const totalBudget = microsToUnits(rawTotalBudget)
    const inferredPeriod =
      rawBudgetPeriod ||
      (totalBudget > 0 && dailyBudget <= 0 ? 'CUSTOM_PERIOD' : dailyBudget > 0 ? 'DAILY' : '')

    if (!campaignMap.has(id)) {
      campaignMap.set(id, {
        id,
        name: String(c.name || '').trim(),
        status: String(c.status || '').trim(),
        channel_type: String(c.advertisingChannelType || c.advertising_channel_type || '').trim(),
        daily_budget: dailyBudget,
        total_budget: totalBudget,
        budget_period: inferredPeriod,
        spend: 0,
        impressions: 0,
        clicks: 0,
        video_views: 0,
        _cpv_weighted_sum: 0,
        _cpv_views: 0,
        avg_cpv: 0,
        ctr: 0,
        currency: rowCurrency || currency || 'TRY'
      })
    } else {
      const existing = campaignMap.get(id)
      if (rawDailyBudget !== undefined && rawDailyBudget !== null && !existing.daily_budget) {
        existing.daily_budget = dailyBudget
      }
      if (rawTotalBudget !== undefined && rawTotalBudget !== null && !existing.total_budget) {
        existing.total_budget = totalBudget
      }
      if (inferredPeriod && !existing.budget_period) {
        existing.budget_period = inferredPeriod
      } else if (rawBudgetPeriod && existing.budget_period !== rawBudgetPeriod) {
        existing.budget_period = rawBudgetPeriod
      }
    }
    return campaignMap.get(id)
  }

  for (const row of budgetRows) {
    ensureCampaign(row)
  }

  for (const row of metricRows) {
    const entry = ensureCampaign(row)
    const m = row?.metrics || {}
    const spend = microsToUnits(m.costMicros ?? m.cost_micros)
    const impressions = Number(m.impressions || 0) || 0
    const clicks = Number(m.clicks || 0) || 0
    const videoViews = Number(m.videoTrueviewViews ?? m.video_trueview_views ?? m.videoViews ?? m.video_views ?? 0) || 0
    const avgCpvRaw = m.trueviewAverageCpv ?? m.trueview_average_cpv ?? m.averageCpv ?? m.average_cpv
    const date = String(row?.segments?.date || '').trim()

    if (entry) {
      entry.spend = round2(entry.spend + spend)
      entry.impressions += impressions
      entry.clicks += clicks
      entry.video_views += videoViews
      if (avgCpvRaw !== undefined && avgCpvRaw !== null && videoViews > 0) {
        const cpvNum = Number(avgCpvRaw)
        const cpvUnits = Number.isFinite(cpvNum)
          ? (cpvNum >= 1000 ? microsToUnits(cpvNum) : cpvNum)
          : 0
        entry._cpv_weighted_sum += cpvUnits * videoViews
        entry._cpv_views += videoViews
      }
    }

    if (date) {
      if (!dailyMap.has(date)) {
        dailyMap.set(date, { date, spend: 0, impressions: 0, clicks: 0, video_views: 0, ctr: 0 })
      }
      const d = dailyMap.get(date)
      d.spend = round2(d.spend + spend)
      d.impressions += impressions
      d.clicks += clicks
      d.video_views += videoViews
    }
  }

  const finalCurrency = currency || 'TRY'
  let totalSpend = 0
  let dailyBudgetTotal = 0
  let totalBudgetTotal = 0
  let totalBudgetSpend = 0
  let totalImpressions = 0
  let totalClicks = 0
  let totalVideoViews = 0

  const campaigns = Array.from(campaignMap.values()).map(c => {
    const avgCpv = c.video_views > 0
      ? round4(c._cpv_views > 0 ? c._cpv_weighted_sum / c._cpv_views : c.spend / c.video_views)
      : 0
    const ctr = c.impressions > 0 ? round2((c.clicks / c.impressions) * 100) : 0
    const budgetPeriod =
      c.budget_period ||
      (c.total_budget > 0 && c.daily_budget <= 0 ? 'CUSTOM_PERIOD' : c.daily_budget > 0 ? 'DAILY' : '')
    totalSpend += c.spend
    if (c.status === 'ENABLED' || c.status === 'ACTIVE') {
      dailyBudgetTotal += c.daily_budget
      totalBudgetTotal += c.total_budget
      if (c.total_budget > 0) totalBudgetSpend += c.spend
    }
    totalImpressions += c.impressions
    totalClicks += c.clicks
    totalVideoViews += c.video_views
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      channel_type: c.channel_type,
      daily_budget: round2(c.daily_budget),
      total_budget: round2(c.total_budget),
      budget_period: budgetPeriod,
      spend: round2(c.spend),
      impressions: c.impressions,
      clicks: c.clicks,
      video_views: c.video_views,
      avg_cpv: avgCpv,
      ctr,
      currency: c.currency || finalCurrency
    }
  })

  if (dailyBudgetTotal === 0 && totalBudgetTotal === 0 && campaigns.length > 0) {
    dailyBudgetTotal = campaigns.reduce((sum, c) => sum + c.daily_budget, 0)
    totalBudgetTotal = campaigns.reduce((sum, c) => sum + c.total_budget, 0)
    totalBudgetSpend = campaigns.reduce((sum, c) => sum + (c.total_budget > 0 ? c.spend : 0), 0)
  }

  const daily_series = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(d => ({
      ...d,
      spend: round2(d.spend),
      ctr: d.impressions > 0 ? round2((d.clicks / d.impressions) * 100) : 0
    }))

  const todayIso = new Date().toISOString().slice(0, 10)
  const todaySpend = dailyMap.get(todayIso)?.spend || 0
  const remainingDailyBudget = round2(Math.max(0, dailyBudgetTotal - todaySpend))
  const remainingTotalBudget = round2(Math.max(0, totalBudgetTotal - totalBudgetSpend))
  const totalAvgCpv = totalVideoViews > 0 ? round4(totalSpend / totalVideoViews) : 0
  const totalAvgCtr = totalImpressions > 0 ? round2((totalClicks / totalImpressions) * 100) : 0

  return {
    ok: true,
    configured: true,
    api_version: GOOGLE_ADS_API_VERSION,
    customer_id: customerId,
    refresh_token_source: refreshTokenSource,
    campaigns,
    daily_series,
    summary: {
      total_spend: round2(totalSpend),
      daily_budget_total: round2(dailyBudgetTotal),
      remaining_daily_budget: remainingDailyBudget,
      total_budget_total: round2(totalBudgetTotal),
      remaining_total_budget: remainingTotalBudget,
      total_impressions: totalImpressions,
      total_clicks: totalClicks,
      total_video_views: totalVideoViews,
      avg_cpv: totalAvgCpv,
      avg_ctr: totalAvgCtr,
      currency: finalCurrency
    },
    fetched_at: new Date().toISOString()
  }
}
