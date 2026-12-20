import assert from 'node:assert/strict'
import hubFn from '../netlify/functions/pinset-hub.mjs'
import {
  hubHandler,
  buildOptimizationChecks,
  computeHumanContentCoach,
  isRealHumanPost,
  GRAPH_API_VERSION,
  GRAPH_API_SUNSET
} from '../netlify/functions/_lib/hub.mjs'
import { resolveInstagramApiBase, fetchInstagramMetrics } from '../netlify/functions/_lib/social-publishers.mjs'
import { buildAuthUrl } from '../netlify/functions/pinset-social-oauth.mjs'

const nowSec = Math.floor(Date.now() / 1000)
const owner = {
  sub: 'owner-1',
  auth_time: nowSec,
  email: 'owner@pinset.test',
  email_verified: true,
  firebase: { sign_in_provider: 'google.com' }
}
const admin = { ...owner, sub: 'admin-1', email: 'admin@pinset.test' }
const editor = { ...owner, sub: 'editor-1', email: 'editor@pinset.test' }
const stranger = { ...owner, sub: 'stranger-1', email: 'stranger@pinset.test' }
const unverified = { ...owner, email_verified: false }
const passwordUser = { ...owner, firebase: { sign_in_provider: 'password' } }

const baseEnv = {
  PINSET_OWNER_EMAIL: owner.email
}

function makeMissingTableError(table) {
  const err = new Error(`relation "${table}" does not exist`)
  err.code = '42P01'
  return err
}

function makeSql({
  admins = [],
  editors = [],
  socialEditors = [],
  missingTables = [],
  posts = [],
  downloads = [],
  campaignOpens = [],
  opens = []
} = {}) {
  const missing = new Set(missingTables)
  return async (strings, ...values) => {
    const query = strings.join(' ').replace(/\s+/g, ' ').trim()
    const checkTable = name => {
      if (missing.has(name)) throw makeMissingTableError(name)
    }
    if (query.includes('FROM pinset_admins')) {
      checkTable('pinset_admins')
      return admins.includes(values[0]) ? [{ '?column?': 1 }] : []
    }
    if (query.includes('FROM pinset_editors')) {
      checkTable('pinset_editors')
      return editors.includes(values[0]) ? [{ '?column?': 1 }] : []
    }
    if (query.includes('FROM pinset_social_editors')) {
      checkTable('pinset_social_editors')
      return socialEditors.includes(values[0]) ? [{ '?column?': 1 }] : []
    }
    if (query.includes('FROM pinset_social_posts')) {
      checkTable('pinset_social_posts')
      return posts
    }
    if (query.includes('FROM pinset_downloads')) {
      checkTable('pinset_downloads')
      return downloads
    }
    if (query.includes('FROM pinset_campaign_opens')) {
      checkTable('pinset_campaign_opens')
      return campaignOpens
    }
    if (query.includes('FROM pinset_opens')) {
      checkTable('pinset_opens')
      return opens
    }
    throw new Error(`Unexpected query in mock SQL: ${query}`)
  }
}

// 1. Wrapper auth & method boundaries
assert.equal((await hubFn(new Request('https://example.org/.netlify/functions/pinset-hub'))).status, 401)
assert.equal((await hubFn(new Request('https://example.org/.netlify/functions/pinset-hub', { method: 'POST' }))).status, 405)

// 2. Role & missing editor table checks
assert.equal((await hubHandler(makeSql(), stranger, 'GET', {}, null, null, baseEnv)).status, 403)
assert.equal((await hubHandler(makeSql(), unverified, 'GET', {}, null, null, baseEnv)).status, 403)
assert.equal((await hubHandler(makeSql(), passwordUser, 'GET', {}, null, null, baseEnv)).status, 403)
assert.equal((await hubHandler(makeSql({ missingTables: ['pinset_admins', 'pinset_editors', 'pinset_social_editors'] }), stranger, 'GET', {}, null, null, baseEnv)).status, 403)

const adminRes = await hubHandler(makeSql({ admins: [admin.email] }), admin, 'GET', {}, null, null, baseEnv)
assert.equal(adminRes.status, 200)
const adminBody = await adminRes.json()
assert.equal(adminBody.ok, true)
assert.equal(adminBody.owner, false)

const socialEditorRes = await hubHandler(
  makeSql({ missingTables: ['pinset_admins', 'pinset_editors'], socialEditors: [editor.email] }),
  editor,
  'GET',
  {},
  null,
  null,
  baseEnv
)
assert.equal(socialEditorRes.status, 200)
assert.equal((await socialEditorRes.json()).owner, false)

