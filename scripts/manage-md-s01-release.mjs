import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { neon } from '@neondatabase/serverless'
import {
  R2_CATALOG_POSTS,
  extractIgShortcode,
  getPublisherApiEnv,
  loadDecryptedConnections
} from '../netlify/functions/_lib/social.mjs'
import {
  deleteInstagramMediaAttempt,
  deleteYouTubeVideo,
  fetchInstagramMediaList,
  publishYouTubeShorts,
  resolveInstagramApiBase
} from '../netlify/functions/_lib/social-publishers.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')

const args = new Set(process.argv.slice(2))
const DRY_RUN = args.has('--dry-run')
const SKIP_DELETE = args.has('--skip-delete')
const SKIP_UPLOAD = args.has('--skip-upload')
const ONLY_VERIFY = args.has('--only-verify')

// STRICT ALLOWLIST — ONLY ns01 & ns02 may be deleted
const YT_DELETE_TARGETS = [
  { slug: 'ns01-bolum1-iki-raf', videoId: '6PlWL-lBFoM' },
  { slug: 'ns02-bolum2-yari-fiyat', videoId: '8TqlojiWBOM' }
]
const YT_DELETE_ALLOWSET = new Set(YT_DELETE_TARGETS.map(t => t.videoId))

const IG_DELETE_TARGETS = [
  { slug: 'ns01-bolum1-iki-raf', shortcode: 'DhJFBA2Iztp' },
  { slug: 'ns02-bolum2-yari-fiyat', shortcode: 'DhJFn65ovoY' }
]
const IG_DELETE_ALLOWSET = new Set(IG_DELETE_TARGETS.map(t => t.shortcode))

const DB_DELETE_SLUGS = ['ns01-bolum1-iki-raf', 'ns02-bolum2-yari-fiyat']

// Approved Season 1 release schedule (TRT / UTC+3 -> UTC ISO)
const SCHEDULE = [
  {
    slug: 'md-s01-intro-story',
    scheduledAt: '2026-12-20T15:30:00Z',
    trtDate: '2026-12-20',
    trtLabel: '20 Ara 18:30 TRT',
    targetPlatforms: ['instagram_story', 'youtube_shorts']
  },
  {
    slug: 'md-s01-b1-tesis-acildi',
    scheduledAt: '2026-12-20T16:30:00Z',
    trtDate: '2026-12-20',
    trtLabel: '20 Ara 19:30 TRT',
    targetPlatforms: ['instagram_reels', 'youtube_shorts']
  },
  {
    slug: 'md-s01-b2-yari-fiyatina-sabotaj',
    scheduledAt: '2026-12-21T09:30:00Z',
    trtDate: '2026-12-21',
    trtLabel: '21 Ara 12:30 TRT',
    targetPlatforms: ['instagram_reels', 'youtube_shorts']
  },
  {
    slug: 'md-s01-b3-sef-masasi',
    scheduledAt: '2026-12-21T16:30:00Z',
    trtDate: '2026-12-21',
    trtLabel: '21 Ara 19:30 TRT',
    targetPlatforms: ['instagram_reels', 'youtube_shorts']
  },
  {
    slug: 'md-s01-b4-kamyondan-sizan',
    scheduledAt: '2026-12-22T09:30:00Z',
    trtDate: '2026-12-22',
    trtLabel: '22 Ara 12:30 TRT',
    targetPlatforms: ['instagram_reels', 'youtube_shorts']
  },
  {
    slug: 'md-s01-b5-tekel-kiriliyor',
    scheduledAt: '2026-12-22T16:30:00Z',
    trtDate: '2026-12-22',
    trtLabel: '22 Ara 19:30 TRT',
    targetPlatforms: ['instagram_reels', 'youtube_shorts']
  },
  {
    slug: 'md-s01-b6-imparatorluk-coker',
    scheduledAt: '2026-12-23T16:30:00Z',
    trtDate: '2026-12-23',
    trtLabel: '23 Ara 19:30 TRT',
    targetPlatforms: ['instagram_reels', 'youtube_shorts']
  }
]

