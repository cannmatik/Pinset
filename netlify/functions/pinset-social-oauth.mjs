import { getDatabase } from '@netlify/database'
import { protect, response } from './_lib/access.mjs'
import { authorizeEditor } from './_lib/social.mjs'
import { encryptJson, signOAuthState, verifyOAuthState } from './_lib/social-crypto.mjs'

const OAUTH_PROVIDERS = ['instagram', 'tiktok', 'youtube']

function readEnv(key, env) {
  const raw = env?.[key]
    ?? (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined)
    ?? process.env[key]
  return typeof raw === 'string' ? raw.trim() : ''
}

function getProviderConfig(provider, env) {
  if (provider === 'instagram') {
    return {
      clientId: readEnv('META_APP_ID', env) || readEnv('INSTAGRAM_APP_ID', env),
      clientSecret: readEnv('META_APP_SECRET', env) || readEnv('INSTAGRAM_APP_SECRET', env),
      configId: readEnv('META_LOGIN_CONFIG_ID', env),
      defaultIgUserId: readEnv('META_IG_USER_ID', env)
    }
  }
  if (provider === 'tiktok') {
    const useSandbox = readEnv('TIKTOK_USE_SANDBOX', env) !== '0'
    const sbKey = readEnv('TIKTOK_CLIENT_KEY_SB', env)
    const sbSecret = readEnv('TIKTOK_CLIENT_SECRET_SB', env)
    if (useSandbox && sbKey && sbSecret) {
      return {
        clientId: sbKey,
        clientSecret: sbSecret,
        sandbox: true
      }
    }
    return {
      clientId: readEnv('TIKTOK_CLIENT_KEY', env),
      clientSecret: readEnv('TIKTOK_CLIENT_SECRET', env),
      sandbox: false
    }
  }
  if (provider === 'youtube') {
    return {
      clientId: readEnv('YOUTUBE_CLIENT_ID', env),
      clientSecret: readEnv('YOUTUBE_CLIENT_SECRET', env)
    }
  }
  return { clientId: '', clientSecret: '' }
}

function resolveRedirectUri(requestUrl, env) {
  const customBase = readEnv('OAUTH_REDIRECT_BASE', env)
  const origin = customBase ? customBase.replace(/\/+$/, '') : new URL(requestUrl).origin
  return `${origin}/.netlify/functions/pinset-social-oauth`
}

function adminRedirect(params) {
  const qs = new URLSearchParams(params).toString()
  return new Response(null, {
    status: 302,
    headers: {
      Location: `/admin/?${qs}#social`,
      'Cache-Control': 'private, no-store'
    }
  })
}

export function buildAuthUrl({ provider, state, redirectUri, env }) {
  if (!OAUTH_PROVIDERS.includes(provider)) {
    throw new Error('Desteklenmeyen OAuth sağlayıcısı.')
  }
  const { clientId, configId } = getProviderConfig(provider, env)
  if (!clientId) {
    throw new Error(`${provider} için OAuth istemci kimliği (env) tanımlı değil.`)
  }
  if (provider === 'instagram') {
    if (configId) {
      const url = new URL('https://www.facebook.com/dialog/oauth')
      url.searchParams.set('client_id', clientId)
      url.searchParams.set('config_id', configId)
      url.searchParams.set('override_default_response_type', 'true')
      url.searchParams.set('redirect_uri', redirectUri)
      url.searchParams.set('response_type', 'code')
      url.searchParams.set('state', state)
      return url.toString()
    }
    const url = new URL('https://www.instagram.com/oauth/authorize')
    url.searchParams.set('client_id', clientId)
    url.searchParams.set('redirect_uri', redirectUri)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', 'instagram_business_basic,instagram_business_content_publish,instagram_manage_insights')
    url.searchParams.set('state', state)
    return url.toString()
  }
  if (provider === 'tiktok') {
    const url = new URL('https://www.tiktok.com/v2/auth/authorize/')
    url.searchParams.set('client_key', clientId)
    url.searchParams.set('scope', readEnv('TIKTOK_OAUTH_SCOPES', env) || 'user.info.basic,video.upload')
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('redirect_uri', redirectUri)
    url.searchParams.set('state', state)
    return url.toString()
  }
  const ytScopes = [
    'https://www.googleapis.com/auth/youtube',
    'https://www.googleapis.com/auth/youtube.upload',
    'https://www.googleapis.com/auth/youtube.force-ssl'
  ]
  if (readEnv('GOOGLE_ADS_ENABLE_SCOPE', env) === '1') {
    ytScopes.push('https://www.googleapis.com/auth/adwords')
  }
  if (readEnv('GOOGLE_ANALYTICS_ENABLE_SCOPE', env) === '1') {
    ytScopes.push('https://www.googleapis.com/auth/analytics.readonly')
    ytScopes.push('https://www.googleapis.com/auth/webmasters.readonly')
  }
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', ytScopes.join(' '))
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent')
  url.searchParams.set('state', state)
  return url.toString()
}

