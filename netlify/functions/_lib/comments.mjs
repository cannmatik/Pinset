import { response } from './access.mjs'
import { authorizeEditor } from './social.mjs'
import { decryptJson } from './social-crypto.mjs'

export const COMMENTS_GRAPH_BASE = 'https://graph.facebook.com/v23.0'
const IG_DIRECT_GRAPH_BASE = 'https://graph.instagram.com/v23.0'
const YT_API_BASE = 'https://www.googleapis.com/youtube/v3'
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token'
export const DEFAULT_YOUTUBE_CHANNEL_ID = 'UC4FJ3IXzpO-1_ZOP7TckNVg'
const MAX_IG_POSTS = 10
const MAX_YT_THREADS = 30
const COMMENT_ID_RE = /^[A-Za-z0-9._-]{3,160}$/

export const CANNED_REPLIES = [
  {
    id: 'game-link',
    label: 'Oyun bağlantısı',
    text: 'Çok teşekkürler! Hikâyemizi şimdiden tarayıcıda ücretsiz oynayabilirsin: https://pinsetmantar.com/game'
  },
  {
    id: 'journey-update',
    label: 'Tesis yolculuğu',
    text: 'Sağ olasın! 3 arkadaş eğitimimizi tamamladık, şimdi Beşiktaş çevresinde kendi tesisimiz için yer bakıyoruz. Her adımı burada paylaşıyoruz.'
  },
  {
    id: 'besiktas-hi',
    label: 'Beşiktaş selamı',
    text: 'Beşiktaş\'tan selamlar! Destek verdiğin için teşekkür ederiz, tesis adımlarımız netleştikçe güncelleme paylaşacağız.'
  },
  {
    id: 'game-feedback',
    label: 'Oyun fikri al',
    text: 'Süper fikir, not aldık! Oyunu birlikte geliştiriyoruz; aklına gelen başka detay varsa mutlaka yaz.'
  },
  {
    id: 'thanks-short',
    label: 'Kısa teşekkür',
    text: 'Destek ve güzel yorumun için çok teşekkürler! Yeni videolar ve oyun güncellemeleri yolda.'
  },
  {
    id: 'faq-training',
    label: 'Eğitim / başlangıç',
    text: 'Biz Raisa Kalkay ile 1 yıllık mantar yetiştiriciliği eğitimini tamamladık ve şimdi yer arayışındayız. Süreçle ilgili merak ettiğin bir şey olursa sorabilirsin!'
  }
]

function readEnv(key, envOverride) {
  if (envOverride && typeof envOverride === 'object' && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    const v = envOverride[key]
    return typeof v === 'string' ? v.trim() : ''
  }
  const val = (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined) ?? process.env[key]
  return typeof val === 'string' ? val.trim() : ''
}

