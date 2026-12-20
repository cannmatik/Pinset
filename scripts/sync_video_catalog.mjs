import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const FACTORY_DIR = process.env.PINSET_VIDEO_FACTORY_DIR
  ? path.resolve(process.env.PINSET_VIDEO_FACTORY_DIR)
  : path.resolve(ROOT_DIR, '..', 'pinset-video-factory')
const RENDERS_DIR = path.join(FACTORY_DIR, 'renders')
const REPORTS_DIR = path.join(FACTORY_DIR, 'reports')
const UPLOAD_SCRIPT_PATH = path.join(__dirname, 'upload_social_r2.mjs')
const OUTPUT_PATH = path.join(ROOT_DIR, 'data', 'video_catalog.json')
const CDN_BASE = 'https://cdn.pinsetmantar.com'

const CATEGORY_ORDER = {
  diziler: 1,
  'tekil-kisalar': 2,
  tanitimlar: 3,
  reklamlar: 4,
  arsiv: 5
}

const KNOWN_TITLES = {
  'md-s01-intro-story': 'Sezon 1 Tanıtım — Beşiktaş Mantar Savaşları',
  'md-s01-b1-tesis-acildi': 'Bölüm 1 — Tesis Açıldı',
  'md-s01-b2-yari-fiyatina-sabotaj': 'Bölüm 2 — Yarı Fiyatına Sabotaj',
  'md-s01-b3-sef-masasi': 'Bölüm 3 — Şef Masası',
  'md-s01-b4-kamyondan-sizan': 'Bölüm 4 — Kamyondan Sızan',
  'md-s01-b5-tekel-kiriliyor': 'Bölüm 5 — Tekel Kırılıyor',
  'md-s01-b6-imparatorluk-coker': 'Bölüm 6 — İmparatorluk Çöker (Sezon Finali)',
  'ns03-viral-uyarlama': 'Sarı Damlalar: Çöpe mi Atıyoruz? (Viral Uyarlama)',
  'ns05-viral-efsane': 'Mantar Tezgâhında Efsane Kapışma',
  'ns06-viral-pov-besiktas': 'POV: Beşiktaş\'ta İlk Rafını Kuruyorsun',
  'ad01-oyun-ici-tanitim': 'Oyun İçi Tanıtım (Balkondan Tesise)',
  'ad02-besiktas-tanitim': 'Beşiktaş Tanıtım Videosu',
  'rek01-iki-raf-reklam': 'İki Raf Reklam Filmi (Pilot)',
  'rek02-rifki-gizli-gorev': 'Rıfkı\'nın Gizli Görevi (Reklam)',
  'ns01-bolum1-iki-raf': 'Pilot Bölüm 1 — İki Raf (Arşiv v1)',
  'ns02-bolum2-yari-fiyat': 'Pilot Bölüm 2 — Yarı Fiyat (Arşiv v1)',
  'ns03-bolum3-gece-kuf-sabotaji': 'Pilot Bölüm 3 — Gece Küf Sabotajı (Arşiv v1)',
  'ns04-bolum4-rifkinin-imparatorlugu': 'Pilot Bölüm 4 — Rıfkı\'nın İmparatorluğu (Arşiv v1)'
}

function walkFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, predicate, out)
    } else if (entry.isFile() && predicate(full, entry.name)) {
      out.push(full)
    }
  }
  return out
}

function normRel(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').replace(/^renders\//i, '').toLowerCase()
}

function parseR2KeyMap(uploadScriptPath) {
  const byRelPath = new Map()
  if (!fs.existsSync(uploadScriptPath)) return byRelPath
  const src = fs.readFileSync(uploadScriptPath, 'utf8')
  const assetRegex = /file:\s*path\.join\(\s*VIDEO_RENDERS_DIR\s*,([\s\S]*?)\)\s*,\s*key:\s*['"]([^'"]+)['"]/g
  let m
  while ((m = assetRegex.exec(src)) !== null) {
    const rawArgs = m[1]
    const key = m[2].trim().replace(/^\/+/, '')
    const parts = [...rawArgs.matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1])
    if (parts.length && key) {
      const rel = normRel(parts.join('/'))
      byRelPath.set(rel, key)
    }
  }
  return byRelPath
}

function parseReports(reportsDir) {
  const viralityByMp4 = new Map()
  const validateByMp4 = new Map()
  const files = walkFiles(reportsDir, (_full, name) =>
    name.endsWith('.virality.json') || name.endsWith('.validate.json')
  )
  for (const full of files) {
    try {
      const data = JSON.parse(fs.readFileSync(full, 'utf8'))
      const key = normRel(data?.mp4)
      if (!key) continue
      if (full.endsWith('.virality.json')) {
        viralityByMp4.set(key, data)
      } else if (full.endsWith('.validate.json')) {
        validateByMp4.set(key, data)
      }
    } catch {
      // Ignore unreadable individual report files
    }
  }
  return { viralityByMp4, validateByMp4 }
}

