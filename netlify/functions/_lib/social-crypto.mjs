import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual
} from 'node:crypto'

const REGION = 'auto'
const SERVICE = 's3'
const DEFAULT_PUBLIC_BASE_URL = 'https://cdn.pinsetmantar.com'
const CIPHERTEXT_PREFIX = 'v1'

export const ALLOWED_MEDIA_MIME_TYPES = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
}

const ALLOWED_EXTENSIONS = new Set(Object.values(ALLOWED_MEDIA_MIME_TYPES))
const SAFE_KEY_RE = /^social\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}\.(mp4|mov|jpg|png|webp)$/

function requireSecret(secret, label = 'secret') {
  if (typeof secret !== 'string' || secret.trim().length < 8) {
    throw new Error(`Eksik veya geçersiz şifreleme anahtarı (${label}).`)
  }
  return secret
}

function deriveKey(secret) {
  return createHash('sha256').update(requireSecret(secret, 'SOCIAL_TOKEN_SECRET'), 'utf8').digest()
}

function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex')
}

function hmac(key, data) {
  return createHmac('sha256', key).update(data).digest()
}

function encodeRfc3986(segment) {
  return encodeURIComponent(segment).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
}

function encodeKeyPath(key) {
  return key.split('/').filter(Boolean).map(encodeRfc3986).join('/')
}

function toAmzDate(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '')
  return { amzDate: iso, dateStamp: iso.slice(0, 8) }
}

export function encryptJson(obj, secret) {
  const key = deriveKey(secret)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const plaintext = Buffer.from(JSON.stringify(obj), 'utf8')
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${CIPHERTEXT_PREFIX}.${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`
}

export function decryptJson(ciphertext, secret) {
  const key = deriveKey(secret)
  if (typeof ciphertext !== 'string' || !ciphertext) {
    throw new Error('Geçersiz şifreli veri.')
  }
  const parts = ciphertext.split('.')
  if (parts.length !== 4 || parts[0] !== CIPHERTEXT_PREFIX) {
    throw new Error('Desteklenmeyen şifreleme biçimi.')
  }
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

export function signOAuthState(payload, secret) {
  const key = requireSecret(secret, 'OAuth state secret')
  const envelope = {
    ...(payload && typeof payload === 'object' ? payload : {}),
    iat: Number.isFinite(payload?.iat) ? payload.iat : Math.floor(Date.now() / 1000)
  }
  const dataB64 = Buffer.from(JSON.stringify(envelope), 'utf8').toString('base64url')
  const sigB64 = createHmac('sha256', key).update(dataB64, 'utf8').digest('base64url')
  return `${dataB64}.${sigB64}`
}

export function verifyOAuthState(state, secret, maxAgeSec = 600) {
  const key = requireSecret(secret, 'OAuth state secret')
  if (typeof state !== 'string' || !state) {
    throw new Error('Eksik OAuth state parametresi.')
  }
  const parts = state.split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error('Geçersiz OAuth state biçimi.')
  }
  const [dataB64, sigB64] = parts
  const expected = createHmac('sha256', key).update(dataB64, 'utf8').digest()
  let provided
  try {
    provided = Buffer.from(sigB64, 'base64url')
  } catch {
    throw new Error('Geçersiz OAuth state imzası.')
  }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    throw new Error('OAuth state imzası doğrulanamadı.')
  }
  let payload
  try {
    payload = JSON.parse(Buffer.from(dataB64, 'base64url').toString('utf8'))
  } catch {
    throw new Error('OAuth state verisi okunamadı.')
  }
  const nowSec = Math.floor(Date.now() / 1000)
  if (!Number.isFinite(payload?.iat)) {
    throw new Error('OAuth state zaman damgası eksik.')
  }
  if (nowSec - payload.iat > maxAgeSec || payload.iat > nowSec + 30) {
    throw new Error('OAuth state süresi doldu.')
  }
  return payload
}

export function buildSocialMediaKey(contentType) {
  const mime = String(contentType || '').trim().toLowerCase()
  const ext = ALLOWED_MEDIA_MIME_TYPES[mime]
  if (!ext) {
    throw new Error(`Desteklenmeyen medya türü: ${mime || '(boş)'}`)
  }
  return `social/${randomUUID()}.${ext}`
}

function sanitizeProvidedKey(rawKey, contentType) {
  const ext = ALLOWED_MEDIA_MIME_TYPES[String(contentType || '').trim().toLowerCase()]
  if (!ext) {
    throw new Error(`Desteklenmeyen medya türü: ${contentType || '(boş)'}`)
  }
  if (rawKey === undefined || rawKey === null || rawKey === '') {
    return `social/${randomUUID()}.${ext}`
  }
  const cleaned = String(rawKey).trim().replace(/^\/+/, '')
  if (cleaned.includes('..') || !SAFE_KEY_RE.test(cleaned)) {
    throw new Error('Geçersiz medya dosya anahtarı (social/<ad>.<uzantı> bekleniyor).')
  }
  const keyExt = cleaned.split('.').pop()?.toLowerCase()
  if (!ALLOWED_EXTENSIONS.has(keyExt)) {
    throw new Error('Desteklenmeyen dosya uzantısı.')
  }
  return cleaned
}

export function presignR2Put({
  accountId,
  accessKeyId,
  secretAccessKey,
  bucket,
  key,
  contentType,
  expiresSec = 300,
  publicBaseUrl = DEFAULT_PUBLIC_BASE_URL,
  now = new Date()
}) {
  const acct = String(accountId || '').trim()
  const ak = String(accessKeyId || '').trim()
  const sk = String(secretAccessKey || '').trim()
  const bkt = String(bucket || '').trim()
  if (!acct || !ak || !sk || !bkt) {
    throw new Error('R2 imzalama için accountId, accessKeyId, secretAccessKey ve bucket gereklidir.')
  }
  const mime = String(contentType || '').trim().toLowerCase()
  if (!ALLOWED_MEDIA_MIME_TYPES[mime]) {
    throw new Error(`Desteklenmeyen MIME türü: ${mime || '(boş)'}`)
  }
  const finalKey = sanitizeProvidedKey(key, mime)
  const expires = Math.max(60, Math.min(3600, Math.floor(Number(expiresSec) || 300)))
  const { amzDate, dateStamp } = toAmzDate(now instanceof Date ? now : new Date(now))
  const host = `${acct}.r2.cloudflarestorage.com`
  const canonicalUri = `/${encodeRfc3986(bkt)}/${encodeKeyPath(finalKey)}`
  const credentialScope = `${dateStamp}/${REGION}/${SERVICE}/aws4_request`

  const queryParams = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${ak}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', 'host']
  ]
  queryParams.sort((a, b) => a[0].localeCompare(b[0]))
  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&')

  const canonicalHeaders = `host:${host}\n`
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD'
  ].join('\n')

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join('\n')

  const kDate = hmac('AWS4' + sk, dateStamp)
  const kRegion = hmac(kDate, REGION)
  const kService = hmac(kRegion, SERVICE)
  const kSigning = hmac(kService, 'aws4_request')
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  const upload_url = `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`
  const base = String(publicBaseUrl || DEFAULT_PUBLIC_BASE_URL).trim().replace(/\/+$/, '')
  const public_url = `${base}/${encodeKeyPath(finalKey)}`

  return { upload_url, public_url, key: finalKey, expires_in: expires }
}
