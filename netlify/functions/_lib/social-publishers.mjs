const TARGET_TO_PROVIDER = {
  instagram_reels: 'instagram',
  instagram_carousel: 'instagram',
  instagram_story: 'instagram',
  instagram: 'instagram',
  tiktok: 'tiktok',
  youtube_shorts: 'youtube',
  youtube: 'youtube',
  x_post: 'x',
  x: 'x'
}

export function mapTargetToProvider(target) {
  return TARGET_TO_PROVIDER[String(target || '').trim().toLowerCase()] || ''
}

export function formatShortsTitle(title) {
  const clean = String(title || 'Pinset Mantar').trim().replace(/\s+/g, ' ')
  if (!clean) return '#Shorts'
  if (/#shorts\b/i.test(clean)) return clean.slice(0, 100)
  const suffix = ' #Shorts'
  if (clean.length + suffix.length <= 100) return clean + suffix
  return clean.slice(0, 100 - suffix.length).trimEnd() + suffix
}

function normalizeBaseUrl(baseUrl) {
  const cleaned = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (!cleaned || !cleaned.startsWith('https://')) {
    throw new Error('Postiz adresi https:// ile başlamalıdır.')
  }
  return cleaned
}

function composeCaption(post) {
  const caption = String(post?.caption || post?.title || '').trim()
  const tags = String(post?.hashtags || '').trim()
  return [caption, tags].filter(Boolean).join('\n\n')
}

function makeResult(overrides = {}) {
  return {
    ok: false,
    status: 'error',
    url: '',
    error: '',
    external_id: '',
    published_at: null,
    ...overrides
  }
}

export async function fetchPostizIntegrations(baseUrl, apiKey, fetchImpl = fetch) {
  const root = normalizeBaseUrl(baseUrl)
  if (!apiKey || typeof apiKey !== 'string') {
    throw new Error('Postiz API anahtarı gerekli.')
  }
  const res = await fetchImpl(`${root}/api/public/v1/integrations`, {
    method: 'GET',
    headers: {
      Authorization: apiKey.trim(),
      Accept: 'application/json'
    },
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  })
  if (!res.ok) {
    throw new Error(`Postiz kanalları alınamadı (HTTP ${res.status}).`)
  }
  const payload = await res.json()
  const list = Array.isArray(payload)
    ? payload
    : (Array.isArray(payload?.integrations) ? payload.integrations : (Array.isArray(payload?.data) ? payload.data : []))
  return list
    .filter(item => item && item.id)
    .map(item => ({
      id: String(item.id),
      provider: String(item.identifier || item.provider || item.type || '').trim().toLowerCase(),
      name: String(item.name || item.profile || item.username || item.identifier || '').trim().slice(0, 120),
      picture: String(item.picture || item.avatar || '').trim().slice(0, 400)
    }))
}

export async function publishViaPostiz({
  baseUrl,
  apiKey,
  post,
  targets,
  integrations = [],
  scheduleAt = null,
  fetchImpl = fetch
}) {
  const root = normalizeBaseUrl(baseUrl)
  const results = {}
  const overrides = post?.platform_overrides || {}
  const caption = composeCaption(post)
  const mediaList = post?.media_url ? [{ id: '', path: post.media_url }] : []
  const mappedPosts = []
  const mappedTargets = []

  for (const target of targets) {
    const provider = mapTargetToProvider(target)
    const integration = integrations.find(item => {
      const p = String(item?.provider || '').toLowerCase()
      return p === provider || p.includes(provider)
    })
    if (!integration) {
      results[target] = makeResult({
        error: `Postiz üzerinde "${provider}" kanalı bağlı değil.`
      })
      continue
    }

    const settings = { __type: provider }
    if (provider === 'youtube') {
      settings.title = formatShortsTitle(overrides.youtube_title || post?.title)
      settings.type = overrides.youtube_privacy || 'public'
    } else if (provider === 'tiktok') {
      settings.privacy_level = overrides.tiktok_mode === 'direct' ? 'PUBLIC_TO_EVERYONE' : 'SELF_ONLY'
      settings.content_posting_method = overrides.tiktok_mode === 'direct' ? 'DIRECT_POST' : 'UPLOAD'
    } else if (provider === 'instagram') {
      settings.post_type = target === 'instagram_story' ? 'story' : 'post'
    }

    mappedTargets.push(target)
    mappedPosts.push({
      integration: { id: integration.id },
      value: [{ content: caption, image: mediaList }],
      settings
    })
  }

  if (!mappedPosts.length) {
    return results
  }

  const whenIso = scheduleAt ? new Date(scheduleAt).toISOString() : new Date().toISOString()
  const reqBody = {
    type: scheduleAt ? 'schedule' : 'now',
    date: whenIso,
    shortLink: false,
    tags: [],
    posts: mappedPosts
  }

  const res = await fetchImpl(`${root}/api/public/v1/posts`, {
    method: 'POST',
    headers: {
      Authorization: apiKey.trim(),
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(reqBody),
    redirect: 'error',
    signal: AbortSignal.timeout(15000)
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    const msg = `Postiz yayın hatası (HTTP ${res.status})${errText ? ': ' + errText.slice(0, 140) : ''}`
    for (const target of mappedTargets) {
      results[target] = makeResult({ error: msg })
    }
    return results
  }

  const data = await res.json().catch(() => ({}))
  const returnedList = Array.isArray(data) ? data : (Array.isArray(data?.posts) ? data.posts : [])
  const nowIso = new Date().toISOString()

  for (let i = 0; i < mappedTargets.length; i++) {
    const target = mappedTargets[i]
    const entry = returnedList[i] || data || {}
    const postId = String(entry?.postId || entry?.id || '')
    const url = String(entry?.releaseURL || entry?.url || '')
    results[target] = makeResult({
      ok: true,
      status: scheduleAt ? 'scheduled' : 'published',
      external_id: postId,
      url,
      published_at: scheduleAt ? whenIso : nowIso
    })
  }

  return results
}

export function resolveInstagramApiBase(igConn = {}, apiEnv = {}) {
  const raw = String(
    igConn?.api_base || (apiEnv?.meta_login_config_id ? 'https://graph.facebook.com/v23.0' : 'https://graph.instagram.com/v23.0')
  ).trim()
  return raw.replace(/\/v\d+\.\d+(?=\/?$)/i, '/v23.0')
}

async function fetchInstagramPermalink(base, mediaId, accessToken, fetchImpl = fetch) {
  try {
    const pRes = await fetchImpl(
      `${base}/${encodeURIComponent(mediaId)}?fields=permalink&access_token=${encodeURIComponent(accessToken)}`,
      { method: 'GET', signal: AbortSignal.timeout(8000) }
    )
    const pJson = await pRes.json().catch(() => ({}))
    if (pRes.ok && pJson?.permalink) return String(pJson.permalink)
  } catch {}
  return ''
}

function formatMetaError(json, fallback) {
  const err = json?.error
  if (!err) return fallback
  const base = String(err.error_user_msg || err.message || fallback).trim()
  const code = err.code !== undefined && err.code !== null ? String(err.code) : ''
  const sub = err.error_subcode !== undefined && err.error_subcode !== null ? String(err.error_subcode) : ''
  const tag = [code && `kod ${code}`, sub && `alt ${sub}`].filter(Boolean).join(', ')
  return tag && !base.includes(tag) ? `${base} (${tag})` : base
}

function isMetaExpiredError(errCode, errSubcode, errMsg) {
  if (errCode === 24 && errSubcode === 2207008) return true
  if (errCode === 100 && /does not exist|unsupported get request|expired/i.test(String(errMsg || ''))) return true
  return false
}

function isMetaTransientError(httpStatus, errCode) {
  if (httpStatus >= 500 || httpStatus === 429) return true
  return [1, 2, 4, 17, 32, 613].includes(Number(errCode))
}

function normalizeCaptionPrefix(text, maxLen = 24) {
  return String(text || '')
    .trim()
    .replaceAll('İ', 'i').replaceAll('I', 'i')
    .replaceAll('Ğ', 'g').replaceAll('ğ', 'g')
    .replaceAll('Ü', 'u').replaceAll('ü', 'u')
    .replaceAll('Ş', 's').replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('Ö', 'o').replaceAll('ö', 'o')
    .replaceAll('Ç', 'c').replaceAll('ç', 'c')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, maxLen)
}

export async function findPublishedIgMediaByCaption(base, igUserId, accessToken, caption, fetchImpl = fetch) {
  const needle = normalizeCaptionPrefix(caption, 24)
  if (!needle || needle.length < 16) return null
  try {
    const res = await fetchImpl(
      `${base}/${encodeURIComponent(igUserId)}/media?fields=id,caption,permalink,timestamp&limit=25&access_token=${encodeURIComponent(accessToken)}`,
      { method: 'GET', signal: AbortSignal.timeout(8000) }
    )
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !Array.isArray(json?.data)) return null
    const matches = json.data.filter(m => m?.id && normalizeCaptionPrefix(m.caption, 24) === needle)
    if (matches.length === 1) return matches[0]
    if (matches.length > 1) {
      const longNeedle = normalizeCaptionPrefix(caption, 64)
      if (longNeedle.length > needle.length) {
        const narrow = matches.filter(m => normalizeCaptionPrefix(m.caption, 64) === longNeedle)
        if (narrow.length === 1) return narrow[0]
      }
      return null
    }
    return null
  } catch {
    return null
  }
}

export function isIgInFlightStatus(status) {
  const s = String(status || '').trim().toLowerCase()
  return s === 'preparing' || s === 'processing'
}

export function sanitizeYouTubeTags(rawTags, baseTags = ['Shorts', 'pinset', 'mantar']) {
  const list = []
  const pushTag = t => {
    const clean = String(t || '').replace(/[<>,#]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
    if (!clean) return
    if (list.some(x => x.toLowerCase() === clean.toLowerCase())) return
    if (list.length >= 15) return
    const nextTotal = list.reduce((sum, x) => sum + x.length, 0) + clean.length
    if (nextTotal > 400) return
    list.push(clean)
  }
  const extras = Array.isArray(rawTags)
    ? rawTags
    : (typeof rawTags === 'string' ? rawTags.split(',') : [])
  for (const t of [...baseTags, ...extras]) pushTag(t)
  return list
}

function formatYouTubeError(errJson, httpStatus, fallback) {
  const reason = String(errJson?.error?.errors?.[0]?.reason || '').trim()
  const errKey = typeof errJson?.error === 'string' ? errJson.error.trim() : ''
  const rawMsg = String(errJson?.error_description || errJson?.error?.message || errKey || '').trim()
  const combined = `${reason} ${errKey} ${rawMsg}`
  if (/quotaExceeded|dailyLimitExceeded/i.test(combined)) {
    return 'YouTube günlük API yükleme kotası doldu (quotaExceeded). Kota sıfırlandığında otomatik yeniden denenecek.'
  }
  if (/uploadLimitExceeded/i.test(combined)) {
    return 'YouTube kanalının günlük video yükleme sınırına ulaşıldı (uploadLimitExceeded). Bir süre sonra tekrar deneyin.'
  }
  if (/invalid_grant/i.test(combined)) {
    return 'YouTube oturum jetonunun süresi doldu veya iptal edildi (invalid_grant). Kanallar sekmesinden YouTube hesabını yeniden bağlayın.'
  }
  return rawMsg || fallback || `YouTube hatası (HTTP ${httpStatus}).`
}

export async function findPublishedIgStory(base, igUserId, accessToken, { mediaType = '', afterMs = NaN, fetchImpl = fetch } = {}) {
  try {
    const res = await fetchImpl(
      `${base}/${encodeURIComponent(igUserId)}/stories?fields=id,permalink,timestamp,media_type&access_token=${encodeURIComponent(accessToken)}`,
      { method: 'GET', signal: AbortSignal.timeout(8000) }
    )
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !Array.isArray(json?.data) || !json.data.length) return null
    const expectedType = mediaType ? (String(mediaType).toLowerCase() === 'image' ? 'IMAGE' : 'VIDEO') : ''
    let candidates = json.data.filter(s => s && s.id)
    if (expectedType) {
      candidates = candidates.filter(s => !s.media_type || String(s.media_type).toUpperCase() === expectedType)
    }
    if (Number.isFinite(afterMs)) {
      candidates = candidates.filter(s => {
        const ts = Date.parse(s.timestamp || '')
        return Number.isFinite(ts) && ts >= afterMs - 600_000
      })
    }
    if (!candidates.length) return null
    if (candidates.length === 1) return candidates[0]
    candidates.sort((a, b) => (Date.parse(b.timestamp || '') || 0) - (Date.parse(a.timestamp || '') || 0))
    const newestTs = Date.parse(candidates[0].timestamp || '') || 0
    const secondTs = Date.parse(candidates[1].timestamp || '') || 0
    if (newestTs > 0 && newestTs > secondTs) return candidates[0]
    return null
  } catch {
    return null
  }
}

async function recoverPublishedIgContainer({ base, igUserId, containerId, accessToken, caption, isStory = false, mediaType = 'video', afterMs = NaN, fetchImpl }) {
  try {
    const stRes = await fetchImpl(
      `${base}/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`,
      { method: 'GET', signal: AbortSignal.timeout(8000) }
    )
    const stJson = await stRes.json().catch(() => ({}))
    const code = String(stJson?.status_code || '').toUpperCase()
    if (code === 'PUBLISHED') {
      const matched = isStory
        ? await findPublishedIgStory(base, igUserId, accessToken, { mediaType, afterMs, fetchImpl })
        : await findPublishedIgMediaByCaption(base, igUserId, accessToken, caption, fetchImpl)
      return makeResult({
        ok: true,
        status: 'published',
        already_published: true,
        ...(matched?.id
          ? { external_id: String(matched.id) }
          : { external_id: '', container_id: containerId, needs_media_lookup: true }),
        url: matched?.permalink ? String(matched.permalink) : '',
        published_at: matched?.timestamp || new Date().toISOString()
      })
    }
    if (code === 'ERROR' || code === 'EXPIRED') {
      const detail = stJson?.status || ''
      return makeResult({
        external_id: containerId,
        container_id: containerId,
        expired: code === 'EXPIRED',
        status_code: code,
        error: detail ? `Instagram işleme hatası (${code}): ${detail}` : `Instagram işleme hatası: ${code}`
      })
    }
  } catch {}
  return null
}

async function executeIgMediaPublish({ base, igUserId, containerId, accessToken, caption, isStory = false, mediaType = 'video', fetchImpl }) {
  const pubParams = new URLSearchParams({
    creation_id: containerId,
    access_token: accessToken
  })
  let pubRes
  try {
    pubRes = await fetchImpl(`${base}/${encodeURIComponent(igUserId)}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: pubParams.toString(),
      signal: AbortSignal.timeout(15000)
    })
  } catch (err) {
    const recovered = await recoverPublishedIgContainer({ base, igUserId, containerId, accessToken, caption, isStory, mediaType, fetchImpl })
    if (recovered) return recovered
    return makeResult({
      ok: true,
      status: 'preparing',
      stage: 'preparing',
      status_code: 'PUBLISH_UNKNOWN',
      container_id: containerId,
      external_id: containerId,
      url: '',
      published_at: null,
      warning: err?.message || 'Instagram yayın isteği zaman aşımına uğradı; durum kontrol edilecek.'
    })
  }
  const pubJson = await pubRes.json().catch(() => ({}))
  if (!pubRes.ok || !pubJson?.id) {
    const errCode = Number(pubJson?.error?.code || 0)
    const errSub = Number(pubJson?.error?.error_subcode || 0)
    const errMsg = formatMetaError(pubJson, `Instagram yayınlama başarısız (HTTP ${pubRes.status}).`)
    // Meta says FINISHED slightly before the media ID is actually publishable
    if (errCode === 9007 || errSub === 2207027) {
      return makeResult({
        ok: true,
        status: 'preparing',
        stage: 'preparing',
        status_code: 'IN_PROGRESS',
        container_id: containerId,
        external_id: containerId,
        url: '',
        published_at: null,
        warning: errMsg
      })
    }
    // Guard against Meta's "published despite error" trap on 24/2207006 or transient 1/2/5xx
    if ((errCode === 24 && errSub === 2207006) || isMetaTransientError(pubRes.status, errCode)) {
      const recovered = await recoverPublishedIgContainer({ base, igUserId, containerId, accessToken, caption, isStory, mediaType, fetchImpl })
      if (recovered) return recovered
    }
    return makeResult({
      external_id: containerId,
      container_id: containerId,
      expired: isMetaExpiredError(errCode, errSub, errMsg),
      error: errMsg
    })
  }

  const mediaId = String(pubJson.id)
  const permalink = String(pubJson.permalink || '') || await fetchInstagramPermalink(base, mediaId, accessToken, fetchImpl)

  return makeResult({
    ok: true,
    status: 'published',
    external_id: mediaId,
    url: permalink,
    published_at: new Date().toISOString()
  })
}

export async function publishInstagramReels({
  accessToken,
  igUserId,
  mediaUrl,
  mediaType = 'video',
  caption = '',
  coverUrl = '',
  shareToFeed = true,
  isStory = false,
  apiBase = 'https://graph.instagram.com/v23.0',
  fetchImpl = fetch,
  pollAttempts = 8,
  pollDelayMs = (fetchImpl === fetch ? 2000 : 0),
  maxPollMs = (fetchImpl === fetch ? 14000 : Infinity),
  checkMediaReachability = (fetchImpl === fetch)
}) {
  if (!accessToken || !igUserId) {
    return makeResult({ error: 'Instagram erişim jetonu veya kullanıcı kimliği eksik.' })
  }
  if (!mediaUrl) {
    return makeResult({ error: 'Instagram yayını için medya bağlantısı gerekli.' })
  }
  const base = String(apiBase || 'https://graph.instagram.com/v23.0').replace(/\/+$/, '')

  if (checkMediaReachability) {
    try {
      const headRes = await fetchImpl(mediaUrl, {
        method: 'HEAD',
        signal: AbortSignal.timeout(8000)
      })
      if (headRes && (headRes.status === 404 || headRes.status === 410 || headRes.status === 403)) {
        return makeResult({
          error: `Medya dosyası R2/CDN üzerinde erişilebilir değil (HTTP ${headRes.status}).`
        })
      }
      // 405 Method Not Allowed or 2xx/3xx -> treat as reachable and let Meta fetch it
    } catch {
      // Transient HEAD hiccup should not block Meta from pulling the file
    }
  }

  const params = new URLSearchParams({
    access_token: accessToken
  })
  if (isStory) {
    params.set('media_type', 'STORIES')
    if (mediaType === 'image') {
      params.set('image_url', mediaUrl)
    } else {
      params.set('video_url', mediaUrl)
    }
  } else {
    params.set('caption', String(caption || '').slice(0, 2200))
    if (mediaType === 'image') {
      params.set('image_url', mediaUrl)
    } else {
      params.set('media_type', 'REELS')
      params.set('video_url', mediaUrl)
      params.set('share_to_feed', shareToFeed ? 'true' : 'false')
      if (coverUrl) params.set('cover_url', coverUrl)
    }
  }

  const createRes = await fetchImpl(`${base}/${encodeURIComponent(igUserId)}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
    signal: AbortSignal.timeout(15000)
  })
  const createJson = await createRes.json().catch(() => ({}))
  if (!createRes.ok || !createJson?.id) {
    return makeResult({
      error: formatMetaError(createJson, `Instagram medya kapsayıcısı oluşturulamadı (HTTP ${createRes.status}).`)
    })
  }

  const containerId = String(createJson.id)
  let ready = false
  let alreadyPublished = false
  let lastStatusCode = ''
  const deadline = Number.isFinite(maxPollMs) ? Date.now() + maxPollMs : Infinity

  for (let i = 0; i < pollAttempts; i++) {
    if (i > 0) {
      if (Date.now() + pollDelayMs > deadline) break
      if (pollDelayMs > 0) await new Promise(resolve => setTimeout(resolve, pollDelayMs))
    }
    const statusUrl = `${base}/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
    let statusRes
    try {
      statusRes = await fetchImpl(statusUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(10000)
      })
    } catch {
      // Preserve container_id on transient polling timeout/network error
      break
    }
    const statusJson = await statusRes.json().catch(() => ({}))
    if (!statusRes.ok || statusJson?.error) {
      const errCode = Number(statusJson?.error?.code || 0)
      const errSub = Number(statusJson?.error?.error_subcode || 0)
      const errMsg = formatMetaError(statusJson, `Instagram kapsayıcı durumu okunamadı (HTTP ${statusRes.status}).`)
      if (isMetaTransientError(statusRes.status, errCode)) {
        continue
      }
      return makeResult({
        external_id: containerId,
        container_id: containerId,
        expired: isMetaExpiredError(errCode, errSub, errMsg),
        error: errMsg
      })
    }
    const code = String(statusJson?.status_code || '').toUpperCase()
    lastStatusCode = code || lastStatusCode
    if (code === 'PUBLISHED') {
      alreadyPublished = true
      ready = true
      break
    }
    if (code === 'FINISHED') {
      ready = true
      break
    }
    if (code === 'ERROR' || code === 'EXPIRED') {
      const detail = statusJson?.status || statusJson?.error?.message || ''
      return makeResult({
        external_id: containerId,
        container_id: containerId,
        expired: code === 'EXPIRED',
        status_code: code,
        error: detail ? `Instagram işleme hatası (${code}): ${detail}` : `Instagram işleme hatası: ${code}`
      })
    }
  }

  if (!ready) {
    return makeResult({
      ok: true,
      status: 'preparing',
      stage: 'preparing',
      status_code: lastStatusCode || 'IN_PROGRESS',
      container_id: containerId,
      external_id: containerId,
      url: '',
      published_at: null
    })
  }

  if (alreadyPublished) {
    const matched = isStory
      ? await findPublishedIgStory(base, igUserId, accessToken, { mediaType, fetchImpl })
      : await findPublishedIgMediaByCaption(base, igUserId, accessToken, caption, fetchImpl)
    return makeResult({
      ok: true,
      status: 'published',
      already_published: true,
      ...(matched?.id
        ? { external_id: String(matched.id) }
        : { external_id: '', container_id: containerId, needs_media_lookup: true }),
      url: matched?.permalink ? String(matched.permalink) : '',
      published_at: matched?.timestamp || new Date().toISOString()
    })
  }

  return executeIgMediaPublish({ base, igUserId, containerId, accessToken, caption, isStory, mediaType, fetchImpl })
}

export async function publishTikTok({
  accessToken,
  mediaUrl,
  caption = '',
  mode = 'inbox',
  privacy = 'SELF_ONLY',
  fetchImpl = fetch
}) {
  if (!accessToken) {
    return makeResult({ error: 'TikTok erişim jetonu eksik.' })
  }
  if (!mediaUrl) {
    return makeResult({ error: 'TikTok yayını için video bağlantısı gerekli.' })
  }
  const isDirect = mode === 'direct'
  const endpoint = isDirect
    ? 'https://open.tiktokapis.com/v2/post/publish/video/init/'
    : 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/'

  const payload = isDirect
    ? {
        post_info: {
          title: String(caption || '').trim().slice(0, 150),
          privacy_level: privacy || 'SELF_ONLY'
        },
        source_info: {
          source: 'PULL_FROM_URL',
          video_url: mediaUrl
        }
      }
    : {
        source_info: {
          source: 'PULL_FROM_URL',
          video_url: mediaUrl
        }
      }

  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8'
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000)
  })
  const json = await res.json().catch(() => ({}))
  const errCode = json?.error?.code
  if (!res.ok || (errCode && errCode !== 'ok')) {
    return makeResult({
      error: json?.error?.message || errCode || `TikTok yayın hatası (HTTP ${res.status}).`
    })
  }

  return makeResult({
    ok: true,
    status: isDirect ? 'processing' : 'inbox_draft',
    external_id: String(json?.data?.publish_id || ''),
    url: '',
    published_at: new Date().toISOString()
  })
}

async function refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl }) {
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token'
  })
  const res = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
    signal: AbortSignal.timeout(10000)
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json?.access_token) {
    throw new Error(formatYouTubeError(json, res.status, `YouTube token yenileme başarısız (HTTP ${res.status}).`))
  }
  return String(json.access_token)
}

export async function publishYouTubeShorts({
  accessToken,
  refreshToken,
  clientId,
  clientSecret,
  mediaUrl,
  title,
  description = '',
  privacyStatus = 'public',
  publishAt = null,
  tags = [],
  fetchImpl = fetch
}) {
  if (!mediaUrl) {
    return makeResult({ error: 'YouTube Shorts yayını için video bağlantısı gerekli.' })
  }
  let token = accessToken || ''
  if (!token && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
    } catch (err) {
      return makeResult({ error: err.message })
    }
  }
  if (!token) {
    return makeResult({ error: 'YouTube erişim jetonu eksik.' })
  }

  const mediaRes = await fetchImpl(mediaUrl, {
    method: 'GET',
    signal: AbortSignal.timeout(20000)
  })
  if (!mediaRes.ok) {
    return makeResult({ error: `Video R2 deposundan okunamadı (HTTP ${mediaRes.status}).` })
  }
  const contentType = mediaRes.headers?.get?.('content-type') || 'video/mp4'
  const bytes = Buffer.from(await mediaRes.arrayBuffer())
  if (!bytes.byteLength) {
    return makeResult({ error: 'Video dosyası boş.' })
  }

  const safeTitle = formatShortsTitle(title)
  const desc = /#shorts\b/i.test(description)
    ? String(description || '').slice(0, 5000)
    : `${String(description || '').trim()}\n\n#Shorts`.trim().slice(0, 5000)
  const parsedPublishAt = publishAt ? Date.parse(String(publishAt)) : NaN
  const isFutureSchedule = Number.isFinite(parsedPublishAt) && parsedPublishAt > Date.now() + 60_000
  const scheduledIso = isFutureSchedule ? new Date(parsedPublishAt).toISOString() : null
  const mergedTags = sanitizeYouTubeTags(tags)
  const metaBody = JSON.stringify({
    snippet: {
      title: safeTitle,
      description: desc,
      tags: mergedTags,
      categoryId: '22'
    },
    status: {
      privacyStatus: isFutureSchedule
        ? 'private'
        : (['public', 'unlisted', 'private'].includes(privacyStatus) ? privacyStatus : 'public'),
      ...(isFutureSchedule ? { publishAt: scheduledIso } : {}),
      selfDeclaredMadeForKids: false
    }
  })

  const initiate = async bearer => fetchImpl(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': contentType,
        'X-Upload-Content-Length': String(bytes.byteLength)
      },
      body: metaBody,
      signal: AbortSignal.timeout(15000)
    }
  )

  let initRes = await initiate(token)
  if (initRes.status === 401 && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
      initRes = await initiate(token)
    } catch (err) {
      return makeResult({ error: err.message })
    }
  }
  if (!initRes.ok) {
    const errJson = await initRes.json().catch(() => ({}))
    return makeResult({
      error: formatYouTubeError(errJson, initRes.status, `YouTube yükleme oturumu açılamadı (HTTP ${initRes.status}).`)
    })
  }
  const uploadUrl = initRes.headers?.get?.('location')
  if (!uploadUrl) {
    return makeResult({ error: 'YouTube resumable upload adresi döndürmedi.' })
  }

  const putRes = await fetchImpl(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(bytes.byteLength)
    },
    body: bytes,
    signal: AbortSignal.timeout(60000)
  })
  const putJson = await putRes.json().catch(() => ({}))
  if (!putRes.ok || !putJson?.id) {
    return makeResult({
      error: formatYouTubeError(putJson, putRes.status, `YouTube video yüklemesi başarısız (HTTP ${putRes.status}).`)
    })
  }

  const videoId = String(putJson.id)
  return makeResult({
    ok: true,
    status: isFutureSchedule ? 'scheduled' : 'published',
    external_id: videoId,
    url: `https://youtube.com/shorts/${videoId}`,
    published_at: isFutureSchedule ? scheduledIso : new Date().toISOString()
  })
}