function humanizeSlug(slug) {
  return String(slug || '')
    .replace(/\.(mp4)$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim()
}

function classifyRelPath(relPath) {
  const parts = relPath.split('/')
  const category = parts[0] || 'diger'
  if (category === 'diziler') {
    const seriesSlug = parts[1] || 'dizi'
    const seasonRaw = parts[2] || ''
    const seasonMatch = /sezon-(\d+)/i.exec(seasonRaw)
    const season = seasonMatch ? Number(seasonMatch[1]) : 1
    const fileName = parts[parts.length - 1] || ''
    const epMatch = /(s\d+e\d+)/i.exec(fileName)
    const episodeCode = epMatch ? epMatch[1].toUpperCase() : null
    const seriesLabel = seriesSlug === 'besiktas-mantar-savaslari'
      ? `Beşiktaş Mantar Savaşları · Sezon ${season}`
      : `${humanizeSlug(seriesSlug)} · Sezon ${season}`
    return { category, series_slug: seriesSlug, series_label: seriesLabel, season, episode_code: episodeCode }
  }
  if (category === 'tekil-kisalar') {
    return { category, series_slug: 'tekil-kisalar', series_label: 'Tekil Kısalar', season: null, episode_code: null }
  }
  if (category === 'reklamlar') {
    return { category, series_slug: 'reklamlar', series_label: 'Reklamlar', season: null, episode_code: null }
  }
  if (category === 'tanitimlar') {
    return { category, series_slug: 'tanitimlar', series_label: 'Tanıtımlar', season: null, episode_code: null }
  }
  if (category === 'arsiv') {
    return { category, series_slug: 'arsiv-pilot-v1', series_label: 'Arşiv (Pilot v1)', season: 0, episode_code: null }
  }
  return { category, series_slug: category, series_label: humanizeSlug(category), season: null, episode_code: null }
}

function deriveId(fileName, r2Key, virality, validate) {
  if (r2Key) {
    return path.basename(r2Key, path.extname(r2Key)).toLowerCase()
  }
  if (typeof validate?.id === 'string' && validate.id.trim()) {
    return validate.id.trim().toLowerCase()
  }
  if (typeof virality?.id === 'string' && virality.id.trim()) {
    return virality.id.trim().toLowerCase()
  }
  return path.basename(fileName, path.extname(fileName)).toLowerCase().replace(/-9x16$/i, '')
}

function main() {
  if (!fs.existsSync(RENDERS_DIR)) {
    throw new Error(`Video render dizini bulunamadı: ${RENDERS_DIR}`)
  }

  const r2KeyMap = parseR2KeyMap(UPLOAD_SCRIPT_PATH)
  const { viralityByMp4, validateByMp4 } = parseReports(REPORTS_DIR)
  const mp4Files = walkFiles(RENDERS_DIR, (_full, name) => name.toLowerCase().endsWith('.mp4'))

  const items = mp4Files.map(fullPath => {
    const relPath = path.relative(RENDERS_DIR, fullPath).replace(/\\/g, '/')
    const normKey = normRel(relPath)
    const fileName = path.basename(fullPath)
    const stat = fs.statSync(fullPath)
    const virality = viralityByMp4.get(normKey) || null
    const validate = validateByMp4.get(normKey) || null
    const r2Key = r2KeyMap.get(normKey) || null
    const cdnUrl = r2Key ? `${CDN_BASE}/${r2Key}` : null
    const meta = classifyRelPath(relPath)
    const id = deriveId(fileName, r2Key, virality, validate)

    const rawDuration = validate?.probe?.durationSec ?? virality?.metrics?.durationSec ?? null
    const durationSec = Number.isFinite(Number(rawDuration))
      ? Math.round(Number(rawDuration) * 10) / 10
      : null
    const rawScore = virality?.total ?? null
    const viralityScore = Number.isFinite(Number(rawScore)) ? Number(rawScore) : null
    const qaStatus = typeof validate?.verdict === 'string' && validate.verdict.trim()
      ? validate.verdict.trim().toUpperCase()
      : 'UNVALIDATED'

    return {
      id,
      file_name: fileName,
      rel_path: relPath,
      category: meta.category,
      series_slug: meta.series_slug,
      series_label: meta.series_label,
      season: meta.season,
      episode_code: meta.episode_code,
      title: KNOWN_TITLES[id] || humanizeSlug(id),
      size_bytes: stat.size,
      duration_sec: durationSec,
      virality_score: viralityScore,
      qa_status: qaStatus,
      r2_key: r2Key,
      cdn_url: cdnUrl
    }
  })

  items.sort((a, b) => {
    const ca = CATEGORY_ORDER[a.category] || 99
    const cb = CATEGORY_ORDER[b.category] || 99
    if (ca !== cb) return ca - cb
    if (a.episode_code && b.episode_code) return a.episode_code.localeCompare(b.episode_code)
    return a.rel_path.localeCompare(b.rel_path)
  })

  const byCategory = {}
  const bySeries = {}
  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1
    bySeries[item.series_slug] = (bySeries[item.series_slug] || 0) + 1
  }

  const catalog = {
    generated_at: new Date().toISOString(),
    summary: {
      total_videos: items.length,
      by_category: byCategory,
      by_series: bySeries
    },
    items
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true })
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8')
  const withR2 = items.filter(i => Boolean(i.r2_key)).length
  const withScore = items.filter(i => i.virality_score !== null).length
  const withQa = items.filter(i => i.qa_status === 'PASS').length
  console.log(`VIDEO_CATALOG_OK total=${items.length} r2_mapped=${withR2} virality=${withScore} qa_pass=${withQa} out=${path.relative(ROOT_DIR, OUTPUT_PATH)}`)
}

main()
