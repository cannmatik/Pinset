import { decryptJson } from './social-crypto.mjs'

export const GA4_API_VERSION = 'v1beta'
export const DEFAULT_GA4_MEASUREMENT_ID = 'G-0SJPHFD1Z8'
const GA4_BASE = `https://analyticsdata.googleapis.com/${GA4_API_VERSION}`
const GSC_BASE = 'https://searchconsole.googleapis.com/webmasters/v3'
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const PROPERTY_ID_RE = /^\d{6,15}$/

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

function readEnv(key, envOverride) {
  if (envOverride && typeof envOverride === 'object' && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    const v = envOverride[key]
    return typeof v === 'string' ? v.trim() : ''
  }
  const val = (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined) ?? process.env[key]
  return typeof val === 'string' ? val.trim() : ''
}

function cleanPropertyId(raw) {
  const digits = String(raw || '').replace(/^properties\//i, '').replace(/\s+/g, '').trim()
  return PROPERTY_ID_RE.test(digits) ? digits : ''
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

function formatGa4Date(raw) {
  const s = String(raw || '').trim()
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
  }
  return s
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100
}

function isoDateDaysAgo(days) {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  return d.toISOString().slice(0, 10)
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

async function exchangeGoogleToken({ clientId, clientSecret, refreshToken, fetchImpl, secrets }) {
  try {
    const res = await fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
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
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json?.access_token) {
      const raw = json?.error_description || json?.error?.message || json?.error || `HTTP ${res.status}`
      return { ok: false, status: res.status, error: sanitizeSecrets(raw, secrets) }
    }
    const token = String(json.access_token)
    secrets.push(token)
    return { ok: true, accessToken: token }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: sanitizeSecrets(err?.message || 'Google OAuth bağlantı hatası', secrets)
    }
  }
}

async function postJson(fetchImpl, url, accessToken, body) {
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    })
    const json = await res.json().catch(() => null)
    return { ok: res.ok && !json?.error, status: res.status, json }
  } catch (err) {
    return { ok: false, status: 0, json: { error: { message: err?.message || 'Ağ hatası' } } }
  }
}

function classifyGoogleApiError(json, status, secrets, scopeHint) {
  const raw = json?.error?.message || json?.error_description || json?.error || `HTTP ${status}`
  const safe = sanitizeSecrets(raw, secrets)
  if (status === 401 || status === 403 || /ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient authentication scopes|PERMISSION_DENIED/i.test(safe)) {
    return `Yetki veya kapsam eksik (${scopeHint}). Kanallar sekmesinden YouTube / Google hesabını yeniden bağlayın. (${safe})`
  }
  return safe
}

/**
 * STRICTLY READ-ONLY GA4 Data API (v1beta) + Google Search Console (v3) overview.
 * Never mutates properties, streams, or settings, and never leaks OAuth secrets.
 */