export async function deleteYouTubeVideo({
  accessToken,
  refreshToken,
  clientId,
  clientSecret,
  videoId,
  fetchImpl = fetch
}) {
  if (!videoId) {
    return { ok: false, status: 0, status_code: 'missing_id', error: 'YouTube video kimliği eksik.' }
  }
  let token = accessToken || ''
  const canRefresh = Boolean(refreshToken && clientId && clientSecret)
  if (!token && canRefresh) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
    } catch (err) {
      return { ok: false, status: 0, status_code: 'token_refresh_failed', error: err.message }
    }
  }
  if (!token) {
    return { ok: false, status: 0, status_code: 'missing_token', error: 'YouTube erişim jetonu eksik.' }
  }

  const doDelete = bearer => fetchImpl(
    `https://www.googleapis.com/youtube/v3/videos?id=${encodeURIComponent(String(videoId))}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${bearer}` },
      signal: AbortSignal.timeout(12000)
    }
  )

  let res = await doDelete(token)
  if (res.status === 401 && canRefresh) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
      res = await doDelete(token)
    } catch (err) {
      return { ok: false, status: 401, status_code: 'token_refresh_failed', error: err.message }
    }
  }
  if (res.ok) {
    return { ok: true, status: res.status, status_code: 'deleted', error: '' }
  }
  const errJson = await res.json().catch(() => ({}))
  const statusCode = String(errJson?.error?.errors?.[0]?.reason || errJson?.error?.status || res.status)
  return {
    ok: false,
    status: res.status,
    status_code: statusCode,
    error: formatYouTubeError(errJson, res.status, `YouTube video silinemedi (HTTP ${res.status}).`)
  }
}