// 3. Full catalog 18/18 enrichment + reports + social_totals + optimization_checks + secret safety
const mockPosts = [
  {
    id: 'p-s01-e01',
    slug: 'md-s01-b1-tesis-acildi',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'Bölüm 1 — Tesis Açıldı',
    status: 'yayimlandi',
    live_url: 'https://www.instagram.com/reel/abc/',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4',
    media_type: 'video',
    scheduled_date: '2026-12-20',
    platform_overrides: {
      scheduled_at: '2026-12-20T16:30:00Z',
      youtube_tags: ['pinset', 'mantar', 'besiktas']
    },
    publish_results: {
      instagram_reels: {
        ok: true,
        status: 'published',
        url: 'https://www.instagram.com/reel/abc/',
        metrics: { views: 1200, likes: 110, comments: 14, shares: 9 }
      },
      youtube_shorts: {
        ok: true,
        status: 'published',
        url: 'https://youtube.com/shorts/xyz1',
        metrics: { views: 800, likes: 60, comments: 6, shares: 0 }
      }
    }
  },
  {
    id: 'p-s01-intro',
    slug: 'md-s01-intro-story',
    platform: 'instagram_story',
    target_platforms: ['instagram_story', 'youtube_shorts'],
    title: 'Sezon 1 Tanıtım',
    status: 'planlandi',
    live_url: '',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4',
    media_type: 'video',
    scheduled_date: '2026-12-20',
    platform_overrides: {
      scheduled_at: '2026-12-20T15:30:00Z'
    },
    publish_results: {
      instagram_story: {
        ok: true,
        status: 'published',
        url: 'https://www.instagram.com/stories/pinset.mantar/1/',
        metrics: { views: 300, likes: 0, comments: 5, shares: 2 }
      }
    }
  },
  {
    id: 'p-ad01',
    slug: null,
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'Oyun İçi Tanıtım',
    status: 'yayimlandi',
    live_url: 'https://www.instagram.com/reel/ad01/',
    media_url: 'https://cdn.pinsetmantar.com/social/ad01-oyun-ici-tanitim.mp4',
    media_type: 'video',
    scheduled_date: '2026-12-19',
    platform_overrides: {},
    publish_results: {
      instagram_reels: {
        ok: true,
        status: 'published',
        url: 'https://www.instagram.com/reel/ad01/',
        metrics: { views: 500, likes: 40, comments: 3, shares: 1 }
      }
    }
  },
  {
    id: 'p-in-flight',
    slug: 'md-s01-b2-yari-fiyatina-sabotaj',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'Bölüm 2 — Yarı Fiyatına Sabotaj',
    status: 'planlandi',
    live_url: '',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4',
    media_type: 'video',
    scheduled_date: '2026-12-21',
    platform_overrides: {
      scheduled_at: '2026-12-21T09:30:00Z',
      youtube_tags: ['pinset']
    },
    publish_results: {
      instagram_reels: { ok: true, status: 'preparing', container_id: 'cont_1' }
    }
  },
  {
    id: 'p-draft',
    slug: 'rek02-rifki-gizli-gorev',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels'],
    title: 'Rıfkı Taslak',
    status: 'taslak',
    live_url: '',
    media_url: 'https://cdn.pinsetmantar.com/social/rek02-rifki-gizli-gorev.mp4',
    media_type: 'video',
    scheduled_date: null,
    platform_overrides: {},
    publish_results: {}
  }
]

const secretMeta = 'SUPER_SECRET_META_KEY_DO_NOT_LEAK_99'
const secretGads = 'SUPER_SECRET_GADS_DEV_TOKEN_88'
const secretR2 = 'SUPER_SECRET_R2_KEY_77'

const ownerSql = makeSql({
  posts: mockPosts,
  downloads: [
    { date: '2026-12-20', release: '1.5.3', starts: 12, complete: 10, played: 9, cached: 4, updates: 1, resumed: 0, interrupted: 1, engine: '1000', pack: '2000' }
  ],
  campaignOpens: [
    { date: '2026-12-20', source: 'instagram', campaign: 'md-s01-b1', medium: 'social', launches: 18 }
  ]
})

const ownerEnv = {
  PINSET_OWNER_EMAIL: owner.email,
  pinset_meta_admin_api_key: secretMeta,
  GOOGLE_ADS_DEVELOPER_TOKEN: secretGads,
  R2_ACCOUNT_ID: 'acc_123',
  R2_ACCESS_KEY_ID: 'r2_id_456',
  R2_SECRET_ACCESS_KEY: secretR2
}

