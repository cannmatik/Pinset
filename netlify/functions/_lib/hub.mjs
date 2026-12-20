import { z } from 'zod'
import { response } from './access.mjs'
import { fetchGoogleAnalyticsSuite } from './ga4.mjs'
import { GOOGLE_ADS_API_VERSION } from './google-ads.mjs'
import catalogData from '../../../data/video_catalog.json' with { type: 'json' }

export const GRAPH_API_VERSION = 'v23.0'
export const GRAPH_API_SUNSET = '2027-10-08'
const PLATFORM_KEYS = ['instagram_reels', 'instagram_story', 'youtube_shorts', 'tiktok']
const TRT_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const ANIMATED_SLUG_PREFIXES = ['md-s01-', 'ad01-', 'ad02-', 'ad03-', 'ns0', 'rek0', 'live-']
const REAL_HUMAN_PILLAR_RE = /gerçek|belgesel|kamera arkası|kurucu/i
const AUTOMATED_DAILY_CAP = 1

const CatalogItemSchema = z.object({
  id: z.string().min(1),
  file_name: z.string().min(1),
  rel_path: z.string().min(1),
  category: z.string().min(1),
  series_slug: z.string().min(1),
  series_label: z.string().min(1),
  season: z.number().nullable(),
  episode_code: z.string().nullable(),
  title: z.string().min(1),
  size_bytes: z.number().nonnegative(),
  duration_sec: z.number().nullable(),
  virality_score: z.number().nullable(),
  qa_status: z.string(),
  r2_key: z.string().nullable(),
  cdn_url: z.string().nullable()
})

const CatalogSchema = z.object({
  generated_at: z.string(),
  summary: z.object({
    total_videos: z.number().int().nonnegative(),
    by_category: z.record(z.string(), z.number().int().nonnegative()),
    by_series: z.record(z.string(), z.number().int().nonnegative())
  }),
  items: z.array(CatalogItemSchema)
})

function loadValidatedCatalog() {
  const parsed = CatalogSchema.safeParse(catalogData)
  if (!parsed.success) {
    return {
      generated_at: null,
      summary: { total_videos: 0, by_category: {}, by_series: {} },
      items: []
    }
  }
  return parsed.data
}

function readEnv(key, env) {
  const raw = env?.[key]
    ?? (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined)
    ?? process.env[key]
  return typeof raw === 'string' ? raw.trim() : ''
}