export async function deleteInstagramMediaAttempt({
  accessToken,
  mediaId,
  apiBase = 'https://graph.instagram.com/v23.0',
  fetchImpl = fetch
}) {
  if (!accessToken || !mediaId) {
    return { ok: false, status: 0, error: 'Instagram erişim jetonu veya medya kimliği eksik.', raw: null }
  }
  const base = String(apiBase || 'https://graph.instagram.com/v23.0').replace(/\/+$/, '')
  const res = await fetchImpl(
    `${base}/${encodeURIComponent(String(mediaId))}?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: 'DELETE',
      signal: AbortSignal.timeout(12000)
    }
  )
  const raw = await res.json().catch(() => ({}))
  const ok = Boolean(res.ok && raw?.success !== false)
  return {
    ok,
    status: res.status,
    error: ok ? '' : formatMetaError(raw, `Instagram medyası silinemedi (HTTP ${res.status}).`),
    raw
  }
}

function toConnectionMap(connections) {
  if (!connections) return {}
  if (!Array.isArray(connections)) return connections
  const map = {}
  for (const row of connections) {
    if (row?.provider) map[row.provider] = row
  }
  return map
}

export async function publishMultiPlatform({
  post,
  targets,
  connections = {},
  apiEnv = {},
  scheduleAt = null,
  mode = 'auto',
  forceRepublish = false,
  fetchImpl = fetch
}) {
  const connMap = toConnectionMap(connections)
  const postiz = connMap.postiz
  const postizReady = Boolean(
    postiz?.base_url &&
    postiz?.api_key &&
    Array.isArray(postiz?.integrations) &&
    postiz.integrations.length > 0
  )

  const usePostiz = mode === 'postiz' || (mode === 'auto' && postizReady)
  if (usePostiz) {
    if (!postizReady) {
      const results = {}
      for (const t of targets) {
        results[t] = makeResult({ error: 'Postiz bağlantısı veya kanal listesi hazır değil.' })
      }
      return { mode_used: 'postiz', results }
    }
    const results = await publishViaPostiz({
      baseUrl: postiz.base_url,
      apiKey: postiz.api_key,
      post,
      targets,
      integrations: postiz.integrations,
      scheduleAt,
      fetchImpl
    })
    return { mode_used: 'postiz', results }
  }

  const overrides = post?.platform_overrides || {}
  const caption = composeCaption(post)

  const tasks = targets.map(async target => {
    const provider = mapTargetToProvider(target)
    if (provider === 'instagram') {
      const ig = connMap.instagram || {}
      const accessToken = ig.access_token || apiEnv.meta_access_token || ''
      const igUserId = ig.account_id || apiEnv.meta_ig_user_id || ''
      const apiBase = resolveInstagramApiBase(ig, apiEnv)
      const prevEntry = post?.publish_results?.[target]
      const isStory = target === 'instagram_story'
      const mediaType = target === 'instagram_carousel' ? 'image' : (post?.media_type || 'video')
      const canResumeContainer = Boolean(
        !forceRepublish &&
        !scheduleAt &&
        prevEntry &&
        (
          isIgInFlightStatus(prevEntry.status) ||
          (prevEntry.status === 'error' && prevEntry.container_id && !prevEntry.expired && prevEntry.status_code !== 'ERROR')
        )
      )
      if (canResumeContainer) {
        const existingContainerId = String(prevEntry.container_id || prevEntry.external_id || '').trim()
        if (existingContainerId && accessToken && igUserId) {
          const fin = await finalizeInstagramContainer({
            accessToken,
            igUserId,
            containerId: existingContainerId,
            apiBase,
            caption: isStory ? '' : caption,
            isStory,
            mediaType,
            pollAttempts: isIgInFlightStatus(prevEntry.status) ? 3 : 1,
            pollDelayMs: (fetchImpl === fetch ? 2000 : 0),
            fetchImpl
          })
          if (!fin.expired && fin.status_code !== 'ERROR') {
            return [target, fin]
          }
        }
      }
      const res = await publishInstagramReels({
        accessToken,
        igUserId,
        mediaUrl: post?.media_url || '',
        mediaType,
        caption,
        coverUrl: post?.cover_url || '',
        shareToFeed: overrides.instagram_share_to_feed !== false,
        isStory,
        apiBase,
        fetchImpl
      })
      return [target, res]
    }
    if (provider === 'tiktok') {
      const tt = connMap.tiktok || {}
      const res = await publishTikTok({
        accessToken: tt.access_token || apiEnv.tiktok_access_token || '',
        mediaUrl: post?.media_url || '',
        caption,
        mode: overrides.tiktok_mode === 'direct' ? 'direct' : 'inbox',
        privacy: overrides.tiktok_mode === 'direct' ? 'PUBLIC_TO_EVERYONE' : 'SELF_ONLY',
        fetchImpl
      })
      return [target, res]
    }
    if (provider === 'youtube') {
      const yt = connMap.youtube || {}
      const futureScheduleAt = scheduleAt && Date.parse(String(scheduleAt)) > Date.now() + 60_000
        ? scheduleAt
        : null
      const res = await publishYouTubeShorts({
        accessToken: yt.access_token || apiEnv.youtube_access_token || '',
        refreshToken: yt.refresh_token || apiEnv.youtube_refresh_token || '',
        clientId: apiEnv.youtube_client_id || '',
        clientSecret: apiEnv.youtube_client_secret || '',
        mediaUrl: post?.media_url || '',
        title: overrides.youtube_title || post?.title || '',
        description: caption,
        privacyStatus: overrides.youtube_privacy || 'public',
        publishAt: futureScheduleAt,
        tags: overrides.youtube_tags || [],
        fetchImpl
      })
      return [target, res]
    }
    return [
      target,
      makeResult({
        status: 'unsupported',
        error: 'Doğrudan X yayını henüz aktif değil; Postiz köprüsünü kullanın.'
      })
    ]
  })

  const settled = await Promise.allSettled(tasks)
  const results = {}
  for (let i = 0; i < settled.length; i++) {
    const item = settled[i]
    if (item.status === 'fulfilled') {
      const [target, res] = item.value
      results[target] = res
    } else {
      results[targets[i]] = makeResult({
        error: item.reason?.message || 'Beklenmeyen yayın hatası.'
      })
    }
  }
  return { mode_used: 'direct', results }
}

const IG_INSIGHTS_WARNING = 'IG izlenme sayısı için Meta Login Configuration (1031628896080164) içine instagram_manage_insights izni eklenip Instagram yeniden bağlanmalı.'

function isIgNotEnoughViewersError(json) {
  return /not enough viewers/i.test(String(json?.error?.message || ''))
}

function isIgPermissionError(status, json) {
  if (isIgNotEnoughViewersError(json)) return false
  if (status === 400 || status === 403) {
    const code = Number(json?.error?.code)
    const msg = String(json?.error?.message || '')
    if (code === 10 || /#10|permission|instagram_manage_insights|insufficient/i.test(msg)) {
      return true
    }
  }
  return false
}

async function attemptFetchInstagramMetrics({ base, token, encId, isStory, fetched_at, fetchImpl }) {
  const encTok = encodeURIComponent(String(token))
  const insightMetricSets = isStory
    ? ['views,reach,replies,shares', 'views,reach', 'reach']
    : ['views,likes,comments,shares', 'views', 'plays,reach']
  let sawPermissionError = false
  let sawNotEnoughViewers = false
  let insightResult = null

  for (const metricSet of insightMetricSets) {
    try {
      const insRes = await fetchImpl(
        `${base}/${encId}/insights?metric=${metricSet}&access_token=${encTok}`,
        { method: 'GET', signal: AbortSignal.timeout(10000) }
      )
      const insJson = await insRes.json().catch(() => ({}))
      if (insRes.ok && Array.isArray(insJson?.data) && insJson.data.length > 0) {
        const readOptVal = name => {
          const item = insJson.data.find(d => d?.name === name)
          if (!item) return null
          const raw = item?.values?.[0]?.value ?? item?.total_value?.value
          const num = Number(raw)
          return Number.isFinite(num) ? num : null
        }
        const readVal = name => {
          const v = readOptVal(name)
          return v === null ? 0 : v
        }
        if (isStory) {
          const viewsOpt = readOptVal('views')
          const impressions = readOptVal('impressions')
          const reach = readOptVal('reach')
          const replies = readVal('replies')
          const shares = readVal('shares')
          const views = viewsOpt !== null ? viewsOpt : (impressions !== null ? impressions : (reach !== null ? reach : null))
          insightResult = {
            ok: true,
            views,
            likes: 0,
            comments: replies,
            shares,
            ...(impressions !== null ? { impressions } : {}),
            ...(reach !== null ? { reach } : {}),
            fetched_at,
            error: '',
            warning: '',
            partial: false
          }
        } else {
          const viewsOpt = readOptVal('views')
          const playsOpt = readOptVal('plays')
          const views = viewsOpt !== null ? viewsOpt : (playsOpt !== null ? playsOpt : null)
          const likes = readVal('likes')
          const comments = readVal('comments')
          const shares = readVal('shares')
          insightResult = {
            ok: true,
            views,
            likes,
            comments,
            shares,
            fetched_at,
            error: '',
            warning: '',
            partial: metricSet !== 'views,likes,comments,shares'
          }
        }
        break
      }
      if (isIgNotEnoughViewersError(insJson)) {
        sawNotEnoughViewers = true
      } else if (isIgPermissionError(insRes.status, insJson)) {
        sawPermissionError = true
      }
    } catch {
      // Try next insights metric set
    }
  }

  if (insightResult && (isStory || !insightResult.partial)) {
    const { partial: _p, ...clean } = insightResult
    return { ...clean, sawPermissionError }
  }

  if (isStory && !insightResult && sawNotEnoughViewers) {
    return {
      ok: true,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      fetched_at,
      error: '',
      warning: '',
      sawPermissionError: false
    }
  }

  if (isStory) {
    return {
      ok: false,
      views: null,
      likes: 0,
      comments: 0,
      shares: 0,
      fetched_at,
      error: sawPermissionError ? IG_INSIGHTS_WARNING : 'Instagram Hikâye metrikleri alınamadı.',
      warning: sawPermissionError ? IG_INSIGHTS_WARNING : '',
      sawPermissionError
    }
  }

  try {
    const fldRes = await fetchImpl(
      `${base}/${encId}?fields=like_count,comments_count&access_token=${encTok}`,
      { method: 'GET', signal: AbortSignal.timeout(10000) }
    )
    const fldJson = await fldRes.json().catch(() => ({}))
    if (insightResult) {
      return {
        ok: true,
        views: insightResult.views,
        likes: insightResult.likes || Number(fldJson?.like_count || 0),
        comments: insightResult.comments || Number(fldJson?.comments_count || 0),
        shares: insightResult.shares,
        fetched_at,
        error: '',
        warning: '',
        sawPermissionError
      }
    }
    if (!fldRes.ok || fldJson?.error) {
      return {
        ok: false,
        views: null,
        likes: 0,
        comments: 0,
        shares: 0,
        fetched_at,
        error: fldJson?.error?.message || `Instagram metrikleri alınamadı (HTTP ${fldRes.status}).`,
        warning: sawPermissionError ? IG_INSIGHTS_WARNING : '',
        sawPermissionError
      }
    }
    const viewCountRaw = fldJson.view_count
    const views = viewCountRaw !== undefined && viewCountRaw !== null && Number.isFinite(Number(viewCountRaw))
      ? Number(viewCountRaw)
      : null
    return {
      ok: true,
      views,
      likes: Number(fldJson.like_count || 0),
      comments: Number(fldJson.comments_count || 0),
      shares: 0,
      fetched_at,
      error: '',
      warning: sawPermissionError ? IG_INSIGHTS_WARNING : '',
      sawPermissionError
    }
  } catch (err) {
    if (insightResult) {
      const { partial: _p, ...clean } = insightResult
      return { ...clean, sawPermissionError }
    }
    return {
      ok: false,
      views: null,
      likes: 0,
      comments: 0,
      shares: 0,
      fetched_at,
      error: err?.message || 'Instagram bağlantı hatası.',
      warning: sawPermissionError ? IG_INSIGHTS_WARNING : '',
      sawPermissionError
    }
  }
}

export async function fetchInstagramMetrics({
  accessToken,
  mediaId,
  apiBase = 'https://graph.instagram.com/v23.0',
  isStory = false,
  fallbackAccessToken = '',
  fallbackApiBase = 'https://graph.facebook.com/v23.0',
  fetchImpl = fetch
}) {
  const fetched_at = new Date().toISOString()
  if ((!accessToken && !fallbackAccessToken) || !mediaId) {
    return {
      ok: false, views: 0, likes: 0, comments: 0, shares: 0,
      fetched_at, error: 'Instagram jetonu veya medya kimliği eksik.', warning: ''
    }
  }
  const base = String(apiBase || 'https://graph.instagram.com/v23.0').replace(/\/+$/, '')
  const fbBase = String(fallbackApiBase || 'https://graph.facebook.com/v23.0').replace(/\/+$/, '')
  const encId = encodeURIComponent(String(mediaId))

  const primaryToken = accessToken || fallbackAccessToken
  const primaryBase = accessToken ? base : fbBase

  const primary = await attemptFetchInstagramMetrics({
    base: primaryBase,
    token: primaryToken,
    encId,
    isStory,
    fetched_at,
    fetchImpl
  })

  const shouldTryFallback = Boolean(
    accessToken &&
    fallbackAccessToken &&
    (fallbackAccessToken !== accessToken || fbBase !== base) &&
    (primary.sawPermissionError || primary.views === null)
  )

  let chosen = primary
  if (shouldTryFallback) {
    const fb = await attemptFetchInstagramMetrics({
      base: fbBase,
      token: fallbackAccessToken,
      encId,
      isStory,
      fetched_at,
      fetchImpl
    })
    if (fb.ok && (fb.views !== null || !primary.ok)) {
      chosen = {
        ...fb,
        likes: fb.likes || primary.likes || 0,
        comments: fb.comments || primary.comments || 0,
        shares: fb.shares || primary.shares || 0,
        warning: fb.views !== null ? '' : (fb.warning || primary.warning || '')
      }
    }
  }

  const { sawPermissionError: _s, ...clean } = chosen
  return {
    ...clean,
    views: clean.views === null || clean.views === undefined ? 0 : Number(clean.views)
  }
}

export async function fetchYouTubeMetrics({
  accessToken,
  refreshToken,
  clientId,
  clientSecret,
  videoIds = [],
  fetchImpl = fetch
}) {
  const ids = [...new Set((Array.isArray(videoIds) ? videoIds : []).map(x => String(x || '').trim()).filter(Boolean))].slice(0, 50)
  if (!ids.length) return {}

  let token = accessToken || ''
  if (!token && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
    } catch {
      return {}
    }
  }
  if (!token) return {}

  const callStats = bearer => fetchImpl(
    `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(ids.join(','))}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${bearer}` },
      signal: AbortSignal.timeout(10000)
    }
  )

  let res = await callStats(token)
  if (res.status === 401 && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
      res = await callStats(token)
    } catch {
      return {}
    }
  }
  if (!res.ok) return {}

  const json = await res.json().catch(() => ({}))
  const fetched_at = new Date().toISOString()
  const map = {}
  for (const item of Array.isArray(json?.items) ? json.items : []) {
    const id = String(item?.id || '')
    if (!id) continue
    const stats = item?.statistics || {}
    map[id] = {
      views: Number(stats.viewCount || 0),
      likes: Number(stats.likeCount || 0),
      comments: Number(stats.commentCount || 0),
      shares: 0,
      fetched_at
    }
  }
  return map
}

export async function fetchTikTokMetrics({
  accessToken,
  videoIds = [],
  fetchImpl = fetch
}) {
  const ids = [...new Set((Array.isArray(videoIds) ? videoIds : []).map(x => String(x || '').trim()).filter(Boolean))].slice(0, 20)
  if (!accessToken) {
    return { ok: false, error: 'TikTok video.list scope gerekli', videos: {} }
  }
  if (!ids.length) {
    return { ok: true, error: '', videos: {} }
  }
  try {
    const res = await fetchImpl(
      'https://open.tiktokapis.com/v2/video/query/?fields=id,view_count,like_count,comment_count,share_count',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8'
        },
        body: JSON.stringify({ filters: { video_ids: ids } }),
        signal: AbortSignal.timeout(10000)
      }
    )
    const json = await res.json().catch(() => ({}))
    const errCode = String(json?.error?.code || '').toLowerCase()
    if (!res.ok || (errCode && errCode !== 'ok')) {
      const msg = (res.status === 401 || res.status === 403 || errCode.includes('scope'))
        ? 'TikTok video.list scope gerekli'
        : (json?.error?.message || errCode || 'TikTok video.list scope gerekli')
      return { ok: false, error: msg, videos: {} }
    }
    const fetched_at = new Date().toISOString()
    const videos = {}
    for (const item of Array.isArray(json?.data?.videos) ? json.data.videos : []) {
      const id = String(item?.id || '')
      if (!id) continue
      videos[id] = {
        views: Number(item.view_count || 0),
        likes: Number(item.like_count || 0),
        comments: Number(item.comment_count || 0),
        shares: Number(item.share_count || 0),
        fetched_at
      }
    }
    return { ok: true, error: '', videos }
  } catch (err) {
    return { ok: false, error: err?.message || 'TikTok video.list scope gerekli', videos: {} }
  }
}

export async function finalizeInstagramContainer({
  accessToken,
  igUserId,
  containerId,
  apiBase = 'https://graph.instagram.com/v23.0',
  caption = '',
  isStory = false,
  mediaType = 'video',
  afterMs = NaN,
  fetchImpl = fetch,
  pollAttempts = 1,
  pollDelayMs = (fetchImpl === fetch ? 2000 : 0),
  maxPollMs = (fetchImpl === fetch ? 8000 : Infinity)
}) {
  if (!accessToken || !igUserId || !containerId) {
    return makeResult({ error: 'Instagram kapsayıcı tamamlama için jeton, kullanıcı kimliği veya kapsayıcı kimliği eksik.' })
  }
  const base = String(apiBase || 'https://graph.instagram.com/v23.0').replace(/\/+$/, '')
  const attempts = Math.max(1, Math.floor(Number(pollAttempts) || 1))
  const deadline = Number.isFinite(maxPollMs) ? Date.now() + maxPollMs : Infinity
  let lastStatusCode = ''
  let ready = false
  let alreadyPublished = false
  let transientWarning = ''

  for (let i = 0; i < attempts; i++) {
    if (i > 0) {
      if (Date.now() + pollDelayMs > deadline) break
      if (pollDelayMs > 0) await new Promise(resolve => setTimeout(resolve, pollDelayMs))
    }
    const statusUrl = `${base}/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
    let statusRes
    try {
      statusRes = await fetchImpl(statusUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(10000)
      })
    } catch (err) {
      transientWarning = err?.message || 'Meta kapsayıcı durum kontrolü zaman aşımına uğradı.'
      break
    }
    const statusJson = await statusRes.json().catch(() => ({}))
    if (!statusRes.ok || statusJson?.error) {
      const errCode = Number(statusJson?.error?.code || 0)
      const errSub = Number(statusJson?.error?.error_subcode || 0)
      const errMsg = formatMetaError(statusJson, `Instagram kapsayıcı durumu okunamadı (HTTP ${statusRes.status}).`)
      if (isMetaTransientError(statusRes.status, errCode)) {
        transientWarning = errMsg
        continue
      }
      const expired = isMetaExpiredError(errCode, errSub, errMsg)
      return makeResult({
        external_id: containerId,
        container_id: containerId,
        expired,
        error: errMsg
      })
    }
    const code = String(statusJson?.status_code || '').toUpperCase()
    lastStatusCode = code || lastStatusCode
    if (code === 'ERROR' || code === 'EXPIRED') {
      const detail = statusJson?.status || ''
      return makeResult({
        external_id: containerId,
        container_id: containerId,
        expired: code === 'EXPIRED',
        status_code: code,
        error: detail ? `Instagram işleme hatası (${code}): ${detail}` : `Instagram işleme hatası: ${code}`
      })
    }
    if (code === 'PUBLISHED') {
      alreadyPublished = true
      ready = true
      break
    }
    if (code === 'FINISHED') {
      ready = true
      break
    }
  }

  if (!ready) {
    return makeResult({
      ok: true,
      status: 'preparing',
      stage: 'preparing',
      status_code: lastStatusCode || 'IN_PROGRESS',
      container_id: containerId,
      external_id: containerId,
      url: '',
      published_at: null,
      ...(transientWarning ? { warning: transientWarning } : {})
    })
  }

  if (alreadyPublished) {
    const matched = isStory
      ? await findPublishedIgStory(base, igUserId, accessToken, { mediaType, afterMs, fetchImpl })
      : await findPublishedIgMediaByCaption(base, igUserId, accessToken, caption, fetchImpl)
    return makeResult({
      ok: true,
      status: 'published',
      already_published: true,
      ...(matched?.id
        ? { external_id: String(matched.id) }
        : { external_id: '', container_id: containerId, needs_media_lookup: true }),
      url: matched?.permalink ? String(matched.permalink) : '',
      published_at: matched?.timestamp || new Date().toISOString()
    })
  }

  return executeIgMediaPublish({ base, igUserId, containerId, accessToken, caption, isStory, mediaType, fetchImpl })
}