const ENV_KEYS = [
  'NETLIFY_DB_URL',
  'NETLIFY_DATABASE_URL',
  'SOCIAL_TOKEN_SECRET',
  'YOUTUBE_CLIENT_ID',
  'YOUTUBE_CLIENT_SECRET',
  'YOUTUBE_ACCESS_TOKEN',
  'YOUTUBE_REFRESH_TOKEN',
  'META_LOGIN_CONFIG_ID',
  'META_IG_USER_ID',
  'META_ACCESS_TOKEN'
]

function redact(text) {
  let out = String(text || '')
  out = out.replace(/access_token=[^&\s"']+/gi, 'access_token=[REDACTED]')
  out = out.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
  out = out.replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, 'postgres://[REDACTED]')
  return out
}

function loadDotEnvIntoMemory(allowedKeys) {
  const envPath = path.join(ROOT_DIR, '.env')
  if (!fs.existsSync(envPath)) return
  const allow = new Set(allowedKeys)
  const raw = fs.readFileSync(envPath, 'utf8').replace(/^\uFEFF/, '')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).replace(/^export\s+/, '').trim()
    if (!allow.has(key)) continue
    if (String(process.env[key] || '').trim()) continue
    let val = trimmed.slice(eqIdx + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    process.env[key] = val
  }
}