async function exchangeProviderCode({ provider, code, redirectUri, env, fetchImpl }) {
  const { clientId, clientSecret, configId, defaultIgUserId } = getProviderConfig(provider, env)
  if (!clientId || !clientSecret) {
    throw new Error(`${provider} OAuth anahtarları (env) eksik.`)
  }

  if (provider === 'instagram') {
    if (configId) {
      const tokenUrl = new URL('https://graph.facebook.com/v23.0/oauth/access_token')
      tokenUrl.searchParams.set('client_id', clientId)
      tokenUrl.searchParams.set('client_secret', clientSecret)
      tokenUrl.searchParams.set('redirect_uri', redirectUri)
      tokenUrl.searchParams.set('code', code)
      const tokRes = await fetchImpl(tokenUrl.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(15000)
      })
      const tokJson = await tokRes.json().catch(() => ({}))
      if (!tokRes.ok || !tokJson?.access_token) {
        throw new Error(tokJson?.error?.message || `Meta Unified Login jeton değişimi başarısız (HTTP ${tokRes.status}).`)
      }
      const accessToken = String(tokJson.access_token)
      const expiresIn = Number.isFinite(Number(tokJson.expires_in)) ? Number(tokJson.expires_in) : 5184000
      let accountId = defaultIgUserId || ''
      let accountName = ''
      try {
        const acctUrl = `https://graph.facebook.com/v23.0/me/accounts?fields=instagram_business_account{id,username}&access_token=${encodeURIComponent(accessToken)}`
        const acctRes = await fetchImpl(acctUrl, { method: 'GET', signal: AbortSignal.timeout(8000) })
        const acctJson = await acctRes.json().catch(() => ({}))
        const pageWithIg = Array.isArray(acctJson?.data)
          ? acctJson.data.find(p => p?.instagram_business_account?.id)
          : null
        if (acctRes.ok && pageWithIg?.instagram_business_account) {
          accountId = String(pageWithIg.instagram_business_account.id)
          if (pageWithIg.instagram_business_account.username) {
            accountName = `@${String(pageWithIg.instagram_business_account.username).replace(/^@/, '')}`
          }
        }
      } catch {}
      return {
        tokens: {
          access_token: accessToken,
          refresh_token: '',
          token_type: 'bearer',
          api_base: 'https://graph.facebook.com/v23.0'
        },
        accountId,
        accountName,
        expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
        scopes: 'instagram_basic,instagram_content_publish'
      }
    }

    const form = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code
    })
    const shortRes = await fetchImpl('https://api.instagram.com/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(15000)
    })
    const shortJson = await shortRes.json().catch(() => ({}))
    if (!shortRes.ok || !shortJson?.access_token) {
      throw new Error(shortJson?.error_message || `Instagram jeton değişimi başarısız (HTTP ${shortRes.status}).`)
    }

    let accessToken = String(shortJson.access_token)
    let expiresIn = 3600
    let accountId = String(shortJson.user_id || '')
    let accountName = ''

    const longUrl = new URL('https://graph.instagram.com/access_token')
    longUrl.searchParams.set('grant_type', 'ig_exchange_token')
    longUrl.searchParams.set('client_secret', clientSecret)
    longUrl.searchParams.set('access_token', accessToken)
    const longRes = await fetchImpl(longUrl.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(10000)
    })
    const longJson = await longRes.json().catch(() => ({}))
    if (longRes.ok && longJson?.access_token) {
      accessToken = String(longJson.access_token)
      if (Number.isFinite(Number(longJson.expires_in))) expiresIn = Number(longJson.expires_in)
    }

    try {
      const meUrl = `https://graph.instagram.com/v23.0/me?fields=user_id,username&access_token=${encodeURIComponent(accessToken)}`
      const meRes = await fetchImpl(meUrl, { method: 'GET', signal: AbortSignal.timeout(8000) })
      const meJson = await meRes.json().catch(() => ({}))
      if (meRes.ok) {
        if (meJson.user_id) accountId = String(meJson.user_id)
        if (meJson.username) accountName = `@${String(meJson.username).replace(/^@/, '')}`
      }
    } catch {}

    return {
      tokens: { access_token: accessToken, refresh_token: '', token_type: 'bearer' },
      accountId,
      accountName,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      scopes: 'instagram_business_basic,instagram_business_content_publish,instagram_manage_insights'
    }
  }

  if (provider === 'tiktok') {
    const form = new URLSearchParams({
      client_key: clientId,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri
    })
    const tokRes = await fetchImpl('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(15000)
    })
    const tokJson = await tokRes.json().catch(() => ({}))
    if (!tokRes.ok || !tokJson?.access_token) {
      throw new Error(tokJson?.error_description || tokJson?.error || `TikTok jeton değişimi başarısız (HTTP ${tokRes.status}).`)
    }
    const accessToken = String(tokJson.access_token)
    const accountId = String(tokJson.open_id || '')
    let accountName = ''
    try {
      const infoRes = await fetchImpl('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(8000)
      })
      const infoJson = await infoRes.json().catch(() => ({}))
      if (infoRes.ok && infoJson?.data?.user?.display_name) {
        accountName = String(infoJson.data.user.display_name).slice(0, 120)
      }
    } catch {}
    const expiresIn = Number(tokJson.expires_in) || 86400
    return {
      tokens: {
        access_token: accessToken,
        refresh_token: String(tokJson.refresh_token || ''),
        token_type: String(tokJson.token_type || 'bearer')
      },
      accountId,
      accountName,
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
      scopes: String(tokJson.scope || 'user.info.basic,video.upload,video.publish')
    }
  }

  const form = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code'
  })
  const tokRes = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    signal: AbortSignal.timeout(15000)
  })
  const tokJson = await tokRes.json().catch(() => ({}))
  if (!tokRes.ok || !tokJson?.access_token) {
    throw new Error(tokJson?.error_description || tokJson?.error || `YouTube jeton değişimi başarısız (HTTP ${tokRes.status}).`)
  }
  const accessToken = String(tokJson.access_token)
  let accountId = ''
  let accountName = ''
  try {
    const chRes = await fetchImpl('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000)
    })
    const chJson = await chRes.json().catch(() => ({}))
    const item = chJson?.items?.[0]
    if (chRes.ok && item) {
      accountId = String(item.id || '')
      accountName = String(item.snippet?.title || '').slice(0, 120)
    }
  } catch {}
  const expiresIn = Number(tokJson.expires_in) || 3600
  const defaultYtScopes = [
    'https://www.googleapis.com/auth/youtube',
    'https://www.googleapis.com/auth/youtube.upload',
    'https://www.googleapis.com/auth/youtube.force-ssl',
    ...(readEnv('GOOGLE_ADS_ENABLE_SCOPE', env) === '1' ? ['https://www.googleapis.com/auth/adwords'] : []),
    ...(readEnv('GOOGLE_ANALYTICS_ENABLE_SCOPE', env) === '1'
      ? [
          'https://www.googleapis.com/auth/analytics.readonly',
          'https://www.googleapis.com/auth/webmasters.readonly'
        ]
      : [])
  ].join(' ')
  return {
    tokens: {
      access_token: accessToken,
      refresh_token: String(tokJson.refresh_token || ''),
      token_type: String(tokJson.token_type || 'Bearer')
    },
    accountId,
    accountName,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    scopes: String(tokJson.scope || defaultYtScopes)
  }
}