export async function syncPostMetrics({
  post,
  connections = {},
  apiEnv = {},
  fetchImpl = fetch
}) {
  const connMap = toConnectionMap(connections)
  const existingResults = post?.publish_results && typeof post.publish_results === 'object'
    ? post.publish_results
    : {}
  const merged = {}
  for (const [k, v] of Object.entries(existingResults)) {
    merged[k] = v && typeof v === 'object' ? { ...v } : v
  }

  const warnings = []
  const updatedTargets = []
  const finalizedTargets = []
  const igEntries = []
  const ytEntries = []
  const ttEntries = []

  for (const [target, info] of Object.entries(merged)) {
    const extId = String(info?.external_id || info?.container_id || '').trim()
    if (!extId) continue
    const st = String(info?.status || '').toLowerCase()
    const isPublished = st === 'published' || (!st && Boolean(info?.ok))
    const provider = mapTargetToProvider(target)
    if (provider === 'instagram') {
      if (isIgInFlightStatus(st) || isPublished) igEntries.push([target, extId])
    } else if (provider === 'youtube') {
      if (isPublished) ytEntries.push([target, extId])
    } else if (provider === 'tiktok') {
      if (isPublished) ttEntries.push([target, extId])
    }
  }

  const tasks = []

  const igToken = connMap.instagram?.access_token || apiEnv.meta_access_token || ''
  const igUserId = connMap.instagram?.account_id || apiEnv.meta_ig_user_id || ''
  const igApiBase = resolveInstagramApiBase(connMap.instagram, apiEnv)
  const igFallbackToken = apiEnv.meta_admin_token || ''
  const igCaption = composeCaption(post)
  for (const [target, mediaId] of igEntries) {
    tasks.push((async () => {
      const isStory = target === 'instagram_story'
      const mediaType = target === 'instagram_carousel' ? 'image' : (post?.media_type || 'video')
      let targetMediaId = mediaId
      if (isIgInFlightStatus(merged[target]?.status)) {
        const containerId = String(merged[target]?.container_id || mediaId || '').trim()
        if (!containerId || !igToken || !igUserId) {
          warnings.push(`${target}: Instagram kapsayıcısını tamamlamak için bağlı hesap jetonu veya kullanıcı kimliği eksik.`)
          return
        }
        const fin = await finalizeInstagramContainer({
          accessToken: igToken,
          igUserId,
          containerId,
          apiBase: igApiBase,
          caption: isStory ? '' : igCaption,
          isStory,
          mediaType,
          fetchImpl
        })
        if (fin.status === 'published' && fin.ok) {
          const needsLookup = Boolean(fin.needs_media_lookup || !fin.external_id || fin.external_id === containerId)
          const nextEntry = {
            ...merged[target],
            ok: true,
            status: 'published',
            external_id: needsLookup ? '' : fin.external_id,
            url: fin.url || merged[target]?.url || '',
            published_at: fin.published_at || new Date().toISOString(),
            error: ''
          }
          if (needsLookup) {
            nextEntry.container_id = containerId
            nextEntry.needs_media_lookup = true
            delete nextEntry.status_code
            delete nextEntry.stage
          } else {
            delete nextEntry.container_id
            delete nextEntry.status_code
            delete nextEntry.stage
            delete nextEntry.needs_media_lookup
          }
          merged[target] = nextEntry
          targetMediaId = nextEntry.external_id
          if (!updatedTargets.includes(target)) updatedTargets.push(target)
          finalizedTargets.push({ target, url: nextEntry.url, external_id: nextEntry.external_id })
          if (needsLookup) {
            warnings.push(`${target}: Instagram yayını tamamlandı; bağlantı ve metrikler için "Canlı Gönderileri Çek" butonunu kullanın.`)
            return
          }
        } else if (isIgInFlightStatus(fin.status)) {
          merged[target] = {
            ...merged[target],
            status: fin.status,
            ...(fin.stage ? { stage: fin.stage } : {}),
            status_code: fin.status_code || 'IN_PROGRESS'
          }
          warnings.push(
            fin.warning
              ? `${target}: ${fin.warning} (henüz Instagram'da yayımlandığı doğrulanamadı).`
              : `${target}: Meta video işleme sürüyor (${fin.status_code || 'IN_PROGRESS'}) — henüz Instagram'da yayımlanmadı. Birazdan tekrar yenileyin.`
          )
          return
        } else {
          merged[target] = {
            ...merged[target],
            ok: false,
            status: 'error',
            container_id: fin.container_id || containerId,
            ...(fin.expired ? { expired: true } : {}),
            ...(fin.status_code ? { status_code: fin.status_code } : {}),
            error: fin.error || 'Instagram işleme başarısız.'
          }
          delete merged[target].stage
          if (!updatedTargets.includes(target)) updatedTargets.push(target)
          warnings.push(`${target}: ${merged[target].error}`)
          return
        }
      }
      const cur = merged[target] || {}
      const needsLookup = Boolean(
        cur.needs_media_lookup ||
        (!cur.external_id && cur.container_id) ||
        (cur.container_id && cur.external_id === cur.container_id)
      )
      if (needsLookup) {
        if (!igToken || !igUserId) {
          warnings.push(`${target}: Instagram medya eşleştirmesi için bağlı hesap jetonu veya kullanıcı kimliği eksik.`)
          return
        }
        const matched = isStory
          ? await findPublishedIgStory(igApiBase, igUserId, igToken, { mediaType, fetchImpl })
          : await findPublishedIgMediaByCaption(igApiBase, igUserId, igToken, igCaption, fetchImpl)
        if (!matched?.id) {
          warnings.push(`${target}: Instagram yayını onaylandı; bağlantı ve metrikler için "Canlı Gönderileri Çek" butonunu kullanın.`)
          return
        }
        const resolved = {
          ...cur,
          ok: true,
          status: 'published',
          external_id: String(matched.id),
          url: matched.permalink ? String(matched.permalink) : (cur.url || ''),
          published_at: matched.timestamp || cur.published_at || new Date().toISOString(),
          error: ''
        }
        delete resolved.container_id
        delete resolved.status_code
        delete resolved.stage
        delete resolved.needs_media_lookup
        merged[target] = resolved
        targetMediaId = resolved.external_id
        if (!updatedTargets.includes(target)) updatedTargets.push(target)
      }
      const res = await fetchInstagramMetrics({
        accessToken: igToken,
        mediaId: targetMediaId,
        apiBase: igApiBase,
        isStory,
        fallbackAccessToken: igFallbackToken,
        fallbackApiBase: 'https://graph.facebook.com/v23.0',
        fetchImpl
      })
      if (res.warning && !warnings.includes(res.warning)) {
        warnings.push(res.warning)
      }
      if (res.ok) {
        merged[target] = {
          ...merged[target],
          metrics: {
            views: res.views,
            likes: res.likes,
            comments: res.comments,
            shares: res.shares,
            fetched_at: res.fetched_at
          }
        }
        if (!updatedTargets.includes(target)) updatedTargets.push(target)
      } else {
        warnings.push(`${target}: ${res.error}`)
      }
    })())
  }

  if (ytEntries.length) {
    const yt = connMap.youtube || {}
    tasks.push((async () => {
      const statsMap = await fetchYouTubeMetrics({
        accessToken: yt.access_token || apiEnv.youtube_access_token || '',
        refreshToken: yt.refresh_token || apiEnv.youtube_refresh_token || '',
        clientId: apiEnv.youtube_client_id || '',
        clientSecret: apiEnv.youtube_client_secret || '',
        videoIds: ytEntries.map(([, id]) => id),
        fetchImpl
      })
      for (const [target, videoId] of ytEntries) {
        const m = statsMap[videoId]
        if (m) {
          merged[target] = { ...merged[target], metrics: m }
          updatedTargets.push(target)
        } else {
          warnings.push(`${target}: YouTube metrikleri alınamadı (yetki veya video kimliği kontrol edilmeli).`)
        }
      }
    })())
  }

  if (ttEntries.length) {
    const ttToken = connMap.tiktok?.access_token || apiEnv.tiktok_access_token || ''
    tasks.push((async () => {
      const res = await fetchTikTokMetrics({
        accessToken: ttToken,
        videoIds: ttEntries.map(([, id]) => id),
        fetchImpl
      })
      if (!res.ok) {
        warnings.push(`tiktok: ${res.error}`)
        return
      }
      for (const [target, videoId] of ttEntries) {
        const m = res.videos[videoId]
        if (m) {
          merged[target] = { ...merged[target], metrics: m }
          updatedTargets.push(target)
        } else {
          warnings.push(`${target}: TikTok metrik kaydı döndürmedi.`)
        }
      }
    })())
  }

  await Promise.allSettled(tasks)
  return { publish_results: merged, updated_targets: updatedTargets, finalized_targets: finalizedTargets, warnings }
}