const fullRes = await hubHandler(ownerSql, owner, 'GET', {}, null, null, ownerEnv)
assert.equal(fullRes.status, 200)
const fullRaw = await fullRes.text()
assert.equal(fullRaw.includes(secretMeta), false, 'Must never leak Meta admin key')
assert.equal(fullRaw.includes(secretGads), false, 'Must never leak Google Ads token')
assert.equal(fullRaw.includes(secretR2), false, 'Must never leak R2 secret')

const hub = JSON.parse(fullRaw)
assert.equal(hub.ok, true)
assert.equal(hub.owner, true)
assert.equal(hub.catalog.length, 18)

const b1 = hub.catalog.find(i => i.id === 'md-s01-b1-tesis-acildi')
assert.ok(b1)
assert.equal(b1.status, 'yayimlandi')
assert.equal(b1.scheduled_at, '2026-12-20T16:30:00Z')
assert.equal(b1.live_urls.instagram_reels, 'https://www.instagram.com/reel/abc/')
assert.equal(b1.live_urls.youtube_shorts, 'https://youtube.com/shorts/xyz1')
assert.equal(b1.live_urls.tiktok, null)
assert.equal(b1.views, 2000)
assert.equal(b1.views_by_platform.instagram, 1200)
assert.equal(b1.views_by_platform.youtube, 800)

// Matched by cdn_url when slug is null
const ad01 = hub.catalog.find(i => i.id === 'ad01-oyun-ici-tanitim')
assert.equal(ad01.post_id, 'p-ad01')
assert.equal(ad01.views, 500)

// Totals math
const st = hub.reports.social_totals
assert.equal(st.total_posts, 5)
assert.equal(st.published_count, 3) // b1, intro (story live), ad01
assert.equal(st.in_flight_count, 1) // b2 preparing
assert.equal(st.scheduled_count, 0)
assert.equal(st.draft_count, 1) // rek02 draft
assert.equal(st.ig_views, 2000) // 1200 + 300 + 500
assert.equal(st.yt_views, 800)
assert.equal(st.total_views, 2800)
assert.equal(st.total_likes, 210) // 110 + 60 + 40
assert.equal(st.total_comments, 28) // 14 + 6 + 5 + 3
assert.equal(st.ig_yt_parity_pct, 50) // b1 matched (both), ad01 IG only -> 1/2 = 50%
assert.ok(Array.isArray(st.by_series) && st.by_series.length >= 5)
const s1 = st.by_series.find(s => s.series_slug === 'besiktas-mantar-savaslari')
assert.equal(s1.total_videos, 7)
assert.equal(s1.r2_uploaded, 7)
assert.equal(s1.ig_live, 2)
assert.equal(s1.yt_live, 1)

// Health booleans
assert.equal(hub.health.graph_api_version, GRAPH_API_VERSION)
assert.equal(hub.health.graph_api_version, 'v23.0')
assert.equal(hub.health.graph_api_sunset, GRAPH_API_SUNSET)
assert.equal(hub.health.graph_api_sunset, '2027-10-08')
assert.equal(hub.health.has_meta_admin_key, true)
assert.equal(hub.health.has_google_ads_env, true)
assert.equal(hub.health.has_r2_env, true)

// Reports populated
assert.equal(hub.reports.game_downloads_7d.length, 1)
assert.equal(hub.reports.site_opens_7d.length, 1)
assert.equal(hub.reports.site_opens_7d[0].campaign, 'md-s01-b1')

// Optimization checks
const byId = new Map(hub.optimization_checks.map(c => [c.id, c]))
assert.equal(byId.get('graph-api-version')?.severity, 'ok')
assert.ok(byId.get('graph-api-version')?.detail.includes('8 Ekim 2027'))
assert.equal(byId.get('meta-admin-key')?.severity, 'ok')
assert.equal(byId.get('google-ads-env')?.severity, 'ok')
assert.equal(byId.get('ig-yt-parity')?.severity, 'warn')
assert.equal(byId.get('youtube-tags')?.severity, 'warn')
assert.equal(byId.get('story-24h-reminder')?.severity, 'info')
assert.equal(byId.get('r2-catalog-sync')?.severity, 'info') // 2 active videos not yet in R2 (2 archived excluded)
assert.equal(byId.get('r2-catalog-sync')?.title, '2 aktif video henüz R2 CDN listesinde değil')
assert.equal(byId.get('r2-catalog-sync')?.detail.includes('2 arşiv/revize videosu hariç'), true)