export async function handleOAuthCallback({ url, sql, env, fetchImpl = fetch }) {
  const parsedUrl = new URL(url)
  const providerError = parsedUrl.searchParams.get('error')
  if (providerError) {
    const desc = parsedUrl.searchParams.get('error_description') || providerError
    return adminRedirect({ social_error: desc.slice(0, 180) })
  }

  const secret = readEnv('SOCIAL_TOKEN_SECRET', env)
  if (!secret) {
    return adminRedirect({ social_error: 'SOCIAL_TOKEN_SECRET tanımlı değil.' })
  }

  const stateRaw = parsedUrl.searchParams.get('state') || ''
  const code = parsedUrl.searchParams.get('code') || ''
  if (!stateRaw || !code) {
    return adminRedirect({ social_error: 'Eksik OAuth yetkilendirme kodu veya state.' })
  }

  let statePayload
  try {
    statePayload = verifyOAuthState(stateRaw, secret, 600)
  } catch (err) {
    return adminRedirect({ social_error: err.message })
  }

  const queryProvider = (parsedUrl.searchParams.get('provider') || '').trim().toLowerCase()
  const provider = String(statePayload.provider || queryProvider || '').trim().toLowerCase()
  if (!OAUTH_PROVIDERS.includes(provider)) {
    return adminRedirect({ social_error: 'Geçersiz OAuth sağlayıcısı.' })
  }
  if (queryProvider && statePayload.provider && queryProvider !== statePayload.provider) {
    return adminRedirect({ social_error: 'OAuth sağlayıcı uyuşmazlığı.' })
  }

  try {
    const redirectUri = resolveRedirectUri(url, env)
    const exchanged = await exchangeProviderCode({
      provider,
      code,
      redirectUri,
      env,
      fetchImpl
    })
    const encrypted = encryptJson(exchanged.tokens, secret)
    await sql`
      INSERT INTO pinset_social_connections (
        provider, mode, base_url, account_id, account_name,
        integrations, encrypted_tokens, token_expires_at, scopes, updated_at
      ) VALUES (
        ${provider}, 'oauth', '', ${exchanged.accountId.slice(0, 128)}, ${exchanged.accountName.slice(0, 120)},
        '[]'::jsonb, ${encrypted}, ${exchanged.expiresAt}, ${exchanged.scopes.slice(0, 500)}, now()
      )
      ON CONFLICT (provider) DO UPDATE SET
        mode = 'oauth',
        account_id = excluded.account_id,
        account_name = excluded.account_name,
        encrypted_tokens = excluded.encrypted_tokens,
        token_expires_at = excluded.token_expires_at,
        scopes = excluded.scopes,
        updated_at = now()
    `
    return adminRedirect({ social_connected: provider })
  } catch (err) {
    return adminRedirect({ social_error: String(err?.message || 'OAuth bağlantısı başarısız.').slice(0, 180) })
  }
}