export async function updateYouTubeVideoSnippet({
  accessToken,
  refreshToken,
  clientId,
  clientSecret,
  videoId,
  title,
  description = '',
  fetchImpl = fetch
}) {
  if (!videoId) {
    return { ok: false, error: 'YouTube video kimliği eksik.' }
  }
  let token = accessToken || ''
  if (!token && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }
  if (!token) {
    return { ok: false, error: 'YouTube erişim jetonu eksik.' }
  }

  let existingSnippet = { categoryId: '22', tags: ['Shorts', 'pinset', 'mantar'] }
  try {
    const getRes = await fetchImpl(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000)
      }
    )
    if (getRes.ok) {
      const getJson = await getRes.json().catch(() => ({}))
      const found = getJson?.items?.[0]?.snippet
      if (found && typeof found === 'object') {
        existingSnippet = { ...existingSnippet, ...found }
      }
    }
  } catch {
    // Proceed with default snippet fields
  }

  const safeTitle = title ? formatShortsTitle(title) : formatShortsTitle(existingSnippet.title || 'Pinset Mantar')
  const safeDesc = String(description || '').trim().slice(0, 5000)
  const payload = {
    id: String(videoId),
    snippet: {
      title: safeTitle,
      description: safeDesc,
      categoryId: String(existingSnippet.categoryId || '22'),
      ...(Array.isArray(existingSnippet.tags) ? { tags: existingSnippet.tags } : {})
    }
  }

  const doPut = bearer => fetchImpl(
    'https://www.googleapis.com/youtube/v3/videos?part=snippet',
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json; charset=UTF-8'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    }
  )

  let putRes = await doPut(token)
  if (putRes.status === 401 && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
      putRes = await doPut(token)
    } catch (err) {
      return { ok: false, error: err.message }
    }
  }
  const putJson = await putRes.json().catch(() => ({}))
  if (!putRes.ok) {
    return {
      ok: false,
      error: putJson?.error?.message || `YouTube açıklaması güncellenemedi (HTTP ${putRes.status}).`
    }
  }
  return { ok: true, video_id: String(videoId), title: safeTitle, error: '' }
}