// 3b. Inactive posts (arsiv, deleted, live-*) must NOT trigger youtube-tags warning
const inactiveOnlyRes = await hubHandler(
  makeSql({
    posts: [
      {
        id: 'p-active-tagged',
        slug: 'md-s01-b1-tesis-acildi',
        platform: 'youtube_shorts',
        target_platforms: ['youtube_shorts'],
        title: 'Aktif Etiketli',
        status: 'yayimlandi',
        live_url: 'https://youtube.com/shorts/ok1',
        media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4',
        media_type: 'video',
        scheduled_date: '2026-12-20',
        platform_overrides: { youtube_tags: ['pinset'] },
        publish_results: { youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/ok1' } }
      },
      {
        id: 'p-arsiv-no-tags',
        slug: 'old-arsiv-video',
        platform: 'youtube_shorts',
        target_platforms: ['youtube_shorts'],
        title: 'Arşiv Video',
        status: 'arsiv',
        live_url: '',
        media_url: '',
        media_type: 'video',
        scheduled_date: null,
        platform_overrides: {},
        publish_results: {}
      },
      {
        id: 'p-deleted-no-tags',
        slug: 'old-deleted-video',
        platform: 'youtube_shorts',
        target_platforms: ['youtube_shorts'],
        title: 'Silinen Video',
        status: 'deleted',
        live_url: '',
        media_url: '',
        media_type: 'video',
        scheduled_date: null,
        platform_overrides: {},
        publish_results: {}
      },
      {
        id: 'p-live-superseded',
        slug: 'live-youtube_shorts-old123',
        platform: 'youtube_shorts',
        target_platforms: ['youtube_shorts'],
        title: 'Superseded Live YT',
        status: 'yayimlandi',
        live_url: 'https://youtube.com/shorts/old123',
        media_url: '',
        media_type: 'video',
        scheduled_date: null,
        platform_overrides: {},
        publish_results: { youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/old123' } }
      }
    ]
  }),
  owner,
  'GET',
  {},
  null,
  null,
  ownerEnv
)
const inactiveOnlyHub = await inactiveOnlyRes.json()
const inactiveChecks = new Map(inactiveOnlyHub.optimization_checks.map(c => [c.id, c]))
assert.equal(inactiveChecks.get('youtube-tags')?.severity, 'ok')

// 3c. buildOptimizationChecks emits 'ok' when all active non-archive non-REVISE videos are on R2 CDN
const allActiveR2Checks = buildOptimizationChecks({
  health: {
    graph_api_version: GRAPH_API_VERSION,
    graph_api_sunset: GRAPH_API_SUNSET,
    has_meta_admin_key: true,
    has_google_ads_env: false,
    has_r2_env: true
  },
  diagnostics: { parityGapTitles: [], missingYtTagsTitles: [], activeStoryCount: 0 },
  catalog: [
    { category: 'diziler', qa_status: 'PASS', cdn_url: 'https://cdn.pinsetmantar.com/social/s1.mp4' },
    { category: 'tanitimlar', qa_status: 'PASS', cdn_url: 'https://cdn.pinsetmantar.com/social/ad01.mp4' },
    { category: 'tanitimlar', qa_status: 'REVISE', cdn_url: null },
    { category: 'reklamlar', qa_status: 'REVISE', cdn_url: null },
    { category: 'arsiv', qa_status: 'PASS', cdn_url: null },
    { category: 'arsiv', qa_status: 'PASS', cdn_url: null }
  ]
})
const allActiveR2ById = new Map(allActiveR2Checks.map(c => [c.id, c]))
assert.equal(allActiveR2ById.get('r2-catalog-sync')?.severity, 'ok')
assert.equal(allActiveR2ById.get('r2-catalog-sync')?.title, 'Tüm aktif videolar R2 CDN üzerinde hazır')
assert.equal(allActiveR2ById.get('r2-catalog-sync')?.detail.includes('4 arşiv/revize videosu hariç'), true)
assert.equal(allActiveR2ById.get('google-ads-env')?.severity, 'info')
assert.equal(allActiveR2ById.get('google-ads-env')?.title, 'Google Ads v26 beklemede (isteğe bağlı)')

// 4. Graceful fallback when pinset_downloads, pinset_opens, pinset_campaign_opens, pinset_social_posts are missing
const fallbackRes = await hubHandler(
  makeSql({ missingTables: ['pinset_social_posts', 'pinset_downloads', 'pinset_campaign_opens', 'pinset_opens'] }),
  owner,
  'GET',
  {},
  null,
  null,
  { PINSET_OWNER_EMAIL: owner.email }
)
assert.equal(fallbackRes.status, 200)
const fb = await fallbackRes.json()
assert.equal(fb.catalog.length, 18)
assert.deepEqual(fb.reports.game_downloads_7d, [])
assert.deepEqual(fb.reports.site_opens_7d, [])
assert.equal(fb.reports.social_totals.total_posts, 0)
assert.equal(fb.reports.social_totals.ig_yt_parity_pct, 100)
assert.equal(fb.health.has_meta_admin_key, false)
assert.equal(fb.health.has_google_ads_env, false)
assert.equal(fb.health.has_r2_env, false)
const fbChecks = new Map(fb.optimization_checks.map(c => [c.id, c]))
assert.equal(fbChecks.get('meta-admin-key')?.severity, 'warn')
assert.equal(fbChecks.get('google-ads-env')?.severity, 'info')
assert.equal(fbChecks.get('google-ads-env')?.title, 'Google Ads v26 beklemede (isteğe bağlı)')

// Fallback from pinset_campaign_opens -> pinset_opens
const opensFallbackRes = await hubHandler(
  makeSql({
    missingTables: ['pinset_campaign_opens'],
    opens: [{ date: '2026-12-20', source: 'site', campaign: '', medium: '', launches: 7 }]
  }),
  owner,
  'GET',
  {},
  null,
  null,
  baseEnv
)
const opensFb = await opensFallbackRes.json()
assert.equal(opensFb.reports.site_opens_7d.length, 1)
assert.equal(opensFb.reports.site_opens_7d[0].source, 'site')

// 5. Meta Graph API v23.0 defaults & views->plays,reach fallback
assert.equal(resolveInstagramApiBase({}, {}), 'https://graph.instagram.com/v23.0')
assert.equal(resolveInstagramApiBase({}, { meta_login_config_id: '123' }), 'https://graph.facebook.com/v23.0')

const seenMetricCalls = []
const legacyMetrics = await fetchInstagramMetrics({
  accessToken: 'tok',
  mediaId: 'm_legacy',
  fetchImpl: async url => {
    seenMetricCalls.push(url)
    if (url.includes('metric=views,likes,comments,shares')) {
      return new Response(JSON.stringify({ error: { code: 100, message: 'invalid metric' } }), { status: 400 })
    }
    if (url.includes('metric=views&')) {
      return new Response(JSON.stringify({ error: { code: 100, message: 'invalid metric' } }), { status: 400 })
    }
    if (url.includes('metric=plays,reach')) {
      return new Response(JSON.stringify({ data: [{ name: 'plays', values: [{ value: 432 }] }, { name: 'reach', values: [{ value: 300 }] }] }), { status: 200 })
    }
    return new Response(JSON.stringify({ like_count: 15, comments_count: 2 }), { status: 200 })
  }
})
assert.equal(legacyMetrics.ok, true)
assert.equal(legacyMetrics.views, 432)
assert.equal(legacyMetrics.likes, 15)
assert.equal(legacyMetrics.comments, 2)
assert.equal(seenMetricCalls[0].startsWith('https://graph.instagram.com/v23.0/'), true)
assert.equal(seenMetricCalls.some(u => u.includes('metric=views,likes,comments,shares')), true)
assert.equal(seenMetricCalls.some(u => u.includes('metric=plays,reach')), true)

// 6. GOOGLE_ADS_ENABLE_SCOPE flag on YouTube OAuth URL
const ytDefaultUrl = new URL(buildAuthUrl({
  provider: 'youtube',
  state: 'st1',
  redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
  env: { YOUTUBE_CLIENT_ID: 'yt-client-id' }
}))
assert.equal(ytDefaultUrl.searchParams.get('scope')?.includes('adwords'), false)

const ytAdsUrl = new URL(buildAuthUrl({
  provider: 'youtube',
  state: 'st2',
  redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
  env: { YOUTUBE_CLIENT_ID: 'yt-client-id', GOOGLE_ADS_ENABLE_SCOPE: '1' }
}))
assert.equal(ytAdsUrl.searchParams.get('scope')?.includes('https://www.googleapis.com/auth/adwords'), true)

// 7. Wave 12 — Real-Human Video Coach & Anti-Ban Daily Telemetry
const fixedNowMs = Date.parse('2026-12-20T15:00:00Z') // 2026-12-20 18:00 TRT

// 7a. Animated catalog posts NEVER falsely count as real human (even if pillar is 'Gerçek Tesis')
const animatedOnlyPosts = [
  {
    id: 'anim-1',
    slug: 'md-s01-b1-tesis-acildi',
    pillar: 'Gerçek Tesis',
    status: 'yayimlandi',
    scheduled_date: '2026-12-20',
    platform_overrides: { scheduled_at: '2026-12-20T10:00:00Z' },
    publish_results: {
      instagram_reels: { ok: true, status: 'published', published_at: '2026-12-20T10:00:00Z' }
    }
  },
  {
    id: 'anim-2',
    slug: 'rek02-rifki-gizli-gorev',
    pillar: 'Kurucu Notu',
    status: 'planlandi',
    scheduled_date: '2026-12-20',
    platform_overrides: { scheduled_at: '2026-12-20T16:30:00Z' },
    publish_results: {}
  },
  {
    id: 'anim-deleted-human',
    slug: 'gercek-silinmis',
    pillar: 'Gerçek Tesis',
    status: 'deleted',
    platform_overrides: { has_real_human: true },
    publish_results: {
      instagram_reels: { ok: true, status: 'published', published_at: '2026-12-20T09:00:00Z' }
    }
  },
  {
    id: 'anim-arsiv-human',
    slug: 'gercek-arsiv',
    pillar: 'Gerçek Tesis',
    status: 'arsiv',
    platform_overrides: { has_real_human: true },
    publish_results: {
      instagram_reels: { ok: true, status: 'published', published_at: '2026-12-20T09:30:00Z' }
    }
  }
]
assert.equal(isRealHumanPost(animatedOnlyPosts[0]), false)
assert.equal(isRealHumanPost(animatedOnlyPosts[1]), false)
assert.equal(
  isRealHumanPost({
    slug: 'custom-besiktas-vlog',
    pillar: 'Gerçek Tesis',
    platform_overrides: { has_real_human: false }
  }),
  false
)
assert.equal(
  isRealHumanPost({
    slug: 'custom-besiktas-vlog',
    pillar: 'Gerçek Tesis',
    platform_overrides: { content_format: 'animation_story' }
  }),
  false
)
assert.equal(
  isRealHumanPost({
    slug: 'custom-besiktas-vlog',
    pillar: 'Gerçek Tesis',
    platform_overrides: {}
  }),
  true
)

const missingCoach = computeHumanContentCoach(animatedOnlyPosts, fixedNowMs)
assert.equal(missingCoach.today_trt, '2026-12-20')
assert.equal(missingCoach.status, 'missing')
assert.equal(missingCoach.real_human_today_published, 0)
assert.equal(missingCoach.real_human_today_scheduled, 0)
assert.equal(missingCoach.real_human_last_7d, 0)
assert.equal(missingCoach.days_since_real_human, null)
assert.equal(missingCoach.automated_today_count, 2)
assert.equal(missingCoach.automated_daily_cap, 1)
assert.equal(missingCoach.headline, 'Bugün henüz gerçek insan videosu paylaşmadınız!')

const missingCoachChecks = new Map(
  buildOptimizationChecks({
    health: {
      graph_api_version: GRAPH_API_VERSION,
      graph_api_sunset: GRAPH_API_SUNSET,
      has_meta_admin_key: true,
      has_google_ads_env: false,
      has_r2_env: true
    },
    diagnostics: { parityGapTitles: [], missingYtTagsTitles: [], activeStoryCount: 0 },
    catalog: [],
    humanCoach: missingCoach
  }).map(c => [c.id, c])
)
assert.equal(missingCoachChecks.get('daily-real-human-video')?.severity, 'warn')
assert.equal(missingCoachChecks.get('daily-real-human-video')?.action_tab, 'reports')
assert.equal(missingCoachChecks.get('daily-antiban-cap')?.severity, 'warn')
assert.equal(missingCoachChecks.get('daily-antiban-cap')?.title, 'İnsan yüzüsüz günlük limit aşıldı (2/1)')

// 7b. Real-human post published today (checking UTC->TRT midnight rollover: 2026-12-19T22:30:00Z = 2026-12-20 01:30 TRT)
const doneCoach = computeHumanContentCoach([
  {
    id: 'human-today',
    slug: 'besiktas-dukkan-gezisi',
    pillar: 'Mantar Bilimi',
    status: 'yayimlandi',
    platform_overrides: { has_real_human: true, content_format: 'real_human_camera' },
    publish_results: {
      instagram_reels: { ok: true, status: 'published', published_at: '2026-12-19T22:30:00Z' }
    }
  },
  {
    id: 'anim-safe-1',
    slug: 'md-s01-b2-yari-fiyatina-sabotaj',
    pillar: 'Karakter Skeçi',
    status: 'planlandi',
    scheduled_date: '2026-12-20',
    platform_overrides: { scheduled_at: '2026-12-20T16:30:00Z', content_format: 'animation_story' },
    publish_results: {}
  }
], fixedNowMs)
assert.equal(doneCoach.status, 'done')
assert.equal(doneCoach.real_human_today_published, 1)
assert.equal(doneCoach.real_human_today_scheduled, 0)
assert.equal(doneCoach.real_human_last_7d, 1)
assert.equal(doneCoach.days_since_real_human, 0)
assert.equal(doneCoach.automated_today_count, 1)
assert.equal(doneCoach.headline, 'Harika! Bugün gerçek insan videonuz yayında')

const doneChecks = new Map(
  buildOptimizationChecks({
    health: {
      graph_api_version: GRAPH_API_VERSION,
      graph_api_sunset: GRAPH_API_SUNSET,
      has_meta_admin_key: true,
      has_google_ads_env: false,
      has_r2_env: true
    },
    diagnostics: { parityGapTitles: [], missingYtTagsTitles: [], activeStoryCount: 0 },
    catalog: [],
    humanCoach: doneCoach
  }).map(c => [c.id, c])
)
assert.equal(doneChecks.get('daily-real-human-video')?.severity, 'ok')
assert.equal(doneChecks.get('daily-antiban-cap')?.severity, 'ok')
assert.equal(doneChecks.get('daily-antiban-cap')?.title, 'Temmuz 2026 Anti-Ban günlük ritmi güvenli (1/1)')

// 7c. Real-human post scheduled today + previous hybrid_gameplay 3 days ago
const scheduledCoach = computeHumanContentCoach([
  {
    id: 'human-sched',
    slug: 'naylon-poset-testi',
    pillar: 'Mantar Bilimi',
    status: 'planlandi',
    scheduled_date: '2026-12-20',
    platform_overrides: { has_real_human: true, scheduled_at: '2026-12-20T16:30:00Z' },
    publish_results: {}
  },
  {
    id: 'human-3d-ago',
    slug: 'oyun-kamera-split',
    pillar: 'Oyun vs Gerçek',
    status: 'yayimlandi',
    platform_overrides: { content_format: 'hybrid_gameplay' },
    publish_results: {
      youtube_shorts: { ok: true, status: 'published', published_at: '2026-12-17T14:00:00Z' }
    }
  }
], fixedNowMs)
assert.equal(scheduledCoach.status, 'scheduled')
assert.equal(scheduledCoach.real_human_today_published, 0)
assert.equal(scheduledCoach.real_human_today_scheduled, 1)
assert.equal(scheduledCoach.real_human_last_7d, 1)
assert.equal(scheduledCoach.days_since_real_human, 3)
assert.equal(scheduledCoach.automated_today_count, 0)
assert.equal(scheduledCoach.headline, 'Bugün için gerçek insan videonuz planlandı')

const scheduledChecks = new Map(
  buildOptimizationChecks({
    health: {
      graph_api_version: GRAPH_API_VERSION,
      graph_api_sunset: GRAPH_API_SUNSET,
      has_meta_admin_key: true,
      has_google_ads_env: false,
      has_r2_env: true
    },
    diagnostics: { parityGapTitles: [], missingYtTagsTitles: [], activeStoryCount: 0 },
    catalog: [],
    humanCoach: scheduledCoach
  }).map(c => [c.id, c])
)
assert.equal(scheduledChecks.get('daily-real-human-video')?.severity, 'info')
assert.equal(scheduledChecks.get('daily-real-human-video')?.action_tab, 'posts')

// 7d. Hub handler response includes human_coach and daily checks
assert.ok(hub.human_coach && typeof hub.human_coach === 'object')
assert.equal(hub.human_coach.automated_daily_cap, 1)
assert.ok(byId.has('daily-real-human-video'))
assert.ok(byId.has('daily-antiban-cap'))
assert.ok(byId.has('ga4-analytics-env'))

// 8. OAuth URL includes GA4 + Search Console scopes when GOOGLE_ANALYTICS_ENABLE_SCOPE=1
{
  const urlStr = buildAuthUrl({
    provider: 'youtube',
    state: 'st-ga4',
    redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
    env: {
      YOUTUBE_CLIENT_ID: 'yt-cid',
      GOOGLE_ADS_ENABLE_SCOPE: '1',
      GOOGLE_ANALYTICS_ENABLE_SCOPE: '1'
    }
  })
  const scope = new URL(urlStr).searchParams.get('scope') || ''
  assert.ok(scope.includes('https://www.googleapis.com/auth/adwords'))
  assert.ok(scope.includes('https://www.googleapis.com/auth/analytics.readonly'))
  assert.ok(scope.includes('https://www.googleapis.com/auth/webmasters.readonly'))
}

// 9. GA4 Data API v1beta + Search Console v3 live suite inside hubHandler (zero secret leaks)
{
  const gaRefresh = '1//0gGA4_SUPER_SECRET_REFRESH'
  const gaSecret = 'YT_CLIENT_SECRET_GA4_999'
  const gaAccess = 'ya29.GA4_ACCESS_SECRET_999'
  const gaEnv = {
    PINSET_OWNER_EMAIL: owner.email,
    GA4_PROPERTY_ID: '571045154',
    GSC_SITE_URL: 'sc-domain:pinsetmantar.com',
    GOOGLE_ANALYTICS_REFRESH_TOKEN: gaRefresh,
    YOUTUBE_CLIENT_ID: 'yt-cid',
    YOUTUBE_CLIENT_SECRET: gaSecret
  }
  const gaRes = await hubHandler(ownerSql, owner, 'GET', {}, null, null, gaEnv, {
    fetchImpl: async (url, init) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        return new Response(JSON.stringify({ access_token: gaAccess, expires_in: 3600 }), { status: 200 })
      }
      if (url.endsWith('/properties/571045154:runRealtimeReport')) {
        return new Response(JSON.stringify({ rows: [{ metricValues: [{ value: '3' }] }] }), { status: 200 })
      }
      if (url.endsWith('/properties/571045154:runReport')) {
        const body = JSON.parse(init.body)
        const dim = body?.dimensions?.[0]?.name
        if (dim === 'date') {
          return new Response(JSON.stringify({
            rows: [
              { dimensionValues: [{ value: '20261219' }], metricValues: [{ value: '40' }, { value: '52' }, { value: '110' }, { value: '300' }, { value: '8' }] },
              { dimensionValues: [{ value: '20261220' }], metricValues: [{ value: '54' }, { value: '68' }, { value: '140' }, { value: '420' }, { value: '12' }] }
            ]
          }), { status: 200 })
        }
        if (dim === 'sessionDefaultChannelGroup') {
          return new Response(JSON.stringify({
            rows: [
              { dimensionValues: [{ value: 'Organic Social' }], metricValues: [{ value: '75' }, { value: '60' }, { value: '15' }] },
              { dimensionValues: [{ value: 'Direct' }], metricValues: [{ value: '45' }, { value: '34' }, { value: '5' }] }
            ]
          }), { status: 200 })
        }
        if (dim === 'eventName') {
          return new Response(JSON.stringify({
            rows: [
              { dimensionValues: [{ value: 'site_play_cta_click' }], metricValues: [{ value: '30' }, { value: '26' }] },
              { dimensionValues: [{ value: 'game_launch_ready' }], metricValues: [{ value: '22' }, { value: '19' }] },
              { dimensionValues: [{ value: 'first_harvest' }], metricValues: [{ value: '12' }, { value: '11' }] }
            ]
          }), { status: 200 })
        }
      }
      if (url.includes('/searchAnalytics/query')) {
        const body = JSON.parse(init.body)
        if (Array.isArray(body?.dimensions) && body.dimensions[0] === 'query') {
          return new Response(JSON.stringify({
            rows: [{ keys: ['pinset mantar'], clicks: 14, impressions: 120, ctr: 0.1167, position: 3.4 }]
          }), { status: 200 })
        }
        return new Response(JSON.stringify({
          rows: [{ clicks: 18, impressions: 210, ctr: 0.0857, position: 4.2 }]
        }), { status: 200 })
      }
      throw new Error(`Unexpected GA4/GSC URL: ${url}`)
    }
  })
  assert.equal(gaRes.status, 200)
  const gaRaw = await gaRes.text()
  assert.equal(gaRaw.includes(gaRefresh), false)
  assert.equal(gaRaw.includes(gaSecret), false)
  assert.equal(gaRaw.includes(gaAccess), false)
  const gaBody = JSON.parse(gaRaw)
  assert.equal(gaBody.health.has_ga4_env, true)
  assert.equal(gaBody.health.has_gsc_env, true)
  assert.equal(gaBody.reports.ga4.ok, true)
  assert.equal(gaBody.reports.ga4.realtime_active_users, 3)
  assert.equal(gaBody.reports.ga4.summary.active_users, 94)
  assert.equal(gaBody.reports.ga4.summary.key_events, 20)
  assert.equal(gaBody.reports.ga4.daily_series[0].date, '2026-12-19')
  assert.equal(gaBody.reports.ga4.channels[0].channel, 'Organic Social')
  assert.equal(gaBody.reports.ga4.funnel_events.find(e => e.event_name === 'first_harvest')?.count, 12)
  assert.equal(gaBody.reports.search_console.ok, true)
  assert.equal(gaBody.reports.search_console.summary.clicks, 18)
  assert.equal(gaBody.reports.search_console.top_queries[0].query, 'pinset mantar')
}

console.log('HUB_TESTS_OK')