function parseJsonObject(raw) {
  if (!raw) return {}
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

function isMissingRelationError(err) {
  const code = String(err?.code || '')
  const msg = String(err?.message || '')
  return code === '42P01' || /does not exist|undefined table/i.test(msg)
}

async function hasEmailInTable(sql, table, email) {
  try {
    let rows = []
    if (table === 'pinset_admins') {
      rows = await sql`SELECT 1 FROM pinset_admins WHERE email=${email} LIMIT 1`
    } else if (table === 'pinset_editors') {
      rows = await sql`SELECT 1 FROM pinset_editors WHERE email=${email} LIMIT 1`
    } else if (table === 'pinset_social_editors') {
      rows = await sql`SELECT 1 FROM pinset_social_editors WHERE email=${email} LIMIT 1`
    }
    return Array.isArray(rows) && rows.length > 0
  } catch (err) {
    if (isMissingRelationError(err)) return false
    return false
  }
}

export async function authorizeHubUser(sql, user, env) {
  const email = user?.email?.trim().toLowerCase()
  const founder = readEnv('PINSET_OWNER_EMAIL', env).toLowerCase()
  if (!email || !founder || user?.email_verified !== true || user?.firebase?.sign_in_provider !== 'google.com') {
    return null
  }
  if (email === founder) {
    return { email, owner: true }
  }
  const isAdmin = await hasEmailInTable(sql, 'pinset_admins', email)
  if (isAdmin) return { email, owner: false }
  const isEditor = await hasEmailInTable(sql, 'pinset_editors', email)
  if (isEditor) return { email, owner: false }
  const isSocialEditor = await hasEmailInTable(sql, 'pinset_social_editors', email)
  if (isSocialEditor) return { email, owner: false }
  return null
}

function isPublishedEntry(entry) {
  if (!entry || typeof entry !== 'object') return false
  const st = String(entry.status || '').trim().toLowerCase()
  return st === 'published' || (!st && Boolean(entry.ok))
}

function isInFlightEntry(entry) {
  if (!entry || typeof entry !== 'object') return false
  const st = String(entry.status || '').trim().toLowerCase()
  return st === 'preparing' || st === 'processing'
}

function isScheduledEntry(entry) {
  if (!entry || typeof entry !== 'object') return false
  const st = String(entry.status || '').trim().toLowerCase()
  return st === 'scheduled'
}

function readMetric(entry, field) {
  const val = Number(entry?.metrics?.[field] ?? 0)
  return Number.isFinite(val) && val > 0 ? val : 0
}

function matchCatalogItemToPost(item, posts) {
  const bySlug = posts.find(p => p?.slug && String(p.slug).toLowerCase() === item.id.toLowerCase())
  if (bySlug) return bySlug
  if (item.cdn_url) {
    const byUrl = posts.find(p => p?.media_url && String(p.media_url).trim() === item.cdn_url)
    if (byUrl) return byUrl
  }
  if (item.r2_key) {
    const byKey = posts.find(p => p?.media_url && String(p.media_url).includes(item.r2_key))
    if (byKey) return byKey
  }
  return null
}

function normalizePublishResultsMap(rawResults) {
  const parsed = parseJsonObject(rawResults)
  const out = {}
  for (const key of PLATFORM_KEYS) {
    const entry = parsed[key]
    out[key] = entry && typeof entry === 'object' ? { ...entry } : null
  }
  return out
}

function buildEnrichedCatalog(catalogItems, posts) {
  return catalogItems.map(item => {
    const post = matchCatalogItemToPost(item, posts)
    const publishResults = normalizePublishResultsMap(post?.publish_results)
    const overrides = parseJsonObject(post?.platform_overrides)
    const scheduledAt = overrides.scheduled_at
      ? String(overrides.scheduled_at)
      : (post?.scheduled_date ? String(post.scheduled_date) : null)

    const liveUrls = {
      instagram_reels: isPublishedEntry(publishResults.instagram_reels) && publishResults.instagram_reels?.url ? String(publishResults.instagram_reels.url) : null,
      instagram_story: isPublishedEntry(publishResults.instagram_story) && publishResults.instagram_story?.url ? String(publishResults.instagram_story.url) : null,
      youtube_shorts: isPublishedEntry(publishResults.youtube_shorts) && publishResults.youtube_shorts?.url ? String(publishResults.youtube_shorts.url) : null,
      tiktok: isPublishedEntry(publishResults.tiktok) && publishResults.tiktok?.url ? String(publishResults.tiktok.url) : null
    }

    const igViews = readMetric(publishResults.instagram_reels, 'views') + readMetric(publishResults.instagram_story, 'views')
    const ytViews = readMetric(publishResults.youtube_shorts, 'views')
    const ttViews = readMetric(publishResults.tiktok, 'views')
    const views = igViews + ytViews + ttViews

    return {
      ...item,
      post_id: post?.id ? String(post.id) : null,
      post_slug: post?.slug ? String(post.slug) : null,
      status: post?.status ? String(post.status) : null,
      scheduled_at: scheduledAt,
      publish_results: publishResults,
      live_urls: liveUrls,
      views,
      views_by_platform: {
        instagram: igViews,
        youtube: ytViews,
        tiktok: ttViews
      }
    }
  })
}

function computeSocialTotals(posts, enrichedCatalog) {
  let publishedCount = 0
  let scheduledCount = 0
  let inFlightCount = 0
  let draftCount = 0
  let igViews = 0
  let ytViews = 0
  let totalViews = 0
  let totalLikes = 0
  let totalComments = 0
  let parityEligible = 0
  let parityMatched = 0
  const parityGapTitles = []
  const missingYtTagsTitles = []
  let activeStoryCount = 0

  for (const post of posts) {
    const pr = parseJsonObject(post?.publish_results)
    const overrides = parseJsonObject(post?.platform_overrides)
    const targets = Array.isArray(post?.target_platforms) ? post.target_platforms : []

    const igReelsLive = isPublishedEntry(pr.instagram_reels)
    const igStoryLive = isPublishedEntry(pr.instagram_story)
    const ytLive = isPublishedEntry(pr.youtube_shorts)
    const ttLive = isPublishedEntry(pr.tiktok)
    const anyLive = igReelsLive || igStoryLive || ytLive || ttLive || post?.status === 'yayimlandi'
    const anyInFlight = Object.values(pr).some(isInFlightEntry)
    const anyScheduled = Object.values(pr).some(isScheduledEntry) || Boolean(overrides.scheduled_at && !anyLive) || post?.status === 'planlandi'

    if (anyLive) publishedCount++
    else if (anyInFlight) inFlightCount++
    else if (anyScheduled) scheduledCount++
    else draftCount++

    if (igStoryLive || targets.includes('instagram_story') || post?.platform === 'instagram_story') {
      activeStoryCount++
    }

    const pIgReelsV = readMetric(pr.instagram_reels, 'views')
    const pIgStoryV = readMetric(pr.instagram_story, 'views')
    const pYtV = readMetric(pr.youtube_shorts, 'views')
    const pTtV = readMetric(pr.tiktok, 'views')
    igViews += pIgReelsV + pIgStoryV
    ytViews += pYtV
    totalViews += pIgReelsV + pIgStoryV + pYtV + pTtV

    for (const entry of Object.values(pr)) {
      if (!entry || typeof entry !== 'object') continue
      totalLikes += readMetric(entry, 'likes')
      totalComments += readMetric(entry, 'comments')
    }

    if (igReelsLive || ytLive) {
      parityEligible++
      if (igReelsLive && ytLive) {
        parityMatched++
      } else {
        parityGapTitles.push(String(post?.title || post?.slug || 'Gönderi'))
      }
    }

    const statusKey = String(post?.status || '').trim().toLowerCase()
    const slugKey = String(post?.slug || '').trim().toLowerCase()
    const isInactivePost = statusKey === 'deleted' || statusKey === 'arsiv' || slugKey.startsWith('live-')
    const targetsYt = targets.includes('youtube_shorts') || post?.platform === 'youtube_shorts' || ytLive
    const ytTags = Array.isArray(overrides.youtube_tags) ? overrides.youtube_tags.filter(t => String(t || '').trim()) : []
    if (!isInactivePost && targetsYt && ytTags.length === 0) {
      missingYtTagsTitles.push(String(post?.title || post?.slug || 'Video'))
    }
  }

  const igYtParityPct = parityEligible > 0
    ? Math.round((parityMatched / parityEligible) * 100)
    : 100

  const seriesMap = new Map()
  for (const item of enrichedCatalog) {
    let bucket = seriesMap.get(item.series_slug)
    if (!bucket) {
      bucket = {
        series_slug: item.series_slug,
        series_label: item.series_label,
        total_videos: 0,
        r2_uploaded: 0,
        published_count: 0,
        scheduled_count: 0,
        ig_live: 0,
        yt_live: 0,
        score_sum: 0,
        score_count: 0,
        total_views: 0
      }
      seriesMap.set(item.series_slug, bucket)
    }
    bucket.total_videos++
    if (item.cdn_url) bucket.r2_uploaded++
    const igLive = isPublishedEntry(item.publish_results?.instagram_reels) || isPublishedEntry(item.publish_results?.instagram_story)
    const ytLive = isPublishedEntry(item.publish_results?.youtube_shorts)
    if (igLive) bucket.ig_live++
    if (ytLive) bucket.yt_live++
    if (igLive || ytLive || isPublishedEntry(item.publish_results?.tiktok) || item.status === 'yayimlandi') {
      bucket.published_count++
    } else if (item.scheduled_at || item.status === 'planlandi') {
      bucket.scheduled_count++
    }
    if (Number.isFinite(item.virality_score)) {
      bucket.score_sum += item.virality_score
      bucket.score_count++
    }
    bucket.total_views += item.views || 0
  }

  const bySeries = [...seriesMap.values()].map(({ score_sum, score_count, ...rest }) => ({
    ...rest,
    avg_virality_score: score_count > 0 ? Math.round(score_sum / score_count) : null
  }))

  return {
    totals: {
      total_posts: posts.length,
      published_count: publishedCount,
      scheduled_count: scheduledCount,
      in_flight_count: inFlightCount,
      draft_count: draftCount,
      ig_views: igViews,
      yt_views: ytViews,
      total_views: totalViews,
      total_likes: totalLikes,
      total_comments: totalComments,
      ig_yt_parity_pct: igYtParityPct,
      by_series: bySeries
    },
    diagnostics: {
      parityGapTitles,
      missingYtTagsTitles,
      activeStoryCount
    }
  }
}

function computeHealth(env) {
  const hasMetaAdminKey = Boolean(readEnv('pinset_meta_admin_api_key', env) || readEnv('PINSET_META_ADMIN_API_KEY', env))
  const hasGoogleAdsEnv = Boolean(readEnv('GOOGLE_ADS_CUSTOMER_ID', env) || readEnv('GOOGLE_ADS_DEVELOPER_TOKEN', env))
  const hasGa4Env = Boolean(readEnv('GA4_PROPERTY_ID', env))
  const hasGscEnv = Boolean(readEnv('GSC_SITE_URL', env))
  const hasR2Env = Boolean(
    readEnv('R2_ACCOUNT_ID', env) &&
    readEnv('R2_ACCESS_KEY_ID', env) &&
    readEnv('R2_SECRET_ACCESS_KEY', env)
  )
  return {
    graph_api_version: GRAPH_API_VERSION,
    graph_api_sunset: GRAPH_API_SUNSET,
    google_ads_api_version: GOOGLE_ADS_API_VERSION,
    has_meta_admin_key: hasMetaAdminKey,
    has_google_ads_env: hasGoogleAdsEnv,
    has_ga4_env: hasGa4Env,
    has_gsc_env: hasGscEnv,
    has_r2_env: hasR2Env
  }
}

function toTrtDate(input) {
  if (input === null || input === undefined || input === '') return ''
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return ''
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
    const parsed = Date.parse(trimmed)
    if (!Number.isFinite(parsed)) return ''
    const d = new Date(parsed + TRT_OFFSET_MS)
    const pad = n => String(n).padStart(2, '0')
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  }
  if (typeof input === 'number' && Number.isFinite(input)) {
    const d = new Date(input + TRT_OFFSET_MS)
    const pad = n => String(n).padStart(2, '0')
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
  }
  return ''
}