export async function fetchInstagramMediaList({
  accessToken,
  igUserId,
  apiBase = 'https://graph.instagram.com/v23.0',
  fallbackAccessToken = '',
  limit = 25,
  fetchImpl = fetch
}) {
  if (!accessToken || !igUserId) {
    return { ok: false, items: [], warnings: [], error: 'Instagram erişim jetonu veya kullanıcı kimliği eksik.' }
  }
  const base = String(apiBase || 'https://graph.instagram.com/v23.0').replace(/\/+$/, '')
  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 25)))
  try {
    const url = `${base}/${encodeURIComponent(igUserId)}/media?fields=id,caption,media_type,permalink,timestamp,like_count,comments_count&limit=${safeLimit}&access_token=${encodeURIComponent(accessToken)}`
    const res = await fetchImpl(url, { method: 'GET', signal: AbortSignal.timeout(12000) })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || json?.error) {
      return {
        ok: false,
        items: [],
        warnings: [],
        error: json?.error?.message || `Instagram medya listesi alınamadı (HTTP ${res.status}).`
      }
    }
    const fetched_at = new Date().toISOString()
    const seenIds = new Set()
    const items = []
    for (const m of Array.isArray(json?.data) ? json.data : []) {
      if (!m || !m.id) continue
      const extId = String(m.id)
      if (seenIds.has(extId)) continue
      seenIds.add(extId)
      items.push({
        external_id: extId,
        url: String(m.permalink || ''),
        caption: String(m.caption || ''),
        media_type: String(m.media_type || '').toLowerCase() === 'image' ? 'image' : 'video',
        target: String(m.media_type || '').toLowerCase() === 'carousel_album' ? 'instagram_carousel' : 'instagram_reels',
        timestamp: m.timestamp || fetched_at,
        metrics: {
          views: 0,
          likes: Number(m.like_count || 0),
          comments: Number(m.comments_count || 0),
          shares: 0,
          fetched_at
        }
      })
    }

    // Also fetch active Stories (gracefully ignore permission/empty errors)
    try {
      const storiesUrl = `${base}/${encodeURIComponent(igUserId)}/stories?fields=id,media_type,permalink,timestamp&limit=${safeLimit}&access_token=${encodeURIComponent(accessToken)}`
      const sRes = await fetchImpl(storiesUrl, { method: 'GET', signal: AbortSignal.timeout(10000) })
      if (sRes?.ok) {
        const sJson = await sRes.json().catch(() => ({}))
        for (const s of Array.isArray(sJson?.data) ? sJson.data : []) {
          if (!s || !s.id) continue
          const extId = String(s.id)
          if (seenIds.has(extId)) continue
          seenIds.add(extId)
          items.push({
            external_id: extId,
            url: String(s.permalink || ''),
            caption: '',
            media_product_type: 'STORY',
            media_type: String(s.media_type || '').toLowerCase() === 'image' ? 'image' : 'video',
            target: 'instagram_story',
            timestamp: s.timestamp || fetched_at,
            metrics: {
              views: 0,
              likes: 0,
              comments: 0,
              shares: 0,
              fetched_at
            }
          })
        }
      }
    } catch {
      // Ignore stories endpoint failures gracefully (e.g. empty or missing permission)
    }

    // Enrich up to 15 video/reel or story items with insights (views/impressions) in parallel
    const warnings = []
    const enrichItems = items.filter(it => it.media_type === 'video' || it.target === 'instagram_story').slice(0, 15)
    if (enrichItems.length) {
      const settled = await Promise.allSettled(
        enrichItems.map(it => fetchInstagramMetrics({
          accessToken,
          mediaId: it.external_id,
          apiBase: base,
          isStory: it.target === 'instagram_story',
          fallbackAccessToken,
          fallbackApiBase: 'https://graph.facebook.com/v23.0',
          fetchImpl
        }))
      )
      for (let i = 0; i < settled.length; i++) {
        const s = settled[i]
        if (s.status !== 'fulfilled') continue
        const m = s.value
        if (m.warning && !warnings.includes(m.warning)) warnings.push(m.warning)
        if (m.ok) {
          enrichItems[i].metrics = {
            views: Math.max(enrichItems[i].metrics.views, m.views || 0),
            likes: Math.max(enrichItems[i].metrics.likes, m.likes || 0),
            comments: Math.max(enrichItems[i].metrics.comments, m.comments || 0),
            shares: Math.max(enrichItems[i].metrics.shares, m.shares || 0),
            fetched_at: m.fetched_at || fetched_at
          }
        }
      }
    }

    return { ok: true, items, warnings, error: '' }
  } catch (err) {
    return { ok: false, items: [], warnings: [], error: err?.message || 'Instagram bağlantı hatası.' }
  }
}