export async function fetchGoogleAnalyticsSuite({ sql = null, env = null, fetchImpl = globalThis.fetch } = {}) {
  const rawPropertyId = readEnv('GA4_PROPERTY_ID', env)
  const measurementId = readEnv('GA4_MEASUREMENT_ID', env) || DEFAULT_GA4_MEASUREMENT_ID
  const gscSiteUrl = readEnv('GSC_SITE_URL', env)
  const useYtOAuth = readEnv('GA4_USE_YT_OAUTH', env) === '1' || readEnv('GOOGLE_ADS_USE_YT_OAUTH', env) === '1'
  const clientId = readEnv('YOUTUBE_CLIENT_ID', env)
  const clientSecret = readEnv('YOUTUBE_CLIENT_SECRET', env)

  const propertyId = cleanPropertyId(rawPropertyId)
  const wantsGa4 = Boolean(rawPropertyId)
  const wantsGsc = Boolean(gscSiteUrl)

  if (!wantsGa4 && !wantsGsc) {
    return {
      ga4: {
        ok: true,
        configured: false,
        api_version: GA4_API_VERSION,
        property_id: '',
        measurement_id: measurementId,
        missing_env: ['GA4_PROPERTY_ID'],
        realtime_active_users: null,
        summary: null,
        daily_series: [],
        channels: [],
        funnel_events: []
      },
      search_console: {
        ok: true,
        configured: false,
        site_url: '',
        missing_env: ['GSC_SITE_URL'],
        summary: null,
        top_queries: []
      }
    }
  }

  let refreshToken = readEnv('GOOGLE_ANALYTICS_REFRESH_TOKEN', env) || readEnv('GOOGLE_ADS_REFRESH_TOKEN', env)
  let refreshTokenSource = refreshToken ? 'env:GOOGLE_ANALYTICS_REFRESH_TOKEN' : ''
  if (!refreshToken && useYtOAuth) {
    const ytRefresh = await resolveYtFallbackRefreshToken(sql, env)
    if (ytRefresh) {
      refreshToken = ytRefresh
      refreshTokenSource = 'oauth:youtube'
    }
  }

  const missingAuth = []
  if (!refreshToken) missingAuth.push(useYtOAuth ? 'YouTube/Google OAuth bağlantısı' : 'GOOGLE_ANALYTICS_REFRESH_TOKEN')
  if (!clientId) missingAuth.push('YOUTUBE_CLIENT_ID')
  if (!clientSecret) missingAuth.push('YOUTUBE_CLIENT_SECRET')

  if (missingAuth.length > 0) {
    return {
      ga4: {
        ok: true,
        configured: false,
        api_version: GA4_API_VERSION,
        property_id: propertyId,
        measurement_id: measurementId,
        missing_env: wantsGa4 ? missingAuth : ['GA4_PROPERTY_ID', ...missingAuth],
        realtime_active_users: null,
        summary: null,
        daily_series: [],
        channels: [],
        funnel_events: []
      },
      search_console: {
        ok: true,
        configured: false,
        site_url: gscSiteUrl,
        missing_env: wantsGsc ? missingAuth : ['GSC_SITE_URL', ...missingAuth],
        summary: null,
        top_queries: []
      }
    }
  }

  const secrets = [clientSecret, refreshToken]
  const tok = await exchangeGoogleToken({ clientId, clientSecret, refreshToken, fetchImpl, secrets })
  if (!tok.ok) {
    const errMsg = `Google OAuth jetonu yenilenemedi: ${tok.error}`
    return {
      ga4: {
        ok: false,
        configured: wantsGa4,
        api_version: GA4_API_VERSION,
        property_id: propertyId,
        measurement_id: measurementId,
        refresh_token_source: refreshTokenSource,
        error: errMsg,
        realtime_active_users: null,
        summary: null,
        daily_series: [],
        channels: [],
        funnel_events: []
      },
      search_console: {
        ok: false,
        configured: wantsGsc,
        site_url: gscSiteUrl,
        refresh_token_source: refreshTokenSource,
        error: errMsg,
        summary: null,
        top_queries: []
      }
    }
  }

  const accessToken = tok.accessToken
  const nowIso = new Date().toISOString()

  const ga4Promise = (async () => {
    if (!wantsGa4) {
      return {
        ok: true,
        configured: false,
        api_version: GA4_API_VERSION,
        property_id: '',
        measurement_id: measurementId,
        missing_env: ['GA4_PROPERTY_ID'],
        realtime_active_users: null,
        summary: null,
        daily_series: [],
        channels: [],
        funnel_events: []
      }
    }
    if (!propertyId) {
      return {
        ok: false,
        configured: true,
        api_version: GA4_API_VERSION,
        property_id: '',
        measurement_id: measurementId,
        error: 'GA4_PROPERTY_ID yalnızca rakamlardan oluşan geçerli bir GA4 mülk kimliği olmalıdır.',
        realtime_active_users: null,
        summary: null,
        daily_series: [],
        channels: [],
        funnel_events: []
      }
    }

    const reportUrl = `${GA4_BASE}/properties/${propertyId}:runReport`
    const realtimeUrl = `${GA4_BASE}/properties/${propertyId}:runRealtimeReport`

    const [dailyRes, channelsRes, eventsRes, realtimeRes] = await Promise.all([
      postJson(fetchImpl, reportUrl, accessToken, {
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
      postJson(fetchImpl, reportUrl, accessToken, {
        dateRanges: [{ startDate: '13daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'sessionDefaultChannelGroup' }],
        metrics: [
          { name: 'sessions' },
          { name: 'activeUsers' },
          { name: 'keyEvents' }
        ],
        limit: 8
      }),
      postJson(fetchImpl, reportUrl, accessToken, {
        dateRanges: [{ startDate: '13daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'eventName' }],
        metrics: [
          { name: 'eventCount' },
          { name: 'totalUsers' }
        ],
        dimensionFilter: {
          filter: {
            fieldName: 'eventName',
            inListFilter: {
              values: PINSET_FUNNEL_EVENTS.map(e => e.event_name)
            }
          }
        },
        limit: 20
      }),
      postJson(fetchImpl, realtimeUrl, accessToken, {
        metrics: [{ name: 'activeUsers' }]
      })
    ])

    if (!dailyRes.ok) {
      return {
        ok: false,
        configured: true,
        api_version: GA4_API_VERSION,
        property_id: propertyId,
        measurement_id: measurementId,
        refresh_token_source: refreshTokenSource,
        error: classifyGoogleApiError(dailyRes.json, dailyRes.status, secrets, 'analytics.readonly'),
        realtime_active_users: null,
        summary: null,
        daily_series: [],
        channels: [],
        funnel_events: []
      }
    }

    const dailyRows = Array.isArray(dailyRes.json?.rows) ? dailyRes.json.rows : []
    const daily_series = dailyRows.map(r => {
      const m = Array.isArray(r?.metricValues) ? r.metricValues : []
      return {
        date: formatGa4Date(r?.dimensionValues?.[0]?.value),
        active_users: Number(m[0]?.value || 0) || 0,
        sessions: Number(m[1]?.value || 0) || 0,
        page_views: Number(m[2]?.value || 0) || 0,
        event_count: Number(m[3]?.value || 0) || 0,
        key_events: Number(m[4]?.value || 0) || 0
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

    const channelRows = channelsRes.ok && Array.isArray(channelsRes.json?.rows) ? channelsRes.json.rows : []
    const channels = channelRows.map(r => {
      const m = Array.isArray(r?.metricValues) ? r.metricValues : []
      return {
        channel: String(r?.dimensionValues?.[0]?.value || 'Diğer'),
        sessions: Number(m[0]?.value || 0) || 0,
        active_users: Number(m[1]?.value || 0) || 0,
        key_events: Number(m[2]?.value || 0) || 0
      }
    })

    const eventMap = new Map()
    if (eventsRes.ok && Array.isArray(eventsRes.json?.rows)) {
      for (const r of eventsRes.json.rows) {
        const name = String(r?.dimensionValues?.[0]?.value || '').trim()
        const m = Array.isArray(r?.metricValues) ? r.metricValues : []
        if (name) {
          eventMap.set(name, {
            count: Number(m[0]?.value || 0) || 0,
            users: Number(m[1]?.value || 0) || 0
          })
        }
      }
    }

    const funnel_events = PINSET_FUNNEL_EVENTS.map(item => {
      const hit = eventMap.get(item.event_name)
      return {
        event_name: item.event_name,
        label: item.label,
        count: hit ? hit.count : 0,
        users: hit ? hit.users : 0
      }
    })

    const realtimeRows = realtimeRes.ok && Array.isArray(realtimeRes.json?.rows) ? realtimeRes.json.rows : []
    const realtimeActive = realtimeRes.ok
      ? realtimeRows.reduce((sum, r) => sum + (Number(r?.metricValues?.[0]?.value || 0) || 0), 0)
      : null

    return {
      ok: true,
      configured: true,
      api_version: GA4_API_VERSION,
      property_id: propertyId,
      measurement_id: measurementId,
      refresh_token_source: refreshTokenSource,
      realtime_active_users: realtimeActive,
      summary,
      daily_series,
      channels,
      funnel_events,
      fetched_at: nowIso
    }
  })()

  const gscPromise = (async () => {
    if (!wantsGsc) {
      return {
        ok: true,
        configured: false,
        site_url: '',
        missing_env: ['GSC_SITE_URL'],
        summary: null,
        top_queries: []
      }
    }

    const queryUrl = `${GSC_BASE}/sites/${encodeURIComponent(gscSiteUrl)}/searchAnalytics/query`
    const startDate = isoDateDaysAgo(28)
    const endDate = isoDateDaysAgo(0)

    const [totalsRes, queriesRes] = await Promise.all([
      postJson(fetchImpl, queryUrl, accessToken, { startDate, endDate }),
      postJson(fetchImpl, queryUrl, accessToken, {
        startDate,
        endDate,
        dimensions: ['query'],
        rowLimit: 8
      })
    ])

    if (!totalsRes.ok) {
      return {
        ok: false,
        configured: true,
        site_url: gscSiteUrl,
        refresh_token_source: refreshTokenSource,
        error: classifyGoogleApiError(totalsRes.json, totalsRes.status, secrets, 'webmasters.readonly'),
        summary: null,
        top_queries: []
      }
    }

    const totalRow = Array.isArray(totalsRes.json?.rows) ? totalsRes.json.rows[0] : null
    const summary = {
      clicks: Number(totalRow?.clicks || 0) || 0,
      impressions: Number(totalRow?.impressions || 0) || 0,
      ctr: round2((Number(totalRow?.ctr || 0) || 0) * 100),
      position: round2(Number(totalRow?.position || 0) || 0)
    }

    const queryRows = queriesRes.ok && Array.isArray(queriesRes.json?.rows) ? queriesRes.json.rows : []
    const top_queries = queryRows.map(r => ({
      query: String(r?.keys?.[0] || ''),
      clicks: Number(r?.clicks || 0) || 0,
      impressions: Number(r?.impressions || 0) || 0,
      ctr: round2((Number(r?.ctr || 0) || 0) * 100),
      position: round2(Number(r?.position || 0) || 0)
    }))

    return {
      ok: true,
      configured: true,
      site_url: gscSiteUrl,
      refresh_token_source: refreshTokenSource,
      summary,
      top_queries,
      fetched_at: nowIso
    }
  })()

  const [ga4, search_console] = await Promise.all([ga4Promise, gscPromise])
  return { ga4, search_console }
}