function trtDateDiffDays(laterYmd, earlierYmd) {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(laterYmd || ''))
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(earlierYmd || ''))
  if (!m1 || !m2) return null
  const ms1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]))
  const ms2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]))
  return Math.round((ms1 - ms2) / DAY_MS)
}

export function isRealHumanPost(post) {
  if (!post || typeof post !== 'object') return false
  const overrides = parseJsonObject(post.platform_overrides)
  if (
    overrides.has_real_human === true ||
    overrides.content_format === 'real_human_camera' ||
    overrides.content_format === 'hybrid_gameplay'
  ) {
    return true
  }
  if (overrides.has_real_human === false || overrides.content_format === 'animation_story') {
    return false
  }
  const slug = String(post.slug || '').trim().toLowerCase()
  const mediaFile = String(post.media_url || '').split('/').pop().split('?')[0].toLowerCase()
  const isKnownAnimated =
    ANIMATED_SLUG_PREFIXES.some(prefix => slug.startsWith(prefix)) ||
    (!slug && ANIMATED_SLUG_PREFIXES.some(prefix => mediaFile.startsWith(prefix)))
  if (isKnownAnimated) return false
  const pillar = String(post.pillar || '').trim()
  return REAL_HUMAN_PILLAR_RE.test(pillar)
}

