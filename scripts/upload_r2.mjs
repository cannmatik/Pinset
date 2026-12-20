import fs from 'node:fs'
import path from 'node:path'
import { createHash, createHmac } from 'node:crypto'

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const REGION = 'auto'
const SERVICE = 's3'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const manifestArg = args.find(a => !a.startsWith('-')) || 'builds/web/r2-upload-manifest.json'
const manifestPath = path.resolve(manifestArg)
const manifestDir = path.dirname(manifestPath)

if (!fs.existsSync(manifestPath)) {
  console.error('Manifest bulunamadı:', manifestPath)
  process.exit(1)
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
  console.error('Manifest geçersiz veya boş files listesi:', manifestPath)
  process.exit(1)
}

const bucket = process.env.R2_BUCKET || manifest.bucket || 'pinset-game-assets'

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

function signRequest({ method, host, canonicalUri, headers, payloadHash, accessKeyId, secretAccessKey }) {
  const { amzDate, dateStamp } = toAmzDate()
  const allHeaders = {
    ...headers,
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  }
  const sortedNames = Object.keys(allHeaders).map(k => k.toLowerCase()).sort()
  const canonicalHeaders = sortedNames
    .map(name => {
      const origKey = Object.keys(allHeaders).find(k => k.toLowerCase() === name)
      return `${name}:${String(allHeaders[origKey]).trim().replace(/\s+/g, ' ')}\n`
    })
    .join('')
  const signedHeaders = sortedNames.join(';')
  const canonicalRequest = [method, canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n')
  const credentialScope = `${dateStamp}/${REGION}/${SERVICE}/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n')
  const kDate = hmac('AWS4' + secretAccessKey, dateStamp)
  const kRegion = hmac(kDate, REGION)
  const kService = hmac(kRegion, SERVICE)
  const kSigning = hmac(kService, 'aws4_request')
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  const requestHeaders = { ...allHeaders, Authorization: authorization }
  delete requestHeaders.host
  return requestHeaders
}

function resolveFile(entry) {
  const rel = String(entry.file || entry.key || '')
  if (!rel || path.isAbsolute(rel) || rel.includes('..')) {
    throw new Error('Güvensiz dosya yolu: ' + rel)
  }
  const full = path.resolve(manifestDir, rel)
  if (!full.startsWith(manifestDir + path.sep)) {
    throw new Error('Manifest klasörü dışındaki dosya reddedildi: ' + rel)
  }
  if (!fs.existsSync(full)) {
    throw new Error('Dosya eksik: ' + full)
  }
  return full
}

function verifyEntry(entry) {
  const full = resolveFile(entry)
  const bytes = fs.readFileSync(full)
  if (typeof entry.size === 'number' && bytes.byteLength !== entry.size) {
    throw new Error(`Boyut uyuşmazlığı (${entry.key}): ${bytes.byteLength} != ${entry.size}`)
  }
  const digest = sha256Hex(bytes)
  if (entry.hash && digest !== entry.hash) {
    throw new Error(`SHA-256 uyuşmazlığı (${entry.key})`)
  }
  return { bytes, digest }
}

async function main() {
  let totalBytes = 0
  if (dryRun) {
    for (const entry of manifest.files) {
      const { bytes } = verifyEntry(entry)
      totalBytes += bytes.byteLength
    }
    console.log(
      `DRY RUN OK: bucket=${bucket} assetBase=${manifest.assetBase || '(same-origin)'} files=${manifest.files.length} totalMB=${(totalBytes / 1000000).toFixed(2)}`
    )
    return
  }

  const accountId = (process.env.R2_ACCOUNT_ID || '').trim()
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim()
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim()
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error('Eksik ortam değişkeni: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID ve R2_SECRET_ACCESS_KEY gerekli.')
  }

  const host = `${accountId}.r2.cloudflarestorage.com`
  let uploaded = 0
  let skipped = 0

  for (const entry of manifest.files) {
    const key = String(entry.key || '').replace(/^\/+/, '')
    if (!key) throw new Error('Boş R2 key')
    const canonicalUri = `/${encodeRfc3986(bucket)}/${encodeKeyPath(key)}`
    const url = `https://${host}${canonicalUri}`

    const headHeaders = signRequest({
      method: 'HEAD',
      host,
      canonicalUri,
      headers: {},
      payloadHash: EMPTY_SHA256,
      accessKeyId,
      secretAccessKey,
    })
    const headRes = await fetch(url, { method: 'HEAD', headers: headHeaders })
    if (headRes.status === 200) {
      skipped += 1
      console.log(`SKIP ${key}`)
      continue
    }
    if (headRes.status !== 404) {
      throw new Error(`HEAD başarısız (${headRes.status}): ${key}`)
    }

    const { bytes, digest } = verifyEntry(entry)
    const contentType = entry.contentType || 'application/octet-stream'
    const cacheControl = entry.cacheControl || 'public, max-age=31536000, immutable'
    const putHeaders = signRequest({
      method: 'PUT',
      host,
      canonicalUri,
      headers: {
        'Cache-Control': cacheControl,
        'Content-Type': contentType,
      },
      payloadHash: digest,
      accessKeyId,
      secretAccessKey,
    })
    const putRes = await fetch(url, { method: 'PUT', headers: putHeaders, body: bytes })
    if (!putRes.ok) {
      throw new Error(`PUT başarısız (${putRes.status}): ${key}`)
    }
    uploaded += 1
    totalBytes += bytes.byteLength
    console.log(`UPLOADED ${key} (${bytes.byteLength} B)`)
  }

  console.log(`R2 UPLOAD OK: bucket=${bucket} uploaded=${uploaded} skipped=${skipped} uploadedMB=${(totalBytes / 1000000).toFixed(2)}`)
}

main().catch(err => {
  console.error('R2 yükleme hatası:', err.message || err)
  process.exit(1)
})