function readNetlifyEnvKey(key) {
  try {
    const out = process.platform === 'win32'
      ? execFileSync('cmd.exe', ['/d', '/s', '/c', 'npx.cmd', '-y', 'netlify-cli', 'env:get', key], {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 30000
        })
      : execFileSync('npx', ['-y', 'netlify-cli', 'env:get', key], {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 30000
        })
    const lines = String(out || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    const val = lines.length ? lines[lines.length - 1] : ''
    if (!val || /^no value set/i.test(val)) return ''
    return val
  } catch {
    return ''
  }
}

function readNetlifyDatabaseUrl() {
  const statePath = path.join(ROOT_DIR, '.netlify', 'state.json')
  if (!fs.existsSync(statePath)) return ''
  let siteId = ''
  try {
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'))
    siteId = String(state?.siteId || '').trim()
  } catch {
    return ''
  }
  if (!siteId) return ''
  try {
    const payload = JSON.stringify({ site_id: siteId })
    const out = process.platform === 'win32'
      ? execFileSync('cmd.exe', ['/d', '/s', '/c', 'npx.cmd', '-y', 'netlify-cli', 'api', 'getSiteDatabase', '--data', payload], {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 30000
        })
      : execFileSync('npx', ['-y', 'netlify-cli', 'api', 'getSiteDatabase', '--data', payload], {
          cwd: ROOT_DIR,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          timeout: 30000
        })
    const parsed = JSON.parse(out)
    return String(parsed?.connection_string || '').trim()
  } catch {
    return ''
  }
}

function hydrateSecrets() {
  loadDotEnvIntoMemory(ENV_KEYS)
  if (!String(process.env.NETLIFY_DATABASE_URL || '').trim()) {
    const fromDbUrl = String(process.env.NETLIFY_DB_URL || '').trim()
    if (fromDbUrl) {
      process.env.NETLIFY_DATABASE_URL = fromDbUrl
    } else {
      const val = readNetlifyEnvKey('NETLIFY_DATABASE_URL') || readNetlifyEnvKey('NETLIFY_DB_URL') || readNetlifyDatabaseUrl()
      if (val) process.env.NETLIFY_DATABASE_URL = val
    }
  }
  const needNetlifyFallback = ['SOCIAL_TOKEN_SECRET', 'YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'META_LOGIN_CONFIG_ID']
  for (const key of needNetlifyFallback) {
    if (!String(process.env[key] || '').trim()) {
      const val = readNetlifyEnvKey(key)
      if (val) process.env[key] = val
    }
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function isQuotaError(msg) {
  return /quota|quotaExceeded|dailyLimitExceeded|uploadLimitExceeded/i.test(String(msg || ''))
}

function composeYoutubeDescription(post) {
  const overrideDesc = String(post?.platform_overrides?.captions?.youtube_shorts || '').trim()
  if (overrideDesc) return overrideDesc
  const body = String(post?.caption || post?.title || '').trim()
  const tags = String(post?.hashtags || '').trim()
  return [body, tags, '#Shorts'].filter(Boolean).join('\n\n')
}

async function checkCdnAssets(catalogMap) {
  const results = []
  for (const entry of SCHEDULE) {
    const post = catalogMap.get(entry.slug)
    if (!post?.media_url) {
      results.push({ slug: entry.slug, ok: false, status: 0, bytes: 0, error: 'missing_catalog_entry' })
      continue
    }
    try {
      const res = await fetch(post.media_url, { method: 'HEAD', signal: AbortSignal.timeout(12000) })
      const bytes = Number(res.headers.get('content-length') || 0)
      results.push({ slug: entry.slug, ok: res.status === 200, status: res.status, bytes, url: post.media_url })
    } catch (err) {
      results.push({ slug: entry.slug, ok: false, status: 0, bytes: 0, error: redact(err?.message || 'head_failed') })
    }
  }
  return results
}

async function printDbVerification(sql) {
  const slugs = SCHEDULE.map(s => s.slug)
  const rows = await sql`
    SELECT slug, status, scheduled_date::text AS scheduled_date,
           platform, target_platforms,
           platform_overrides->>'scheduled_at' AS scheduled_at,
           publish_results
    FROM pinset_social_posts
    WHERE slug = ANY(${slugs}) OR slug = ANY(${DB_DELETE_SLUGS})
    ORDER BY platform_overrides->>'scheduled_at' ASC NULLS LAST, slug ASC
  `
  console.log('\n=== NEON DB VERIFICATION ===')
  for (const r of rows) {
    const yt = r.publish_results?.youtube_shorts
    const ig = r.publish_results?.instagram_story || r.publish_results?.instagram_reels
    const ytSummary = yt
      ? `${yt.status || (yt.ok ? 'ok' : 'err')} ${yt.external_id || ''} ${yt.url || ''}`.trim()
      : 'queued(unset)'
    const igSummary = ig
      ? `${ig.status || (ig.ok ? 'ok' : 'err')} ${ig.external_id || ''}`.trim()
      : 'queued(unset)'
    console.log(
      `${r.slug} | status=${r.status} | date=${r.scheduled_date || '-'} | utc=${r.scheduled_at || '-'} | targets=${JSON.stringify(r.target_platforms)} | YT=[${ytSummary}] | IG=[${igSummary}]`
    )
  }
  const leftoverOld = rows.filter(r => DB_DELETE_SLUGS.includes(r.slug))
  console.log(`Old ns01/ns02 rows remaining: ${leftoverOld.length}`)
  console.log(`New md-s01 rows present: ${rows.filter(r => slugs.includes(r.slug)).length}/${SCHEDULE.length}`)
}

async function main() {
  console.log(`=== MD-S01 RELEASE MANAGER (${DRY_RUN ? 'DRY RUN' : ONLY_VERIFY ? 'VERIFY ONLY' : 'LIVE'}) ===`)
  hydrateSecrets()

  const envPresence = {
    NETLIFY_DATABASE_URL: Boolean(String(process.env.NETLIFY_DATABASE_URL || '').trim()),
    SOCIAL_TOKEN_SECRET: Boolean(String(process.env.SOCIAL_TOKEN_SECRET || '').trim()),
    YOUTUBE_CLIENT_ID: Boolean(String(process.env.YOUTUBE_CLIENT_ID || '').trim()),
    YOUTUBE_CLIENT_SECRET: Boolean(String(process.env.YOUTUBE_CLIENT_SECRET || '').trim()),
    META_LOGIN_CONFIG_ID: Boolean(String(process.env.META_LOGIN_CONFIG_ID || '').trim()),
    META_IG_USER_ID: Boolean(String(process.env.META_IG_USER_ID || '').trim())
  }
  console.log('Env presence:', JSON.stringify(envPresence))

  if (!envPresence.NETLIFY_DATABASE_URL) {
    throw new Error('NETLIFY_DATABASE_URL alınamadı.')
  }

  const sql = neon(process.env.NETLIFY_DATABASE_URL)
  const apiEnv = getPublisherApiEnv()
  const connections = await loadDecryptedConnections(sql, { tokenSecret: process.env.SOCIAL_TOKEN_SECRET })

  const ytConn = connections?.youtube || {}
  const igConn = connections?.instagram || {}
  const ytAccessToken = ytConn.access_token || apiEnv.youtube_access_token || ''
  const ytRefreshToken = ytConn.refresh_token || apiEnv.youtube_refresh_token || ''
  const ytClientId = apiEnv.youtube_client_id || ''
  const ytClientSecret = apiEnv.youtube_client_secret || ''
  const igAccessToken = igConn.access_token || apiEnv.meta_access_token || ''
  const igUserId = igConn.account_id || apiEnv.meta_ig_user_id || ''
  const igApiBase = resolveInstagramApiBase(igConn, apiEnv)

  console.log('Connection readiness:', JSON.stringify({
    youtube: {
      hasAccessToken: Boolean(ytAccessToken),
      hasRefreshToken: Boolean(ytRefreshToken),
      hasClientId: Boolean(ytClientId),
      hasClientSecret: Boolean(ytClientSecret),
      accountName: ytConn.account_name || ''
    },
    instagram: {
      hasAccessToken: Boolean(igAccessToken),
      hasUserId: Boolean(igUserId),
      apiBase: igApiBase,
      accountName: igConn.account_name || ''
    }
  }))

  const catalogMap = new Map(R2_CATALOG_POSTS.map(p => [p.slug, p]))
  for (const s of SCHEDULE) {
    if (!catalogMap.has(s.slug)) {
      throw new Error(`R2_CATALOG_POSTS içinde eksik slug: ${s.slug}`)
    }
  }

  // Check CDN availability for all 7 videos
  const cdnChecks = await checkCdnAssets(catalogMap)
  console.log('\n=== R2 CDN CHECKS ===')
  for (const c of cdnChecks) {
    console.log(`${c.slug} | HTTP ${c.status} | bytes=${c.bytes} | ok=${c.ok}${c.error ? ' | err=' + c.error : ''}`)
  }
  const allCdnOk = cdnChecks.every(c => c.ok && c.bytes > 0)

  if (ONLY_VERIFY) {
    await printDbVerification(sql)
    return
  }

  // Check stored IG token permissions (read-only, zero secrets printed)
  console.log('\n=== INSTAGRAM TOKEN PERMISSIONS CHECK ===')
  if (igAccessToken) {
    try {
      const permRes = await fetch(`${igApiBase.replace(/\/+$/, '')}/me/permissions?access_token=${encodeURIComponent(igAccessToken)}`, {
        method: 'GET',
        signal: AbortSignal.timeout(10000)
      })
      const permJson = await permRes.json().catch(() => ({}))
      if (!permRes.ok || permJson?.error) {
        console.log(`IG permissions HTTP ${permRes.status}: ${redact(permJson?.error?.message || 'unavailable')}`)
      } else {
        const list = Array.isArray(permJson?.data) ? permJson.data : []
        const summary = Object.fromEntries(list.map(p => [String(p.permission), String(p.status)]))
        console.log('IG permissions:', JSON.stringify(summary))
      }
    } catch (err) {
      console.log(`IG permissions error: ${redact(err?.message || 'failed')}`)
    }
  } else {
    console.log('IG access token missing; skipping permissions check.')
  }

  // Fetch Instagram media list (read-only lookup for ns01/ns02 numeric IDs)
  console.log('\n=== INSTAGRAM MEDIA LOOKUP (ns01/ns02 ONLY) ===')
  let igMatches = []
  if (igAccessToken && igUserId) {
    const listRes = await fetchInstagramMediaList({
      accessToken: igAccessToken,
      igUserId,
      apiBase: igApiBase,
      limit: 50
    })
    if (!listRes.ok) {
      console.log(`IG list lookup failed: ${redact(listRes.error)}`)
    } else {
      console.log(`IG media count fetched: ${listRes.items.length}`)
      for (const item of listRes.items) {
        const sc = extractIgShortcode(item.url)
        if (sc && IG_DELETE_ALLOWSET.has(sc)) {
          igMatches.push({ shortcode: sc, mediaId: item.external_id, permalink: item.url })
        }
      }
      console.log('IG delete candidates matched:', JSON.stringify(igMatches))
    }
  } else {
    console.log('IG credentials missing; skipping IG lookup.')
  }

  if (DRY_RUN) {
    console.log('\n=== DRY RUN TARGETS ===')
    console.log('YouTube DELETE allowlist:', JSON.stringify(YT_DELETE_TARGETS))
    console.log('Instagram DELETE allowlist:', JSON.stringify(IG_DELETE_TARGETS))
    console.log('DB DELETE slugs:', JSON.stringify(DB_DELETE_SLUGS))
    console.log('Schedule upsert count:', SCHEDULE.length)
    for (const s of SCHEDULE) {
      console.log(`  - ${s.slug} | ${s.trtLabel} (${s.scheduledAt}) | targets=${s.targetPlatforms.join(',')}`)
    }
    await printDbVerification(sql)
    if (!allCdnOk) {
      console.log('\nDRY RUN WARNING: Not all R2 CDN assets returned HTTP 200.')
      process.exitCode = 1
    } else {
      console.log('\nDRY RUN OK: Ready for live execution.')
    }
    return
  }

  if (!allCdnOk) {
    throw new Error('Bazı R2 CDN videoları HTTP 200 döndürmüyor; canlı işlem durduruldu.')
  }

  // Step 2: Delete old ns01 & ns02 ONLY
  const cleanupResult = {
    ran_at: new Date().toISOString(),
    youtube: [],
    instagram: [],
    db_deleted: []
  }
  if (!SKIP_DELETE) {
    console.log('\n=== STEP 2A: YOUTUBE DELETE (ns01 & ns02 ONLY) ===')
    for (const target of YT_DELETE_TARGETS) {
      if (!YT_DELETE_ALLOWSET.has(target.videoId)) {
        throw new Error(`Güvenlik ihlali: izin verilmeyen YouTube ID ${target.videoId}`)
      }
      const delRes = await deleteYouTubeVideo({
        accessToken: ytAccessToken,
        refreshToken: ytRefreshToken,
        clientId: ytClientId,
        clientSecret: ytClientSecret,
        videoId: target.videoId
      })
      const treatedOk = delRes.ok || delRes.status === 404 || /notFound/i.test(String(delRes.status_code || ''))
      cleanupResult.youtube.push({
        slug: target.slug,
        video_id: target.videoId,
        ok: treatedOk,
        status: delRes.status,
        status_code: delRes.status_code,
        ...(delRes.error ? { error: redact(delRes.error) } : {})
      })
      console.log(`YT DELETE ${target.slug} (${target.videoId}) -> ok=${treatedOk} status=${delRes.status} code=${delRes.status_code}${delRes.error ? ' err=' + redact(delRes.error) : ''}`)
    }

    console.log('\n=== STEP 2B: INSTAGRAM OFFICIAL GRAPH DELETE ATTEMPT (ns01 & ns02 ONLY) ===')
    for (const target of IG_DELETE_TARGETS) {
      if (!IG_DELETE_ALLOWSET.has(target.shortcode)) {
        throw new Error(`Güvenlik ihlali: izin verilmeyen IG shortcode ${target.shortcode}`)
      }
      const match = igMatches.find(m => m.shortcode === target.shortcode)
      if (!match) {
        cleanupResult.instagram.push({ slug: target.slug, shortcode: target.shortcode, ok: false, status: 0, note: 'not_found_in_recent_media' })
        console.log(`IG DELETE ${target.slug} (${target.shortcode}) -> not_found_in_recent_media`)
        continue
      }
      const igDel = await deleteInstagramMediaAttempt({
        accessToken: igAccessToken,
        mediaId: match.mediaId,
        apiBase: igApiBase
      })
      cleanupResult.instagram.push({
        slug: target.slug,
        shortcode: target.shortcode,
        media_id: match.mediaId,
        ok: igDel.ok,
        status: igDel.status,
        ...(igDel.error ? { error: redact(igDel.error) } : {})
      })
      console.log(`IG DELETE ${target.slug} (${target.shortcode}, mediaId=${match.mediaId}) -> ok=${igDel.ok} status=${igDel.status}${igDel.error ? ' err=' + redact(igDel.error) : ''}`)
    }

    console.log('\n=== STEP 2C: NEON DB DELETE (ns01 & ns02 ONLY) ===')
    const deletedRows = await sql`
      DELETE FROM pinset_social_posts
      WHERE slug = ANY(${DB_DELETE_SLUGS})
      RETURNING slug
    `
    cleanupResult.db_deleted = deletedRows.map(r => r.slug)
    console.log('DB DELETE removed:', JSON.stringify(cleanupResult.db_deleted))
  }

  // Step 3: Upsert all 7 md-s01-* rows from R2_CATALOG_POSTS into Neon DB
  console.log('\n=== STEP 3: NEON DB UPSERT (7 md-s01-* POSTS) ===')
  const existingRows = await sql`
    SELECT slug, publish_results, live_url
    FROM pinset_social_posts
    WHERE slug = ANY(${SCHEDULE.map(s => s.slug)})
  `
  const existingBySlug = new Map(existingRows.map(r => [r.slug, r]))

  for (const s of SCHEDULE) {
    const cat = catalogMap.get(s.slug)
    const prev = existingBySlug.get(s.slug)
    const mergedOverrides = {
      ...(cat.platform_overrides || {}),
      scheduled_at: s.scheduledAt,
      ...(s.slug === 'md-s01-intro-story' && !SKIP_DELETE
        ? { release_cleanup_done: true, release_cleanup_result: cleanupResult }
        : {})
    }
    const existingResults = prev?.publish_results && typeof prev.publish_results === 'object' ? prev.publish_results : {}

    const upserted = await sql`
      INSERT INTO pinset_social_posts (
        slug, platform, target_platforms, pillar, title, hook, visual_brief, script,
        caption, hashtags, campaign_slug, scheduled_date, status, live_url,
        featured_on_site, media_url, media_type, cover_url, platform_overrides, publish_results, edited
      ) VALUES (
        ${cat.slug},
        ${cat.platform},
        ${s.targetPlatforms},
        ${cat.pillar || 'Kısa Film'},
        ${cat.title},
        ${cat.hook || ''},
        ${cat.visual_brief || ''},
        ${cat.script || ''},
        ${cat.caption || ''},
        ${cat.hashtags || ''},
        ${cat.campaign_slug || cat.slug},
        ${s.trtDate},
        'planlandi',
        ${prev?.live_url || ''},
        false,
        ${cat.media_url},
        ${cat.media_type || 'video'},
        ${cat.cover_url || ''},
        ${JSON.stringify(mergedOverrides)}::jsonb,
        ${JSON.stringify(existingResults)}::jsonb,
        now()
      )
      ON CONFLICT (slug) DO UPDATE SET
        platform = EXCLUDED.platform,
        target_platforms = EXCLUDED.target_platforms,
        pillar = EXCLUDED.pillar,
        title = EXCLUDED.title,
        caption = EXCLUDED.caption,
        hashtags = EXCLUDED.hashtags,
        campaign_slug = EXCLUDED.campaign_slug,
        scheduled_date = EXCLUDED.scheduled_date,
        status = 'planlandi',
        media_url = EXCLUDED.media_url,
        media_type = EXCLUDED.media_type,
        platform_overrides = EXCLUDED.platform_overrides,
        edited = now()
      RETURNING slug, scheduled_date::text AS scheduled_date, status, publish_results
    `
    const row = upserted[0]
    existingBySlug.set(s.slug, row)
    console.log(`UPSERT OK ${s.slug} | date=${row.scheduled_date} | utc=${s.scheduledAt} | status=${row.status}`)
  }

  // Step 4 & 5: Sequential YouTube Shorts uploads with publishAt
  if (!SKIP_UPLOAD) {
    console.log('\n=== STEP 4: YOUTUBE SHORTS SCHEDULED UPLOADS ===')
    let quotaHit = false
    for (let i = 0; i < SCHEDULE.length; i++) {
      const s = SCHEDULE[i]
      const cat = catalogMap.get(s.slug)
      const prevRow = existingBySlug.get(s.slug)
      const prevResults = prevRow?.publish_results && typeof prevRow.publish_results === 'object' ? { ...prevRow.publish_results } : {}

      if (prevResults.youtube_shorts?.external_id) {
        console.log(`YT SKIP ${s.slug} (already uploaded: ${prevResults.youtube_shorts.external_id} ${prevResults.youtube_shorts.status || ''})`)
        continue
      }
      if (quotaHit) {
        console.log(`YT DEFER ${s.slug} (quotaExceeded hit earlier; left unset for scheduler auto-upload at ${s.trtLabel})`)
        continue
      }

      const ytTitle = cat.platform_overrides?.youtube_title || cat.title
      const ytDesc = composeYoutubeDescription(cat)
      console.log(`YT UPLOAD START [${i + 1}/${SCHEDULE.length}] ${s.slug} -> publishAt=${s.scheduledAt} (${s.trtLabel})`)
      const ytRes = await publishYouTubeShorts({
        accessToken: ytAccessToken,
        refreshToken: ytRefreshToken,
        clientId: ytClientId,
        clientSecret: ytClientSecret,
        mediaUrl: cat.media_url,
        title: ytTitle,
        description: ytDesc,
        privacyStatus: 'public',
        publishAt: s.scheduledAt
      })

      if (ytRes.ok && ytRes.external_id) {
        prevResults.youtube_shorts = {
          ok: true,
          status: ytRes.status || 'scheduled',
          external_id: ytRes.external_id,
          url: ytRes.url,
          published_at: ytRes.published_at || s.scheduledAt,
          error: ''
        }
        await sql`
          UPDATE pinset_social_posts
          SET publish_results = ${JSON.stringify(prevResults)}::jsonb,
              edited = now()
          WHERE slug = ${s.slug}
        `
        existingBySlug.set(s.slug, { ...prevRow, publish_results: prevResults })
        console.log(`YT UPLOAD OK ${s.slug} -> id=${ytRes.external_id} status=${ytRes.status} url=${ytRes.url}`)
      } else {
        const cleanErr = redact(ytRes.error || 'unknown_youtube_error')
        if (isQuotaError(cleanErr)) {
          quotaHit = true
          console.log(`YT QUOTA EXCEEDED on ${s.slug}: ${cleanErr} — leaving youtube_shorts UNSET in Neon so scheduler retries when due.`)
        } else {
          console.log(`YT UPLOAD FAILED ${s.slug}: ${cleanErr}`)
        }
      }

      if (i < SCHEDULE.length - 1 && !quotaHit) {
        await sleep(2000)
      }
    }
  }

  await printDbVerification(sql)
}

main().catch(err => {
  console.error('RELEASE MANAGER FAILED:', redact(err?.message || err))
  process.exit(1)
})