async function startOAuthHandler(sql, user, _method, body, _probe, request) {
  const auth = await authorizeEditor(sql, user)
  if (!auth || !auth.owner) {
    return response(403, { error: 'Hesap bağlama yetkisi yalnızca pano sahibindedir.' })
  }
  if (body?.action !== 'start_oauth') {
    return response(400, { error: 'Geçersiz işlem.' })
  }
  const provider = String(body.provider || '').trim().toLowerCase()
  if (!OAUTH_PROVIDERS.includes(provider)) {
    return response(400, { error: 'Geçersiz sağlayıcı (instagram, tiktok, youtube).' })
  }
  const secret = readEnv('SOCIAL_TOKEN_SECRET')
  if (!secret) {
    return response(503, { error: 'SOCIAL_TOKEN_SECRET ortam değişkeni tanımlı değil.' })
  }
  try {
    const state = signOAuthState({ provider, sub: user.sub }, secret)
    const redirectUri = resolveRedirectUri(request.url)
    const auth_url = buildAuthUrl({ provider, state, redirectUri })
    return response(200, { auth_url })
  } catch (err) {
    return response(503, { error: err.message })
  }
}

const protectedPost = protect(['POST'], startOAuthHandler, { limit: 16384 })

export default async function handler(request) {
  if (request.method === 'GET') {
    try {
      const db = getDatabase()
      return await handleOAuthCallback({ url: request.url, sql: db.sql })
    } catch {
      return adminRedirect({ social_error: 'OAuth bağlantısı işlenemedi.' })
    }
  }
  if (request.method === 'POST') {
    return protectedPost(request)
  }
  return response(405)
}