export function computeHumanContentCoach(posts, nowMs = Date.now()) {
  const todayTrt = toTrtDate(Number.isFinite(nowMs) ? nowMs : Date.now())
  const safePosts = Array.isArray(posts) ? posts : []

  let realHumanTodayPublished = 0
  let realHumanTodayScheduled = 0
  let realHumanLast7d = 0
  let latestRealHumanDate = ''
  let automatedTodayCount = 0

  for (const post of safePosts) {
    if (!post || typeof post !== 'object') continue
    const statusKey = String(post.status || '').trim().toLowerCase()
    if (statusKey === 'deleted' || statusKey === 'arsiv') continue

    const pr = parseJsonObject(post.publish_results)
    const overrides = parseJsonObject(post.platform_overrides)
    const publishedDates = []
    let anyPlatformPublished = false

    for (const key of PLATFORM_KEYS) {
      const entry = pr[key]
      if (isPublishedEntry(entry)) {
        anyPlatformPublished = true
        const d = toTrtDate(entry.published_at)
        if (d) publishedDates.push(d)
      }
    }

    const isPublished = anyPlatformPublished || statusKey === 'yayimlandi'
    const scheduledDate = toTrtDate(overrides.scheduled_at) || toTrtDate(post.scheduled_date)
    if (isPublished && publishedDates.length === 0 && scheduledDate) {
      publishedDates.push(scheduledDate)
    }

    const publishedToday = publishedDates.includes(todayTrt)
    const publishedInLast7d = publishedDates.some(d => {
      const diff = trtDateDiffDays(todayTrt, d)
      return diff !== null && diff >= 0 && diff <= 6
    })
    const hasScheduledSignal =
      statusKey === 'planlandi' ||
      Boolean(overrides.scheduled_at) ||
      Object.values(pr).some(isScheduledEntry) ||
      (Boolean(post.scheduled_date) && statusKey !== 'taslak' && statusKey !== 'cekilecek')
    const isScheduledToday = !isPublished && scheduledDate === todayTrt && hasScheduledSignal

    if (isRealHumanPost(post)) {
      if (publishedToday) realHumanTodayPublished++
      if (isScheduledToday) realHumanTodayScheduled++
      if (publishedInLast7d) realHumanLast7d++
      for (const d of publishedDates) {
        const diff = trtDateDiffDays(todayTrt, d)
        if (diff !== null && diff >= 0 && (!latestRealHumanDate || d > latestRealHumanDate)) {
          latestRealHumanDate = d
        }
      }
    } else if (publishedToday || isScheduledToday) {
      automatedTodayCount++
    }
  }

  const daysSinceRealHuman = latestRealHumanDate
    ? trtDateDiffDays(todayTrt, latestRealHumanDate)
    : null

  let status = 'missing'
  let headline = 'Bugün henüz gerçek insan videosu paylaşmadınız!'
  let message =
    "Gerçek kurucularsınız (Can, Doğaç, Sude + Raisa Hoca) — bunu avantaja çevirin. Yalnızca animasyon akışı Temmuz 2026 YouTube & Instagram ban riski taşır; bugün 35–45 sn'lik tek bir kamera karşısı video bile kanalı ve YPP'yi güvenceye alır."

  if (realHumanTodayPublished > 0) {
    status = 'done'
    headline = 'Harika! Bugün gerçek insan videonuz yayında'
    message = `Bugün ${realHumanTodayPublished} gerçek kurucu videosu yayında (son 7 günde toplam ${realHumanLast7d}). Gerçek yüz ve ses paylaşımı kanalın güven skorunu ve Temmuz 2026 YPP kalkanını güçlü tutar.`
  } else if (realHumanTodayScheduled > 0) {
    status = 'scheduled'
    headline = 'Bugün için gerçek insan videonuz planlandı'
    message = `Bugün için ${realHumanTodayScheduled} gerçek insan videosu sırada. Yayınlandığında Temmuz 2026 YouTube & Instagram ban kalkanı günlük olarak tazelenir.`
  }

  return {
    today_trt: todayTrt,
    real_human_today_published: realHumanTodayPublished,
    real_human_today_scheduled: realHumanTodayScheduled,
    real_human_last_7d: realHumanLast7d,
    days_since_real_human: daysSinceRealHuman,
    automated_today_count: automatedTodayCount,
    automated_daily_cap: AUTOMATED_DAILY_CAP,
    status,
    headline,
    message
  }
}