export async function fetchYouTubeChannelVideos({
  accessToken,
  refreshToken,
  clientId,
  clientSecret,
  maxResults = 25,
  fetchImpl = fetch
}) {
  let token = accessToken || ''
  if (!token && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
    } catch (err) {
      return { ok: false, items: [], error: err.message }
    }
  }
  if (!token) {
    return { ok: false, items: [], error: 'YouTube erişim jetonu eksik.' }
  }

  const safeMax = Math.max(1, Math.min(50, Math.floor(Number(maxResults) || 25)))
  const callCh = bearer => fetchImpl(
    'https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true',
    { method: 'GET', headers: { Authorization: `Bearer ${bearer}` }, signal: AbortSignal.timeout(10000) }
  )

  let chRes = await callCh(token)
  if (chRes.status === 401 && refreshToken && clientId && clientSecret) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
      chRes = await callCh(token)
    } catch (err) {
      return { ok: false, items: [], error: err.message }
    }
  }
  const chJson = await chRes.json().catch(() => ({}))
  if (!chRes.ok) {
    return { ok: false, items: [], error: chJson?.error?.message || `YouTube kanalı okunamadı (HTTP ${chRes.status}).` }
  }
  const uploadsId = chJson?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads
  if (!uploadsId) {
    return { ok: true, items: [], error: '' }
  }

  const plRes = await fetchImpl(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(uploadsId)}&maxResults=${safeMax}`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) }
  )
  const plJson = await plRes.json().catch(() => ({}))
  if (!plRes.ok) {
    return { ok: false, items: [], error: plJson?.error?.message || `YouTube videoları okunamadı (HTTP ${plRes.status}).` }
  }

  const rawItems = (Array.isArray(plJson?.items) ? plJson.items : []).filter(it => it?.contentDetails?.videoId)
  const videoIds = rawItems.map(it => String(it.contentDetails.videoId))
  const fetched_at = new Date().toISOString()

  const detailsMap = {}
  if (videoIds.length) {
    try {
      const detRes = await fetchImpl(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,status&id=${encodeURIComponent(videoIds.slice(0, 50).join(','))}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(10000)
        }
      )
      if (detRes.ok) {
        const detJson = await detRes.json().catch(() => ({}))
        for (const v of Array.isArray(detJson?.items) ? detJson.items : []) {
          const id = String(v?.id || '')
          if (!id) continue
          const stats = v?.statistics || {}
          detailsMap[id] = {
            snippet: v?.snippet || {},
            privacy_status: String(v?.status?.privacyStatus || ''),
            publish_at: v?.status?.publishAt || null,
            metrics: {
              views: Number(stats.viewCount || 0),
              likes: Number(stats.likeCount || 0),
              comments: Number(stats.commentCount || 0),
              shares: 0,
              fetched_at
            }
          }
        }
      }
    } catch {
      // Fallback gracefully if follow-up details request fails
    }
  }

  const items = rawItems.map(it => {
    const id = String(it.contentDetails.videoId)
    const snip = it.snippet || {}
    const det = detailsMap[id] || {}
    const privacyStatus = det.privacy_status || ''
    const publishAt = det.publish_at || null
    const publishAtMs = publishAt ? Date.parse(String(publishAt)) : NaN
    const isScheduled = privacyStatus === 'private' && Number.isFinite(publishAtMs) && publishAtMs > Date.now() - 60_000
    return {
      external_id: id,
      url: `https://youtube.com/shorts/${id}`,
      title: String(det.snippet?.title || snip.title || '').slice(0, 140),
      caption: String(det.snippet?.description || snip.description || '').slice(0, 2200),
      media_type: 'video',
      target: 'youtube_shorts',
      timestamp: publishAt || snip.publishedAt || fetched_at,
      privacy_status: privacyStatus,
      publish_at: publishAt,
      status: isScheduled ? 'scheduled' : 'published',
      metrics: det.metrics || { views: 0, likes: 0, comments: 0, shares: 0, fetched_at }
    }
  })
  return { ok: true, items, error: '' }
}