function sanitizeMessage(msg, secrets = []) {
  let out = String(msg || '').trim()
  for (const s of secrets) {
    if (typeof s === 'string' && s.length >= 6 && out.includes(s)) {
      out = out.split(s).join('[REDACTED]')
    }
  }
  out = out.replace(/access_token=[^&\s"']+/gi, 'access_token=[REDACTED]')
  out = out.replace(/ya29\.[A-Za-z0-9._-]+/g, '[REDACTED_GOOGLE_TOKEN]')
  out = out.replace(/\bEAA[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_FB_TOKEN]')
  out = out.replace(/\bIG[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_IG_TOKEN]')
  return out.slice(0, 320)
}

function parseJsonObj(val) {
  if (val && typeof val === 'object' && !Array.isArray(val)) return val
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

function isSchemaMismatch(err) {
  const code = String(err?.code || '')
  return code === '42703' || code === '42P01'
}

async function loadConnections(sql, deps = {}) {
  const env = deps.env || null
  const secret = deps.tokenSecret ?? readEnv('SOCIAL_TOKEN_SECRET', env)
  let rows = []
  try {
    rows = await sql`
      SELECT provider, mode, account_id, account_name, encrypted_tokens, token_expires_at
      FROM pinset_social_connections
      WHERE provider IN ('instagram', 'youtube')
    `
  } catch (err) {
    if (!isSchemaMismatch(err)) throw err
    rows = []
  }

  const out = {}
  for (const row of rows || []) {
    let tokens = {}
    if (row.encrypted_tokens && secret.length >= 8) {
      try {
        tokens = decryptJson(row.encrypted_tokens, secret)
      } catch {
        tokens = {}
      }
    }
    out[row.provider] = {
      provider: row.provider,
      account_id: row.account_id || '',
      account_name: row.account_name || '',
      token_expires_at: row.token_expires_at || null,
      access_token: typeof tokens.access_token === 'string' ? tokens.access_token.trim() : '',
      refresh_token: typeof tokens.refresh_token === 'string' ? tokens.refresh_token.trim() : '',
      api_base: typeof tokens.api_base === 'string' ? tokens.api_base.trim() : ''
    }
  }
  return out
}

const SKIP_IG_STATUSES = new Set(['preparing', 'processing', 'uploading', 'failed', 'scheduled', 'deleted'])

async function loadPublishedMedia(sql) {
  let rows = []
  try {
    rows = await sql`
      SELECT id, title, platform, live_url, publish_results, edited
      FROM pinset_social_posts
      ORDER BY edited DESC
      LIMIT 60
    `
  } catch (err) {
    if (!isSchemaMismatch(err)) throw err
    rows = []
  }

  const igPosts = []
  const seenIg = new Set()
  const ytMap = new Map()

  for (const row of rows || []) {
    const title = String(row.title || '').trim()
    const results = parseJsonObj(row.publish_results)

    for (const key of ['instagram_reels', 'instagram_carousel', 'instagram']) {
      const info = results[key]
      const status = String(info?.status || '').trim().toLowerCase()
      if (status && SKIP_IG_STATUSES.has(status)) continue
      const mediaId = String(info?.external_id || '').trim()
      if (mediaId && !seenIg.has(mediaId) && !info?.needs_media_lookup) {
        seenIg.add(mediaId)
        igPosts.push({
          media_id: mediaId,
          media_title: title || 'Instagram Paylaşımı',
          media_url: String(info?.url || row.live_url || '').trim()
        })
      }
    }

    for (const key of ['youtube_shorts', 'youtube']) {
      const info = results[key]
      const videoId = String(info?.external_id || '').trim()
      if (videoId && !ytMap.has(videoId)) {
        ytMap.set(videoId, {
          media_title: title || 'YouTube Shorts',
          media_url: String(info?.url || `https://www.youtube.com/shorts/${videoId}`).trim()
        })
      }
    }
  }

  return {
    igPosts: igPosts.slice(0, MAX_IG_POSTS),
    ytMap
  }
}

function resolveIgAuth(conns, deps = {}) {
  const env = deps.env || null
  if (typeof deps.igAccessToken === 'string' && deps.igAccessToken.trim()) {
    return {
      token: deps.igAccessToken.trim(),
      apiBase: String(deps.igGraphBase || COMMENTS_GRAPH_BASE).replace(/\/+$/, ''),
      handle: String(conns?.instagram?.account_name || 'pinset.mantar').replace(/^@+/, '').toLowerCase(),
      source: 'deps'
    }
  }

  const adminLower = readEnv('pinset_meta_admin_api_key', env)
  if (adminLower) {
    return {
      token: adminLower,
      apiBase: COMMENTS_GRAPH_BASE,
      handle: String(conns?.instagram?.account_name || 'pinset.mantar').replace(/^@+/, '').toLowerCase(),
      source: 'env:pinset_meta_admin_api_key'
    }
  }
  const adminUpper = readEnv('PINSET_META_ADMIN_API_KEY', env)
  if (adminUpper) {
    return {
      token: adminUpper,
      apiBase: COMMENTS_GRAPH_BASE,
      handle: String(conns?.instagram?.account_name || 'pinset.mantar').replace(/^@+/, '').toLowerCase(),
      source: 'env:PINSET_META_ADMIN_API_KEY'
    }
  }

  const connTok = conns?.instagram?.access_token || ''
  if (connTok) {
    const looksIgLogin = connTok.startsWith('IG')
    const base = looksIgLogin ? IG_DIRECT_GRAPH_BASE : COMMENTS_GRAPH_BASE
    return {
      token: connTok,
      apiBase: base,
      handle: String(conns?.instagram?.account_name || 'pinset.mantar').replace(/^@+/, '').toLowerCase(),
      source: 'oauth:instagram'
    }
  }

  const envFallback =
    readEnv('META_ADS_ACCESS_TOKEN', env) ||
    readEnv('META_SYSTEM_USER_TOKEN', env) ||
    readEnv('META_ACCESS_TOKEN', env)
  if (envFallback) {
    return {
      token: envFallback,
      apiBase: COMMENTS_GRAPH_BASE,
      handle: 'pinset.mantar',
      source: 'env:meta_fallback'
    }
  }

  return { token: '', apiBase: COMMENTS_GRAPH_BASE, handle: 'pinset.mantar', source: null }
}

function isTokenExpired(expiresAt) {
  if (!expiresAt) return false
  const ms = Date.parse(expiresAt)
  if (!Number.isFinite(ms)) return false
  return ms <= Date.now() + 60_000
}

async function refreshYouTubeAccessToken(refreshToken, env, fetchFn, secrets) {
  const clientId = readEnv('YOUTUBE_CLIENT_ID', env)
  const clientSecret = readEnv('YOUTUBE_CLIENT_SECRET', env)
  if (!refreshToken || !clientId || !clientSecret) {
    return { ok: false, error: 'YouTube token yenilemek için YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET eksik.' }
  }
  secrets.push(clientSecret, refreshToken)
  try {
    const res = await fetchFn(GOOGLE_OAUTH_TOKEN_URL, {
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
      return {
        ok: false,
        error: `YouTube token yenileme başarısız: ${sanitizeMessage(json?.error_description || json?.error || `HTTP ${res.status}`, secrets)}`
      }
    }
    return { ok: true, token: String(json.access_token) }
  } catch (err) {
    return { ok: false, error: `YouTube OAuth bağlantı hatası: ${sanitizeMessage(err?.message || 'Ağ hatası', secrets)}` }
  }
}

async function resolveYouTubeAuth(conns, deps, fetchFn, secrets) {
  const env = deps.env || null
  const conn = conns?.youtube || null
  const channelIdRaw = String(conn?.account_id || readEnv('YOUTUBE_CHANNEL_ID', env) || DEFAULT_YOUTUBE_CHANNEL_ID).trim()
  const channelId = /^UC[A-Za-z0-9_-]{10,40}$/.test(channelIdRaw) ? channelIdRaw : DEFAULT_YOUTUBE_CHANNEL_ID

  if (typeof deps.ytAccessToken === 'string' && deps.ytAccessToken.trim()) {
    return { ok: true, token: deps.ytAccessToken.trim(), refreshToken: '', channelId, source: 'deps' }
  }

  let token = conn?.access_token || readEnv('YOUTUBE_ACCESS_TOKEN', env)
  const refreshToken = conn?.refresh_token || readEnv('YOUTUBE_REFRESH_TOKEN', env)
  if (token) secrets.push(token)
  if (refreshToken) secrets.push(refreshToken)

  if ((!token || isTokenExpired(conn?.token_expires_at)) && refreshToken) {
    const refreshed = await refreshYouTubeAccessToken(refreshToken, env, fetchFn, secrets)
    if (refreshed.ok) {
      token = refreshed.token
      secrets.push(token)
      return { ok: true, token, refreshToken, channelId, source: 'oauth:youtube_refreshed' }
    }
    if (!token) {
      return { ok: false, channelId, warning: refreshed.error }
    }
  }

  if (!token) {
    return { ok: false, channelId, warning: 'YouTube bağlantısı bulunamadı. Sosyal panelden YouTube hesabını bağlayın.' }
  }

  return { ok: true, token, refreshToken, channelId, source: conn?.access_token ? 'oauth:youtube' : 'env:YOUTUBE_ACCESS_TOKEN' }
}

function normalizeIgComment(item, media, ownerHandle) {
  const repliesRaw = Array.isArray(item?.replies?.data) ? item.replies.data : []
  const replies = repliesRaw
    .map(r => ({
      id: String(r?.id || ''),
      author: String(r?.username || '').trim(),
      text: String(r?.text || ''),
      timestamp: r?.timestamp ? String(r.timestamp) : '',
      like_count: Number(r?.like_count || 0) || 0
    }))
    .filter(r => r.id)
    .sort((a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0))

  const repliedByOwner = replies.some(r => {
    const authorNorm = r.author.replace(/^@+/, '').toLowerCase()
    return authorNorm && (authorNorm === ownerHandle || authorNorm === 'pinset.mantar')
  })

  return {
    id: String(item?.id || ''),
    platform: 'instagram',
    media_id: media.media_id,
    media_title: media.media_title,
    media_url: media.media_url,
    author: String(item?.username || '').trim(),
    text: String(item?.text || ''),
    timestamp: item?.timestamp ? String(item.timestamp) : '',
    like_count: Number(item?.like_count || 0) || 0,
    hidden: Boolean(item?.hidden),
    replied_by_owner: repliedByOwner,
    replies
  }
}

function normalizeYtThread(thread, channelId, ytMap) {
  const top = thread?.snippet?.topLevelComment
  const topSnippet = top?.snippet || {}
  const videoId = String(thread?.snippet?.videoId || topSnippet?.videoId || '').trim()
  const meta = ytMap.get(videoId) || {
    media_title: 'YouTube Videosu',
    media_url: videoId ? `https://www.youtube.com/watch?v=${videoId}` : ''
  }

  const repliesRaw = Array.isArray(thread?.replies?.comments) ? thread.replies.comments : []
  const replies = repliesRaw
    .map(r => {
      const s = r?.snippet || {}
      return {
        id: String(r?.id || ''),
        author: String(s.authorDisplayName || '').trim(),
        text: String(s.textOriginal ?? s.textDisplay ?? ''),
        timestamp: s.publishedAt ? String(s.publishedAt) : '',
        like_count: Number(s.likeCount || 0) || 0,
        _authorChannelId: String(s.authorChannelId?.value || '')
      }
    })
    .filter(r => r.id)
    .sort((a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0))

  const repliedByOwner = replies.some(r => {
    if (r._authorChannelId && r._authorChannelId === channelId) return true
    return r.author.toLowerCase().replace(/\s+/g, ' ').trim() === 'pinset mantar'
  })

  return {
    id: String(top?.id || thread?.id || ''),
    platform: 'youtube',
    media_id: videoId,
    media_title: meta.media_title,
    media_url: meta.media_url,
    author: String(topSnippet.authorDisplayName || '').trim(),
    text: String(topSnippet.textOriginal ?? topSnippet.textDisplay ?? ''),
    timestamp: topSnippet.publishedAt ? String(topSnippet.publishedAt) : '',
    like_count: Number(topSnippet.likeCount || 0) || 0,
    hidden: false,
    replied_by_owner: repliedByOwner,
    replies: replies.map(({ _authorChannelId, ...rest }) => rest)
  }
}

function isUnavailableIgObjectError(errObj) {
  const code = Number(errObj?.code)
  const subcode = Number(errObj?.error_subcode)
  const msg = String(errObj?.message || '')
  return (
    code === 100 ||
    subcode === 33 ||
    /does not exist|Unsupported get request/i.test(msg)
  )
}

async function fetchInstagramComments({ igAuth, igPosts, fetchFn, secrets }) {
  const comments = []
  const warnings = []

  if (!igAuth.token) {
    return {
      comments,
      warnings: ['Instagram yorumları için erişim anahtarı bulunamadı (pinset_meta_admin_api_key veya Instagram OAuth bağlantısı ekleyin).'],
      skipped_unavailable: 0
    }
  }
  secrets.push(igAuth.token)

  if (!igPosts.length) {
    return { comments, warnings, skipped_unavailable: 0 }
  }

  const results = await Promise.all(igPosts.map(async (media) => {
    const url = `${igAuth.apiBase}/${encodeURIComponent(media.media_id)}/comments?fields=id,text,username,timestamp,like_count,hidden,replies{id,text,username,timestamp,like_count}&limit=25`
    try {
      const res = await fetchFn(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${igAuth.token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || json?.error) {
        if (json?.error && isUnavailableIgObjectError(json.error)) {
          return { ok: false, skipped: true }
        }
        return {
          ok: false,
          skipped: false,
          error: sanitizeMessage(json?.error?.message || `HTTP ${res.status}`, secrets)
        }
      }
      const rows = Array.isArray(json?.data) ? json.data : []
      return {
        ok: true,
        comments: rows
          .map(item => normalizeIgComment(item, media, igAuth.handle))
          .filter(c => c.id)
      }
    } catch (err) {
      return { ok: false, skipped: false, error: sanitizeMessage(err?.message || 'Ağ hatası', secrets) }
    }
  }))

  let failedCount = 0
  let skippedUnavailable = 0
  let firstError = ''
  for (const r of results) {
    if (r.ok) {
      comments.push(...r.comments)
    } else if (r.skipped) {
      skippedUnavailable++
    } else {
      failedCount++
      if (!firstError) firstError = r.error
    }
  }
  if (failedCount > 0) {
    warnings.push(`Instagram yorumlarının ${failedCount}/${igPosts.length} gönderisi okunamadı: ${firstError}`)
  }

  return { comments, warnings, skipped_unavailable: skippedUnavailable }
}

async function fetchYouTubeComments({ ytAuth, ytMap, env, fetchFn, secrets }) {
  if (!ytAuth.ok) {
    return { comments: [], warnings: [ytAuth.warning] }
  }

  const url = `${YT_API_BASE}/commentThreads?part=snippet,replies&allThreadsRelatedToChannelId=${encodeURIComponent(ytAuth.channelId)}&maxResults=${MAX_YT_THREADS}&order=time`
  const callApi = async (tok) => {
    const res = await fetchFn(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tok}`,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(10000)
    })
    const json = await res.json().catch(() => null)
    return { res, json }
  }

  try {
    let { res, json } = await callApi(ytAuth.token)
    if (res.status === 401 && ytAuth.refreshToken) {
      const refreshed = await refreshYouTubeAccessToken(ytAuth.refreshToken, env, fetchFn, secrets)
      if (refreshed.ok) {
        secrets.push(refreshed.token)
        ;({ res, json } = await callApi(refreshed.token))
      }
    }

    if (!res.ok || json?.error) {
      const rawMsg = json?.error?.message || `HTTP ${res.status}`
      return {
        comments: [],
        warnings: [`YouTube yorumları okunamadı: ${sanitizeMessage(rawMsg, secrets)} (youtube.force-ssl kapsamı gerekebilir).`]
      }
    }

    const items = Array.isArray(json?.items) ? json.items : []
    const comments = items
      .map(thread => normalizeYtThread(thread, ytAuth.channelId, ytMap))
      .filter(c => c.id)
    return { comments, warnings: [] }
  } catch (err) {
    return {
      comments: [],
      warnings: [`YouTube yorumları bağlantısı kurulamadı: ${sanitizeMessage(err?.message || 'Ağ hatası', secrets)}`]
    }
  }
}

async function handleGet(sql, auth, deps) {
  const fetchFn = deps.fetchFn || globalThis.fetch
  const env = deps.env || null
  const secrets = []

  const [conns, media] = await Promise.all([
    loadConnections(sql, deps),
    loadPublishedMedia(sql)
  ])

  const igAuth = resolveIgAuth(conns, deps)
  const ytAuth = await resolveYouTubeAuth(conns, deps, fetchFn, secrets)

  const [igRes, ytRes] = await Promise.all([
    fetchInstagramComments({ igAuth, igPosts: media.igPosts, fetchFn, secrets }),
    fetchYouTubeComments({ ytAuth, ytMap: media.ytMap, env, fetchFn, secrets })
  ])

  const comments = [...igRes.comments, ...ytRes.comments]
    .sort((a, b) => (Date.parse(b.timestamp) || 0) - (Date.parse(a.timestamp) || 0))

  const instagramCount = comments.filter(c => c.platform === 'instagram').length
  const youtubeCount = comments.filter(c => c.platform === 'youtube').length
  const unreplied = comments.filter(c => !c.replied_by_owner && !c.hidden).length

  return response(200, {
    ok: true,
    owner: auth.owner === true,
    comments,
    summary: {
      total: comments.length,
      unreplied,
      instagram_count: instagramCount,
      youtube_count: youtubeCount
    },
    warnings: [...igRes.warnings, ...ytRes.warnings],
    skipped_unavailable: igRes.skipped_unavailable || 0,
    canned_replies: CANNED_REPLIES
  })
}

async function handlePost(sql, auth, body, deps) {
  const fetchFn = deps.fetchFn || globalThis.fetch
  const env = deps.env || null
  const secrets = []
  const action = String(body?.action || '').trim()

  if (action === 'reply') {
    const platform = String(body?.platform || '').trim().toLowerCase()
    const commentId = String(body?.comment_id || '').trim()
    const text = typeof body?.text === 'string' ? body.text.trim() : ''

    if (platform !== 'instagram' && platform !== 'youtube') {
      return response(400, { error: 'platform yalnızca instagram veya youtube olabilir.' })
    }
    if (!COMMENT_ID_RE.test(commentId)) {
      return response(400, { error: 'Geçerli bir comment_id gerekli.' })
    }
    if (!text || text.length > 1000) {
      return response(400, { error: 'Yanıt metni 1 ile 1000 karakter arasında olmalıdır.' })
    }

    const conns = await loadConnections(sql, deps)

    if (platform === 'instagram') {
      const igAuth = resolveIgAuth(conns, deps)
      if (!igAuth.token) {
        return response(400, { error: 'Instagram erişim anahtarı tanımlı değil.' })
      }
      secrets.push(igAuth.token)
      const url = `${igAuth.apiBase}/${encodeURIComponent(commentId)}/replies`
      let res
      try {
        res = await fetchFn(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${igAuth.token}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json'
          },
          body: new URLSearchParams({ message: text }).toString(),
          signal: AbortSignal.timeout(10000)
        })
      } catch (err) {
        return response(502, { error: `Instagram yanıt ağı hatası: ${sanitizeMessage(err?.message || 'Ağ hatası', secrets)}` })
      }
      const json = await res.json().catch(() => ({}))
      if (!res.ok || json?.error) {
        const status = (res.status === 401 || res.status === 403) ? 403 : 502
        return response(status, {
          error: `Instagram yanıt hatası: ${sanitizeMessage(json?.error?.message || `HTTP ${res.status}`, secrets)}`
        })
      }
      const replyId = String(json?.id || '')
      return response(200, {
        ok: true,
        platform: 'instagram',
        comment_id: commentId,
        reply_id: replyId,
        reply: {
          id: replyId,
          author: `@${igAuth.handle || 'pinset.mantar'}`,
          text,
          timestamp: new Date().toISOString(),
          like_count: 0
        }
      })
    }

    // YouTube reply
    const ytAuth = await resolveYouTubeAuth(conns, deps, fetchFn, secrets)
    if (!ytAuth.ok) {
      return response(400, { error: ytAuth.warning })
    }
    const ytUrl = `${YT_API_BASE}/comments?part=snippet`
    const payload = JSON.stringify({
      snippet: {
        parentId: commentId,
        textOriginal: text
      }
    })

    const sendYt = async (tok) => {
      const r = await fetchFn(ytUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tok}`,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: payload,
        signal: AbortSignal.timeout(10000)
      })
      const j = await r.json().catch(() => ({}))
      return { res: r, json: j }
    }

    let out
    try {
      out = await sendYt(ytAuth.token)
      if (out.res.status === 401 && ytAuth.refreshToken) {
        const refreshed = await refreshYouTubeAccessToken(ytAuth.refreshToken, env, fetchFn, secrets)
        if (refreshed.ok) {
          secrets.push(refreshed.token)
          out = await sendYt(refreshed.token)
        }
      }
    } catch (err) {
      return response(502, { error: `YouTube yanıt ağı hatası: ${sanitizeMessage(err?.message || 'Ağ hatası', secrets)}` })
    }

    if (!out.res.ok || out.json?.error) {
      const status = (out.res.status === 401 || out.res.status === 403) ? 403 : 502
      return response(status, {
        error: `YouTube yanıt hatası: ${sanitizeMessage(out.json?.error?.message || `HTTP ${out.res.status}`, secrets)}`
      })
    }

    const replyId = String(out.json?.id || '')
    return response(200, {
      ok: true,
      platform: 'youtube',
      comment_id: commentId,
      reply_id: replyId,
      reply: {
        id: replyId,
        author: 'Pinset Mantar',
        text,
        timestamp: out.json?.snippet?.publishedAt || new Date().toISOString(),
        like_count: 0
      }
    })
  }

  if (action === 'hide_ig') {
    if (auth.owner !== true) {
      return response(403, { error: 'Instagram yorum gizleme yalnızca hesap sahibi tarafından yapılabilir.' })
    }
    const commentId = String(body?.comment_id || '').trim()
    if (!COMMENT_ID_RE.test(commentId)) {
      return response(400, { error: 'Geçerli bir comment_id gerekli.' })
    }
    if (typeof body?.hide !== 'boolean') {
      return response(400, { error: 'hide alanı true veya false olmalıdır.' })
    }

    const conns = await loadConnections(sql, deps)
    const igAuth = resolveIgAuth(conns, deps)
    if (!igAuth.token) {
      return response(400, { error: 'Instagram erişim anahtarı tanımlı değil.' })
    }
    secrets.push(igAuth.token)

    const url = `${igAuth.apiBase}/${encodeURIComponent(commentId)}?hide=${body.hide ? 'true' : 'false'}`
    let res
    try {
      res = await fetchFn(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${igAuth.token}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      })
    } catch (err) {
      return response(502, { error: `Instagram gizleme ağı hatası: ${sanitizeMessage(err?.message || 'Ağ hatası', secrets)}` })
    }
    const json = await res.json().catch(() => ({}))
    if (!res.ok || json?.error) {
      const status = (res.status === 401 || res.status === 403) ? 403 : 502
      return response(status, {
        error: `Instagram gizleme hatası: ${sanitizeMessage(json?.error?.message || `HTTP ${res.status}`, secrets)}`
      })
    }

    return response(200, {
      ok: true,
      platform: 'instagram',
      comment_id: commentId,
      hidden: body.hide
    })
  }

  return response(400, { error: 'Geçersiz işlem.' })
}

export async function commentsHandler(sql, user, method, body, _probe, _request, deps = {}) {
  const auth = await authorizeEditor(sql, user)
  if (!auth) return response(403)

  if (method === 'GET') {
    return handleGet(sql, auth, deps)
  }
  if (method === 'POST') {
    return handlePost(sql, auth, body || {}, deps)
  }
  return response(405)
}