export function buildOptimizationChecks({ health, diagnostics, catalog, humanCoach = null }) {
  const checks = []

  if (humanCoach && typeof humanCoach === 'object') {
    if (humanCoach.status === 'done') {
      checks.push({
        id: 'daily-real-human-video',
        severity: 'ok',
        title: 'Bugün gerçek insan videosu yayında',
        detail: `Bugün ${humanCoach.real_human_today_published} gerçek kamera/hibrit video yayında (son 7 gün: ${humanCoach.real_human_last_7d}). Can, Doğaç ve Sude'nin gerçek yüzü Temmuz 2026 YPP & Instagram ban kalkanını güçlü tutar.`,
        action_tab: 'reports'
      })
    } else if (humanCoach.status === 'scheduled') {
      checks.push({
        id: 'daily-real-human-video',
        severity: 'info',
        title: 'Bugün 1+ gerçek insan videosu planlı',
        detail: `Bugün için ${humanCoach.real_human_today_scheduled} gerçek insan videosu planlandı; yayına girdiğinde günlük YPP & Instagram ban kalkanı tamamlanır.`,
        action_tab: 'posts'
      })
    } else {
      checks.push({
        id: 'daily-real-human-video',
        severity: 'warn',
        title: 'Bugün gerçek insan videosu paylaşılmadı',
        detail: "Can, Doğaç ve Sude gerçek kurucular — kamera karşısına çıkmak en büyük avantajınız. Yalnızca animasyon akışı Temmuz 2026 YPP ve Instagram ban riski taşır; Raporlar sekmesindeki önerilerden bugün 35–45 sn'lik bir taslak açın.",
        action_tab: 'reports'
      })
    }

    const dailyCap = Number(humanCoach.automated_daily_cap || AUTOMATED_DAILY_CAP)
    const automatedToday = Number(humanCoach.automated_today_count || 0)
    if (automatedToday > dailyCap) {
      checks.push({
        id: 'daily-antiban-cap',
        severity: 'warn',
        title: `İnsan yüzüsüz günlük limit aşıldı (${automatedToday}/${dailyCap})`,
        detail: 'Temmuz 2026 Instagram & YouTube AI otomasyon kuralı (w0hwkDhw1lo) gereği insan yüzüsüz/animasyon dikey videolar platform başına günde maksimum 1 adet paylaşılmalıdır; fazla gönderileri sonraki güne kaydırın.',
        action_tab: 'posts'
      })
    } else {
      checks.push({
        id: 'daily-antiban-cap',
        severity: 'ok',
        title: `Temmuz 2026 Anti-Ban günlük ritmi güvenli (${automatedToday}/${dailyCap})`,
        detail: 'Bugün insan yüzüsüz/animasyon dikey paylaşım sayısı günlük 1 video sınırının içinde.',
        action_tab: 'posts'
      })
    }
  }

  checks.push({
    id: 'graph-api-version',
    severity: 'ok',
    title: `Meta Graph API ${GRAPH_API_VERSION} aktif`,
    detail: `Meta Graph API ${GRAPH_API_VERSION} kullanılıyor; 8 Ekim 2027'ye kadar güncel.`,
    action_tab: 'ads'
  })

  checks.push(
    health.has_meta_admin_key
      ? {
          id: 'meta-admin-key',
          severity: 'ok',
          title: 'Meta Admin anahtarı tanımlı',
          detail: 'pinset_meta_admin_api_key ortam değişkeni aktif; reklam ve yorum yedek sorguları çalışır.',
          action_tab: 'ads'
        }
      : {
          id: 'meta-admin-key',
          severity: 'warn',
          title: 'Meta Admin anahtarı eksik',
          detail: 'Netlify ortamına pinset_meta_admin_api_key eklenirse IG insights ve reklam denetimi kesintisiz çalışır.',
          action_tab: 'ads'
        }
  )

  checks.push(
    health.has_google_ads_env
      ? {
          id: 'google-ads-env',
          severity: 'ok',
          title: `YouTube / Google Ads (${GOOGLE_ADS_API_VERSION}) hazır`,
          detail: `Google Ads ${GOOGLE_ADS_API_VERSION} salt-okunur entegrasyonu tanımlı; Reklamlar sekmesinde kampanya ve bütçe izlenebilir.`,
          action_tab: 'ads'
        }
      : {
          id: 'google-ads-env',
          severity: 'info',
          title: `Google Ads ${GOOGLE_ADS_API_VERSION} beklemede (isteğe bağlı)`,
          detail: 'YouTube/Google Ads verilerini görmek için GOOGLE_ADS_CUSTOMER_ID ve GOOGLE_ADS_USE_YT_OAUTH=1 ayarlayıp Google hesabını yeniden bağlayabilirsiniz.',
          action_tab: 'ads'
        }
  )

  checks.push(
    health.has_ga4_env
      ? {
          id: 'ga4-analytics-env',
          severity: 'ok',
          title: 'Google Analytics 4 (GA4) & Search Console bağlı',
          detail: 'GA4 Data API (14 gün + gerçek zamanlı) ve Search Console verileri Raporlar sekmesinde canlı izleniyor.',
          action_tab: 'reports'
        }
      : {
          id: 'ga4-analytics-env',
          severity: 'info',
          title: 'GA4 canlı raporlama beklemede (isteğe bağlı)',
          detail: 'Raporlar sekmesinde canlı GA4 kullanıcı ve dönüşüm hunisini görmek için GA4_PROPERTY_ID ve GOOGLE_ANALYTICS_ENABLE_SCOPE=1 ekleyin.',
          action_tab: 'channels'
        }
  )

  if (diagnostics.parityGapTitles.length > 0) {
    checks.push({
      id: 'ig-yt-parity',
      severity: 'warn',
      title: `IG ↔ YT eşitlik farkı (${diagnostics.parityGapTitles.length} gönderi)`,
      detail: `Yalnızca tek kanalda yayında olan gönderiler: ${diagnostics.parityGapTitles.slice(0, 3).join(', ')}${diagnostics.parityGapTitles.length > 3 ? '...' : ''}.`,
      action_tab: 'posts'
    })
  } else {
    checks.push({
      id: 'ig-yt-parity',
      severity: 'ok',
      title: 'IG ↔ YT kanal eşitliği tam',
      detail: 'Instagram Reels ve YouTube Shorts tarafında tek kanalda kalan gönderi yok.',
      action_tab: 'posts'
    })
  }

  if (diagnostics.missingYtTagsTitles.length > 0) {
    checks.push({
      id: 'youtube-tags',
      severity: 'warn',
      title: `${diagnostics.missingYtTagsTitles.length} YouTube Shorts gönderisinde özel etiket eksik`,
      detail: 'platform_overrides.youtube_tags ekleyerek keşfet erişimini güçlendirin.',
      action_tab: 'posts'
    })
  } else {
    checks.push({
      id: 'youtube-tags',
      severity: 'ok',
      title: 'YouTube etiketleri tamam',
      detail: 'Tüm aktif YouTube Shorts gönderilerinde özel etiketler tanımlı.',
      action_tab: 'posts'
    })
  }

  if (diagnostics.activeStoryCount > 0) {
    checks.push({
      id: 'story-24h-reminder',
      severity: 'info',
      title: 'Instagram Hikâye 24 saat metriği hatırlatması',
      detail: 'Hikâye (Story) görüntülenme ve yanıt verileri 24 saat içinde silinir; yayından sonra metrik yenilemesi alın.',
      action_tab: 'posts'
    })
  }

  const missingR2Items = catalog.filter(item => item.category !== 'arsiv' && item.qa_status !== 'REVISE' && !item.cdn_url)
  const excludedLocalCount = catalog.filter(item => (item.category === 'arsiv' || item.qa_status === 'REVISE') && !item.cdn_url).length
  const activeCatalogCount = catalog.length - catalog.filter(item => item.category === 'arsiv' || item.qa_status === 'REVISE').length
  const excludedNote = excludedLocalCount > 0 ? ` (${excludedLocalCount} arşiv/revize videosu hariç)` : ''
  checks.push(
    missingR2Items.length === 0
      ? {
          id: 'r2-catalog-sync',
          severity: 'ok',
          title: 'Tüm aktif videolar R2 CDN üzerinde hazır',
          detail: `${activeCatalogCount} aktif videonun tamamı cdn.pinsetmantar.com üzerinde yayına hazır${excludedNote}.`,
          action_tab: 'series'
        }
      : {
          id: 'r2-catalog-sync',
          severity: 'info',
          title: `${missingR2Items.length} aktif video henüz R2 CDN listesinde değil`,
          detail: `Yayınlamadan önce upload_social_r2.mjs ile R2'ye yükleyin${excludedNote}.`,
          action_tab: 'series'
        }
  )

  return checks
}