export async function fetchTikTokVideoList({
  accessToken,
  maxCount = 20,
  fetchImpl = fetch
}) {
  if (!accessToken) {
    return { ok: false, items: [], error: 'TikTok video.list scope gerekli' }
  }
  const safeMax = Math.max(1, Math.min(20, Math.floor(Number(maxCount) || 20)))
  try {
    const res = await fetchImpl(
      'https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,share_url,create_time,view_count,like_count,comment_count,share_count',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8'
        },
        body: JSON.stringify({ max_count: safeMax }),
        signal: AbortSignal.timeout(12000)
      }
    )
    const json = await res.json().catch(() => ({}))
    const errCode = String(json?.error?.code || '').toLowerCase()
    if (!res.ok || (errCode && errCode !== 'ok')) {
      const msg = (res.status === 401 || res.status === 403 || errCode.includes('scope'))
        ? 'TikTok video.list scope gerekli'
        : (json?.error?.message || errCode || 'TikTok video.list scope gerekli')
      return { ok: false, items: [], error: msg }
    }
    const fetched_at = new Date().toISOString()
    const items = (Array.isArray(json?.data?.videos) ? json.data.videos : [])
      .filter(v => v && v.id)
      .map(v => ({
        external_id: String(v.id),
        url: String(v.share_url || ''),
        title: String(v.title || v.video_description || '').slice(0, 140),
        caption: String(v.video_description || v.title || '').slice(0, 2200),
        media_type: 'video',
        target: 'tiktok',
        timestamp: v.create_time ? new Date(Number(v.create_time) * 1000).toISOString() : fetched_at,
        metrics: {
          views: Number(v.view_count || 0),
          likes: Number(v.like_count || 0),
          comments: Number(v.comment_count || 0),
          shares: Number(v.share_count || 0),
          fetched_at
        }
      }))
    return { ok: true, items, error: '' }
  } catch (err) {
    return { ok: false, items: [], error: err?.message || 'TikTok video.list scope gerekli' }
  }
}

export async function setupYouTubeChannelBranding({
  accessToken,
  refreshToken,
  clientId,
  clientSecret,
  bannerUrl = '',
  watermarkUrl = '',
  description = '',
  keywords = '',
  country = 'TR',
  fetchImpl = fetch
}) {
  const warnings = []
  let token = accessToken || ''
  const canRefresh = Boolean(refreshToken && clientId && clientSecret)

  if (!token && canRefresh) {
    try {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
    } catch (err) {
      return {
        ok: false,
        channel_id: '',
        banner_updated: false,
        watermark_updated: false,
        description_updated: false,
        warnings: [err.message || 'YouTube jetonu yenilenemedi.'],
        note: 'YouTube erişim jetonu yenilenemediği için kanal markalaması güncellenemedi.'
      }
    }
  }
  if (!token) {
    return {
      ok: false,
      channel_id: '',
      banner_updated: false,
      watermark_updated: false,
      description_updated: false,
      warnings: ['YouTube erişim jetonu eksik.'],
      note: 'Önce YouTube OAuth bağlantısını tamamlayın.'
    }
  }

  const fetchWithAuthRetry = async (url, initFactory) => {
    let res = await fetchImpl(url, initFactory(token))
    if (res.status === 401 && canRefresh) {
      token = await refreshGoogleToken({ refreshToken, clientId, clientSecret, fetchImpl })
      res = await fetchImpl(url, initFactory(token))
    }
    return res
  }

  // 1. Fetch current channelId & brandingSettings
  let channelId = ''
  let currentBranding = {}
  try {
    const chRes = await fetchWithAuthRetry(
      'https://www.googleapis.com/youtube/v3/channels?part=id,brandingSettings&mine=true',
      bearer => ({
        method: 'GET',
        headers: { Authorization: `Bearer ${bearer}` },
        signal: AbortSignal.timeout(12000)
      })
    )
    const chJson = await chRes.json().catch(() => ({}))
    if (!chRes.ok) {
      throw new Error(chJson?.error?.message || `YouTube kanalı okunamadı (HTTP ${chRes.status}).`)
    }
    const item = chJson?.items?.[0]
    if (!item?.id) {
      throw new Error('Bu Google hesabına bağlı YouTube kanalı bulunamadı.')
    }
    channelId = String(item.id)
    currentBranding = item.brandingSettings && typeof item.brandingSettings === 'object'
      ? JSON.parse(JSON.stringify(item.brandingSettings))
      : {}
  } catch (err) {
    return {
      ok: false,
      channel_id: '',
      banner_updated: false,
      watermark_updated: false,
      description_updated: false,
      warnings: [err?.message || 'YouTube kanalı okunamadı.'],
      note: 'YouTube kanalı okunamadı; tam youtube yetkisiyle yeniden bağlanmayı deneyin.'
    }
  }

  // 2. Upload banner via channelBanners.insert
  let bannerExternalUrl = ''
  if (bannerUrl) {
    try {
      const imgRes = await fetchImpl(bannerUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(20000)
      })
      if (!imgRes.ok) {
        throw new Error(`Banner görseli indirilemedi (HTTP ${imgRes.status}).`)
      }
      const imgBytes = Buffer.from(await imgRes.arrayBuffer())
      if (!imgBytes.byteLength) {
        throw new Error('Banner görseli boş.')
      }
      const insRes = await fetchWithAuthRetry(
        'https://www.googleapis.com/upload/youtube/v3/channelBanners/insert?uploadType=media',
        bearer => ({
          method: 'POST',
          headers: {
            Authorization: `Bearer ${bearer}`,
            'Content-Type': 'image/png',
            'Content-Length': String(imgBytes.byteLength)
          },
          body: imgBytes,
          signal: AbortSignal.timeout(30000)
        })
      )
      const insJson = await insRes.json().catch(() => ({}))
      if (!insRes.ok || !insJson?.url) {
        throw new Error(insJson?.error?.message || `Banner yüklenemedi (HTTP ${insRes.status}).`)
      }
      bannerExternalUrl = String(insJson.url)
    } catch (err) {
      warnings.push(`banner: ${err?.message || 'Banner yükleme hatası.'}`)
    }
  }

  // 3. Update channels.brandingSettings (bannerExternalUrl / description / keywords / country)
  let bannerUpdated = false
  let descriptionUpdated = false
  const hasChannelFields = Boolean(description || keywords || country)
  if (bannerExternalUrl || hasChannelFields) {
    try {
      const nextBranding = {
        ...currentBranding,
        channel: { ...(currentBranding.channel || {}) },
        image: { ...(currentBranding.image || {}) }
      }
      if (bannerExternalUrl) nextBranding.image.bannerExternalUrl = bannerExternalUrl
      if (description) nextBranding.channel.description = String(description).slice(0, 1000)
      if (keywords) nextBranding.channel.keywords = String(keywords).slice(0, 500)
      if (country) nextBranding.channel.country = String(country).slice(0, 8)

      const updRes = await fetchWithAuthRetry(
        'https://www.googleapis.com/youtube/v3/channels?part=brandingSettings',
        bearer => ({
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${bearer}`,
            'Content-Type': 'application/json; charset=UTF-8'
          },
          body: JSON.stringify({
            id: channelId,
            brandingSettings: nextBranding
          }),
          signal: AbortSignal.timeout(15000)
        })
      )
      const updJson = await updRes.json().catch(() => ({}))
      if (!updRes.ok) {
        throw new Error(updJson?.error?.message || `Kanal ayarları güncellenemedi (HTTP ${updRes.status}).`)
      }
      if (bannerExternalUrl) bannerUpdated = true
      if (hasChannelFields) descriptionUpdated = true
    } catch (err) {
      warnings.push(`brandingSettings: ${err?.message || 'Kanal ayarları güncelleme hatası.'}`)
    }
  }

  // 4. Upload channel watermark via multipart/related
  let watermarkUpdated = false
  if (watermarkUrl) {
    try {
      const wmImgRes = await fetchImpl(watermarkUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(15000)
      })
      if (!wmImgRes.ok) {
        throw new Error(`Watermark görseli indirilemedi (HTTP ${wmImgRes.status}).`)
      }
      const wmBytes = Buffer.from(await wmImgRes.arrayBuffer())
      if (!wmBytes.byteLength) {
        throw new Error('Watermark görseli boş.')
      }
      const boundary = 'pinset_wm_' + Date.now().toString(36)
      const metaJson = JSON.stringify({
        timing: { type: 'offsetFromStart', offsetMs: '5000' },
        position: { type: 'corner', cornerPosition: 'bottomRight' }
      })
      const head = Buffer.from(
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${metaJson}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: image/png\r\n\r\n`,
        'utf8'
      )
      const tail = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
      const multipartBody = Buffer.concat([head, wmBytes, tail])

      const wmRes = await fetchWithAuthRetry(
        `https://www.googleapis.com/upload/youtube/v3/watermarks/set?channelId=${encodeURIComponent(channelId)}&uploadType=multipart`,
        bearer => ({
          method: 'POST',
          headers: {
            Authorization: `Bearer ${bearer}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
            'Content-Length': String(multipartBody.byteLength)
          },
          body: multipartBody,
          signal: AbortSignal.timeout(25000)
        })
      )
      if (!wmRes.ok) {
        const wmErr = await wmRes.json().catch(() => ({}))
        throw new Error(wmErr?.error?.message || `Watermark ayarlanamadı (HTTP ${wmRes.status}).`)
      }
      watermarkUpdated = true
    } catch (err) {
      warnings.push(`watermark: ${err?.message || 'Watermark yükleme hatası.'}`)
    }
  }

  const ok = bannerUpdated || watermarkUpdated || descriptionUpdated
  const noteParts = []
  if (bannerUpdated) noteParts.push('Banner yüklendi')
  if (descriptionUpdated) noteParts.push('Açıklama güncellendi')
  if (watermarkUpdated) noteParts.push('Watermark ayarlandı')
  const note = ok
    ? `${noteParts.join(', ')}.${warnings.length ? ` (${warnings.length} uyarı var)` : ''}`
    : 'YouTube markalama adımları tamamlanamadı. Kanalı tam youtube yetkisiyle yeniden bağlayın.'

  return {
    ok,
    channel_id: channelId,
    banner_updated: bannerUpdated,
    watermark_updated: watermarkUpdated,
    description_updated: descriptionUpdated,
    warnings,
    note
  }
}
