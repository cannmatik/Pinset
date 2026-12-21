import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, createHmac } from 'node:crypto'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const VIDEO_RENDERS_DIR = 'C:\\Users\\Matik\\Documents\\GitHub\\pinset-video-factory\\renders'

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const REGION = 'auto'
const SERVICE = 's3'
const CACHE_CONTROL = 'public, max-age=31536000, immutable'

const args = process.argv.slice(2)
const force = args.includes('--force')
const dryRun = args.includes('--dry-run')
const onlyBranding = args.includes('--only-branding')
const onlyBanner = args.includes('--only-youtube-banner')
const bannerKey = 'social/branding/02-youtube-banner-2048x1152-v4.png'

const ASSETS = [
  {
    file: path.join(ROOT_DIR, 'brand', '02-sosyal-medya-logo', 'pinset-sosyal-profil-1024.png'),
    key: 'social/branding/01-profil-logo-1024x1024.png',
    contentType: 'image/png',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(ROOT_DIR, 'brand', '02-sosyal-medya-logo', 'pinset-youtube-banner-2048x1152.png'),
    key: bannerKey,
    contentType: 'image/png',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(ROOT_DIR, 'brand', '02-sosyal-medya-logo', 'pinset-youtube-filigran-150x150.png'),
    key: 'social/branding/03-youtube-watermark-150x150.png',
    contentType: 'image/png',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'tanitimlar', 'AD01-oyun-ici-tanitim-9x16.mp4'),
    key: 'social/ad01-oyun-ici-tanitim.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'arsiv', 'eski-pilot-v1', 'NS01-bolum1-iki-raf-9x16.mp4'),
    key: 'social/ns01-bolum1-iki-raf.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'arsiv', 'eski-pilot-v1', 'NS02-bolum2-yari-fiyat-9x16.mp4'),
    key: 'social/ns02-bolum2-yari-fiyat.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'tekil-kisalar', 'ns03-viral-uyarlama.mp4'),
    key: 'social/ns03-viral-uyarlama.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'tekil-kisalar', 'ns05-viral-efsane.mp4'),
    key: 'social/ns05-viral-efsane.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'tekil-kisalar', 'ns06-viral-pov-besiktas.mp4'),
    key: 'social/ns06-viral-pov-besiktas.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'reklamlar', 'rek02-rifki-gizli-gorev.mp4'),
    key: 'social/rek02-rifki-gizli-gorev.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'diziler', 'besiktas-mantar-savaslari', 'sezon-01', 's01e00-intro-story.mp4'),
    key: 'social/md-s01-intro-story.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'diziler', 'besiktas-mantar-savaslari', 'sezon-01', 's01e01-tesis-acildi.mp4'),
    key: 'social/md-s01-b1-tesis-acildi.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'diziler', 'besiktas-mantar-savaslari', 'sezon-01', 's01e02-yari-fiyatina-sabotaj.mp4'),
    key: 'social/md-s01-b2-yari-fiyatina-sabotaj.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'diziler', 'besiktas-mantar-savaslari', 'sezon-01', 's01e03-sef-masasi.mp4'),
    key: 'social/md-s01-b3-sef-masasi.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'diziler', 'besiktas-mantar-savaslari', 'sezon-01', 's01e04-kamyondan-sizan.mp4'),
    key: 'social/md-s01-b4-kamyondan-sizan.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'diziler', 'besiktas-mantar-savaslari', 'sezon-01', 's01e05-tekel-kiriliyor.mp4'),
    key: 'social/md-s01-b5-tekel-kiriliyor.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
  {
    file: path.join(VIDEO_RENDERS_DIR, 'diziler', 'besiktas-mantar-savaslari', 'sezon-01', 's01e06-imparatorluk-coker.mp4'),
    key: 'social/md-s01-b6-imparatorluk-coker.mp4',
    contentType: 'video/mp4',
    cacheControl: CACHE_CONTROL,
  },
]

function loadDotEnvIfNeeded(requiredKeys) {
  const missing = requiredKeys.some(k => !String(process.env[k] || '').trim())
  if (!missing) return
  const envPath = path.join(ROOT_DIR, '.env')
  if (!fs.existsSync(envPath)) return
  const raw = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).replace(/^export\s+/, '').trim()
    if (!key.startsWith('R2_')) continue
    if (String(process.env[key] || '').trim()) continue
    let val = trimmed.slice(eqIdx + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    process.env[key] = val
  }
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

async function main() {
  loadDotEnvIfNeeded(['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'])
  const bucket = String(process.env.R2_BUCKET || 'pinset-game-assets').trim()

  const selectedAssets = onlyBanner
    ? ASSETS.filter(a => a.key === bannerKey)
    : onlyBranding
      ? ASSETS.filter(a => a.key.startsWith('social/branding/'))
      : ASSETS

  for (const entry of selectedAssets) {
    if (!fs.existsSync(entry.file)) {
      throw new Error(`Kaynak dosya bulunamadı: ${entry.file}`)
    }
  }

  let totalBytes = 0
  if (dryRun) {
    for (const entry of selectedAssets) {
      const size = fs.statSync(entry.file).size
      totalBytes += size
      console.log(`DRY ${entry.key} (${size} B, ${entry.contentType})`)
    }
    console.log(`DRY RUN OK: bucket=${bucket} files=${selectedAssets.length} totalMB=${(totalBytes / 1048576).toFixed(2)}`)
    return
  }

  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim()
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || '').trim()
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || '').trim()
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error('Eksik R2 ortam değişkeni: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID ve R2_SECRET_ACCESS_KEY gerekli.')
  }

  const host = `${accountId}.r2.cloudflarestorage.com`
  let uploaded = 0
  let skipped = 0

  for (const entry of selectedAssets) {
    const key = entry.key.replace(/^\/+/, '')
    const canonicalUri = `/${encodeRfc3986(bucket)}/${encodeKeyPath(key)}`
    const url = `https://${host}${canonicalUri}`
    const localSize = fs.statSync(entry.file).size

    if (!force) {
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
        const remoteLenRaw = headRes.headers.get('content-length')
        const remoteLen = remoteLenRaw !== null ? Number(remoteLenRaw) : NaN
        if (remoteLen === localSize) {
          skipped += 1
          console.log(`SKIP ${key} (${localSize} B match)`)
          continue
        }
        console.log(`UPDATE ${key} (remote=${Number.isFinite(remoteLen) ? remoteLen : 'unknown'} local=${localSize})`)
      } else if (headRes.status !== 404) {
        throw new Error(`HEAD başarısız (${headRes.status}): ${key}`)
      }
    }

    const bytes = fs.readFileSync(entry.file)
    const digest = sha256Hex(bytes)
    const putHeaders = signRequest({
      method: 'PUT',
      host,
      canonicalUri,
      headers: {
        'Cache-Control': entry.cacheControl,
        'Content-Type': entry.contentType,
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
    console.log(`UPLOADED ${key} (${bytes.byteLength} B, ${entry.contentType})`)
  }

  console.log(`R2 SOCIAL UPLOAD OK: bucket=${bucket} uploaded=${uploaded} skipped=${skipped} uploadedMB=${(totalBytes / 1048576).toFixed(2)}`)
}

main().catch(err => {
  console.error('R2 sosyal yükleme hatası:', err.message || err)
  process.exit(1)
})