async function safeQueryPosts(sql) {
  try {
    const rows = await sql`
      SELECT id, slug, platform, target_platforms, pillar, title, status, live_url,
             media_url, media_type, scheduled_date::text AS scheduled_date,
             platform_overrides, publish_results
      FROM pinset_social_posts
      ORDER BY scheduled_date DESC NULLS LAST, edited DESC
    `
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

async function safeQueryDownloads7d(sql) {
  try {
    const rows = await sql`
      SELECT (started AT TIME ZONE 'Europe/Istanbul')::date::text AS date, release,
        count(*) FILTER(WHERE mode!='cached')::int AS starts,
        count(*) FILTER(WHERE mode!='cached' AND stage>=2)::int AS complete,
        count(*) FILTER(WHERE stage=3)::int AS played,
        count(*) FILTER(WHERE mode='cached' AND stage=3)::int AS cached,
        count(*) FILTER(WHERE mode='update' AND stage>=2)::int AS updates,
        count(*) FILTER(WHERE mode='resume' AND stage>=2)::int AS resumed,
        count(*) FILTER(WHERE mode!='cached' AND stage=1 AND started<now()-interval '30 minutes')::int AS interrupted,
        sum(engine)::text AS engine, sum(pack)::text AS pack
      FROM pinset_downloads
      WHERE (started AT TIME ZONE 'Europe/Istanbul')::date >= (now() AT TIME ZONE 'Europe/Istanbul')::date - 6
      GROUP BY 1, 2
      ORDER BY 1 DESC
    `
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

async function safeQuerySiteOpens7d(sql) {
  try {
    const campaignRows = await sql`
      SELECT opened_on::text AS date, source, campaign, medium,
        sum(launches)::int AS launches
      FROM pinset_campaign_opens
      WHERE opened_on >= (now() AT TIME ZONE 'Europe/Istanbul')::date - 6
      GROUP BY 1, 2, 3, 4
      ORDER BY 1 DESC, 5 DESC
    `
    if (Array.isArray(campaignRows) && campaignRows.length > 0) {
      return campaignRows
    }
  } catch {
    // Fall back to pinset_opens table below
  }
  try {
    const rows = await sql`
      SELECT opened_on::text AS date, source, '' AS campaign, '' AS medium,
        sum(launches)::int AS launches
      FROM pinset_opens
      WHERE opened_on >= (now() AT TIME ZONE 'Europe/Istanbul')::date - 6
      GROUP BY 1, 2
      ORDER BY 1 DESC, 5 DESC
    `
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

export async function buildHubOverview(sql, { owner = false, env, fetchImpl } = {}) {
  const catalogMeta = loadValidatedCatalog()
  const [posts, gameDownloads7d, siteOpens7d, googleSuite] = await Promise.all([
    safeQueryPosts(sql),
    safeQueryDownloads7d(sql),
    safeQuerySiteOpens7d(sql),
    fetchGoogleAnalyticsSuite({ sql, env, fetchImpl: fetchImpl || globalThis.fetch }).catch(() => ({
      ga4: { ok: false, configured: false, daily_series: [], channels: [], funnel_events: [] },
      search_console: { ok: false, configured: false, top_queries: [] }
    }))
  ])

  const catalog = buildEnrichedCatalog(catalogMeta.items, posts)
  const { totals: socialTotals, diagnostics } = computeSocialTotals(posts, catalog)
  const health = computeHealth(env)
  const humanCoach = computeHumanContentCoach(posts)
  const optimizationChecks = buildOptimizationChecks({ health, diagnostics, catalog, humanCoach })

  return {
    ok: true,
    generated_at: new Date().toISOString(),
    owner: Boolean(owner),
    catalog,
    reports: {
      game_downloads_7d: gameDownloads7d,
      site_opens_7d: siteOpens7d,
      social_totals: socialTotals,
      ga4: googleSuite.ga4,
      search_console: googleSuite.search_console
    },
    human_coach: humanCoach,
    optimization_checks: optimizationChecks,
    health
  }
}

export async function hubHandler(sql, user, _method, _body, _probe, _request, env, deps = {}) {
  const auth = await authorizeHubUser(sql, user, env)
  if (!auth) {
    return response(403, { error: 'Yetkisiz erişim.' })
  }
  const payload = await buildHubOverview(sql, { owner: auth.owner, env, fetchImpl: deps?.fetchImpl })
  return response(200, payload)
}
