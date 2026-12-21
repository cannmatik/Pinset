import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import socialFn from '../netlify/functions/pinset-social.mjs'
import { social, assertSafeWebhookTarget, validateHttpsUrl, buildUtmUrl, isPublicIp } from '../netlify/functions/_lib/social.mjs'
import { feed } from '../netlify/functions/_lib/content.mjs'
import { recordOpen } from '../netlify/functions/pinset-open.mjs'
import openFn from '../netlify/functions/pinset-open.mjs'
import {
  encryptJson,
  decryptJson,
  signOAuthState,
  verifyOAuthState,
  presignR2Put
} from '../netlify/functions/_lib/social-crypto.mjs'
import {
  buildAuthUrl,
  handleOAuthCallback
} from '../netlify/functions/pinset-social-oauth.mjs'
import {
  formatShortsTitle,
  sanitizeYouTubeTags,
  publishMultiPlatform,
  publishInstagramReels,
  publishYouTubeShorts,
  deleteYouTubeVideo,
  deleteInstagramMediaAttempt,
  finalizeInstagramContainer,
  resolveInstagramApiBase,
  fetchInstagramMediaList,
  fetchInstagramMetrics,
  fetchYouTubeChannelVideos,
  fetchYouTubeMetrics,
  fetchTikTokMetrics,
  setupYouTubeChannelBranding
} from '../netlify/functions/_lib/social-publishers.mjs'
import { R2_CATALOG_POSTS, DEFAULT_YOUTUBE_TAGS, KNOWN_IG_SHORTCODE_TO_SLUG, getPublisherApiEnv, backfillYouTubeTags, syncPublishedPostMetrics } from '../netlify/functions/_lib/social.mjs'
import { runScheduledSocialTick, ensureSeason1ReleaseSetup, config as schedulerConfig } from '../netlify/functions/pinset-social-scheduler.mjs'
import {
  getPlatformPublishInfo,
  getPostPublishBucket,
  getPostStatusSummary,
  hasProcessingInstagram
} from '../web/admin/social-studio/src/constants.js'

const owner = {
  sub: 'owner-1',
  auth_time: Math.floor(Date.now() / 1000),
  email: 'owner@example.org',
  email_verified: true,
  firebase: { sign_in_provider: 'google.com' }
}
const editor = { ...owner, sub: 'editor-1', email: 'editor@example.org' }
const stranger = { ...owner, sub: 'stranger-1', email: 'stranger@example.org' }
process.env.PINSET_OWNER_EMAIL = owner.email

// 1. Auth boundary on handler wrapper
assert.equal((await socialFn(new Request('https://example.org'))).status, 401)
assert.equal((await socialFn(new Request('https://example.org', { method: 'DELETE' }))).status, 405)
assert.equal((await openFn(new Request('https://example.org', { method: 'GET' }))).status, 405)
assert.equal((await openFn(new Request('https://example.org', {
  method: 'POST',
  headers: { Origin: 'https://other.example.org', 'Content-Type': 'application/json' },
  body: JSON.stringify({ source: 'site' })
}))).status, 403)

// 2. SSRF & URL security tests
assert.equal(isPublicIp('8.8.8.8'), true)
assert.equal(isPublicIp('127.0.0.1'), false)
assert.equal(isPublicIp('10.0.0.1'), false)
assert.equal(isPublicIp('172.16.0.5'), false)
assert.equal(isPublicIp('192.168.1.1'), false)
assert.equal(isPublicIp('169.254.169.254'), false)
assert.equal(isPublicIp('100.64.0.1'), false)
assert.equal(isPublicIp('::1'), false)
assert.equal(isPublicIp('fc00::1'), false)
assert.equal(isPublicIp('fe80::1'), false)
assert.equal(isPublicIp('::ffff:127.0.0.1'), false)
assert.equal(isPublicIp('::ffff:7f00:1'), false)

for (const bad of [
  'http://hook.example.com/a',
  'https://localhost/hook',
  'https://127.0.0.1/hook',
  'https://169.254.169.254/latest/meta-data',
  'https://10.0.0.5/hook',
  'https://192.168.1.10/hook',
  'https://[::1]/hook',
  'https://2130706433/hook',
  'https://0x7f000001/hook',
  'https://user:pass@hook.example.com/a',
  'https://hook.example.com:8443/a',
  'https://service.internal/a',
  'https://printer.local/a',
  'javascript:alert(1)'
]) {
  assert.equal(validateHttpsUrl(bad, { allowEmpty: false, blockPrivateHost: true }), null, `Should block ${bad}`)
}
assert.equal(validateHttpsUrl('https://hook.eu1.make.com/abc123', { allowEmpty: false, blockPrivateHost: true }), 'https://hook.eu1.make.com/abc123')

const dnsRebind = await assertSafeWebhookTarget('https://rebind.example.com/hook', async () => [{ address: '127.0.0.1' }])
assert.equal(dnsRebind.ok, false)
const dnsPublic = await assertSafeWebhookTarget('https://hook.eu1.make.com/abc', async () => [{ address: '34.250.1.1' }])
assert.equal(dnsPublic.ok, true)

// UTM builder
assert.equal(
  buildUtmUrl('instagram_reels', 'İlk Pinset W1!'),
  'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=social&utm_campaign=ilk-pinset-w1'
)

// 3. In-memory mock DB for pinset-social, pinset-feed, pinset-open
const editors = new Set([editor.email])
const profiles = new Map([
  ['instagram', { platform: 'instagram', handle: '@pinset.mantar', profile_url: 'https://www.instagram.com/pinset.mantar/', bio_link: '', tagline: 'Reels', webhook_url: 'https://hook.eu1.make.com/secret', is_active: true, updated_at: '2026-12-19T00:00:00Z' }],
  ['tiktok', { platform: 'tiktok', handle: '@pinset.mantar', profile_url: 'https://www.tiktok.com/@pinset.mantar', bio_link: '', tagline: 'Video', webhook_url: '', is_active: true, updated_at: '2026-12-19T00:00:00Z' }],
  ['youtube', { platform: 'youtube', handle: 'Pinset Mantar', profile_url: 'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg', bio_link: '', tagline: 'Shorts', webhook_url: '', is_active: true, updated_at: '2026-12-19T00:00:00Z' }],
  ['x', { platform: 'x', handle: '', profile_url: '', bio_link: '', tagline: '', webhook_url: '', is_active: false, updated_at: '2026-12-19T00:00:00Z' }]
])
const socialPosts = new Map()
const connections = new Map()
const blogPosts = [{ id: randomUUID(), title: 'İlk yazı', category: 'Hazırlık', section: 'gunluk', body: 'Merhaba', date: '2026-12-19', photos: [] }]
let marketing = { ga4_measurement_id: 'G-0SJPHFD1Z8', meta_pixel_id: '', tiktok_pixel_id: '' }
const opens = new Map()
const campaignOpens = new Map()

const sql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.startsWith('SELECT 1 FROM pinset_editors')) return editors.has(vals[0]) ? [{}] : []
  if (q.startsWith('SELECT platform, handle, profile_url, bio_link, tagline, webhook_url')) {
    return [...profiles.values()]
  }
  if (q.startsWith('SELECT platform, handle, profile_url, bio_link, tagline, is_active FROM pinset_social_profiles')) {
    return [...profiles.values()].filter(p => p.is_active)
  }
  if (q.startsWith('SELECT platform, handle, profile_url, bio_link, webhook_url FROM pinset_social_profiles')) {
    const p = profiles.get(vals[0])
    return p ? [p] : []
  }
  if (q.startsWith('INSERT INTO pinset_social_profiles')) {
    if (q.includes('(platform, handle, profile_url, bio_link, tagline, webhook_url,')) {
      const [platform, handle, profile_url, bio_link, tagline, webhook_url, is_active] = vals
      const row = { platform, handle, profile_url, bio_link, tagline, webhook_url, is_active, updated_at: new Date().toISOString() }
      profiles.set(platform, row)
      return [row]
    }
    const [platform, handle, profile_url, bio_link, tagline, is_active] = vals
    const prev = profiles.get(platform) || { webhook_url: '' }
    const row = { platform, handle, profile_url, bio_link, tagline, webhook_url: prev.webhook_url, is_active, updated_at: new Date().toISOString() }
    profiles.set(platform, row)
    return [row]
  }
  if (q.startsWith('SELECT id, slug, week, day, platform')) {
    if (q.includes('WHERE id =')) {
      const p = socialPosts.get(vals[0])
      return p ? [{ ...p, scheduled_date_text: p.scheduled_date || '' }] : []
    }
    if (q.includes("status = 'planlandi'")) {
      return [...socialPosts.values()]
        .filter(p => p.status === 'planlandi' || JSON.stringify(p.publish_results || {}).includes('processing'))
        .map(p => ({ ...p, scheduled_date_text: p.scheduled_date || '' }))
    }
    return [...socialPosts.values()].map(p => ({ ...p, scheduled_date_text: p.scheduled_date || '' }))
  }
  if (q.startsWith('SELECT id, platform, pillar, title, hook, caption')) {
    return [...socialPosts.values()].filter(p => p.featured_on_site && p.status === 'yayimlandi')
  }
  if (q.startsWith('INSERT INTO pinset_social_posts')) {
    const hasNullSlug = q.includes('VALUES ( NULL,')
    const offset = hasNullSlug ? 0 : 1
    const slug = hasNullSlug ? null : vals[0]
    if (slug && q.includes('ON CONFLICT (slug) DO UPDATE')) {
      const [itemSlug, platform, pillar, title, caption, hashtags, campaign_slug, target_platforms, media_url, overridesJson] = vals
      for (const existing of socialPosts.values()) {
        if (existing.slug === itemSlug) {
          existing.title = title
          existing.caption = caption
          existing.hashtags = hashtags
          existing.target_platforms = target_platforms
          existing.media_url = media_url
          existing.media_type = 'video'
          existing.platform_overrides = JSON.parse(overridesJson || '{}')
          existing.edited = new Date().toISOString()
          return [{ id: existing.id }]
        }
      }
      const created = {
        id: randomUUID(),
        slug: itemSlug, week: null, day: null, platform, pillar, title,
        hook: '', visual_brief: '', script: '', caption, hashtags, campaign_slug,
        scheduled_date: null, status: 'hazir', live_url: '', featured_on_site: false,
        target_platforms, media_url, media_type: 'video', cover_url: '',
        platform_overrides: JSON.parse(overridesJson || '{}'),
        publish_results: {}, webhook_last_sent_at: null, revision: 1,
        edited: new Date().toISOString()
      }
      socialPosts.set(created.id, created)
      return [{ id: created.id }]
    }
    if (slug && q.includes('ON CONFLICT (slug) DO NOTHING')) {
      for (const existing of socialPosts.values()) {
        if (existing.slug === slug) return []
      }
    }
    const hasNewCols = q.includes('target_platforms')
    const row = {
      id: randomUUID(),
      slug,
      week: vals[offset],
      day: vals[offset + 1],
      platform: vals[offset + 2],
      pillar: vals[offset + 3],
      title: vals[offset + 4],
      hook: vals[offset + 5],
      visual_brief: vals[offset + 6],
      script: vals[offset + 7],
      caption: vals[offset + 8],
      hashtags: vals[offset + 9],
      campaign_slug: vals[offset + 10],
      scheduled_date: vals[offset + 11],
      status: vals[offset + 12],
      live_url: vals[offset + 13],
      featured_on_site: vals[offset + 14],
      target_platforms: hasNewCols ? vals[offset + 15] : [],
      media_url: hasNewCols ? vals[offset + 16] : '',
      media_type: hasNewCols ? vals[offset + 17] : '',
      cover_url: hasNewCols ? vals[offset + 18] : '',
      platform_overrides: hasNewCols ? JSON.parse(vals[offset + 19] || '{}') : {},
      publish_results: {},
      webhook_last_sent_at: null,
      revision: 1,
      edited: new Date().toISOString()
    }
    socialPosts.set(row.id, row)
    return [{ ...row, scheduled_date_text: row.scheduled_date || '' }]
  }
  if (q.startsWith('UPDATE pinset_social_posts SET webhook_last_sent_at')) {
    const p = socialPosts.get(vals[0])
    if (p) p.webhook_last_sent_at = new Date().toISOString()
    return p ? [{ id: p.id }] : []
  }
  if (q.startsWith('UPDATE pinset_social_posts SET publish_results')) {
    const literalPublished = q.includes("status = 'yayimlandi'")
    const publishResultsJson = vals[0]
    const status = literalPublished ? 'yayimlandi' : vals[1]
    const liveUrl = literalPublished ? vals[1] : vals[2]
    const id = literalPublished ? vals[2] : vals[3]
    const p = socialPosts.get(id)
    if (!p) return []
    const updated = {
      ...p,
      publish_results: JSON.parse(publishResultsJson || '{}'),
      status,
      live_url: liveUrl,
      edited: new Date().toISOString()
    }
    socialPosts.set(id, updated)
    return [{ ...updated, scheduled_date_text: updated.scheduled_date || '' }]
  }
  if (q.startsWith('UPDATE pinset_social_posts SET caption =')) {
    const [caption, hashtags, overridesJson, id] = vals
    const p = socialPosts.get(id)
    if (!p) return []
    const updated = {
      ...p,
      caption,
      hashtags,
      platform_overrides: JSON.parse(overridesJson || '{}'),
      revision: (p.revision || 1) + 1,
      edited: new Date().toISOString()
    }
    socialPosts.set(id, updated)
    return [{ ...updated, scheduled_date_text: updated.scheduled_date || '' }]
  }
  if (q.startsWith('UPDATE pinset_social_posts SET platform_overrides')) {
    const [overridesJson, id] = vals
    const p = socialPosts.get(id)
    if (!p) return []
    const updated = {
      ...p,
      platform_overrides: JSON.parse(overridesJson || '{}'),
      edited: new Date().toISOString()
    }
    socialPosts.set(id, updated)
    return [{ id: p.id }]
  }
  if (q.startsWith('UPDATE pinset_social_posts SET')) {
    const hasNewCols = q.includes('target_platforms')
    const id = hasNewCols ? vals[21] : vals[16]
    const rev = hasNewCols ? vals[22] : vals[17]
    const p = socialPosts.get(id)
    if (!p || p.revision !== rev) return []
    const updated = {
      ...p,
      slug: vals[0], week: vals[1], day: vals[2], platform: vals[3], pillar: vals[4],
      title: vals[5], hook: vals[6], visual_brief: vals[7], script: vals[8], caption: vals[9],
      hashtags: vals[10], campaign_slug: vals[11], scheduled_date: vals[12], status: vals[13],
      live_url: vals[14], featured_on_site: vals[15],
      ...(hasNewCols ? {
        target_platforms: vals[16],
        media_url: vals[17],
        media_type: vals[18],
        cover_url: vals[19],
        platform_overrides: JSON.parse(vals[20] || '{}')
      } : {}),
      revision: p.revision + 1, edited: new Date().toISOString()
    }
    socialPosts.set(id, updated)
    return [{ ...updated, scheduled_date_text: updated.scheduled_date || '' }]
  }
  if (q.startsWith('SELECT provider, mode, base_url') && q.includes('pinset_social_connections')) {
    if (q.includes("WHERE provider = 'postiz'")) {
      const c = connections.get('postiz')
      return c ? [c] : []
    }
    return [...connections.values()]
  }
  if (q.startsWith('SELECT encrypted_tokens, integrations FROM pinset_social_connections')) {
    const c = connections.get('postiz')
    return c ? [c] : []
  }
  if (q.startsWith('INSERT INTO pinset_social_connections')) {
    let row
    if (q.includes("'postiz', 'postiz'")) {
      const [base_url, integrationsJson, encrypted_tokens] = vals
      row = {
        provider: 'postiz', mode: 'postiz', base_url, account_id: '', account_name: 'Postiz',
        integrations: JSON.parse(integrationsJson || '[]'),
        encrypted_tokens, token_expires_at: null, scopes: '', updated_at: new Date().toISOString()
      }
    } else {
      const [provider, account_id, account_name, encrypted_tokens, token_expires_at, scopes] = vals
      row = {
        provider, mode: 'oauth', base_url: '', account_id, account_name,
        integrations: [], encrypted_tokens, token_expires_at, scopes, updated_at: new Date().toISOString()
      }
    }
    connections.set(row.provider, row)
    return [row]
  }
  if (q.startsWith('UPDATE pinset_social_connections SET')) {
    const c = connections.get('postiz')
    if (!c) return []
    const updated = { ...c, integrations: JSON.parse(vals[0] || '[]'), updated_at: new Date().toISOString() }
    connections.set('postiz', updated)
    return [updated]
  }
  if (q.startsWith('DELETE FROM pinset_social_connections')) {
    const existed = connections.delete(vals[0])
    return existed ? [{ provider: vals[0] }] : []
  }
  if (q.startsWith('DELETE FROM pinset_social_posts')) {
    const existed = socialPosts.delete(vals[0])
    return existed ? [{ id: vals[0] }] : []
  }
  if (q.startsWith('SELECT ga4_measurement_id')) return [marketing]
  if (q.startsWith('INSERT INTO pinset_marketing_settings')) {
    marketing = { ga4_measurement_id: vals[0], meta_pixel_id: vals[1], tiktok_pixel_id: vals[2] }
    return [marketing]
  }
  if (q.startsWith('SELECT id,title,category,section,body')) return blogPosts
  if (q.startsWith('INSERT INTO pinset_opens')) {
    opens.set(vals[0], (opens.get(vals[0]) || 0) + 1)
    return []
  }
  if (q.startsWith('INSERT INTO pinset_campaign_opens')) {
    const key = vals.join('|')
    campaignOpens.set(key, (campaignOpens.get(key) || 0) + 1)
    return []
  }
  throw new Error('Unexpected SQL: ' + q)
}

// 4. Role & secret-masking checks
assert.equal((await social(sql, stranger, 'GET', {})).status, 403)
assert.equal((await social(sql, { ...owner, email_verified: false }, 'GET', {})).status, 403)
const editorGet = await (await social(sql, editor, 'GET', {})).json()
assert.equal(editorGet.owner, false)
assert.equal(editorGet.profiles[0].webhook_configured, true)
assert.equal(editorGet.profiles[0].webhook_url, '') // Masked for non-owners!
const ownerGet = await (await social(sql, owner, 'GET', {})).json()
assert.equal(ownerGet.owner, true)
assert.equal(ownerGet.profiles[0].webhook_url, 'https://hook.eu1.make.com/secret')

// Editor cannot change webhook_url or marketing pixels
assert.equal((await social(sql, editor, 'POST', { action: 'save_profile', platform: 'instagram', webhook_url: 'https://hook.example.com' })).status, 403)
assert.equal((await social(sql, editor, 'POST', { action: 'save_marketing', ga4_measurement_id: 'G-ABCDEF12' })).status, 403)

// Owner marketing validation
assert.equal((await social(sql, owner, 'POST', { action: 'save_marketing', meta_pixel_id: 'abc' })).status, 400)
assert.equal((await social(sql, owner, 'POST', { action: 'save_marketing', ga4_measurement_id: 'BAD' })).status, 400)
const mkSaved = await (await social(sql, owner, 'POST', { action: 'save_marketing', ga4_measurement_id: 'G-0SJPHFD1Z8', meta_pixel_id: '1234567890', tiktok_pixel_id: 'C12345ABCDEF' })).json()
assert.equal(mkSaved.meta_pixel_id, '1234567890')

// 5. Profile save (editor updates handle/url without wiping owner webhook)
const profRes = await social(sql, editor, 'POST', {
  action: 'save_profile', platform: 'instagram', handle: '@pinset.mantar',
  profile_url: 'https://www.instagram.com/pinset.mantar/', bio_link: 'https://pinsetmantar.com/game/',
  tagline: 'Balkondan tesise', is_active: true
})
assert.equal(profRes.status, 200)
assert.equal(profiles.get('instagram').webhook_url, 'https://hook.eu1.make.com/secret')
assert.equal((await social(sql, owner, 'POST', { action: 'save_profile', platform: 'instagram', profile_url: 'http://insecure.example.com' })).status, 400)

// 6. Post CRUD + concurrency 409 + delete
const created = await (await social(sql, editor, 'POST', {
  action: 'save_post', platform: 'instagram_reels', pillar: 'Gerçek Tesis',
  title: 'İlk deneme', hook: 'Üç saniyelik açılış', caption: 'Merhaba Beşiktaş',
  hashtags: ['#pinsetmantar', 'besiktas'], campaign_slug: 'ilk-deneme',
  scheduled_date: '2026-12-20', status: 'taslak', featured_on_site: true
})).json()
assert.equal(created.hashtags, '#pinsetmantar #besiktas')
assert.equal(created.revision, 1)

// Draft must NOT leak into public feed!
const bundleBefore = await (await feed(sql, null, 'bundle')).json()
assert.equal(bundleBefore.socialPosts.length, 0)
assert.equal(bundleBefore.profiles[0].webhook_url, undefined)
assert.equal(bundleBefore.profiles[0].webhook_configured, undefined)

// Update to yayimlandi -> now appears in public bundle
const updated = await (await social(sql, editor, 'POST', {
  action: 'save_post', id: created.id, revision: 1, platform: 'instagram_reels',
  pillar: 'Gerçek Tesis', title: 'İlk deneme', hook: 'Üç saniyelik açılış',
  caption: 'Merhaba Beşiktaş', status: 'yayimlandi', featured_on_site: true
})).json()
assert.equal(updated.revision, 2)
assert.equal((await social(sql, editor, 'POST', {
  action: 'save_post', id: created.id, revision: 1, platform: 'instagram_reels',
  title: 'Eski rev', status: 'taslak'
})).status, 409)

const bundleAfter = await (await feed(sql, null, 'bundle')).json()
assert.equal(bundleAfter.posts.length, 1)
assert.equal(bundleAfter.socialPosts.length, 1)
const legacyFeed = await (await feed(sql, null)).json()
assert.equal(Array.isArray(legacyFeed), true)
assert.equal(legacyFeed.length, 1)
const socialOnly = await (await feed(sql, null, 'social')).json()
assert.equal(socialOnly.socialPosts.length, 1)

// 7. Webhook trigger (owner only, SSRF checked, mocked fetch)
assert.equal((await social(sql, editor, 'POST', { action: 'trigger_webhook', id: created.id })).status, 403)
let webhookSent = false
const hookRes = await social(sql, owner, 'POST', { action: 'trigger_webhook', id: created.id }, null, null, {
  resolveHost: async () => [{ address: '34.250.1.1' }],
  fetch: async (url, opts) => {
    webhookSent = true
    assert.equal(opts.redirect, 'error')
    assert.equal(url, 'https://hook.eu1.make.com/secret')
    const body = JSON.parse(opts.body)
    assert.equal(body.event, 'pinset.social.publish')
    assert.equal(body.post.id, created.id)
    return new Response('ok', { status: 200 })
  }
})
assert.equal(hookRes.status, 200)
assert.equal(webhookSent, true)

// Rebind defense on webhook trigger
const blockedHook = await social(sql, owner, 'POST', { action: 'trigger_webhook', id: created.id }, null, null, {
  resolveHost: async () => [{ address: '10.0.0.8' }],
  fetch: async () => assert.fail('Must not fetch private IP')
})
assert.equal(blockedHook.status, 400)

// Delete post
assert.equal((await social(sql, editor, 'POST', { action: 'delete_post', id: created.id })).status, 204)
assert.equal((await social(sql, editor, 'POST', { action: 'delete_post', id: created.id })).status, 404)

// 8. Bulk import compatibility with data/social_content_seed.json (id as slug, idempotent)
const seed = JSON.parse(readFileSync(new URL('../data/social_content_seed.json', import.meta.url), 'utf8'))
const imp1 = await (await social(sql, owner, 'POST', { action: 'bulk_import', items: seed.posts })).json()
assert.equal(imp1.inserted, seed.posts.length)
assert.equal(imp1.skipped, 0)
const imp2 = await (await social(sql, owner, 'POST', { action: 'bulk_import', items: seed.posts })).json()
assert.equal(imp2.inserted, 0)
assert.equal(imp2.skipped, seed.posts.length)

// 9. pinset-open legacy + site + campaign/medium
assert.equal(await recordOpen(sql, { source: 'instagram' }), 204)
assert.equal(await recordOpen(sql, { source: 'site', campaign: 'İlk Kampanya', medium: 'website' }), 204)
assert.equal(await recordOpen(sql, { source: 'invalid' }), 400)
assert.equal(opens.get('instagram'), 1)
assert.equal(opens.get('site'), 1)
assert.equal(campaignOpens.get('site|ilk-kampanya|website'), 1)

// 10. Verify api_env boolean flags (never leak raw tokens!) & wizard strings
process.env.META_ACCESS_TOKEN = 'secret-meta-token'
process.env.META_IG_USER_ID = '1784140000000'
try {
  const envGet = await (await social(sql, editor, 'GET', {})).json()
  assert.equal(envGet.api_env.instagram, true)
  assert.equal(envGet.api_env.tiktok, false)
  assert.equal(envGet.api_env.youtube, false)
  assert.equal(JSON.stringify(envGet).includes('secret-meta-token'), false)
  assert.equal(envGet.profiles[0].api_env_configured, true)
} finally {
  delete process.env.META_ACCESS_TOKEN
  delete process.env.META_IG_USER_ID
}

// 11. Ensure no banned new character names leaked into site/ or web/admin/editor.js and wizard exists
const siteHtml = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8')
const detailsHtml = readFileSync(new URL('../site/icerikler.html', import.meta.url), 'utf8')
const adminHtml = readFileSync(new URL('../web/admin/index.html', import.meta.url), 'utf8')
const adminEditor = readFileSync(new URL('../web/admin/editor.js', import.meta.url), 'utf8')
for (const banned of ['Ece', 'Şef Kerem', 'Zeynep']) {
  assert.equal(detailsHtml.includes(banned), false, `site/icerikler.html must not contain ${banned}`)
  assert.equal(siteHtml.includes(banned), false, `site/index.html must not contain ${banned}`)
}
for (const banned of ['Ece', 'Şef Kerem', 'Zeynep', 'Kral Rıfkı']) {
  assert.equal(adminEditor.includes(banned), false, `web/admin/editor.js must not contain ${banned}`)
}
for (const required of ['Nasıl Bağlanır', 'Make.com', 'Metricool', 'Buffer', 'META_ACCESS_TOKEN', 'META_IG_USER_ID', 'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'YOUTUBE_CLIENT_ID']) {
  assert.equal(adminHtml.includes(required), true, `web/admin/index.html missing ${required}`)
}
for (const badge of ['Profil Linki Bağlı', 'Webhook Hazır', 'API Env Bekliyor', 'API Env Hazır']) {
  assert.equal(adminEditor.includes(badge), true, `web/admin/editor.js missing badge ${badge}`)
}
for (const realUrl of [
  'https://www.instagram.com/pinset.mantar/',
  'https://www.tiktok.com/@pinset.mantar',
  'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg'
]) {
  assert.equal(detailsHtml.includes(realUrl), true, `site/icerikler.html missing real URL ${realUrl}`)
  assert.equal(siteHtml.includes(realUrl), true, `site/index.html missing real URL ${realUrl}`)
  assert.equal(adminEditor.includes(realUrl), true, `web/admin/editor.js missing real URL ${realUrl}`)
}
assert.equal(adminEditor.includes('@pinsetmantar'), false, 'web/admin/editor.js should use @pinset.mantar')
assert.match(siteHtml, /href="\/icerikler\/#urunler"/)
assert.match(siteHtml, /id="directory"/)
assert.equal(detailsHtml.includes('birkaç ay içinde ilk mantar tesisimizi kuracağız'), true)
assert.equal(detailsHtml.includes('23–27 Aralık (Her akşam 19:30 TRT)'), true)
for (const teammate of ['Can Matik', 'Doğaç Berk Erenoğlu', 'Sude Erenoğlu', 'Doğa Arda']) {
  assert.equal(detailsHtml.includes(teammate), true, `site/icerikler.html missing team member ${teammate}`)
  assert.equal(siteHtml.includes(teammate), true, `site/index.html missing team member ${teammate}`)
}
for (const asset of ['logo-seal-circular-forest-v3.svg', 'pinset-v3-avatar.png', 'pinset-oyun-v3-512.png']) {
  assert.ok(detailsHtml.includes(asset), `site/icerikler.html missing brand asset ${asset}`)
}
for (const html of [siteHtml, detailsHtml]) {
  for (const asset of ['mockup-01-faz1-kraft.webp', 'ekip-can.png', 'ekip-dogac.png', 'ekip-sude.png', 'ekip-doga.png', 'ekip-raisa.png']) {
    assert.ok(html.includes(asset), `Missing brand asset ${asset}`)
  }
  assert.doesNotMatch(html, /pinset-ekip-banner\.jpg|sahne-(?:balkon|besiktas|akaretler)\.webp/)
  for (const scene of ['balkon', 'harita', 'sera']) {
    for (const suffix of ['', '-dikey']) {
      const file = `oyun-${scene}${suffix}.webp`
      assert.ok(html.includes('/site/' + file), `Missing game capture ${file}`)
      assert.equal(readFileSync(new URL('../site/' + file, import.meta.url)).toString('ascii', 8, 12), 'WEBP')
    }
  }
}
assert.equal(seed.posts.length, 28)

// 12. AES-256-GCM encryption/decryption & tamper rejection
const testSecret = 'test-social-token-secret-32bytes!'
const encrypted = encryptJson({ api_key: 'pz_super_secret', extra: 42 }, testSecret)
assert.equal(encrypted.startsWith('v1.'), true)
assert.equal(encrypted.split('.').length, 4)
assert.equal(encrypted.includes('pz_super_secret'), false)
const decrypted = decryptJson(encrypted, testSecret)
assert.deepEqual(decrypted, { api_key: 'pz_super_secret', extra: 42 })
assert.throws(() => decryptJson(encrypted, 'wrong-secret-value-123456'))
const encParts = encrypted.split('.')
const tamperedTagBuf = Buffer.from(encParts[2], 'base64url')
tamperedTagBuf[0] ^= 0x01
const tamperedTag = tamperedTagBuf.toString('base64url')
assert.throws(() => decryptJson(`${encParts[0]}.${encParts[1]}.${tamperedTag}.${encParts[3]}`, testSecret))

// 13. OAuth HMAC state signing, verification, tamper & expiry
const oauthState = signOAuthState({ provider: 'instagram', sub: 'owner-1' }, testSecret)
const parsedState = verifyOAuthState(oauthState, testSecret, 600)
assert.equal(parsedState.provider, 'instagram')
assert.equal(parsedState.sub, 'owner-1')
assert.throws(() => verifyOAuthState(oauthState + 'x', testSecret, 600))
assert.throws(() => verifyOAuthState(oauthState, 'other-secret-12345', 600))
const expiredState = signOAuthState({ provider: 'tiktok', iat: Math.floor(Date.now() / 1000) - 900 }, testSecret)
assert.throws(() => verifyOAuthState(expiredState, testSecret, 600))

// 14. R2 S3v4 presigned PUT structure, MIME allowlist & key sanitization
const presigned = presignR2Put({
  accountId: 'acc123',
  accessKeyId: 'ak123',
  secretAccessKey: 'sk123',
  bucket: 'pinset-game-assets',
  key: 'social/demo-reel.mp4',
  contentType: 'video/mp4',
  expiresSec: 300,
  now: new Date('2026-12-20T12:00:00Z')
})
assert.equal(presigned.key, 'social/demo-reel.mp4')
assert.equal(presigned.expires_in, 300)
assert.equal(presigned.public_url, 'https://cdn.pinsetmantar.com/social/demo-reel.mp4')
assert.equal(presigned.upload_url.includes('acc123.r2.cloudflarestorage.com/pinset-game-assets/social/demo-reel.mp4'), true)
assert.equal(presigned.upload_url.includes('X-Amz-Algorithm=AWS4-HMAC-SHA256'), true)
assert.equal(presigned.upload_url.includes('X-Amz-Credential=ak123%2F20261220%2Fauto%2Fs3%2Faws4_request'), true)
assert.equal(presigned.upload_url.includes('X-Amz-SignedHeaders=host'), true)
assert.equal(presigned.upload_url.includes('X-Amz-Signature='), true)
assert.equal(presigned.upload_url.includes('r2.dev'), false)
assert.throws(() => presignR2Put({ accountId: 'a', accessKeyId: 'b', secretAccessKey: 'c', bucket: 'd', contentType: 'text/html' }))
assert.throws(() => presignR2Put({ accountId: 'a', accessKeyId: 'b', secretAccessKey: 'c', bucket: 'd', key: '../evil.mp4', contentType: 'video/mp4' }))
assert.throws(() => presignR2Put({ accountId: 'a', accessKeyId: 'b', secretAccessKey: 'c', bucket: 'd', key: 'other/evil.mp4', contentType: 'video/mp4' }))

// presign_media endpoint checks
const noR2Res = await social(sql, editor, 'POST', { action: 'presign_media', filename: 'reel.mp4', content_type: 'video/mp4', size: 1024 }, null, null, { r2Env: { accountId: '', accessKeyId: '', secretAccessKey: '' } })
assert.equal(noR2Res.status, 503)
const badMimeRes = await social(sql, editor, 'POST', { action: 'presign_media', filename: 'evil.exe', content_type: 'application/octet-stream', size: 100 }, null, null, { r2Env: { accountId: 'acc', accessKeyId: 'ak', secretAccessKey: 'sk', bucket: 'bkt' } })
assert.equal(badMimeRes.status, 400)
const bigVideoRes = await social(sql, editor, 'POST', { action: 'presign_media', filename: 'big.mp4', content_type: 'video/mp4', size: 160 * 1024 * 1024 }, null, null, { r2Env: { accountId: 'acc', accessKeyId: 'ak', secretAccessKey: 'sk', bucket: 'bkt' } })
assert.equal(bigVideoRes.status, 400)
const okPresign = await (await social(sql, editor, 'POST', { action: 'presign_media', filename: 'reel.mp4', content_type: 'video/mp4', size: 5 * 1024 * 1024 }, null, null, { r2Env: { accountId: 'acc', accessKeyId: 'ak', secretAccessKey: 'sk', bucket: 'pinset-game-assets' } })).json()
assert.equal(okPresign.key.startsWith('social/'), true)
assert.equal(okPresign.key.endsWith('.mp4'), true)
assert.equal(okPresign.public_url.startsWith('https://cdn.pinsetmantar.com/social/'), true)

// 15. Postiz config SSRF rejection, encryption & secret masking
assert.equal((await social(sql, editor, 'POST', { action: 'save_postiz_config', base_url: 'https://postiz.example.com', api_key: 'pz_123' }, null, null, { tokenSecret: testSecret })).status, 403)
const ssrfPostiz1 = await social(sql, owner, 'POST', { action: 'save_postiz_config', base_url: 'https://127.0.0.1/postiz', api_key: 'pz_123' }, null, null, { tokenSecret: testSecret })
assert.equal(ssrfPostiz1.status, 400)
const ssrfPostiz2 = await social(sql, owner, 'POST', { action: 'save_postiz_config', base_url: 'https://rebind.example.com', api_key: 'pz_123' }, null, null, {
  tokenSecret: testSecret,
  resolveHost: async () => [{ address: '10.0.0.5' }]
})
assert.equal(ssrfPostiz2.status, 400)

const savedPostiz = await (await social(sql, owner, 'POST', {
  action: 'save_postiz_config',
  base_url: 'https://postiz.example.com',
  api_key: 'pz_secret_key_xyz',
  sync: true
}, null, null, {
  tokenSecret: testSecret,
  resolveHost: async () => [{ address: '34.250.10.20' }],
  fetch: async (url, opts) => {
    assert.equal(url, 'https://postiz.example.com/api/public/v1/integrations')
    assert.equal(opts.headers.Authorization, 'pz_secret_key_xyz')
    return new Response(JSON.stringify([
      { id: 'ig-1', identifier: 'instagram', name: '@pinset.mantar', picture: '' },
      { id: 'tt-1', identifier: 'tiktok', name: '@pinset.mantar', picture: '' },
      { id: 'yt-1', identifier: 'youtube', name: 'Pinset Mantar', picture: '' }
    ]), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
})).json()
assert.equal(savedPostiz.provider, 'postiz')
assert.equal(savedPostiz.connected, true)
assert.equal(savedPostiz.integrations.length, 3)
assert.equal(JSON.stringify(savedPostiz).includes('pz_secret_key_xyz'), false)
assert.equal(JSON.stringify(savedPostiz).includes('encrypted_tokens'), false)
assert.equal(connections.get('postiz').encrypted_tokens.includes('pz_secret_key_xyz'), false)

// Verify GET masks encrypted_tokens and hides base_url from non-owners
const getEditorConn = await (await social(sql, editor, 'GET', {})).json()
assert.equal(getEditorConn.connections[0].base_url, '')
assert.equal(getEditorConn.connections[0].connected, true)
assert.equal(JSON.stringify(getEditorConn).includes('pz_secret_key_xyz'), false)
assert.equal(JSON.stringify(getEditorConn).includes('encrypted_tokens'), false)
assert.equal('r2_upload_ready' in getEditorConn, true)
assert.equal('oauth_env' in getEditorConn, true)

// 16. publish_multi via Postiz mock (single request for IG + TikTok + YT)
const multiPost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
  pillar: 'Gerçek Tesis',
  title: 'Beşiktaş tesis arayışı başladı — ilk hafta notları',
  caption: '3 arkadaş sıfırdan başlıyoruz!',
  hashtags: '#pinsetmantar #besiktas',
  media_url: 'https://cdn.pinsetmantar.com/social/demo-reel.mp4',
  media_type: 'video',
  platform_overrides: { youtube_title: 'Beşiktaş Mantar Yolculuğu', youtube_privacy: 'public', tiktok_mode: 'inbox' },
  status: 'hazir'
})).json()
assert.deepEqual(multiPost.target_platforms, ['instagram_reels', 'tiktok', 'youtube_shorts'])
assert.equal(multiPost.media_type, 'video')
assert.equal(formatShortsTitle('A'.repeat(110)).length, 100)
assert.equal(formatShortsTitle('A'.repeat(110)).endsWith('#Shorts'), true)

let postizRequests = 0
const postizPubRes = await (await social(sql, owner, 'POST', {
  action: 'publish_multi',
  id: multiPost.id,
  targets: ['instagram_reels', 'tiktok', 'youtube_shorts'],
  mode: 'auto'
}, null, null, {
  tokenSecret: testSecret,
  fetch: async (url, opts) => {
    postizRequests++
    assert.equal(url, 'https://postiz.example.com/api/public/v1/posts')
    const body = JSON.parse(opts.body)
    assert.equal(body.type, 'now')
    assert.equal(body.posts.length, 3)
    assert.equal(body.posts[0].value[0].image[0].path, 'https://cdn.pinsetmantar.com/social/demo-reel.mp4')
    assert.equal(body.posts[2].settings.title, 'Beşiktaş Mantar Yolculuğu #Shorts')
    return new Response(JSON.stringify([
      { postId: 'pz-ig-1', releaseURL: 'https://instagram.com/reel/abc' },
      { postId: 'pz-tt-1', releaseURL: 'https://tiktok.com/@pinset.mantar/video/1' },
      { postId: 'pz-yt-1', releaseURL: 'https://youtube.com/shorts/xyz' }
    ]), { status: 201, headers: { 'Content-Type': 'application/json' } })
  }
})).json()
assert.equal(postizRequests, 1)
assert.equal(postizPubRes.mode_used, 'postiz')
assert.equal(postizPubRes.ok, true)
assert.equal(postizPubRes.post.status, 'yayimlandi')
assert.equal(postizPubRes.results.instagram_reels.ok, true)
assert.equal(postizPubRes.results.tiktok.ok, true)
assert.equal(postizPubRes.results.youtube_shorts.url, 'https://youtube.com/shorts/xyz')

// 17. publish_multi via Direct parallel mock (IG + TikTok + YT + partial failure)
connections.set('instagram', {
  provider: 'instagram', mode: 'oauth', base_url: '', account_id: 'ig-user-99', account_name: '@pinset.mantar',
  integrations: [], encrypted_tokens: encryptJson({ access_token: 'ig_tok' }, testSecret),
  token_expires_at: null, scopes: '', updated_at: new Date().toISOString()
})
connections.set('tiktok', {
  provider: 'tiktok', mode: 'oauth', base_url: '', account_id: 'tt-open-1', account_name: '@pinset.mantar',
  integrations: [], encrypted_tokens: encryptJson({ access_token: 'tt_tok' }, testSecret),
  token_expires_at: null, scopes: '', updated_at: new Date().toISOString()
})
connections.set('youtube', {
  provider: 'youtube', mode: 'oauth', base_url: '', account_id: 'UC123', account_name: 'Pinset Mantar',
  integrations: [], encrypted_tokens: encryptJson({ access_token: 'yt_tok', refresh_token: 'yt_ref' }, testSecret),
  token_expires_at: null, scopes: '', updated_at: new Date().toISOString()
})

// Fail IG intentionally to verify partial failure handling while TikTok & YT succeed
const directPubRes = await (await social(sql, owner, 'POST', {
  action: 'publish_multi',
  id: multiPost.id,
  targets: ['instagram_reels', 'tiktok', 'youtube_shorts'],
  mode: 'direct',
  force_republish: true
}, null, null, {
  tokenSecret: testSecret,
  fetch: async (url, opts) => {
    if (url.startsWith('https://graph.instagram.com/')) {
      return new Response(JSON.stringify({ error: { message: 'IG geçici hata' } }), { status: 500 })
    }
    if (url === 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/') {
      const payload = JSON.parse(opts.body)
      assert.equal(payload.source_info.source, 'PULL_FROM_URL')
      assert.equal(payload.source_info.video_url, 'https://cdn.pinsetmantar.com/social/demo-reel.mp4')
      return new Response(JSON.stringify({ data: { publish_id: 'tt_pub_42' }, error: { code: 'ok' } }), { status: 200 })
    }
    if (url === 'https://cdn.pinsetmantar.com/social/demo-reel.mp4') {
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'video/mp4' } })
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      return new Response('', { status: 200, headers: { Location: 'https://www.googleapis.com/upload/session/123' } })
    }
    if (url === 'https://www.googleapis.com/upload/session/123') {
      return new Response(JSON.stringify({ id: 'ytShorts99' }), { status: 200 })
    }
    throw new Error('Unexpected direct fetch: ' + url)
  }
})).json()
assert.equal(directPubRes.mode_used, 'direct')
assert.equal(directPubRes.ok, true)
assert.equal(directPubRes.results.instagram_reels.ok, false)
assert.equal(directPubRes.results.instagram_reels.error, 'IG geçici hata')
assert.equal(directPubRes.results.tiktok.ok, true)
assert.equal(directPubRes.results.tiktok.status, 'inbox_draft')
assert.equal(directPubRes.results.youtube_shorts.ok, true)
assert.equal(directPubRes.results.youtube_shorts.url, 'https://youtube.com/shorts/ytShorts99')

// Disconnect Postiz
assert.equal((await social(sql, owner, 'POST', { action: 'disconnect_connection', provider: 'postiz' })).status, 204)
assert.equal((await social(sql, owner, 'POST', { action: 'disconnect_connection', provider: 'postiz' })).status, 404)

// 18. OAuth helper buildAuthUrl + handleOAuthCallback
const ytUrl = buildAuthUrl({
  provider: 'youtube',
  state: oauthState,
  redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
  env: { YOUTUBE_CLIENT_ID: 'yt-cid' }
})
assert.equal(ytUrl.includes('accounts.google.com/o/oauth2/v2/auth'), true)
assert.equal(ytUrl.includes('youtube.upload'), true)
assert.equal(new URL(ytUrl).searchParams.get('redirect_uri'), 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth')

const ttAuthUrl = buildAuthUrl({
  provider: 'tiktok',
  state: signOAuthState({ provider: 'tiktok', sub: 'owner-1' }, testSecret),
  redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
  env: { TIKTOK_CLIENT_KEY: 'tt-cid' }
})
const ttRedirectParam = new URL(ttAuthUrl).searchParams.get('redirect_uri')
assert.equal(ttRedirectParam, 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth')
assert.equal(new URL(ttRedirectParam).search, '')

// Callback with NO ?provider= query param (TikTok requires clean redirect_uri) reads provider from signed state
const ttCbState = signOAuthState({ provider: 'tiktok', sub: 'owner-1' }, testSecret)
const ttCb = await handleOAuthCallback({
  url: `https://pinsetmantar.com/.netlify/functions/pinset-social-oauth?code=ttcode&state=${encodeURIComponent(ttCbState)}`,
  sql,
  env: {
    SOCIAL_TOKEN_SECRET: testSecret,
    TIKTOK_CLIENT_KEY: 'tt-cid',
    TIKTOK_CLIENT_SECRET: 'tt-sec'
  },
  fetchImpl: async (url, opts) => {
    if (url === 'https://open.tiktokapis.com/v2/oauth/token/') {
      assert.equal(new URLSearchParams(opts.body).get('redirect_uri'), 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth')
      return new Response(JSON.stringify({ access_token: 'tt_tok_live', refresh_token: 'tt_ref', open_id: 'tt_open_99', expires_in: 86400 }), { status: 200 })
    }
    if (url.startsWith('https://open.tiktokapis.com/v2/user/info/')) {
      return new Response(JSON.stringify({ data: { user: { display_name: 'Pinset Mantar' } } }), { status: 200 })
    }
    throw new Error('Unexpected TikTok OAuth fetch: ' + url)
  }
})
assert.equal(ttCb.status, 302)
assert.equal(ttCb.headers.get('Location'), '/admin/?social_connected=tiktok#social')
assert.equal(decryptJson(connections.get('tiktok').encrypted_tokens, testSecret).access_token, 'tt_tok_live')

const badStateCb = await handleOAuthCallback({
  url: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth?provider=instagram&code=abc&state=bad.state',
  sql,
  env: { SOCIAL_TOKEN_SECRET: testSecret }
})
assert.equal(badStateCb.status, 302)
assert.equal(badStateCb.headers.get('Location').includes('social_error='), true)

const goodCbState = signOAuthState({ provider: 'instagram', sub: 'owner-1' }, testSecret)
const goodCb = await handleOAuthCallback({
  url: `https://pinsetmantar.com/.netlify/functions/pinset-social-oauth?provider=instagram&code=code123&state=${encodeURIComponent(goodCbState)}`,
  sql,
  env: {
    SOCIAL_TOKEN_SECRET: testSecret,
    META_APP_ID: 'meta-id',
    META_APP_SECRET: 'meta-sec'
  },
  fetchImpl: async url => {
    if (url === 'https://api.instagram.com/oauth/access_token') {
      return new Response(JSON.stringify({ access_token: 'short_tok', user_id: '178400' }), { status: 200 })
    }
    if (url.startsWith('https://graph.instagram.com/access_token')) {
      return new Response(JSON.stringify({ access_token: 'long_tok_60d', expires_in: 5184000 }), { status: 200 })
    }
    if (url.startsWith('https://graph.instagram.com/v23.0/me')) {
      return new Response(JSON.stringify({ user_id: '178400', username: 'pinset.mantar' }), { status: 200 })
    }
    throw new Error('Unexpected OAuth fetch: ' + url)
  }
})
assert.equal(goodCb.status, 302)
assert.equal(goodCb.headers.get('Location'), '/admin/?social_connected=instagram#social')
assert.equal(decryptJson(connections.get('instagram').encrypted_tokens, testSecret).access_token, 'long_tok_60d')
assert.equal(connections.get('instagram').account_name, '@pinset.mantar')

// 18b. Meta Unified Login (META_LOGIN_CONFIG_ID -> facebook.com/dialog/oauth + graph.facebook.com/v23.0) & TikTok default scope
assert.equal(new URL(ttAuthUrl).searchParams.get('scope'), 'user.info.basic,video.upload')
const unifiedAuthUrl = buildAuthUrl({
  provider: 'instagram',
  state: 'u.state',
  redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
  env: { META_APP_ID: 'meta-id', META_LOGIN_CONFIG_ID: '1031628896080164' }
})
assert.equal(new URL(unifiedAuthUrl).origin + new URL(unifiedAuthUrl).pathname, 'https://www.facebook.com/dialog/oauth')
assert.equal(new URL(unifiedAuthUrl).searchParams.get('config_id'), '1031628896080164')
assert.equal(new URL(unifiedAuthUrl).searchParams.get('override_default_response_type'), 'true')

const unifiedCbState = signOAuthState({ provider: 'instagram', sub: 'owner-1' }, testSecret)
const unifiedCb = await handleOAuthCallback({
  url: `https://pinsetmantar.com/.netlify/functions/pinset-social-oauth?code=fbcode&state=${encodeURIComponent(unifiedCbState)}`,
  sql,
  env: {
    SOCIAL_TOKEN_SECRET: testSecret,
    META_APP_ID: 'meta-id',
    META_APP_SECRET: 'meta-sec',
    META_LOGIN_CONFIG_ID: '1031628896080164',
    META_IG_USER_ID: '17841447513795642'
  },
  fetchImpl: async url => {
    if (url.startsWith('https://graph.facebook.com/v23.0/oauth/access_token')) {
      return new Response(JSON.stringify({ access_token: 'fb_suat_tok', expires_in: 5184000 }), { status: 200 })
    }
    if (url.startsWith('https://graph.facebook.com/v23.0/me/accounts')) {
      return new Response(JSON.stringify({ data: [{ instagram_business_account: { id: '17841447513795642', username: 'pinset.mantar' } }] }), { status: 200 })
    }
    throw new Error('Unexpected Unified Login fetch: ' + url)
  }
})
assert.equal(unifiedCb.status, 302)
assert.equal(unifiedCb.headers.get('Location'), '/admin/?social_connected=instagram#social')
const unifiedTok = decryptJson(connections.get('instagram').encrypted_tokens, testSecret)
assert.equal(unifiedTok.access_token, 'fb_suat_tok')
assert.equal(unifiedTok.api_base, 'https://graph.facebook.com/v23.0')
assert.equal(connections.get('instagram').account_id, '17841447513795642')

let unifiedPubHit = ''
const unifiedPubRes = await publishMultiPlatform({
  post: { title: 'Unified test', caption: 'Merhaba', media_url: 'https://cdn.pinsetmantar.com/social/test.mp4', media_type: 'video' },
  targets: ['instagram_reels'],
  connections: { instagram: { access_token: 'fb_suat_tok', account_id: '17841447513795642', api_base: 'https://graph.facebook.com/v23.0' } },
  mode: 'direct',
  fetchImpl: async url => {
    if (!unifiedPubHit) unifiedPubHit = url
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_1' }), { status: 200 })
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_pub_1', permalink: 'https://www.instagram.com/reel/ig_pub_1/' }), { status: 200 })
    throw new Error('Unexpected Unified publish fetch: ' + url)
  }
})
assert.equal(unifiedPubHit.startsWith('https://graph.facebook.com/v23.0/17841447513795642/media'), true)
assert.equal(unifiedPubRes.results.instagram_reels.ok, true)

// 19. Legacy DB schema fallback test (missing columns / table)
const legacySql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.includes('target_platforms') || q.includes('pinset_social_connections')) {
    const err = new Error('column target_platforms does not exist')
    err.code = '42703'
    throw err
  }
  return sql(parts, ...vals)
}
const legacyGet = await (await social(legacySql, owner, 'GET', {})).json()
assert.equal(Array.isArray(legacyGet.connections), true)
assert.equal(legacyGet.connections.length, 0)
assert.equal(Array.isArray(legacyGet.posts), true)
const legacySave = await social(legacySql, owner, 'POST', {
  action: 'save_post', platform: 'tiktok', title: 'Eski şema testi', status: 'taslak'
})
assert.equal(legacySave.status, 201)

// 20. Per-platform metrics fetchers + sync_metrics + update_shared_caption
const igIns = await fetchInstagramMetrics({
  accessToken: 'ig_tok',
  mediaId: 'ig_media_1',
  fetchImpl: async url => {
    assert.equal(url.includes('/ig_media_1/insights'), true)
    return new Response(JSON.stringify({
      data: [
        { name: 'views', values: [{ value: 1200 }] },
        { name: 'likes', values: [{ value: 95 }] },
        { name: 'comments', values: [{ value: 11 }] },
        { name: 'shares', values: [{ value: 7 }] }
      ]
    }), { status: 200 })
  }
})
assert.equal(igIns.ok, true)
assert.equal(igIns.views, 1200)
assert.equal(igIns.likes, 95)

// Fallback to like_count,comments_count when insights returns 400
const igFallback = await fetchInstagramMetrics({
  accessToken: 'ig_tok',
  mediaId: 'ig_media_2',
  fetchImpl: async url => {
    if (url.includes('/insights')) return new Response('{}', { status: 400 })
    return new Response(JSON.stringify({ like_count: 42, comments_count: 6 }), { status: 200 })
  }
})
assert.equal(igFallback.ok, true)
assert.equal(igFallback.likes, 42)
assert.equal(igFallback.comments, 6)

// YouTube batch metrics with 401 token refresh
let ytRefreshCount = 0
const ytStats = await fetchYouTubeMetrics({
  accessToken: 'stale_yt',
  refreshToken: 'ref_yt',
  clientId: 'cid',
  clientSecret: 'csec',
  videoIds: ['ytShorts99'],
  fetchImpl: async url => {
    if (url === 'https://oauth2.googleapis.com/token') {
      ytRefreshCount++
      return new Response(JSON.stringify({ access_token: 'fresh_yt' }), { status: 200 })
    }
    if (ytRefreshCount === 0) return new Response('{}', { status: 401 })
    return new Response(JSON.stringify({
      items: [{ id: 'ytShorts99', statistics: { viewCount: '5432', likeCount: '321', commentCount: '19' } }]
    }), { status: 200 })
  }
})
assert.equal(ytRefreshCount, 1)
assert.equal(ytStats.ytShorts99.views, 5432)
assert.equal(ytStats.ytShorts99.likes, 321)

// TikTok missing scope graceful fallback
const ttMissingScope = await fetchTikTokMetrics({ accessToken: '', videoIds: ['tt_1'] })
assert.equal(ttMissingScope.ok, false)
assert.equal(ttMissingScope.error.includes('video.list'), true)

// sync_metrics action preserves URL/status/external_id and merges metrics
socialPosts.set(multiPost.id, {
  ...socialPosts.get(multiPost.id),
  publish_results: {
    instagram_reels: { ok: true, status: 'published', url: 'https://instagram.com/reel/keepme', external_id: 'ig_m_77', published_at: '2026-12-19T12:00:00Z' },
    youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/ytShorts99', external_id: 'ytShorts99', published_at: '2026-12-19T12:00:00Z' },
    tiktok: { ok: true, status: 'published', url: 'https://tiktok.com/@pinset.mantar/video/1', external_id: 'tt_pub_42', published_at: '2026-12-19T12:00:00Z' }
  }
})
const syncRes = await (await social(sql, owner, 'POST', {
  action: 'sync_metrics',
  id: multiPost.id
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('/ig_m_77/insights')) {
      return new Response(JSON.stringify({ data: [{ name: 'views', values: [{ value: 900 }] }, { name: 'likes', values: [{ value: 77 }] }, { name: 'comments', values: [{ value: 9 }] }, { name: 'shares', values: [{ value: 5 }] }] }), { status: 200 })
    }
    if (url.includes('googleapis.com/youtube/v3/videos')) {
      return new Response(JSON.stringify({ items: [{ id: 'ytShorts99', statistics: { viewCount: '2100', likeCount: '180', commentCount: '14' } }] }), { status: 200 })
    }
    if (url.startsWith('https://open.tiktokapis.com/v2/video/query/')) {
      return new Response(JSON.stringify({ error: { code: 'scope_not_authorized', message: 'TikTok video.list scope gerekli' } }), { status: 403 })
    }
    throw new Error('Unexpected sync_metrics fetch: ' + url)
  }
})).json()
assert.equal(syncRes.updated_count, 1)
assert.equal(syncRes.posts[0].publish_results.instagram_reels.url, 'https://instagram.com/reel/keepme')
assert.equal(syncRes.posts[0].publish_results.instagram_reels.metrics.views, 900)
assert.equal(syncRes.posts[0].publish_results.youtube_shorts.metrics.likes, 180)
assert.equal(syncRes.warnings.some(w => w.includes('video.list')), true)
assert.equal(JSON.stringify(syncRes).includes('long_tok_60d'), false)

// update_shared_caption action + YouTube live snippet sync + honest IG/TikTok notes
let ytPutCalled = false
const capRes = await (await social(sql, owner, 'POST', {
  action: 'update_shared_caption',
  id: multiPost.id,
  caption: 'Güncellenmiş ortak açıklama!',
  hashtags: ['#pinsetmantar', '#besiktas', '#shorts'],
  platform_captions: { youtube_shorts: 'YouTube özel uzun açıklama #Shorts' },
  sync_live: true
}, null, null, {
  tokenSecret: testSecret,
  fetch: async (url, opts) => {
    if (url.includes('googleapis.com/youtube/v3/videos?part=snippet&id=')) {
      return new Response(JSON.stringify({ items: [{ snippet: { title: 'Eski Başlık', categoryId: '22', tags: ['Shorts'] } }] }), { status: 200 })
    }
    if (url === 'https://www.googleapis.com/youtube/v3/videos?part=snippet' && opts?.method === 'PUT') {
      ytPutCalled = true
      const body = JSON.parse(opts.body)
      assert.equal(body.id, 'ytShorts99')
      assert.equal(body.snippet.description.includes('YouTube özel uzun açıklama'), true)
      return new Response(JSON.stringify({ id: 'ytShorts99' }), { status: 200 })
    }
    throw new Error('Unexpected update_shared_caption fetch: ' + url)
  }
})).json()
assert.equal(ytPutCalled, true)
assert.equal(capRes.post.caption, 'Güncellenmiş ortak açıklama!')
assert.equal(capRes.post.hashtags, '#pinsetmantar #besiktas #shorts')
assert.equal(capRes.post.platform_overrides.captions.youtube_shorts, 'YouTube özel uzun açıklama #Shorts')
assert.equal(capRes.sync_notes.some(n => n.includes('YouTube Shorts')), true)
assert.equal(capRes.sync_notes.some(n => n.includes('Instagram Graph API')), true)
assert.equal(capRes.sync_notes.some(n => n.includes('TikTok Content Posting API')), true)

// TikTok Sandbox _SB auto-priority (unless TIKTOK_USE_SANDBOX='0')
const ttSbAuthUrl = buildAuthUrl({
  provider: 'tiktok',
  state: 'st-sb-1',
  redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
  env: {
    TIKTOK_CLIENT_KEY: 'aw_prod_key',
    TIKTOK_CLIENT_SECRET: 'prod_secret',
    TIKTOK_CLIENT_KEY_SB: 'sbaw_sandbox_key',
    TIKTOK_CLIENT_SECRET_SB: 'sb_secret'
  }
})
assert.equal(new URL(ttSbAuthUrl).searchParams.get('client_key'), 'sbaw_sandbox_key')

const ttProdOverrideAuthUrl = buildAuthUrl({
  provider: 'tiktok',
  state: 'st-sb-2',
  redirectUri: 'https://pinsetmantar.com/.netlify/functions/pinset-social-oauth',
  env: {
    TIKTOK_USE_SANDBOX: '0',
    TIKTOK_CLIENT_KEY: 'aw_prod_key',
    TIKTOK_CLIENT_SECRET: 'prod_secret',
    TIKTOK_CLIENT_KEY_SB: 'sbaw_sandbox_key',
    TIKTOK_CLIENT_SECRET_SB: 'sb_secret'
  }
})
assert.equal(new URL(ttProdOverrideAuthUrl).searchParams.get('client_key'), 'aw_prod_key')

// 21. YouTube full + upload OAuth scopes, setupYouTubeChannelBranding & sync_r2_catalog
const ytScopes = new URL(ytUrl).searchParams.get('scope') || ''
assert.equal(ytScopes.includes('https://www.googleapis.com/auth/youtube'), true)
assert.equal(ytScopes.includes('https://www.googleapis.com/auth/youtube.upload'), true)

let ytBrandRefreshCount = 0
let ytBannerInserted = false
let ytChannelsUpdated = false
let ytWatermarkSet = false
const brandRes = await setupYouTubeChannelBranding({
  accessToken: 'stale_yt_tok',
  refreshToken: 'ref_yt_tok',
  clientId: 'yt_cid',
  clientSecret: 'yt_csec',
  bannerUrl: 'https://cdn.pinsetmantar.com/social/branding/02-youtube-banner-2048x1152.png',
  watermarkUrl: 'https://cdn.pinsetmantar.com/social/branding/03-youtube-watermark-150x150.png',
  description: 'Pinset Mantar açıklaması',
  keywords: '"pinset mantar" besiktas',
  country: 'TR',
  fetchImpl: async (url, opts) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      ytBrandRefreshCount++
      return new Response(JSON.stringify({ access_token: 'fresh_yt_brand_tok' }), { status: 200 })
    }
    if (url.startsWith('https://www.googleapis.com/youtube/v3/channels?part=id,brandingSettings')) {
      if (ytBrandRefreshCount === 0) return new Response('{}', { status: 401 })
      assert.equal(opts.headers.Authorization, 'Bearer fresh_yt_brand_tok')
      return new Response(JSON.stringify({
        items: [{ id: 'UC4FJ3IXzpO-1_ZOP7TckNVg', brandingSettings: { channel: { title: 'Pinset Mantar' }, image: {} } }]
      }), { status: 200 })
    }
    if (url.startsWith('https://cdn.pinsetmantar.com/social/branding/')) {
      return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { 'Content-Type': 'image/png' } })
    }
    if (url === 'https://www.googleapis.com/upload/youtube/v3/channelBanners/insert?uploadType=media') {
      ytBannerInserted = true
      assert.equal(opts.headers['Content-Type'], 'image/png')
      return new Response(JSON.stringify({ url: 'https://yt3.ggpht.com/banner-ok' }), { status: 200 })
    }
    if (url === 'https://www.googleapis.com/youtube/v3/channels?part=brandingSettings' && opts.method === 'PUT') {
      ytChannelsUpdated = true
      const body = JSON.parse(opts.body)
      assert.equal(body.id, 'UC4FJ3IXzpO-1_ZOP7TckNVg')
      assert.equal(body.brandingSettings.channel.title, 'Pinset Mantar')
      assert.equal(body.brandingSettings.channel.description, 'Pinset Mantar açıklaması')
      assert.equal(body.brandingSettings.image.bannerExternalUrl, 'https://yt3.ggpht.com/banner-ok')
      return new Response(JSON.stringify({ id: body.id }), { status: 200 })
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/watermarks/set?')) {
      ytWatermarkSet = true
      assert.equal(opts.headers['Content-Type'].startsWith('multipart/related; boundary='), true)
      const bodyText = Buffer.from(opts.body).toString('utf8')
      assert.equal(bodyText.includes('offsetFromStart'), true)
      assert.equal(bodyText.includes('bottomRight'), true)
      return new Response(null, { status: 204 })
    }
    throw new Error('Unexpected branding fetch: ' + url)
  }
})
assert.equal(brandRes.ok, true)
assert.equal(ytBrandRefreshCount, 1)
assert.equal(ytBannerInserted, true)
assert.equal(ytChannelsUpdated, true)
assert.equal(ytWatermarkSet, true)
assert.equal(brandRes.banner_updated, true)
assert.equal(brandRes.watermark_updated, true)
assert.equal(brandRes.description_updated, true)
assert.equal(brandRes.warnings.length, 0)

// Action setup_youtube_branding: owner check, 400 when disconnected, 200 when connected
assert.equal((await social(sql, editor, 'POST', { action: 'setup_youtube_branding' })).status, 403)
const savedYtConn = connections.get('youtube')
connections.delete('youtube')
const noYtRes = await social(sql, owner, 'POST', { action: 'setup_youtube_branding' }, null, null, { tokenSecret: testSecret })
assert.equal(noYtRes.status, 400)
connections.set('youtube', savedYtConn)
let defaultBannerFetchedUrl = ''
const okYtAction = await (await social(sql, owner, 'POST', { action: 'setup_youtube_branding' }, null, null, {
  tokenSecret: testSecret,
  fetch: async (url, opts) => {
    if (url.startsWith('https://www.googleapis.com/youtube/v3/channels?part=id,brandingSettings')) {
      return new Response(JSON.stringify({ items: [{ id: 'UC123', brandingSettings: { channel: { title: 'Pinset' }, image: {} } }] }), { status: 200 })
    }
    if (url.startsWith('https://cdn.pinsetmantar.com/social/branding/')) {
      if (url.includes('02-youtube-banner-')) defaultBannerFetchedUrl = url
      return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200 })
    }
    if (url.includes('channelBanners/insert')) return new Response(JSON.stringify({ url: 'https://yt3.ggpht.com/b' }), { status: 200 })
    if (url.includes('channels?part=brandingSettings') && opts.method === 'PUT') return new Response(JSON.stringify({ id: 'UC123' }), { status: 200 })
    if (url.includes('watermarks/set')) return new Response(null, { status: 204 })
    throw new Error('Unexpected action fetch: ' + url)
  }
})).json()
assert.equal(okYtAction.ok, true)
assert.equal(okYtAction.banner_updated, true)
assert.equal(okYtAction.watermark_updated, true)
assert.equal(defaultBannerFetchedUrl, 'https://cdn.pinsetmantar.com/social/branding/02-youtube-banner-2048x1152-v4.png')

// Action sync_r2_catalog: owner check + idempotent upsert preserving publish_results & yayimlandi status
assert.equal((await social(sql, editor, 'POST', { action: 'sync_r2_catalog' })).status, 403)
assert.equal(R2_CATALOG_POSTS.some(p => p.slug === 'ns01-bolum1-iki-raf'), false)
assert.equal(R2_CATALOG_POSTS.some(p => p.slug === 'ns02-bolum2-yari-fiyat'), false)
assert.equal('DhJFBA2Iztp' in KNOWN_IG_SHORTCODE_TO_SLUG, false)
assert.equal('DhJFn65ovoY' in KNOWN_IG_SHORTCODE_TO_SLUG, false)
assert.equal(R2_CATALOG_POSTS.length, 12)
for (const item of R2_CATALOG_POSTS) {
  assert.ok(Array.isArray(item.platform_overrides?.youtube_tags) && item.platform_overrides.youtube_tags.length > 0, `Catalog item ${item.slug} missing youtube_tags`)
}
const cat1 = await (await social(sql, owner, 'POST', { action: 'sync_r2_catalog' })).json()
assert.equal(cat1.ok, true)
assert.equal(cat1.synced, 12)
const rek02Row = [...socialPosts.values()].find(p => p.slug === 'rek02-rifki-gizli-gorev')
assert.ok(rek02Row)
assert.equal(rek02Row.media_url, 'https://cdn.pinsetmantar.com/social/rek02-rifki-gizli-gorev.mp4?v=2')
const mdB1Row = [...socialPosts.values()].find(p => p.slug === 'md-s01-b1-tesis-acildi')
assert.ok(mdB1Row)
assert.equal(mdB1Row.platform_overrides.scheduled_at, '2026-12-20T16:30:00Z')
mdB1Row.status = 'yayimlandi'
mdB1Row.publish_results = { instagram_reels: { ok: true, status: 'published', external_id: 'ig_md_b1', url: 'https://www.instagram.com/pinset.mantar/reel/MDB1/' } }
const countBefore = socialPosts.size
const cat2 = await (await social(sql, owner, 'POST', { action: 'sync_r2_catalog' })).json()
assert.equal(cat2.ok, true)
assert.equal(cat2.synced, 12)
assert.equal(socialPosts.size, countBefore)
const mdB1After = [...socialPosts.values()].find(p => p.slug === 'md-s01-b1-tesis-acildi')
assert.equal(mdB1After.status, 'yayimlandi')
assert.equal(mdB1After.publish_results.instagram_reels.external_id, 'ig_md_b1')
assert.equal(mdB1After.media_url, 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4?v=2')

// 22. Smart dedupe/merge, double-publish guard, and IG views/insights diagnostics
// 22a) sync_r2_catalog merges & deletes duplicate live-instagram_reels-* rows preserving metrics/URLs
const dupAd01 = {
  id: randomUUID(),
  slug: 'live-instagram_reels-DhIX5IYoYQk',
  week: null, day: null, platform: 'instagram_reels', pillar: 'Canlı Hesap',
  title: 'Canlı IG AD01', hook: '', visual_brief: '', script: '',
  caption: 'Birkaç ay sonra gerçek mantar üretim tesisimizi kuruyoruz', hashtags: '',
  campaign_slug: '', scheduled_date: '2026-12-18', status: 'yayimlandi',
  live_url: 'https://www.instagram.com/pinset.mantar/reel/DhIX5IYoYQk/',
  featured_on_site: false, target_platforms: ['instagram_reels'],
  media_url: '', media_type: 'video', cover_url: '', platform_overrides: {},
  publish_results: {
    instagram_reels: {
      ok: true, status: 'published', external_id: 'ig_live_ad01',
      url: 'https://www.instagram.com/pinset.mantar/reel/DhIX5IYoYQk/',
      published_at: '2026-12-18T10:00:00Z',
      metrics: { views: 880, likes: 14, comments: 2, shares: 1, fetched_at: '2026-12-19T10:00:00Z' }
    }
  },
  webhook_last_sent_at: null, revision: 1, edited: new Date().toISOString()
}
const dupRek02 = {
  ...dupAd01,
  id: randomUUID(),
  slug: 'live-instagram_reels-DhLEyxABJO-',
  title: 'Canlı IG REK02',
  live_url: 'https://www.instagram.com/pinset.mantar/reel/DhLEyxABJO-/',
  publish_results: {
    instagram_reels: {
      ok: true, status: 'published', external_id: 'ig_live_rek02',
      url: 'https://www.instagram.com/pinset.mantar/reel/DhLEyxABJO-/',
      published_at: '2026-12-18T12:00:00Z',
      metrics: { views: 940, likes: 28, comments: 4, shares: 2, fetched_at: '2026-12-19T10:00:00Z' }
    }
  }
}
socialPosts.set(dupAd01.id, dupAd01)
socialPosts.set(dupRek02.id, dupRek02)

const dedupCat = await (await social(sql, owner, 'POST', { action: 'sync_r2_catalog' })).json()
assert.equal(dedupCat.ok, true)
assert.equal(dedupCat.merged_duplicates, 2)
assert.equal(socialPosts.has(dupAd01.id), false)
assert.equal(socialPosts.has(dupRek02.id), false)

const canonAd01 = [...socialPosts.values()].find(p => p.slug === 'ad01-oyun-ici-tanitim')
assert.equal(canonAd01.status, 'yayimlandi')
assert.equal(canonAd01.publish_results.instagram_reels.metrics.views, 880)
assert.equal(canonAd01.publish_results.instagram_reels.metrics.likes, 14)

const canonRek02 = [...socialPosts.values()].find(p => p.slug === 'rek02-rifki-gizli-gorev')
assert.equal(canonRek02.status, 'yayimlandi')
assert.equal(canonRek02.publish_results.instagram_reels.metrics.views, 940)

// 22b) import_live_posts matches canonical rows with 0 duplicates created + merges IG insights warning
const sizeBeforeImport = socialPosts.size
const impLive = await (await social(sql, owner, 'POST', { action: 'import_live_posts' }, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('/media?fields=')) {
      return new Response(JSON.stringify({
        data: [
          { id: 'ig_live_ad01', caption: 'AD01', media_type: 'VIDEO', permalink: 'https://www.instagram.com/pinset.mantar/reel/DhIX5IYoYQk/', timestamp: '2026-12-18T10:00:00Z', like_count: 19, comments_count: 3 },
          { id: 'ig_live_rek02', caption: 'REK02', media_type: 'VIDEO', permalink: 'https://www.instagram.com/pinset.mantar/reel/DhLEyxABJO-/', timestamp: '2026-12-18T12:00:00Z', like_count: 31, comments_count: 4 }
        ]
      }), { status: 200 })
    }
    if (url.includes('/insights?')) {
      return new Response(JSON.stringify({ error: { code: 10, message: '(#10) Application does not have permission for instagram_manage_insights' } }), { status: 403 })
    }
    if (url.includes('?fields=like_count,comments_count')) {
      return new Response(JSON.stringify({ like_count: 20, comments_count: 4 }), { status: 200 })
    }
    if (url.includes('googleapis.com/youtube/v3/channels')) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 })
    }
    if (url.includes('open.tiktokapis.com/v2/video/list/')) {
      return new Response(JSON.stringify({ error: { code: 'scope_not_authorized' } }), { status: 403 })
    }
    throw new Error('Unexpected import_live_posts fetch: ' + url)
  }
})).json()
assert.equal(impLive.ok, true)
assert.equal(impLive.imported, 0)
assert.equal(impLive.updated, 2)
assert.equal(impLive.merged_duplicates, 0)
assert.equal(socialPosts.size, sizeBeforeImport)
assert.equal(impLive.warnings.some(w => w.includes('instagram_manage_insights')), true)

// 22c) publish_multi double-publish guard: skips already-published IG and only publishes YouTube Shorts
let guardIgCalled = false
let guardYtCalled = false
const partialPub = await (await social(sql, owner, 'POST', {
  action: 'publish_multi',
  id: canonAd01.id,
  targets: ['instagram_reels', 'youtube_shorts'],
  mode: 'direct'
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('graph.instagram.com/') || url.includes('graph.facebook.com/')) {
      guardIgCalled = true
      return new Response(JSON.stringify({ id: 'should_not_run' }), { status: 200 })
    }
    if (url === 'https://cdn.pinsetmantar.com/social/ad01-oyun-ici-tanitim.mp4') {
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'video/mp4' } })
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      guardYtCalled = true
      return new Response(null, { status: 200, headers: { Location: 'https://www.googleapis.com/upload/session/guard1' } })
    }
    if (url === 'https://www.googleapis.com/upload/session/guard1') {
      return new Response(JSON.stringify({ id: 'ytGuard01' }), { status: 200 })
    }
    throw new Error('Unexpected guard fetch: ' + url)
  }
})).json()
assert.equal(guardIgCalled, false)
assert.equal(guardYtCalled, true)
assert.deepEqual(partialPub.skipped_targets, ['instagram_reels'])
assert.equal(partialPub.results.youtube_shorts.ok, true)

// All targets already published -> skipped_all: true, no external calls
const skippedAllRes = await (await social(sql, owner, 'POST', {
  action: 'publish_multi',
  id: canonAd01.id,
  targets: ['instagram_reels', 'youtube_shorts'],
  mode: 'direct'
}, null, null, {
  tokenSecret: testSecret,
  fetch: async () => assert.fail('Must not call external APIs when skipped_all is true')
})).json()
assert.equal(skippedAllRes.ok, true)
assert.equal(skippedAllRes.skipped_all, true)
assert.equal(skippedAllRes.mode_used, 'skipped')
assert.deepEqual(skippedAllRes.skipped_targets, ['instagram_reels', 'youtube_shorts'])

// 22d) fetchInstagramMetrics fallback chain views -> plays,reach & permission warning
const triedInsightUrls = []
const playsFallback = await fetchInstagramMetrics({
  accessToken: 'ig_tok',
  mediaId: 'ig_plays_1',
  fetchImpl: async url => {
    triedInsightUrls.push(url)
    if (url.includes('metric=views,likes,comments,shares')) return new Response('{}', { status: 400 })
    if (url.includes('metric=views&')) return new Response('{}', { status: 400 })
    if (url.includes('metric=plays,reach')) {
      return new Response(JSON.stringify({ data: [{ name: 'plays', values: [{ value: 1555 }] }] }), { status: 200 })
    }
    return new Response(JSON.stringify({ like_count: 66, comments_count: 8 }), { status: 200 })
  }
})
assert.equal(playsFallback.ok, true)
assert.equal(playsFallback.views, 1555)
assert.equal(playsFallback.likes, 66)
assert.equal(triedInsightUrls.some(u => u.includes('metric=views&')), true)
assert.equal(triedInsightUrls.some(u => u.includes('metric=plays,reach')), true)

const permWarnRes = await fetchInstagramMetrics({
  accessToken: 'ig_tok',
  mediaId: 'ig_perm_1',
  fetchImpl: async url => {
    if (url.includes('/insights?')) {
      return new Response(JSON.stringify({ error: { code: 10, message: '(#10) permission required: instagram_manage_insights' } }), { status: 403 })
    }
    return new Response(JSON.stringify({ like_count: 14, comments_count: 2 }), { status: 200 })
  }
})
assert.equal(permWarnRes.ok, true)
assert.equal(permWarnRes.likes, 14)
assert.equal(permWarnRes.comments, 2)
assert.equal(permWarnRes.warning.includes('instagram_manage_insights'), true)

// 23. Instagram Reels processing lifecycle, finalization, honest statuses & UI helpers
assert.equal(resolveInstagramApiBase({}, { meta_login_config_id: '1031628896080164' }), 'https://graph.facebook.com/v23.0')
assert.equal(resolveInstagramApiBase({}, {}), 'https://graph.instagram.com/v23.0')
assert.equal(resolveInstagramApiBase({ api_base: 'https://graph.facebook.com/v22.0' }, {}), 'https://graph.facebook.com/v23.0')

// 23a) publishInstagramReels returns processing with status_code & fetches permalink when FINISHED
const igStillProc = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
  caption: 'Mantar sanıp çöpe atılan üç şeyi 26 saniyede ayırdık!',
  pollAttempts: 2,
  pollDelayMs: 0,
  fetchImpl: async url => {
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_proc_1' }), { status: 200 })
    return new Response(JSON.stringify({ status_code: 'IN_PROGRESS' }), { status: 200 })
  }
})
assert.equal(igStillProc.ok, true)
assert.equal(igStillProc.status, 'preparing')
assert.equal(igStillProc.stage, 'preparing')
assert.equal(igStillProc.status_code, 'IN_PROGRESS')
assert.equal(igStillProc.container_id, 'cnt_proc_1')
assert.equal(igStillProc.external_id, 'cnt_proc_1')
assert.equal(igStillProc.url, '')

const igPubPermalink = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
  caption: 'Test',
  pollAttempts: 2,
  pollDelayMs: 0,
  fetchImpl: async url => {
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_fin_1' }), { status: 200 })
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_media_901' }), { status: 200 })
    if (url.includes('/ig_media_901?fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/reel/NEW901/' }), { status: 200 })
    throw new Error('Unexpected fetch: ' + url)
  }
})
assert.equal(igPubPermalink.ok, true)
assert.equal(igPubPermalink.status, 'published')
assert.equal(igPubPermalink.external_id, 'ig_media_901')
assert.equal(igPubPermalink.url, 'https://www.instagram.com/reel/NEW901/')

// 23b) publishInstagramReels handles ERROR and EXPIRED with clear detail
const igErrRes = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/bad.mp4',
  pollAttempts: 1,
  pollDelayMs: 0,
  fetchImpl: async url => {
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_err_1' }), { status: 200 })
    return new Response(JSON.stringify({ status_code: 'ERROR', status: 'Unsupported video codec' }), { status: 200 })
  }
})
assert.equal(igErrRes.ok, false)
assert.equal(igErrRes.status, 'error')
assert.equal(igErrRes.container_id, 'cnt_err_1')
assert.equal(igErrRes.error.includes('Unsupported video codec'), true)

// 23c) finalizeInstagramContainer handles PUBLISHED without calling media_publish again
let mediaPubCalledOnAlreadyPub = false
const finAlreadyPub = await finalizeInstagramContainer({
  accessToken: 'ig_tok',
  igUserId: '178400',
  containerId: 'cnt_pub_1',
  caption: 'Mantar sanıp çöpe atılan üç şeyi 26 saniyede ayırdık!',
  fetchImpl: async url => {
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'PUBLISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) {
      mediaPubCalledOnAlreadyPub = true
      return new Response(JSON.stringify({ error: { message: 'already published' } }), { status: 400 })
    }
    if (url.includes('/178400/media?fields=')) {
      return new Response(JSON.stringify({
        data: [{ id: 'ig_real_777', caption: 'Mantar sanıp çöpe atılan üç şeyi 26 saniyede ayırdık!\n\n#pinsetmantar', permalink: 'https://www.instagram.com/reel/REAL777/', timestamp: '2026-12-19T18:00:00Z' }]
      }), { status: 200 })
    }
    throw new Error('Unexpected finalize fetch: ' + url)
  }
})
assert.equal(mediaPubCalledOnAlreadyPub, false)
assert.equal(finAlreadyPub.ok, true)
assert.equal(finAlreadyPub.status, 'published')
assert.equal(finAlreadyPub.external_id, 'ig_real_777')
assert.equal(finAlreadyPub.url, 'https://www.instagram.com/reel/REAL777/')

// 23d) publish_multi keeps post.status as 'hazir' when IG only returns 'processing'
const procPost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  pillar: 'Kısa Film',
  title: 'İşleniyor Testi',
  caption: 'İşleniyor test açıklaması uzun metin denemesi burada',
  media_url: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
  media_type: 'video',
  status: 'hazir'
})).json()

const procPub1 = await (await social(sql, owner, 'POST', {
  action: 'publish_multi',
  id: procPost.id,
  targets: ['instagram_reels'],
  mode: 'direct'
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_loop_1' }), { status: 200 })
    return new Response(JSON.stringify({ status_code: 'IN_PROGRESS' }), { status: 200 })
  }
})).json()
assert.equal(procPub1.post.status, 'hazir')
assert.equal(procPub1.post.live_url, '')
assert.deepEqual(procPub1.processing_targets, ['instagram_reels'])
assert.deepEqual(procPub1.published_targets, [])
assert.equal(procPub1.note.includes('henüz yayımlanmadı'), true)

// Re-click publish_multi while still processing -> must NOT create a new /media container
let dupContainerCreated = false
const procPub2 = await (await social(sql, owner, 'POST', {
  action: 'publish_multi',
  id: procPost.id,
  targets: ['instagram_reels'],
  mode: 'direct'
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.endsWith('/media')) {
      dupContainerCreated = true
      return new Response(JSON.stringify({ id: 'cnt_dup' }), { status: 200 })
    }
    return new Response(JSON.stringify({ status_code: 'IN_PROGRESS' }), { status: 200 })
  }
})).json()
assert.equal(dupContainerCreated, false)
assert.equal(procPub2.post.status, 'hazir')
assert.equal(procPub2.results.instagram_reels.status, 'preparing')
assert.equal(procPub2.results.instagram_reels.stage, 'preparing')
assert.equal(procPub2.results.instagram_reels.container_id, 'cnt_loop_1')

// Re-click publish_multi when container is EXPIRED -> creates a fresh container
let freshContainerCreated = false
const procPubExpired = await (await social(sql, owner, 'POST', {
  action: 'publish_multi',
  id: procPost.id,
  targets: ['instagram_reels'],
  mode: 'direct'
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('/cnt_loop_1?fields=status_code')) return new Response(JSON.stringify({ status_code: 'EXPIRED' }), { status: 200 })
    if (url.endsWith('/media')) {
      freshContainerCreated = true
      return new Response(JSON.stringify({ id: 'cnt_fresh_2' }), { status: 200 })
    }
    if (url.includes('/cnt_fresh_2?fields=status_code')) return new Response(JSON.stringify({ status_code: 'IN_PROGRESS' }), { status: 200 })
    throw new Error('Unexpected expired retry fetch: ' + url)
  }
})).json()
assert.equal(freshContainerCreated, true)
assert.equal(procPubExpired.results.instagram_reels.container_id, 'cnt_fresh_2')
assert.equal(procPubExpired.post.status, 'hazir')

// 23e) sync_metrics finalizes processing container via graph.facebook.com when META_LOGIN_CONFIG_ID is set
process.env.META_LOGIN_CONFIG_ID = '1031628896080164'
try {
  let syncApiHost = ''
  const finSync = await (await social(sql, owner, 'POST', {
    action: 'sync_metrics',
    id: procPost.id
  }, null, null, {
    tokenSecret: testSecret,
    fetch: async url => {
      if (!syncApiHost) syncApiHost = new URL(url).host
      if (url.includes('/cnt_fresh_2?fields=status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
      if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_final_555' }), { status: 200 })
      if (url.includes('/ig_final_555?fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/reel/FINAL555/' }), { status: 200 })
      if (url.includes('/ig_final_555/insights')) return new Response(JSON.stringify({ data: [{ name: 'views', values: [{ value: 120 }] }, { name: 'likes', values: [{ value: 15 }] }, { name: 'comments', values: [{ value: 2 }] }, { name: 'shares', values: [{ value: 1 }] }] }), { status: 200 })
      throw new Error('Unexpected sync finalize fetch: ' + url)
    }
  })).json()
  assert.equal(syncApiHost, 'graph.facebook.com')
  assert.equal(finSync.updated_count, 1)
  assert.equal(finSync.finalized_targets.length, 1)
  assert.equal(finSync.finalized_targets[0].external_id, 'ig_final_555')
  assert.equal(finSync.posts[0].status, 'yayimlandi')
  assert.equal(finSync.posts[0].live_url, 'https://www.instagram.com/reel/FINAL555/')
  assert.equal(finSync.posts[0].publish_results.instagram_reels.status, 'published')
  assert.equal(finSync.posts[0].publish_results.instagram_reels.container_id, undefined)
  assert.equal(finSync.posts[0].publish_results.instagram_reels.metrics.views, 120)
} finally {
  delete process.env.META_LOGIN_CONFIG_ID
}

// 23f) sync_metrics handles missing IG credentials cleanly without calling /insights on container
const missingTokPost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels'],
  title: 'Eksik Token İşleniyor Testi',
  status: 'hazir'
})).json()
socialPosts.set(missingTokPost.id, {
  ...socialPosts.get(missingTokPost.id),
  publish_results: {
    instagram_reels: { ok: true, status: 'processing', container_id: 'cnt_orphan', external_id: 'cnt_orphan', url: '' }
  }
})
const savedIgConn = connections.get('instagram')
connections.delete('instagram')
try {
  const orphanSync = await (await social(sql, owner, 'POST', {
    action: 'sync_metrics',
    id: missingTokPost.id
  }, null, null, {
    tokenSecret: testSecret,
    fetch: async () => assert.fail('Must not call external API when IG token is missing for processing container')
  })).json()
  assert.equal(orphanSync.warnings.some(w => w.includes('eksik')), true)
  assert.equal(orphanSync.posts[0].status, 'hazir')
} finally {
  connections.set('instagram', savedIgConn)
}

// 23g) import_live_posts replaces processing container_id with real IG media ID & permalink
const mergeProcPost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels'],
  title: 'Merge Processing Post Title Unique',
  caption: 'Benzersiz işleniyor gönderi açıklaması burada yer alıyor',
  status: 'hazir'
})).json()
socialPosts.set(mergeProcPost.id, {
  ...socialPosts.get(mergeProcPost.id),
  publish_results: {
    instagram_reels: { ok: true, status: 'processing', container_id: 'cnt_old_99', external_id: 'cnt_old_99', url: '' }
  }
})
await social(sql, owner, 'POST', { action: 'import_live_posts' }, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('/media?fields=')) {
      return new Response(JSON.stringify({
        data: [{ id: 'ig_real_999', caption: 'Benzersiz işleniyor gönderi açıklaması burada yer alıyor', media_type: 'VIDEO', permalink: 'https://www.instagram.com/reel/REAL999/', timestamp: '2026-12-19T19:00:00Z', like_count: 10, comments_count: 1 }]
      }), { status: 200 })
    }
    if (url.includes('/insights?')) return new Response('{}', { status: 400 })
    if (url.includes('?fields=like_count')) return new Response(JSON.stringify({ like_count: 10, comments_count: 1 }), { status: 200 })
    if (url.includes('googleapis.com/youtube/v3/channels')) return new Response(JSON.stringify({ items: [] }), { status: 200 })
    if (url.includes('open.tiktokapis.com/v2/video/list/')) return new Response(JSON.stringify({ error: { code: 'scope_not_authorized' } }), { status: 403 })
    throw new Error('Unexpected merge import fetch: ' + url)
  }
})
const mergedAfterImport = socialPosts.get(mergeProcPost.id)
assert.equal(mergedAfterImport.status, 'yayimlandi')
assert.equal(mergedAfterImport.publish_results.instagram_reels.status, 'published')
assert.equal(mergedAfterImport.publish_results.instagram_reels.external_id, 'ig_real_999')
assert.equal(mergedAfterImport.publish_results.instagram_reels.url, 'https://www.instagram.com/reel/REAL999/')
assert.equal(mergedAfterImport.publish_results.instagram_reels.container_id, undefined)

// 23h) Frontend constants.js helpers never mislead on processing / partial / error states
const ytOnlyPost = {
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  status: 'yayimlandi',
  publish_results: {
    youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/abc', external_id: 'abc' }
  }
}
assert.equal(getPlatformPublishInfo(ytOnlyPost, 'instagram_reels').state, 'draft')
assert.equal(getPostPublishBucket(ytOnlyPost), 'partial')
assert.equal(getPostStatusSummary(ytOnlyPost), 'Kısmen Yayında')

const igProcYtPubPost = {
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  status: 'yayimlandi',
  publish_results: {
    instagram_reels: { ok: true, status: 'processing', container_id: 'c1', external_id: 'c1', url: '' },
    youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/abc', external_id: 'abc' }
  }
}
assert.equal(getPlatformPublishInfo(igProcYtPubPost, 'instagram_reels').state, 'preparing')
assert.equal(getPostPublishBucket(igProcYtPubPost), 'partial')
assert.equal(getPostStatusSummary(igProcYtPubPost), 'Kısmen · Hazırlanıyor')
assert.equal(hasProcessingInstagram(igProcYtPubPost), true)

const igProcOnlyPost = {
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels'],
  status: 'yayimlandi', // stale DB status from old bug
  publish_results: {
    instagram_reels: { ok: true, status: 'processing', container_id: 'c1', external_id: 'c1', url: '' }
  }
}
assert.equal(getPostPublishBucket(igProcOnlyPost), 'unpublished')
assert.equal(getPostStatusSummary(igProcOnlyPost), 'Hazırlanıyor')

const igErrOnlyPost = {
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels'],
  status: 'hazir',
  publish_results: {
    instagram_reels: { ok: false, status: 'error', error: 'codec error' }
  }
}
assert.equal(getPostPublishBucket(igErrOnlyPost), 'unpublished')
assert.equal(getPostStatusSummary(igErrOnlyPost), 'Yayın Hatası')
assert.equal(hasProcessingInstagram(igErrOnlyPost), false)

const allPubPost = {
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  status: 'yayimlandi',
  publish_results: {
    instagram_reels: { ok: true, status: 'published', url: 'https://instagram.com/reel/1', external_id: '1' },
    youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/2', external_id: '2' }
  }
}
assert.equal(getPostPublishBucket(allPubPost), 'published')
assert.equal(getPostStatusSummary(allPubPost), 'Yayımlandı')

// 24. Hardened IG error/timeout recovery, container-ID leak prevention, stale status healing & UI edge cases
// 24a) HTTP 400 OAuth error during polling fails immediately with container_id (never masked as processing)
let pollErrCalls = 0
const igPollFatal = await publishInstagramReels({
  accessToken: 'bad_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
  pollAttempts: 5,
  pollDelayMs: 0,
  fetchImpl: async url => {
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_auth_1' }), { status: 200 })
    pollErrCalls++
    return new Response(JSON.stringify({ error: { code: 190, message: 'Error validating access token' } }), { status: 400 })
  }
})
assert.equal(pollErrCalls, 1)
assert.equal(igPollFatal.ok, false)
assert.equal(igPollFatal.status, 'error')
assert.equal(igPollFatal.container_id, 'cnt_auth_1')
assert.equal(igPollFatal.error.includes('kod 190'), true)

// 24b) Network timeout during polling preserves container_id as processing (never throws/loses it)
const igPollTimeout = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
  pollAttempts: 3,
  pollDelayMs: 0,
  fetchImpl: async url => {
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_to_1' }), { status: 200 })
    throw new Error('The operation was aborted due to timeout')
  }
})
assert.equal(igPollTimeout.ok, true)
assert.equal(igPollTimeout.status, 'preparing')
assert.equal(igPollTimeout.stage, 'preparing')
assert.equal(igPollTimeout.container_id, 'cnt_to_1')

// 24c) media_publish code 9007 / subcode 2207027 returns processing (not permanent error) preserving container_id
const igNotReady = await finalizeInstagramContainer({
  accessToken: 'ig_tok',
  igUserId: '178400',
  containerId: 'cnt_9007',
  fetchImpl: async url => {
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) {
      return new Response(JSON.stringify({ error: { code: 9007, error_subcode: 2207027, message: 'Media ID is not available' } }), { status: 400 })
    }
    throw new Error('Unexpected 9007 fetch: ' + url)
  }
})
assert.equal(igNotReady.ok, true)
assert.equal(igNotReady.status, 'preparing')
assert.equal(igNotReady.stage, 'preparing')
assert.equal(igNotReady.container_id, 'cnt_9007')

// 24d) media_publish transient code 1 "published despite error" recovers as published via status_code + media lookup
const igPubDespiteErr = await finalizeInstagramContainer({
  accessToken: 'ig_tok',
  igUserId: '178400',
  containerId: 'cnt_trap',
  caption: 'Benzersiz kurtarma testi açıklaması burada yer alıyor',
  fetchImpl: (() => {
    let statusCalls = 0
    return async url => {
      if (url.includes('status_code')) {
        statusCalls++
        return new Response(JSON.stringify({ status_code: statusCalls === 1 ? 'FINISHED' : 'PUBLISHED' }), { status: 200 })
      }
      if (url.endsWith('/media_publish')) {
        return new Response(JSON.stringify({ error: { code: 1, message: 'An unknown error has occurred.' } }), { status: 500 })
      }
      if (url.includes('/178400/media?fields=')) {
        return new Response(JSON.stringify({
          data: [{ id: 'ig_rec_88', caption: 'Benzersiz kurtarma testi açıklaması burada yer alıyor', permalink: 'https://www.instagram.com/reel/REC88/', timestamp: '2026-12-19T20:00:00Z' }]
        }), { status: 200 })
      }
      throw new Error('Unexpected recovery fetch: ' + url)
    }
  })()
})
assert.equal(igPubDespiteErr.ok, true)
assert.equal(igPubDespiteErr.status, 'published')
assert.equal(igPubDespiteErr.external_id, 'ig_rec_88')
assert.equal(igPubDespiteErr.url, 'https://www.instagram.com/reel/REC88/')

// 24e) Meta code 24 / subcode 2207008 is detected as expired
const igExp24 = await finalizeInstagramContainer({
  accessToken: 'ig_tok',
  igUserId: '178400',
  containerId: 'cnt_exp_24',
  fetchImpl: async () => new Response(JSON.stringify({
    error: { code: 24, error_subcode: 2207008, message: 'Media builder not found' }
  }), { status: 400 })
})
assert.equal(igExp24.ok, false)
assert.equal(igExp24.expired, true)

// 24f) PUBLISHED without caption match sets needs_media_lookup: true and does NOT call /insights on container ID
const unmatchedPubPost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels'],
  title: 'Eşleşmeyen Published Testi',
  caption: 'Bu aciklama henuz Instagram medya listesinde yok cok benzersiz',
  status: 'hazir'
})).json()
socialPosts.set(unmatchedPubPost.id, {
  ...socialPosts.get(unmatchedPubPost.id),
  publish_results: {
    instagram_reels: { ok: true, status: 'processing', container_id: 'cnt_unmatched', external_id: 'cnt_unmatched', url: '' }
  }
})
const syncUnmatched = await (await social(sql, owner, 'POST', {
  action: 'sync_metrics',
  id: unmatchedPubPost.id
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('/insights')) assert.fail('Must NOT call /insights on container ID when media ID is unresolved')
    if (url.includes('/cnt_unmatched?fields=status_code')) return new Response(JSON.stringify({ status_code: 'PUBLISHED' }), { status: 200 })
    if (url.includes('/media?fields=')) return new Response(JSON.stringify({ data: [] }), { status: 200 })
    throw new Error('Unexpected unmatched fetch: ' + url)
  }
})).json()
const unmatchedEntry = syncUnmatched.posts[0].publish_results.instagram_reels
assert.equal(unmatchedEntry.status, 'published')
assert.equal(unmatchedEntry.external_id, '')
assert.equal(unmatchedEntry.container_id, 'cnt_unmatched')
assert.equal(unmatchedEntry.needs_media_lookup, true)

// Second sync_metrics resolves real media ID once visible in /media (and only then calls /insights)
const syncResolved = await (await social(sql, owner, 'POST', {
  action: 'sync_metrics',
  id: unmatchedPubPost.id
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('/cnt_unmatched/insights')) assert.fail('Must NOT call /insights on container ID on second sync')
    if (url.includes('/media?fields=')) {
      return new Response(JSON.stringify({
        data: [{ id: 'ig_resolved_42', caption: 'Bu aciklama henuz Instagram medya listesinde yok cok benzersiz', permalink: 'https://www.instagram.com/reel/RES42/', timestamp: '2026-12-19T21:00:00Z' }]
      }), { status: 200 })
    }
    if (url.includes('/ig_resolved_42/insights')) {
      return new Response(JSON.stringify({ data: [{ name: 'views', values: [{ value: 333 }] }, { name: 'likes', values: [{ value: 21 }] }] }), { status: 200 })
    }
    throw new Error('Unexpected resolve fetch: ' + url)
  }
})).json()
const resolvedEntry = syncResolved.posts[0].publish_results.instagram_reels
assert.equal(resolvedEntry.external_id, 'ig_resolved_42')
assert.equal(resolvedEntry.url, 'https://www.instagram.com/reel/RES42/')
assert.equal(resolvedEntry.container_id, undefined)
assert.equal(resolvedEntry.needs_media_lookup, undefined)
assert.equal(resolvedEntry.metrics.views, 333)

// 24g) Ambiguous caption prefix (two posts sharing first 24 chars) does not bind wrong Reel
const ambigFin = await finalizeInstagramContainer({
  accessToken: 'ig_tok',
  igUserId: '178400',
  containerId: 'cnt_ambig',
  caption: 'Beşiktaş mantar atölyesinde yeni bir gün başlıyor video 2 çok özel',
  fetchImpl: async url => {
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'PUBLISHED' }), { status: 200 })
    if (url.includes('/media?fields=')) {
      return new Response(JSON.stringify({
        data: [
          { id: 'ig_wrong_1', caption: 'Beşiktaş mantar atölyesinde yeni bir gün başlıyor video 1 farklı son', permalink: 'https://www.instagram.com/reel/W1/' },
          { id: 'ig_right_2', caption: 'Beşiktaş mantar atölyesinde yeni bir gün başlıyor video 2 çok özel', permalink: 'https://www.instagram.com/reel/R2/' }
        ]
      }), { status: 200 })
    }
    throw new Error('Unexpected ambig fetch: ' + url)
  }
})
assert.equal(ambigFin.external_id, 'ig_right_2')

// 24h) publishMultiPlatform resumes transient error container instead of creating duplicate /media
let dupOnErrCreated = false
const retryErrRes = await publishMultiPlatform({
  post: {
    title: 'Retry Error Test',
    caption: 'Test',
    media_url: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
    media_type: 'video',
    publish_results: {
      instagram_reels: { ok: false, status: 'error', container_id: 'cnt_prev_err', external_id: 'cnt_prev_err', error: 'HTTP 500' }
    }
  },
  targets: ['instagram_reels'],
  connections: { instagram: { access_token: 'ig_tok', account_id: '178400' } },
  mode: 'direct',
  fetchImpl: async url => {
    if (url.endsWith('/media')) { dupOnErrCreated = true; return new Response(JSON.stringify({ id: 'cnt_dup_bad' }), { status: 200 }) }
    if (url.includes('/cnt_prev_err?fields=status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_saved_10' }), { status: 200 })
    if (url.includes('/ig_saved_10?fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/reel/S10/' }), { status: 200 })
    throw new Error('Unexpected retryErr fetch: ' + url)
  }
})
assert.equal(dupOnErrCreated, false)
assert.equal(retryErrRes.results.instagram_reels.status, 'published')
assert.equal(retryErrRes.results.instagram_reels.external_id, 'ig_saved_10')

// 24i) sync_metrics skips /insights on error & inbox_draft entries AND heals stale 'yayimlandi' DB status
const stalePost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'tiktok'],
  title: 'Stale Status Heal Testi',
  status: 'yayimlandi'
})).json()
socialPosts.set(stalePost.id, {
  ...socialPosts.get(stalePost.id),
  status: 'yayimlandi',
  publish_results: {
    instagram_reels: { ok: false, status: 'error', container_id: 'cnt_dead', external_id: 'cnt_dead', status_code: 'ERROR', error: 'codec' },
    tiktok: { ok: true, status: 'inbox_draft', external_id: 'tt_draft_1', url: '' }
  }
})
const healRes = await (await social(sql, owner, 'POST', {
  action: 'sync_metrics',
  id: stalePost.id
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => assert.fail('Must not fetch metrics for error or inbox_draft entries: ' + url)
})).json()
assert.equal(healRes.posts[0].status, 'hazir')
assert.equal(socialPosts.get(stalePost.id).status, 'hazir')

// 24j) Frontend constants.js: extra published platform doesn't mask pending target, unchecked processing still shown
const extraPubPost = {
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  status: 'yayimlandi',
  publish_results: {
    instagram_reels: { ok: true, status: 'processing', container_id: 'c1', external_id: 'c1', url: '' },
    youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/yt1', external_id: 'yt1' },
    tiktok: { ok: true, status: 'published', url: 'https://tiktok.com/@pinset/video/1', external_id: 'tt1' }
  }
}
assert.equal(getPostPublishBucket(extraPubPost), 'partial')
assert.equal(getPostStatusSummary(extraPubPost), 'Kısmen · Hazırlanıyor')

const uncheckedProcPost = {
  platform: 'youtube_shorts',
  target_platforms: ['youtube_shorts'],
  status: 'yayimlandi',
  publish_results: {
    instagram_reels: { ok: true, status: 'processing', container_id: 'c1', external_id: 'c1', url: '' },
    youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/yt1', external_id: 'yt1' }
  }
}
assert.equal(getPostPublishBucket(uncheckedProcPost), 'partial')
assert.equal(getPostStatusSummary(uncheckedProcPost), 'Kısmen · Hazırlanıyor')

// 25. Season 1 micro-drama catalog, Story publishing, YouTube publishAt scheduling, deletes & Netlify scheduler tick
assert.equal(schedulerConfig.schedule, '*/15 * * * *')

const expectedSchedule = {
  'md-s01-intro-story': { at: '2026-12-20T15:30:00Z', targets: ['instagram_story', 'youtube_shorts'] },
  'md-s01-b1-tesis-acildi': { at: '2026-12-20T16:30:00Z', targets: ['instagram_reels', 'youtube_shorts'] },
  'md-s01-b2-yari-fiyatina-sabotaj': { at: '2026-12-23T16:30:00Z', targets: ['instagram_reels', 'youtube_shorts'] },
  'md-s01-b3-sef-masasi': { at: '2026-12-24T16:30:00Z', targets: ['instagram_reels', 'youtube_shorts'] },
  'md-s01-b4-kamyondan-sizan': { at: '2026-12-25T16:30:00Z', targets: ['instagram_reels', 'youtube_shorts'] },
  'md-s01-b5-tekel-kiriliyor': { at: '2026-12-26T16:30:00Z', targets: ['instagram_reels', 'youtube_shorts'] },
  'md-s01-b6-imparatorluk-coker': { at: '2026-12-27T16:30:00Z', targets: ['instagram_reels', 'youtube_shorts'] }
}
for (const [slug, exp] of Object.entries(expectedSchedule)) {
  const entry = R2_CATALOG_POSTS.find(p => p.slug === slug)
  assert.ok(entry, `Missing catalog entry ${slug}`)
  assert.equal(entry.media_url, `https://cdn.pinsetmantar.com/social/${slug}.mp4?v=2`)
  assert.equal(entry.media_type, 'video')
  assert.deepEqual(entry.target_platforms, exp.targets)
  assert.equal(entry.platform_overrides.scheduled_at, exp.at)
  assert.equal(entry.platform_overrides.youtube_privacy, 'public')
  assert.equal(entry.platform_overrides.instagram_share_to_feed, true)
  assert.equal(Boolean(entry.platform_overrides.captions?.youtube_shorts), true)
  assert.equal(entry.caption.includes('3 arkadaş'), false)
  for (const banned of ['%BE', 'CO2 ppm', '%RH', 'VPD', '15 PSI', 'WASM', 'Godot']) {
    assert.equal(entry.caption.includes(banned), false, `${slug} contains banned jargon ${banned}`)
  }
}
const b2ToB6Slugs = [
  'md-s01-b2-yari-fiyatina-sabotaj',
  'md-s01-b3-sef-masasi',
  'md-s01-b4-kamyondan-sizan',
  'md-s01-b5-tekel-kiriliyor',
  'md-s01-b6-imparatorluk-coker'
]
const b2ToB6Dates = b2ToB6Slugs.map(slug => {
  const at = R2_CATALOG_POSTS.find(p => p.slug === slug).platform_overrides.scheduled_at
  assert.equal(at.endsWith('T16:30:00Z'), true, `${slug} must schedule at 19:30 TRT (16:30:00Z)`)
  return at.slice(0, 10)
})
assert.deepEqual(b2ToB6Dates, ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'])
assert.equal(new Set(b2ToB6Dates).size, 5, 'b2..b6 must have strictly distinct calendar dates (MAX 1/day)')

// 25a) sanitizePlatformOverrides preserves valid ISO scheduled_at and drops invalid values
const schedSaved = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_story',
  target_platforms: ['instagram_story', 'youtube_shorts'],
  title: 'Zamanlanmış Hikâye',
  caption: 'Test',
  status: 'planlandi',
  platform_overrides: { scheduled_at: '2026-12-20T15:30:00.000Z' }
})).json()
assert.equal(schedSaved.platform_overrides.scheduled_at, '2026-12-20T15:30:00.000Z')
const schedBad = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_story',
  title: 'Geçersiz Zamanlama',
  status: 'taslak',
  platform_overrides: { scheduled_at: 'not-a-date' }
})).json()
assert.equal(schedBad.platform_overrides.scheduled_at, undefined)

// 25b) publishInstagramReels isStory=true (video & image) omits caption & share_to_feed
let storyVideoParams = null
const storyVidRes = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4',
  caption: 'Should NOT be sent',
  coverUrl: 'https://cdn.pinsetmantar.com/social/cover.jpg',
  shareToFeed: true,
  isStory: true,
  pollAttempts: 1,
  pollDelayMs: 0,
  fetchImpl: async (url, opts) => {
    if (url.endsWith('/media')) {
      storyVideoParams = new URLSearchParams(opts.body)
      return new Response(JSON.stringify({ id: 'cnt_story_v1' }), { status: 200 })
    }
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_story_v1' }), { status: 200 })
    if (url.includes('fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/stories/pinset.mantar/1/' }), { status: 200 })
    throw new Error('Unexpected story video fetch: ' + url)
  }
})
assert.equal(storyVidRes.ok, true)
assert.equal(storyVideoParams.get('media_type'), 'STORIES')
assert.equal(storyVideoParams.get('video_url'), 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4')
assert.equal(storyVideoParams.has('caption'), false)
assert.equal(storyVideoParams.has('share_to_feed'), false)
assert.equal(storyVideoParams.has('cover_url'), false)

let storyImageParams = null
const storyImgRes = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/story.jpg',
  mediaType: 'image',
  caption: 'No caption',
  isStory: true,
  pollAttempts: 1,
  pollDelayMs: 0,
  fetchImpl: async (url, opts) => {
    if (url.endsWith('/media')) {
      storyImageParams = new URLSearchParams(opts.body)
      return new Response(JSON.stringify({ id: 'cnt_story_i1' }), { status: 200 })
    }
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_story_i1' }), { status: 200 })
    if (url.includes('fields=permalink')) return new Response(JSON.stringify({ permalink: '' }), { status: 200 })
    throw new Error('Unexpected story image fetch: ' + url)
  }
})
assert.equal(storyImgRes.ok, true)
assert.equal(storyImageParams.get('media_type'), 'STORIES')
assert.equal(storyImageParams.get('image_url'), 'https://cdn.pinsetmantar.com/social/story.jpg')
assert.equal(storyImageParams.has('video_url'), false)
assert.equal(storyImageParams.has('caption'), false)
assert.equal(storyImageParams.has('share_to_feed'), false)

// 25c) publishYouTubeShorts publishAt (future -> private + publishAt + status:'scheduled')
const futureIso = new Date(Date.now() + 2 * 3600 * 1000).toISOString()
let ytSchedMeta = null
const ytSchedRes = await publishYouTubeShorts({
  accessToken: 'yt_tok',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4',
  title: 'Zamanlı Video',
  description: 'Açıklama',
  privacyStatus: 'public',
  publishAt: futureIso,
  fetchImpl: async (url, opts) => {
    if (url === 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4') {
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'video/mp4' } })
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      ytSchedMeta = JSON.parse(opts.body)
      return new Response('', { status: 200, headers: { Location: 'https://www.googleapis.com/upload/session/sched1' } })
    }
    if (url === 'https://www.googleapis.com/upload/session/sched1') {
      return new Response(JSON.stringify({ id: 'ytSched01' }), { status: 200 })
    }
    throw new Error('Unexpected ytSched fetch: ' + url)
  }
})
assert.equal(ytSchedRes.ok, true)
assert.equal(ytSchedRes.status, 'scheduled')
assert.equal(ytSchedRes.published_at, futureIso)
assert.equal(ytSchedMeta.status.privacyStatus, 'private')
assert.equal(ytSchedMeta.status.publishAt, futureIso)

// publishMultiPlatform forwards isStory & future publishAt
let multiStoryType = ''
let multiYtMeta = null
const multiSchedRes = await publishMultiPlatform({
  post: {
    title: 'Story + YT Scheduled',
    caption: 'Test caption',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4',
    media_type: 'video',
    platform_overrides: { youtube_privacy: 'public' }
  },
  targets: ['instagram_story', 'youtube_shorts'],
  connections: {
    instagram: { access_token: 'ig_tok', account_id: '178400' },
    youtube: { access_token: 'yt_tok' }
  },
  scheduleAt: futureIso,
  mode: 'direct',
  fetchImpl: async (url, opts) => {
    if (url.endsWith('/media')) {
      const p = new URLSearchParams(opts.body)
      multiStoryType = p.get('media_type')
      assert.equal(p.has('caption'), false)
      return new Response(JSON.stringify({ id: 'cnt_ms' }), { status: 200 })
    }
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_ms' }), { status: 200 })
    if (url.includes('fields=permalink')) return new Response(JSON.stringify({ permalink: '' }), { status: 200 })
    if (url === 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4') {
      return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Type': 'video/mp4' } })
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      multiYtMeta = JSON.parse(opts.body)
      return new Response('', { status: 200, headers: { Location: 'https://www.googleapis.com/upload/session/ms1' } })
    }
    if (url === 'https://www.googleapis.com/upload/session/ms1') {
      return new Response(JSON.stringify({ id: 'ytMS1' }), { status: 200 })
    }
    throw new Error('Unexpected multiSched fetch: ' + url)
  }
})
assert.equal(multiStoryType, 'STORIES')
assert.equal(multiYtMeta.status.privacyStatus, 'private')
assert.equal(multiYtMeta.status.publishAt, futureIso)
assert.equal(multiSchedRes.results.youtube_shorts.status, 'scheduled')

// 25d) deleteYouTubeVideo (401 refresh retry + 204 ok + error)
let ytDelRefresh = 0
let ytDelMethod = ''
const ytDelOk = await deleteYouTubeVideo({
  accessToken: 'stale',
  refreshToken: 'ref',
  clientId: 'cid',
  clientSecret: 'csec',
  videoId: '6PlWL-lBFoM',
  fetchImpl: async (url, opts) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      ytDelRefresh++
      return new Response(JSON.stringify({ access_token: 'fresh' }), { status: 200 })
    }
    ytDelMethod = opts.method
    assert.equal(url, 'https://www.googleapis.com/youtube/v3/videos?id=6PlWL-lBFoM')
    if (ytDelRefresh === 0) return new Response('{}', { status: 401 })
    assert.equal(opts.headers.Authorization, 'Bearer fresh')
    return new Response(null, { status: 204 })
  }
})
assert.equal(ytDelRefresh, 1)
assert.equal(ytDelMethod, 'DELETE')
assert.equal(ytDelOk.ok, true)
assert.equal(ytDelOk.status, 204)

const ytDelFail = await deleteYouTubeVideo({
  accessToken: 'tok',
  videoId: 'missing123',
  fetchImpl: async () => new Response(JSON.stringify({ error: { message: 'Video not found', errors: [{ reason: 'videoNotFound' }] } }), { status: 404 })
})
assert.equal(ytDelFail.ok, false)
assert.equal(ytDelFail.status, 404)
assert.equal(ytDelFail.status_code, 'videoNotFound')

// 25e) deleteInstagramMediaAttempt (ok + Graph API error)
const igDelOk = await deleteInstagramMediaAttempt({
  accessToken: 'ig_tok',
  mediaId: '17999999',
  apiBase: 'https://graph.facebook.com/v21.0',
  fetchImpl: async (url, opts) => {
    assert.equal(opts.method, 'DELETE')
    assert.equal(url, 'https://graph.facebook.com/v21.0/17999999?access_token=ig_tok')
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  }
})
assert.equal(igDelOk.ok, true)
assert.equal(igDelOk.status, 200)

const igDelErr = await deleteInstagramMediaAttempt({
  accessToken: 'ig_tok',
  mediaId: '17888888',
  fetchImpl: async () => new Response(JSON.stringify({ error: { code: 100, message: 'Unsupported delete request' } }), { status: 400 })
})
assert.equal(igDelErr.ok, false)
assert.equal(igDelErr.status, 400)
assert.equal(igDelErr.error.includes('kod 100'), true)

// 25f) runScheduledSocialTick: skips future, skips already published/scheduled, publishes due story, finalizes processing container
const schedDueStoryId = randomUUID()
const schedFutureId = randomUUID()
const schedFinalizeId = randomUUID()
const schedPartialFailId = randomUUID()

const tickRows = [
  {
    id: schedDueStoryId,
    slug: 'md-s01-intro-story',
    platform: 'instagram_story',
    target_platforms: ['instagram_story', 'youtube_shorts'],
    title: 'Intro Story',
    caption: '4 arkadaş',
    hashtags: '#pinsetmantar',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T15:30:00Z', youtube_privacy: 'public' },
    publish_results: {
      youtube_shorts: { ok: true, status: 'scheduled', external_id: 'yt_already_sched', url: 'https://youtube.com/shorts/yt_already_sched', published_at: '2026-12-20T15:30:00Z' }
    }
  },
  {
    id: schedFutureId,
    slug: 'md-s01-b6-imparatorluk-coker',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'Future Ep',
    caption: 'Future',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b6-imparatorluk-coker.mp4',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-23T16:30:00Z' },
    publish_results: {}
  },
  {
    id: schedFinalizeId,
    slug: 'md-s01-b1-tesis-acildi',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'Processing Ep',
    caption: '4 arkadaş ve Raisa Hoca',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T16:30:00Z' },
    publish_results: {
      instagram_reels: { ok: true, status: 'processing', container_id: 'cnt_fin_sched', external_id: 'cnt_fin_sched', url: '' },
      youtube_shorts: { ok: true, status: 'scheduled', external_id: 'yt_b1', url: 'https://youtube.com/shorts/yt_b1' }
    }
  },
  {
    id: schedPartialFailId,
    slug: 'md-s01-b2-yari-fiyatina-sabotaj',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'Partial Fail Ep',
    caption: '4 arkadaş',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T14:00:00Z' },
    publish_results: {
      youtube_shorts: { ok: true, status: 'published', external_id: 'yt_b2', url: 'https://youtube.com/shorts/yt_b2' }
    }
  }
]
const tickUpdates = new Map()
const tickSql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.startsWith('SELECT id, slug,')) return tickRows
  if (q.startsWith('UPDATE pinset_social_posts SET publish_results')) {
    tickUpdates.set(vals[3], { publish_results: JSON.parse(vals[0]), status: vals[1], live_url: vals[2] })
    return []
  }
  throw new Error('Unexpected tick SQL: ' + q)
}
let ytDoublePubGuard = false
let storySentByTick = false
const tickSummary = await runScheduledSocialTick(tickSql, {
  now: '2026-12-20T16:31:00Z',
  skipSeason1Setup: true,
  connections: {
    instagram: { access_token: 'ig_tok', account_id: '178400' },
    youtube: { access_token: 'yt_tok' }
  },
  apiEnv: {},
  fetch: async (url, opts) => {
    if (url.includes('/178400/media?fields=') || url.includes('/178400/stories?fields=')) {
      return new Response(JSON.stringify({ data: [] }), { status: 200 })
    }
    if (url.includes('googleapis.com/upload/youtube')) {
      ytDoublePubGuard = true
      return new Response('', { status: 500 })
    }
    if (url.endsWith('/media')) {
      const p = new URLSearchParams(opts.body)
      if (p.get('media_type') === 'STORIES') {
        storySentByTick = true
        assert.equal(p.has('caption'), false)
        assert.equal(p.has('share_to_feed'), false)
        return new Response(JSON.stringify({ id: 'cnt_due_story' }), { status: 200 })
      }
      return new Response(JSON.stringify({ error: { message: 'Temporary IG error' } }), { status: 500 })
    }
    if (url.includes('/cnt_due_story?fields=status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.includes('/cnt_fin_sched?fields=status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) {
      const body = new URLSearchParams(opts.body)
      if (body.get('creation_id') === 'cnt_due_story') return new Response(JSON.stringify({ id: 'ig_due_story_1' }), { status: 200 })
      if (body.get('creation_id') === 'cnt_fin_sched') return new Response(JSON.stringify({ id: 'ig_fin_b1_1' }), { status: 200 })
    }
    if (url.includes('/ig_due_story_1?fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/stories/pinset.mantar/99/' }), { status: 200 })
    if (url.includes('/ig_fin_b1_1?fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/reel/B1FIN/' }), { status: 200 })
    throw new Error('Unexpected tick fetch: ' + url)
  }
})
assert.equal(tickSummary.ok, true)
assert.equal(ytDoublePubGuard, false)
assert.equal(storySentByTick, true)
assert.equal(tickSummary.finalized.length, 1)
assert.equal(tickSummary.finalized[0].slug, 'md-s01-b1-tesis-acildi')
assert.equal(tickUpdates.has(schedFutureId), false)
assert.equal(tickUpdates.get(schedDueStoryId).status, 'yayimlandi')
assert.equal(tickUpdates.get(schedDueStoryId).publish_results.instagram_story.status, 'published')
assert.equal(tickUpdates.get(schedDueStoryId).publish_results.youtube_shorts.status, 'scheduled')
assert.equal(tickUpdates.get(schedFinalizeId).status, 'yayimlandi')
assert.equal(tickUpdates.get(schedFinalizeId).live_url, 'https://www.instagram.com/reel/B1FIN/')
assert.equal(tickUpdates.get(schedFinalizeId).publish_results.instagram_reels.container_id, undefined)
assert.equal(tickUpdates.get(schedPartialFailId).status, 'planlandi')
assert.equal(tickUpdates.get(schedPartialFailId).publish_results.instagram_reels.ok, false)

// 25g) ensureSeason1ReleaseSetup: one-time idempotent cleanup (strictly ns01/ns02), 7 upserts, max-2 YT publishAt/tick, quotaExceeded graceful stop, and owner-only apply_md_s01_release
assert.equal((await social(sql, editor, 'POST', { action: 'apply_md_s01_release' })).status, 403)

const s1Store = new Map()
// Seed deprecated ns01/ns02 + an unrelated post that MUST NOT be deleted
s1Store.set('old-ns01', { id: 'old-ns01', slug: 'ns01-bolum1-iki-raf', platform: 'instagram_reels', title: 'Old NS01', status: 'yayimlandi', platform_overrides: {}, publish_results: {} })
s1Store.set('old-ns02', { id: 'old-ns02', slug: 'ns02-bolum2-yari-fiyat', platform: 'instagram_reels', title: 'Old NS02', status: 'yayimlandi', platform_overrides: {}, publish_results: {} })
s1Store.set('keep-ns05', { id: 'keep-ns05', slug: 'ns05-viral-efsane', platform: 'instagram_reels', title: 'Keep NS05', status: 'yayimlandi', platform_overrides: {}, publish_results: {} })

const s1Sql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.startsWith('SELECT id, slug, week, day, platform') && q.includes("'md-s01-intro-story'") && q.includes('WHERE slug IN')) {
    return [...s1Store.values()]
      .filter(r => r.slug.startsWith('md-s01-'))
      .map(r => ({ ...r, scheduled_date_text: r.scheduled_date || '' }))
  }
  if (q.startsWith('SELECT id, slug, week, day, platform') && q.includes("status = 'planlandi'")) {
    return [...s1Store.values()]
      .filter(r => r.status === 'planlandi' || JSON.stringify(r.publish_results || {}).includes('processing'))
      .map(r => ({ ...r, scheduled_date_text: r.scheduled_date || '' }))
  }
  if (q.startsWith('DELETE FROM pinset_social_posts WHERE slug IN') && q.includes("'ns01-bolum1-iki-raf'")) {
    const removed = []
    for (const [k, v] of [...s1Store.entries()]) {
      if (v.slug === 'ns01-bolum1-iki-raf' || v.slug === 'ns02-bolum2-yari-fiyat') {
        s1Store.delete(k)
        removed.push({ id: k })
      }
    }
    return removed
  }
  if (q.startsWith('INSERT INTO pinset_social_posts') && q.includes("'planlandi'")) {
    const [slug, platform, pillar, title, caption, hashtags, campaign_slug, scheduled_date, target_platforms, media_url, overridesJson] = vals
    for (const existing of s1Store.values()) {
      if (existing.slug === slug) return []
    }
    const row = {
      id: randomUUID(), slug, week: null, day: null, platform, pillar, title,
      hook: '', visual_brief: '', script: '', caption, hashtags, campaign_slug,
      scheduled_date, status: 'planlandi', live_url: '', featured_on_site: false,
      target_platforms, media_url, media_type: 'video', cover_url: '',
      platform_overrides: JSON.parse(overridesJson || '{}'),
      publish_results: {}, webhook_last_sent_at: null, revision: 1, edited: new Date().toISOString()
    }
    s1Store.set(row.id, row)
    return [{ ...row, scheduled_date_text: row.scheduled_date || '' }]
  }
  if (q.startsWith('UPDATE pinset_social_posts SET publish_results')) {
    const row = s1Store.get(vals[3])
    if (row) {
      row.publish_results = JSON.parse(vals[0] || '{}')
      row.status = vals[1]
      row.live_url = vals[2]
    }
    return []
  }
  if (q.startsWith('UPDATE pinset_social_posts SET platform_overrides')) {
    const row = s1Store.get(vals[1])
    if (row) {
      row.platform_overrides = JSON.parse(vals[0] || '{}')
      return [{ ...row, scheduled_date_text: row.scheduled_date || '' }]
    }
    return []
  }
  throw new Error('Unexpected s1Sql: ' + q)
}

const deletedYtIds = []
const deletedIgMediaIds = []
const uploadedYtTitles = []
let ytUploadCounter = 0

const s1FetchTick1 = async (url, opts) => {
  if (url.startsWith('https://www.googleapis.com/youtube/v3/videos?id=') && opts?.method === 'DELETE') {
    const vid = new URL(url).searchParams.get('id')
    deletedYtIds.push(vid)
    if (vid === '8TqlojiWBOM') return new Response(null, { status: 404 }) // already deleted counts as ok
    return new Response(null, { status: 204 })
  }
  if (url.includes('/media?fields=')) {
    return new Response(JSON.stringify({
      data: [
        { id: 'ig_ns01_num', caption: 'ns01', media_type: 'VIDEO', permalink: 'https://www.instagram.com/pinset.mantar/reel/DhJFBA2Iztp/', timestamp: '2026-12-18T10:00:00Z' },
        { id: 'ig_ns02_num', caption: 'ns02', media_type: 'VIDEO', permalink: 'https://www.instagram.com/pinset.mantar/reel/DhJFn65ovoY/', timestamp: '2026-12-18T11:00:00Z' },
        { id: 'ig_keep_ns05', caption: 'ns05', media_type: 'VIDEO', permalink: 'https://www.instagram.com/pinset.mantar/reel/KEEPNS05/', timestamp: '2026-12-18T12:00:00Z' }
      ]
    }), { status: 200 })
  }
  if (opts?.method === 'DELETE' && url.includes('graph.instagram.com/')) {
    const m = /\/([^/?]+)\?/.exec(url)
    deletedIgMediaIds.push(m[1])
    // Simulate Meta refusing deletion of published Reel — must NOT throw!
    return new Response(JSON.stringify({ error: { code: 100, message: 'Cannot delete published media' } }), { status: 400 })
  }
  if (url.includes('/insights?') || url.includes('?fields=like_count')) {
    return new Response(JSON.stringify({ like_count: 1, comments_count: 0 }), { status: 200 })
  }
  if (url.startsWith('https://cdn.pinsetmantar.com/social/md-s01-')) {
    return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'video/mp4' } })
  }
  if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
    const body = JSON.parse(opts.body)
    assert.equal(body.status.privacyStatus, 'private')
    assert.equal(Boolean(body.status.publishAt), true)
    uploadedYtTitles.push(body.snippet.title)
    ytUploadCounter++
    return new Response('', { status: 200, headers: { Location: `https://www.googleapis.com/upload/session/s1_${ytUploadCounter}` } })
  }
  if (url.startsWith('https://www.googleapis.com/upload/session/s1_')) {
    return new Response(JSON.stringify({ id: `yt_s1_${ytUploadCounter}` }), { status: 200 })
  }
  throw new Error('Unexpected s1FetchTick1: ' + url)
}

const s1Conns = {
  instagram: { access_token: 'ig_tok', account_id: '178400' },
  youtube: { access_token: 'yt_tok' }
}

// Tick 1: runs cleanup strictly on ns01/ns02, upserts 7 md-s01-* rows, pre-schedules at most 1 YT video (30s timeout safe)
// The mocked release tick and the publisher's Date.now() must use the same clock.
const releaseTick = '2026-12-20T12:00:00Z'
mock.timers.enable({ apis: ['Date'], now: Date.parse(releaseTick) })
const setup1 = await ensureSeason1ReleaseSetup(s1Sql, { now: releaseTick, connections: s1Conns, apiEnv: {}, fetch: s1FetchTick1 })
assert.equal(setup1.ok, true)
assert.equal(setup1.cleanup_ran, true)
assert.deepEqual(deletedYtIds, ['6PlWL-lBFoM', '8TqlojiWBOM'])
assert.deepEqual(deletedIgMediaIds, ['ig_ns01_num', 'ig_ns02_num'])
assert.equal(setup1.cleanup_result.yt['6PlWL-lBFoM'].ok, true)
assert.equal(setup1.cleanup_result.yt['8TqlojiWBOM'].ok, true)
assert.equal(setup1.cleanup_result.yt['8TqlojiWBOM'].already_gone, true)
assert.equal(setup1.cleanup_result.ig['DhJFBA2Iztp'].ok, false)
assert.equal(setup1.cleanup_result.db_deleted, 2)
assert.equal(s1Store.has('old-ns01'), false)
assert.equal(s1Store.has('old-ns02'), false)
assert.equal(s1Store.has('keep-ns05'), true)
assert.equal(setup1.upserted, 7)
assert.equal(setup1.yt_prescheduled.length, 1)
assert.equal(setup1.yt_prescheduled[0].slug, 'md-s01-intro-story')
const introRowAfter1 = [...s1Store.values()].find(r => r.slug === 'md-s01-intro-story')
assert.equal(introRowAfter1.platform_overrides.release_cleanup_done, true)
assert.equal(introRowAfter1.scheduled_date, '2026-12-20')
assert.equal(introRowAfter1.status, 'planlandi')

// Tick 2: cleanup MUST NOT re-run; hits quotaExceeded on 2nd video -> stops cleanly leaving remaining rows queued
let tick2Deletes = 0
let tick2YtUploads = 0
const setup2 = await ensureSeason1ReleaseSetup(s1Sql, {
  now: '2026-12-20T12:15:00Z',
  connections: s1Conns,
  apiEnv: {},
  fetch: async (url, opts) => {
    if (opts?.method === 'DELETE') {
      tick2Deletes++
      throw new Error('Must NOT re-run deletes on tick 2')
    }
    if (url.startsWith('https://cdn.pinsetmantar.com/social/md-s01-')) {
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'video/mp4' } })
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      tick2YtUploads++
      return new Response(JSON.stringify({ error: { message: 'The request cannot be completed because you have exceeded your quota. (quotaExceeded)' } }), { status: 403 })
    }
    throw new Error('Unexpected s1FetchTick2: ' + url)
  }
})
assert.equal(setup2.cleanup_ran, false)
assert.equal(tick2Deletes, 0)
assert.equal(setup2.upserted, 0)
assert.equal(tick2YtUploads, 1)
assert.equal(setup2.yt_quota_hit, true)
assert.equal(setup2.yt_prescheduled.length, 0)
const b1AfterQuota = [...s1Store.values()].find(r => r.slug === 'md-s01-b1-tesis-acildi')
assert.equal(b1AfterQuota.publish_results.youtube_shorts, undefined)

mock.timers.reset()

// 26. Hardened IG Stories/Insights/meta_admin_token fallback, YouTube tags/status/errors, run_scheduler_now & delete_remote_video
// 26a) getPublisherApiEnv + GET api_env never leaks pinset_meta_admin_api_key
process.env.pinset_meta_admin_api_key = 'super-secret-admin-key-xyz'
process.env.pinset_meta_admin_api_id = '999888777'
try {
  const pubEnv = getPublisherApiEnv()
  assert.equal(pubEnv.meta_admin_token, 'super-secret-admin-key-xyz')
  assert.equal(pubEnv.meta_admin_id, '999888777')
  const envResp = await (await social(sql, owner, 'GET', {})).json()
  assert.equal(envResp.api_env.has_meta_admin_token, true)
  assert.equal(JSON.stringify(envResp).includes('super-secret-admin-key-xyz'), false)
} finally {
  delete process.env.pinset_meta_admin_api_key
  delete process.env.pinset_meta_admin_api_id
}

// 26b) publishInstagramReels HEAD reachability check (404 rejects, 405 allowed)
const head404Res = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/missing.mp4',
  checkMediaReachability: true,
  fetchImpl: async (_url, opts) => {
    assert.equal(opts.method, 'HEAD')
    return new Response(null, { status: 404 })
  }
})
assert.equal(head404Res.ok, false)
assert.equal(head404Res.error, 'Medya dosyası R2/CDN üzerinde erişilebilir değil (HTTP 404).')

const head405Res = await publishInstagramReels({
  accessToken: 'ig_tok',
  igUserId: '178400',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/ok.mp4',
  checkMediaReachability: true,
  pollAttempts: 1,
  pollDelayMs: 0,
  fetchImpl: async (url, opts) => {
    if (opts?.method === 'HEAD') return new Response(null, { status: 405 })
    if (url.endsWith('/media')) return new Response(JSON.stringify({ id: 'cnt_405' }), { status: 200 })
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_405' }), { status: 200 })
    if (url.includes('fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/reel/405/' }), { status: 200 })
    throw new Error('Unexpected head405 fetch: ' + url)
  }
})
assert.equal(head405Res.ok, true)
assert.equal(head405Res.status, 'published')

// 26c) Story recovery via /stories (NOT caption matching)
let storyRecoveryHitStories = false
let storyRecoveryHitMedia = false
const storyRecovered = await finalizeInstagramContainer({
  accessToken: 'ig_tok',
  igUserId: '178400',
  containerId: 'cnt_story_rec',
  isStory: true,
  mediaType: 'video',
  fetchImpl: async url => {
    if (url.includes('status_code')) return new Response(JSON.stringify({ status_code: 'PUBLISHED' }), { status: 200 })
    if (url.includes('/178400/media?')) {
      storyRecoveryHitMedia = true
      return new Response(JSON.stringify({ data: [] }), { status: 200 })
    }
    if (url.includes('/178400/stories?fields=id,permalink,timestamp,media_type')) {
      storyRecoveryHitStories = true
      return new Response(JSON.stringify({
        data: [
          { id: 'story_img_wrong', media_type: 'IMAGE', permalink: 'https://www.instagram.com/stories/pinset.mantar/img/', timestamp: '2026-12-20T15:35:00Z' },
          { id: 'story_vid_old', media_type: 'VIDEO', permalink: 'https://www.instagram.com/stories/pinset.mantar/old/', timestamp: '2026-12-20T14:00:00Z' },
          { id: 'story_vid_new', media_type: 'VIDEO', permalink: 'https://www.instagram.com/stories/pinset.mantar/new/', timestamp: '2026-12-20T15:32:00Z' }
        ]
      }), { status: 200 })
    }
    throw new Error('Unexpected story recovery fetch: ' + url)
  }
})
assert.equal(storyRecoveryHitStories, true)
assert.equal(storyRecoveryHitMedia, false)
assert.equal(storyRecovered.ok, true)
assert.equal(storyRecovered.status, 'published')
assert.equal(storyRecovered.external_id, 'story_vid_new')
assert.equal(storyRecovered.url, 'https://www.instagram.com/stories/pinset.mantar/new/')

// 26d) fetchInstagramMediaList merges /media + /stories (deduped, tagged STORY) & ignores stories error
const mediaAndStories = await fetchInstagramMediaList({
  accessToken: 'ig_tok',
  igUserId: '178400',
  fetchImpl: async url => {
    if (url.includes('/178400/media?')) {
      return new Response(JSON.stringify({
        data: [
          { id: 'ig_reel_1', caption: 'Reel 1', media_type: 'VIDEO', permalink: 'https://instagram.com/reel/1/', timestamp: '2026-12-20T10:00:00Z', like_count: 5, comments_count: 1 }
        ]
      }), { status: 200 })
    }
    if (url.includes('/178400/stories?')) {
      return new Response(JSON.stringify({
        data: [
          { id: 'ig_reel_1', media_type: 'VIDEO', permalink: 'https://instagram.com/reel/1/', timestamp: '2026-12-20T10:00:00Z' },
          { id: 'ig_story_99', media_type: 'VIDEO', permalink: 'https://instagram.com/stories/pinset.mantar/99/', timestamp: '2026-12-20T15:30:00Z' }
        ]
      }), { status: 200 })
    }
    if (url.includes('/ig_story_99/insights?metric=views,reach,replies,shares')) {
      return new Response(JSON.stringify({
        data: [
          { name: 'views', values: [{ value: 410 }] },
          { name: 'reach', values: [{ value: 320 }] },
          { name: 'replies', values: [{ value: 7 }] },
          { name: 'shares', values: [{ value: 4 }] }
        ]
      }), { status: 200 })
    }
    if (url.includes('/ig_reel_1/insights?')) {
      return new Response(JSON.stringify({ data: [{ name: 'views', values: [{ value: 850 }] }] }), { status: 200 })
    }
    if (url.includes('?fields=like_count')) return new Response(JSON.stringify({ like_count: 5, comments_count: 1 }), { status: 200 })
    throw new Error('Unexpected mediaAndStories fetch: ' + url)
  }
})
assert.equal(mediaAndStories.ok, true)
assert.equal(mediaAndStories.items.length, 2)
const fetchedStory = mediaAndStories.items.find(it => it.external_id === 'ig_story_99')
assert.equal(fetchedStory.target, 'instagram_story')
assert.equal(fetchedStory.media_product_type, 'STORY')
assert.equal(fetchedStory.metrics.views, 410)
assert.equal(fetchedStory.metrics.comments, 7)

// Gracefully ignores /stories error
const mediaStoriesErr = await fetchInstagramMediaList({
  accessToken: 'ig_tok',
  igUserId: '178400',
  fetchImpl: async url => {
    if (url.includes('/178400/media?')) return new Response(JSON.stringify({ data: [] }), { status: 200 })
    if (url.includes('/178400/stories?')) return new Response(JSON.stringify({ error: { code: 10, message: 'No access' } }), { status: 403 })
    throw new Error('Unexpected mediaStoriesErr fetch: ' + url)
  }
})
assert.equal(mediaStoriesErr.ok, true)
assert.equal(mediaStoriesErr.items.length, 0)

// 26e) Story insights views ?? impressions ?? reach + meta_admin_token Graph fallback on #10 permission error
const storyInsReachOnly = await fetchInstagramMetrics({
  accessToken: 'ig_tok',
  mediaId: 'st_reach_1',
  isStory: true,
  fetchImpl: async url => {
    assert.equal(url.includes('metric=views,reach,replies,shares'), true)
    return new Response(JSON.stringify({
      data: [
        { name: 'reach', values: [{ value: 275 }] },
        { name: 'replies', values: [{ value: 3 }] },
        { name: 'shares', values: [{ value: 2 }] }
      ]
    }), { status: 200 })
  }
})
assert.equal(storyInsReachOnly.ok, true)
assert.equal(storyInsReachOnly.views, 275)
assert.equal(storyInsReachOnly.comments, 3)
assert.equal(storyInsReachOnly.shares, 2)

let fallbackGraphHit = false
const igAdminFallback = await fetchInstagramMetrics({
  accessToken: 'oauth_tok_no_insights',
  mediaId: 'ig_fb_media_1',
  apiBase: 'https://graph.instagram.com/v23.0',
  fallbackAccessToken: 'meta_admin_tok_123',
  fallbackApiBase: 'https://graph.facebook.com/v23.0',
  fetchImpl: async url => {
    if (url.includes('graph.instagram.com/') && url.includes('/insights?')) {
      return new Response(JSON.stringify({ error: { code: 10, message: '(#10) insufficient permissions' } }), { status: 403 })
    }
    if (url.includes('graph.instagram.com/') && url.includes('like_count')) {
      return new Response(JSON.stringify({ like_count: 18, comments_count: 2 }), { status: 200 })
    }
    if (url.includes('graph.facebook.com/v23.0/ig_fb_media_1/insights?') && url.includes('meta_admin_tok_123')) {
      fallbackGraphHit = true
      return new Response(JSON.stringify({
        data: [
          { name: 'views', values: [{ value: 1920 }] },
          { name: 'likes', values: [{ value: 44 }] },
          { name: 'comments', values: [{ value: 6 }] },
          { name: 'shares', values: [{ value: 9 }] }
        ]
      }), { status: 200 })
    }
    throw new Error('Unexpected igAdminFallback fetch: ' + url)
  }
})
assert.equal(fallbackGraphHit, true)
assert.equal(igAdminFallback.ok, true)
assert.equal(igAdminFallback.views, 1920)
assert.equal(igAdminFallback.likes, 44)
assert.equal(igAdminFallback.warning, '')

// 26f) YouTube tags sanitization, privacyStatus/publishAt sync, & Turkish error messages
assert.deepEqual(
  sanitizeYouTubeTags(['#beşiktaş', 'Mantar', 'oyun', 'besiktas', 'indie']),
  ['Shorts', 'pinset', 'mantar', 'beşiktaş', 'oyun', 'besiktas', 'indie']
)
assert.equal(sanitizeYouTubeTags(Array.from({ length: 25 }, (_, i) => `tag${i}`)).length, 15)

const savedWithTags = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'youtube_shorts',
  title: 'Etiketli Shorts',
  status: 'hazir',
  platform_overrides: { youtube_tags: 'beşiktaş, indie oyun, #shorts, mikro dizi' }
})).json()
assert.deepEqual(savedWithTags.platform_overrides.youtube_tags, ['beşiktaş', 'indie oyun', 'shorts', 'mikro dizi'])

let ytTagMeta = null
const ytTagRes = await publishYouTubeShorts({
  accessToken: 'yt_tok',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/t.mp4',
  title: 'Tags Test',
  tags: ['beşiktaş', 'minidizi'],
  fetchImpl: async (url, opts) => {
    if (url === 'https://cdn.pinsetmantar.com/social/t.mp4') return new Response(new Uint8Array([1, 2]), { status: 200 })
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      ytTagMeta = JSON.parse(opts.body)
      return new Response('', { status: 200, headers: { Location: 'https://www.googleapis.com/upload/session/tags1' } })
    }
    return new Response(JSON.stringify({ id: 'ytTags1' }), { status: 200 })
  }
})
assert.equal(ytTagRes.ok, true)
assert.deepEqual(ytTagMeta.snippet.tags, ['Shorts', 'pinset', 'mantar', 'beşiktaş', 'minidizi'])

const ytQuotaErr = await publishYouTubeShorts({
  accessToken: 'yt_tok',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/t.mp4',
  title: 'Quota Test',
  fetchImpl: async url => {
    if (url === 'https://cdn.pinsetmantar.com/social/t.mp4') return new Response(new Uint8Array([1, 2]), { status: 200 })
    return new Response(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }], message: 'Quota exceeded' } }), { status: 403 })
  }
})
assert.equal(ytQuotaErr.ok, false)
assert.equal(ytQuotaErr.error.includes('günlük API yükleme kotası'), true)

const ytLimitErr = await publishYouTubeShorts({
  accessToken: 'yt_tok',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/t.mp4',
  title: 'Limit Test',
  fetchImpl: async url => {
    if (url === 'https://cdn.pinsetmantar.com/social/t.mp4') return new Response(new Uint8Array([1, 2]), { status: 200 })
    return new Response(JSON.stringify({ error: { errors: [{ reason: 'uploadLimitExceeded' }], message: 'Upload limit' } }), { status: 400 })
  }
})
assert.equal(ytLimitErr.error.includes('günlük video yükleme sınırı'), true)

const ytInvalidGrantErr = await publishYouTubeShorts({
  refreshToken: 'bad_ref',
  clientId: 'cid',
  clientSecret: 'csec',
  mediaUrl: 'https://cdn.pinsetmantar.com/social/t.mp4',
  title: 'Invalid Grant Test',
  fetchImpl: async () => new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }), { status: 400 })
})
assert.equal(ytInvalidGrantErr.error.includes('yeniden bağlayın'), true)

const futureYtPubAt = new Date(Date.now() + 6 * 3600 * 1000).toISOString()
const ytChList = await fetchYouTubeChannelVideos({
  accessToken: 'yt_tok',
  fetchImpl: async url => {
    if (url.includes('/channels?part=contentDetails')) {
      return new Response(JSON.stringify({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UU123' } } }] }), { status: 200 })
    }
    if (url.includes('/playlistItems?')) {
      return new Response(JSON.stringify({
        items: [
          { contentDetails: { videoId: 'vidSched1' }, snippet: { title: 'Planlı', description: 'D1', publishedAt: '2026-12-20T10:00:00Z' } },
          { contentDetails: { videoId: 'vidPub1' }, snippet: { title: 'Canlı', description: 'D2', publishedAt: '2026-12-19T10:00:00Z' } }
        ]
      }), { status: 200 })
    }
    if (url.includes('/videos?part=snippet,statistics,status')) {
      return new Response(JSON.stringify({
        items: [
          { id: 'vidSched1', snippet: { title: 'Planlı', description: 'D1' }, statistics: { viewCount: '0' }, status: { privacyStatus: 'private', publishAt: futureYtPubAt } },
          { id: 'vidPub1', snippet: { title: 'Canlı', description: 'D2' }, statistics: { viewCount: '1234', likeCount: '50' }, status: { privacyStatus: 'public' } }
        ]
      }), { status: 200 })
    }
    throw new Error('Unexpected ytChList fetch: ' + url)
  }
})
assert.equal(ytChList.ok, true)
assert.equal(ytChList.items.find(v => v.external_id === 'vidSched1').status, 'scheduled')
assert.equal(ytChList.items.find(v => v.external_id === 'vidSched1').privacy_status, 'private')
assert.equal(ytChList.items.find(v => v.external_id === 'vidSched1').publish_at, futureYtPubAt)
assert.equal(ytChList.items.find(v => v.external_id === 'vidPub1').status, 'published')
assert.equal(ytChList.items.find(v => v.external_id === 'vidPub1').metrics.views, 1234)

// 26g) Owner-only run_scheduler_now (recognizes 'preparing' container) & delete_remote_video
assert.equal((await social(sql, editor, 'POST', { action: 'run_scheduler_now' })).status, 403)
const prepPost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_story',
  target_platforms: ['instagram_story'],
  title: 'Preparing Story Testi',
  status: 'planlandi',
  platform_overrides: { scheduled_at: '2026-12-20T15:30:00Z' }
})).json()
socialPosts.set(prepPost.id, {
  ...socialPosts.get(prepPost.id),
  publish_results: {
    instagram_story: { ok: true, status: 'preparing', stage: 'preparing', container_id: 'cnt_prep_now', external_id: 'cnt_prep_now', url: '' }
  }
})
const runNowRes = await (await social(sql, owner, 'POST', { action: 'run_scheduler_now' }, null, null, {
  tokenSecret: testSecret,
  skipSeason1Setup: true,
  fetch: async url => {
    if (url.includes('/cnt_prep_now?fields=status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 })
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'ig_story_now_1' }), { status: 200 })
    if (url.includes('fields=permalink')) return new Response(JSON.stringify({ permalink: 'https://www.instagram.com/stories/pinset.mantar/now1/' }), { status: 200 })
    return new Response(JSON.stringify({ status_code: 'IN_PROGRESS' }), { status: 200 })
  }
})).json()
assert.equal(runNowRes.ok, true)
assert.equal(runNowRes.finalized.some(f => f.id === prepPost.id && f.external_id === 'ig_story_now_1'), true)
assert.equal(socialPosts.get(prepPost.id).status, 'yayimlandi')

// delete_remote_video owner/validation/success checks
assert.equal((await social(sql, editor, 'POST', { action: 'delete_remote_video', id: savedWithTags.id, platform: 'youtube_shorts' })).status, 403)
assert.equal((await social(sql, owner, 'POST', { action: 'delete_remote_video', id: savedWithTags.id, platform: 'instagram_reels' })).status, 400)
socialPosts.set(savedWithTags.id, {
  ...socialPosts.get(savedWithTags.id),
  status: 'yayimlandi',
  live_url: 'https://youtube.com/shorts/ytDelMe1',
  publish_results: {
    youtube_shorts: { ok: true, status: 'published', external_id: 'ytDelMe1', url: 'https://youtube.com/shorts/ytDelMe1' }
  }
})
const delRemoteRes = await (await social(sql, owner, 'POST', {
  action: 'delete_remote_video',
  id: savedWithTags.id,
  platform: 'youtube_shorts'
}, null, null, {
  tokenSecret: testSecret,
  fetch: async (url, opts) => {
    assert.equal(opts.method, 'DELETE')
    assert.equal(url, 'https://www.googleapis.com/youtube/v3/videos?id=ytDelMe1')
    return new Response(null, { status: 204 })
  }
})).json()
assert.equal(delRemoteRes.ok, true)
assert.equal(delRemoteRes.deleted_id, 'ytDelMe1')
assert.equal(delRemoteRes.post.publish_results.youtube_shorts, undefined)
assert.equal(delRemoteRes.post.status, 'hazir')
assert.equal(delRemoteRes.post.live_url, '')

// 27. backfillYouTubeTags via sync_r2_catalog (default tags, tailored tags, skip inactive/live-*, preserve existing, idempotent)
const activeMissingYt = {
  id: randomUUID(),
  slug: 'custom-active-yt-post',
  week: null, day: null, platform: 'youtube_shorts', pillar: 'Test',
  title: 'Custom Active YT', hook: '', visual_brief: '', script: '',
  caption: 'Test', hashtags: '#pinsetmantar', campaign_slug: 'custom-yt',
  scheduled_date: null, status: 'yayimlandi', live_url: 'https://youtube.com/shorts/custom1',
  featured_on_site: false, target_platforms: ['youtube_shorts'],
  media_url: '', media_type: 'video', cover_url: '',
  platform_overrides: { youtube_title: 'Custom YT #Shorts' },
  publish_results: { youtube_shorts: { ok: true, status: 'published', external_id: 'custom1', url: 'https://youtube.com/shorts/custom1' } },
  webhook_last_sent_at: null, revision: 1, edited: new Date().toISOString()
}
const activeExistingYt = {
  ...activeMissingYt,
  id: randomUUID(),
  slug: 'custom-existing-tags',
  platform_overrides: { youtube_tags: ['özel etiket', 'pinset'] }
}
const archivedYt = { ...activeMissingYt, id: randomUUID(), slug: 'old-archived-yt', status: 'arsiv', platform_overrides: {} }
const deletedYt = { ...activeMissingYt, id: randomUUID(), slug: 'old-deleted-yt', status: 'deleted', platform_overrides: {} }
const liveSupersededYt = { ...activeMissingYt, id: randomUUID(), slug: 'live-youtube_shorts-sup1', status: 'yayimlandi', platform_overrides: {} }
for (const row of [activeMissingYt, activeExistingYt, archivedYt, deletedYt, liveSupersededYt]) {
  socialPosts.set(row.id, row)
}

const bfCat1 = await (await social(sql, owner, 'POST', { action: 'sync_r2_catalog' })).json()
assert.equal(bfCat1.ok, true)
assert.equal(bfCat1.backfilled_youtube_tags >= 1, true)
assert.deepEqual(socialPosts.get(activeMissingYt.id).platform_overrides.youtube_tags, DEFAULT_YOUTUBE_TAGS)
assert.equal(socialPosts.get(activeMissingYt.id).platform_overrides.youtube_title, 'Custom YT #Shorts')
assert.deepEqual(socialPosts.get(activeExistingYt.id).platform_overrides.youtube_tags, ['özel etiket', 'pinset'])
assert.equal(socialPosts.get(archivedYt.id).platform_overrides.youtube_tags, undefined)
assert.equal(socialPosts.get(deletedYt.id).platform_overrides.youtube_tags, undefined)
assert.equal(socialPosts.get(liveSupersededYt.id).platform_overrides.youtube_tags, undefined)

const bfCat2 = await (await social(sql, owner, 'POST', { action: 'sync_r2_catalog' })).json()
assert.equal(bfCat2.backfilled_youtube_tags, 0)

// Direct unit check: tailored tags from R2_CATALOG_POSTS applied when slug matches
const tailoredRow = {
  id: randomUUID(),
  slug: 'ad01-oyun-ici-tanitim',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  status: 'yayimlandi',
  platform_overrides: {},
  publish_results: {}
}
socialPosts.set(tailoredRow.id, tailoredRow)
assert.equal(await backfillYouTubeTags(sql, [tailoredRow]), 1)
assert.deepEqual(
  tailoredRow.platform_overrides.youtube_tags,
  R2_CATALOG_POSTS.find(p => p.slug === 'ad01-oyun-ici-tanitim').platform_overrides.youtube_tags
)
assert.equal(await backfillYouTubeTags(sql, [tailoredRow]), 0)

// 28. Wave 7: v23.0 base normalization, ?v=2 catalog URLs, IG live dedupe guard, YT uploadLimitExceeded 4h cooldown & Wave 7 reconciliation
assert.equal(resolveInstagramApiBase({ api_base: 'https://graph.facebook.com/v21.0' }), 'https://graph.facebook.com/v23.0')
assert.equal(resolveInstagramApiBase({ api_base: 'https://graph.instagram.com/v20.0/' }), 'https://graph.instagram.com/v23.0/')
const remasteredSlugs = [
  'md-s01-intro-story',
  'md-s01-b1-tesis-acildi',
  'md-s01-b2-yari-fiyatina-sabotaj',
  'md-s01-b3-sef-masasi',
  'md-s01-b4-kamyondan-sizan',
  'md-s01-b5-tekel-kiriliyor',
  'md-s01-b6-imparatorluk-coker',
  'rek02-rifki-gizli-gorev'
]
for (const slug of remasteredSlugs) {
  const item = R2_CATALOG_POSTS.find(p => p.slug === slug)
  assert.ok(item, `Missing remastered slug: ${slug}`)
  assert.equal(item.media_url.endsWith('?v=2'), true, `Expected ?v=2 on ${slug}, got ${item.media_url}`)
}
assert.equal(KNOWN_IG_SHORTCODE_TO_SLUG.DhLEk2mACxA, 'md-s01-b1-tesis-acildi')
assert.equal(KNOWN_IG_SHORTCODE_TO_SLUG['DhLEyxABJO-'], 'rek02-rifki-gizli-gorev')

// 28a) Live IG Reel duplicate guard skips POST /media and reconciles live entry
const dedupeReelId = randomUUID()
const dedupeStoryId = randomUUID()
const dedupeTickRows = [
  {
    id: dedupeReelId,
    slug: 'wave7-dup-reel',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels'],
    title: 'Wave 7 Reel Dedupe',
    caption: 'Beşiktaş Mantar Savaşları Bölüm 1 benzersiz açıklama metni',
    hashtags: '#pinsetmantar',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4?v=2',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T14:00:00Z' },
    publish_results: {}
  },
  {
    id: dedupeStoryId,
    slug: 'wave7-dup-story',
    platform: 'instagram_story',
    target_platforms: ['instagram_story'],
    title: 'Wave 7 Story Dedupe',
    caption: '',
    hashtags: '',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4?v=2',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T14:00:00Z' },
    publish_results: {}
  }
]
const dedupeTickUpdates = new Map()
const dedupeTickSql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.startsWith('SELECT id, slug,')) return dedupeTickRows
  if (q.startsWith('UPDATE pinset_social_posts SET publish_results')) {
    dedupeTickUpdates.set(vals[3], { publish_results: JSON.parse(vals[0]), status: vals[1], live_url: vals[2] })
    return []
  }
  throw new Error('Unexpected dedupeTickSql: ' + q)
}
let dedupePostMediaCalls = 0
const dedupeTickRes = await runScheduledSocialTick(dedupeTickSql, {
  now: '2026-12-20T14:30:00Z',
  skipSeason1Setup: true,
  connections: { instagram: { access_token: 'ig_tok', account_id: '178400', api_base: 'https://graph.facebook.com/v21.0' } },
  apiEnv: {},
  fetch: async (url, opts) => {
    assert.equal(url.includes('/v21.0/'), false, 'Legacy /v21.0 must be normalized to /v23.0')
    if (opts?.method === 'POST' && url.endsWith('/media')) {
      dedupePostMediaCalls++
      return new Response(JSON.stringify({ id: 'should_not_create' }), { status: 200 })
    }
    if (url.includes('/178400/media?fields=')) {
      return new Response(JSON.stringify({
        data: [{
          id: '18103539923654289',
          caption: 'Beşiktaş Mantar Savaşları Bölüm 1 benzersiz açıklama metni\n\n#pinsetmantar',
          permalink: 'https://www.instagram.com/reel/DhLEk2mACxA/',
          timestamp: '2026-12-20T14:03:07+0000'
        }]
      }), { status: 200 })
    }
    if (url.includes('/178400/stories?fields=')) {
      return new Response(JSON.stringify({
        data: [{
          id: '18140517850737697',
          media_type: 'VIDEO',
          permalink: 'https://www.instagram.com/stories/pinset.mantar/4056355223080668718',
          timestamp: '2026-12-20T14:01:45.084Z'
        }]
      }), { status: 200 })
    }
    throw new Error('Unexpected dedupeTickRes fetch: ' + url)
  }
})
assert.equal(dedupeTickRes.ok, true)
assert.equal(dedupePostMediaCalls, 0)
assert.equal(dedupeTickUpdates.get(dedupeReelId).status, 'yayimlandi')
assert.equal(dedupeTickUpdates.get(dedupeReelId).publish_results.instagram_reels.external_id, '18103539923654289')
assert.equal(dedupeTickUpdates.get(dedupeReelId).publish_results.instagram_reels.matched_live, true)
assert.equal(dedupeTickUpdates.get(dedupeStoryId).status, 'yayimlandi')
assert.equal(dedupeTickUpdates.get(dedupeStoryId).publish_results.instagram_story.external_id, '18140517850737697')
assert.equal(dedupeTickUpdates.get(dedupeStoryId).publish_results.instagram_story.matched_live, true)

// 28b) YouTube uploadLimitExceeded sets 4h retry_after cooldown and skips remaining YT uploads in tick & next tick
const ytCdId1 = randomUUID()
const ytCdId2 = randomUUID()
const ytCdRows = [
  {
    id: ytCdId1,
    slug: 'yt-cd-1',
    platform: 'youtube_shorts',
    target_platforms: ['youtube_shorts'],
    title: 'YT Cooldown 1',
    caption: 'Test 1',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4?v=2',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T14:00:00Z' },
    publish_results: {}
  },
  {
    id: ytCdId2,
    slug: 'yt-cd-2',
    platform: 'youtube_shorts',
    target_platforms: ['youtube_shorts'],
    title: 'YT Cooldown 2',
    caption: 'Test 2',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4?v=2',
    media_type: 'video',
    status: 'planlandi',
    live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T14:00:00Z' },
    publish_results: {}
  }
]
const ytCdSql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.startsWith('SELECT id, slug,')) return ytCdRows
  if (q.startsWith('UPDATE pinset_social_posts SET publish_results')) {
    const row = ytCdRows.find(r => r.id === vals[3])
    if (row) {
      row.publish_results = JSON.parse(vals[0])
      row.status = vals[1]
      row.live_url = vals[2]
    }
    return []
  }
  throw new Error('Unexpected ytCdSql: ' + q)
}
let ytCdUploadCalls = 0
await runScheduledSocialTick(ytCdSql, {
  now: '2026-12-20T14:30:00Z',
  skipSeason1Setup: true,
  connections: { youtube: { access_token: 'yt_tok' } },
  apiEnv: {},
  fetch: async url => {
    if (url.startsWith('https://cdn.pinsetmantar.com/social/')) {
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
    }
    if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
      ytCdUploadCalls++
      return new Response(JSON.stringify({
        error: { errors: [{ reason: 'uploadLimitExceeded' }], message: 'The user has exceeded the number of videos they may upload.' }
      }), { status: 400 })
    }
    throw new Error('Unexpected ytCd fetch: ' + url)
  }
})
assert.equal(ytCdUploadCalls, 1)
assert.equal(ytCdRows[0].publish_results.youtube_shorts.retry_after, '2026-12-20T18:30:00.000Z')
assert.equal(ytCdRows[1].publish_results.youtube_shorts, undefined)

// Next tick before retry_after expires -> 0 YT upload calls
await runScheduledSocialTick(ytCdSql, {
  now: '2026-12-20T16:00:00Z',
  skipSeason1Setup: true,
  connections: { youtube: { access_token: 'yt_tok' } },
  apiEnv: {},
  fetch: async () => assert.fail('Must skip YT uploads during 4h retry_after cooldown')
})

// 28c) Wave 7 ensureSeason1ReleaseSetup reconciles IG live posts, clears old YT drafts, syncs ?v=2 & preserves real YT IDs
const w7Store = new Map([
  ['w7-intro', {
    id: 'w7-intro', slug: 'md-s01-intro-story', platform: 'instagram_story', target_platforms: ['instagram_story', 'youtube_shorts'],
    title: 'Intro', caption: '', hashtags: '', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4',
    media_type: 'video', status: 'planlandi', live_url: '',
    platform_overrides: { release_cleanup_done: true, scheduled_at: '2026-12-20T15:30:00Z' },
    publish_results: { youtube_shorts: { ok: true, status: 'scheduled', external_id: '8ZX_DIstqoU', url: 'https://youtube.com/shorts/8ZX_DIstqoU' } }
  }],
  ['w7-b1', {
    id: 'w7-b1', slug: 'md-s01-b1-tesis-acildi', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B1', caption: '', hashtags: '', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4',
    media_type: 'video', status: 'planlandi', live_url: '',
    platform_overrides: { scheduled_at: '2026-12-20T16:30:00Z' },
    publish_results: { youtube_shorts: { ok: true, status: 'scheduled', external_id: 'YpIECn7zkig', url: 'https://youtube.com/shorts/YpIECn7zkig' } }
  }],
  ['w7-b2', {
    id: 'w7-b2', slug: 'md-s01-b2-yari-fiyatina-sabotaj', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B2', caption: '', hashtags: '', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4',
    media_type: 'video', status: 'planlandi', live_url: '', scheduled_date: '2026-12-21',
    platform_overrides: { scheduled_at: '2026-12-21T09:30:00Z' },
    publish_results: {}
  }],
  ['w7-rek02', {
    id: 'w7-rek02', slug: 'rek02-rifki-gizli-gorev', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'REK02', caption: '', hashtags: '', media_url: 'https://cdn.pinsetmantar.com/social/rek02-rifki-gizli-gorev.mp4',
    media_type: 'video', status: 'yayimlandi', live_url: '',
    platform_overrides: {},
    publish_results: { youtube_shorts: { ok: true, status: 'published', external_id: 'nWqRMV0Vpro', url: 'https://youtube.com/shorts/nWqRMV0Vpro' } }
  }],
  ['w7-ns06', {
    id: 'w7-ns06', slug: 'ns06-viral-pov-besiktas', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'NS06', caption: '', hashtags: '', media_url: 'https://cdn.pinsetmantar.com/social/ns06-viral-pov-besiktas.mp4',
    media_type: 'video', status: 'yayimlandi', live_url: '',
    platform_overrides: {},
    publish_results: {
      instagram_reels: { ok: true, status: 'published', external_id: '17892546519486322', url: 'https://www.instagram.com/reel/DhK4NILOUra/' },
      instagram_story: { ok: true, status: 'published', external_id: '18129353137940516', url: 'https://www.instagram.com/stories/pinset.mantar/bogus' }
    }
  }]
])
const w7Sql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.includes("'md-s01-intro-story'") && q.includes('WHERE slug IN')) {
    return [...w7Store.values()].filter(r => r.slug.startsWith('md-s01-'))
  }
  if (q.includes("'rek02-rifki-gizli-gorev'") && q.includes('WHERE slug IN')) {
    return [...w7Store.values()].filter(r => r.slug === 'rek02-rifki-gizli-gorev' || r.slug === 'ns06-viral-pov-besiktas')
  }
  if (q.startsWith('INSERT INTO pinset_social_posts')) {
    const [slug, platform, pillar, title, caption, hashtags, campaign_slug, scheduled_date, target_platforms, media_url, overridesJson] = vals
    const row = {
      id: randomUUID(), slug, platform, pillar, title, caption, hashtags, campaign_slug, scheduled_date,
      status: 'planlandi', live_url: '', target_platforms, media_url, media_type: 'video',
      platform_overrides: JSON.parse(overridesJson || '{}'), publish_results: {}
    }
    w7Store.set(row.id, row)
    return [row]
  }
  if (q.startsWith('UPDATE pinset_social_posts SET media_url =')) {
    if (q.includes('scheduled_date =')) {
      const row = w7Store.get(vals[6])
      if (row) {
        row.media_url = vals[0]
        row.live_url = vals[1]
        row.status = vals[2]
        row.scheduled_date = vals[3]
        row.publish_results = JSON.parse(vals[4] || '{}')
        row.platform_overrides = JSON.parse(vals[5] || '{}')
        return [{ ...row, scheduled_date_text: row.scheduled_date || '' }]
      }
      return []
    }
    if (q.includes('status =')) {
      const row = w7Store.get(vals[5])
      if (row) {
        row.media_url = vals[0]
        row.live_url = vals[1]
        row.status = vals[2]
        row.publish_results = JSON.parse(vals[3] || '{}')
        row.platform_overrides = JSON.parse(vals[4] || '{}')
        return [row]
      }
      return []
    }
    const row = w7Store.get(vals[3]) || w7Store.get(vals[4])
    if (row) {
      row.media_url = vals[0]
      row.live_url = vals[1]
      row.publish_results = JSON.parse(vals[2] || '{}')
      if (vals.length === 5) row.platform_overrides = JSON.parse(vals[3] || '{}')
      return [row]
    }
    return []
  }
  if (q.startsWith('UPDATE pinset_social_posts SET platform_overrides')) {
    const row = w7Store.get(vals[1])
    if (row) row.platform_overrides = JSON.parse(vals[0] || '{}')
    return row ? [row] : []
  }
  throw new Error('Unexpected w7Sql: ' + q)
}
const w7Setup = await ensureSeason1ReleaseSetup(w7Sql, { now: '2026-12-20T14:30:00Z', connections: {}, apiEnv: {} })
assert.equal(w7Setup.ok, true)
assert.equal(w7Store.get('w7-intro').media_url, 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4?v=2')
assert.equal(w7Store.get('w7-intro').publish_results.instagram_story.external_id, '18140517850737697')
assert.equal(w7Store.get('w7-intro').publish_results.youtube_shorts.status, 'deferred_quota')
assert.equal(w7Store.get('w7-intro').publish_results.youtube_shorts.retry_after, '2026-12-21T07:00:00Z')
assert.equal(w7Store.get('w7-b1').media_url, 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4?v=2')
assert.equal(w7Store.get('w7-b1').live_url, 'https://www.instagram.com/reel/DhLEk2mACxA/')
assert.equal(w7Store.get('w7-b1').publish_results.instagram_reels.external_id, '18103539923654289')
assert.equal(w7Store.get('w7-b1').publish_results.youtube_shorts.status, 'deferred_quota')
assert.equal(w7Store.get('w7-b1').publish_results.youtube_shorts.retry_after, '2026-12-22T07:00:00Z')
assert.equal(w7Store.get('w7-b2').media_url, 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4?v=2')
assert.equal(w7Store.get('w7-b2').platform_overrides.scheduled_at, '2026-12-23T16:30:00Z')
assert.equal(w7Store.get('w7-b2').scheduled_date, '2026-12-23')
assert.equal(w7Store.get('w7-rek02').media_url, 'https://cdn.pinsetmantar.com/social/rek02-rifki-gizli-gorev.mp4?v=2')
assert.equal(w7Store.get('w7-rek02').publish_results.instagram_reels.external_id, '18131956940514169')
assert.equal(w7Store.get('w7-rek02').publish_results.youtube_shorts.external_id, 'nWqRMV0Vpro')
assert.equal(w7Store.get('w7-ns06').publish_results.instagram_reels.external_id, '18129353137940516')
assert.equal(w7Store.get('w7-ns06').publish_results.instagram_reels.url, 'https://www.instagram.com/reel/DhK4NRhz3us/')
assert.equal(w7Store.get('w7-ns06').publish_results.instagram_story, undefined)

// Preserves a later real YouTube ID different from 8ZX_DIstqoU / YpIECn7zkig
w7Store.get('w7-intro').publish_results.youtube_shorts = { ok: true, status: 'published', external_id: 'NEW_REAL_YT_ID', url: 'https://youtube.com/shorts/NEW_REAL_YT_ID' }
await ensureSeason1ReleaseSetup(w7Sql, { now: '2026-12-21T07:05:00Z', connections: {}, apiEnv: {} })
assert.equal(w7Store.get('w7-intro').publish_results.youtube_shorts.external_id, 'NEW_REAL_YT_ID')

// 29. Wave 9: v23.0 Story insights, "Not enough viewers" handling, sync_metrics planlandi guard & syncPublishedPostMetrics
const storyInsightUrls = []
const storyNoViewers = await fetchInstagramMetrics({
  accessToken: 'ig_tok',
  mediaId: '18140517850737697',
  isStory: true,
  apiBase: 'https://graph.facebook.com/v23.0',
  fallbackAccessToken: 'ig_fb_tok',
  fallbackApiBase: 'https://graph.facebook.com/v23.0',
  fetchImpl: async url => {
    storyInsightUrls.push(url)
    return new Response(JSON.stringify({
      error: {
        message: '(#10) Not enough viewers for the media to show insights',
        type: 'OAuthException',
        code: 10
      }
    }), { status: 400 })
  }
})
assert.equal(storyInsightUrls[0].includes('metric=views,reach,replies,shares'), true)
assert.equal(storyInsightUrls.some(u => u.includes('metric=impressions')), false)
assert.equal(storyInsightUrls.some(u => u.includes('ig_fb_tok')), false)
assert.equal(storyNoViewers.ok, true)
assert.equal(storyNoViewers.views, 0)
assert.equal(storyNoViewers.warning, '')
assert.equal(storyNoViewers.error, '')

// Story v23.0 reads views directly
const storyWithViews = await fetchInstagramMetrics({
  accessToken: 'ig_tok',
  mediaId: '18140517850737698',
  isStory: true,
  apiBase: 'https://graph.facebook.com/v23.0',
  fetchImpl: async url => {
    assert.equal(url.includes('metric=views,reach,replies,shares'), true)
    return new Response(JSON.stringify({
      data: [
        { name: 'views', values: [{ value: 142 }] },
        { name: 'reach', values: [{ value: 118 }] },
        { name: 'replies', values: [{ value: 4 }] },
        { name: 'shares', values: [{ value: 2 }] }
      ]
    }), { status: 200 })
  }
})
assert.equal(storyWithViews.ok, true)
assert.equal(storyWithViews.views, 142)
assert.equal(storyWithViews.comments, 4)
assert.equal(storyWithViews.shares, 2)

// sync_metrics preserves status === 'planlandi' when IG is published and YT is deferred_quota
const partialPost = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  title: 'Partial Planlandi Guard',
  status: 'planlandi',
  platform_overrides: { scheduled_at: '2026-12-20T16:30:00Z' }
})).json()
socialPosts.set(partialPost.id, {
  ...socialPosts.get(partialPost.id),
  status: 'planlandi',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  publish_results: {
    instagram_reels: {
      ok: true,
      status: 'published',
      external_id: '18103539923654289',
      url: 'https://www.instagram.com/reel/DhLEk2mACxA/',
      published_at: '2026-12-20T14:03:07+0000'
    },
    youtube_shorts: {
      ok: false,
      status: 'deferred_quota',
      external_id: '',
      url: '',
      retry_after: '2026-12-21T07:00:00Z',
      error: 'Quota deferred'
    }
  }
})
const partialSyncRes = await (await social(sql, owner, 'POST', {
  action: 'sync_metrics',
  id: partialPost.id
}, null, null, {
  tokenSecret: testSecret,
  fetch: async url => {
    if (url.includes('/18103539923654289/insights')) {
      return new Response(JSON.stringify({
        data: [
          { name: 'views', values: [{ value: 512 }] },
          { name: 'likes', values: [{ value: 34 }] },
          { name: 'comments', values: [{ value: 5 }] },
          { name: 'shares', values: [{ value: 2 }] }
        ]
      }), { status: 200 })
    }
    throw new Error('Unexpected partialSyncRes fetch: ' + url)
  }
})).json()
assert.equal(partialSyncRes.updated_count, 1)
assert.equal(partialSyncRes.posts[0].status, 'planlandi')
assert.equal(partialSyncRes.posts[0].publish_results.instagram_reels.metrics.views, 512)
assert.equal(partialSyncRes.posts[0].publish_results.youtube_shorts.status, 'deferred_quota')

// syncPublishedPostMetrics updates stale views: 0 IG Reel to real views: 861 and preserves planlandi if incomplete
const staleIgRow = {
  id: randomUUID(),
  slug: 'ns03-stale-views',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels'],
  title: 'NS03 Stale IG Views',
  status: 'yayimlandi',
  live_url: 'https://www.instagram.com/reel/NS03/',
  platform_overrides: {},
  publish_results: {
    instagram_reels: {
      ok: true,
      status: 'published',
      external_id: '18090597890322642',
      url: 'https://www.instagram.com/reel/NS03/',
      published_at: '2026-12-20T10:00:00Z',
      metrics: {
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        fetched_at: '2026-12-20T14:00:00Z'
      }
    }
  }
}
const freshIgRow = {
  id: randomUUID(),
  slug: 'fresh-ig-row',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels'],
  title: 'Fresh IG Row',
  status: 'yayimlandi',
  live_url: 'https://www.instagram.com/reel/FRESH/',
  platform_overrides: {},
  publish_results: {
    instagram_reels: {
      ok: true,
      status: 'published',
      external_id: '99999999999999999',
      url: 'https://www.instagram.com/reel/FRESH/',
      published_at: '2026-12-20T10:00:00Z',
      metrics: {
        views: 420,
        likes: 10,
        comments: 1,
        shares: 0,
        fetched_at: '2026-12-20T14:15:00Z'
      }
    }
  }
}
const w9Store = new Map([[staleIgRow.id, staleIgRow], [freshIgRow.id, freshIgRow]])
const w9Sql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.includes("LIKE '%external_id%'")) return [...w9Store.values()]
  if (q.includes("LIKE '%processing%'")) return []
  if (q.startsWith('UPDATE pinset_social_posts SET publish_results')) {
    const row = w9Store.get(vals[3])
    if (row) {
      row.publish_results = JSON.parse(vals[0])
      row.status = vals[1]
      row.live_url = vals[2]
    }
    return []
  }
  throw new Error('Unexpected w9Sql: ' + q)
}
const w9Sync = await syncPublishedPostMetrics(w9Sql, {
  nowMs: Date.parse('2026-12-20T14:20:00Z'),
  connections: { instagram: { access_token: 'ig_tok', account_id: '178400', api_base: 'https://graph.facebook.com/v23.0' } },
  apiEnv: {},
  fetchImpl: async url => {
    assert.equal(url.includes('99999999999999999'), false, 'Fresh row must be skipped')
    if (url.includes('/18090597890322642/insights')) {
      return new Response(JSON.stringify({
        data: [
          { name: 'views', values: [{ value: 861 }] },
          { name: 'likes', values: [{ value: 49 }] },
          { name: 'comments', values: [{ value: 6 }] },
          { name: 'shares', values: [{ value: 3 }] }
        ]
      }), { status: 200 })
    }
    throw new Error('Unexpected w9Sync fetch: ' + url)
  }
})
assert.equal(w9Sync.synced_posts, 1)
assert.equal(w9Sync.updated_targets, 1)
assert.equal(w9Store.get(staleIgRow.id).publish_results.instagram_reels.metrics.views, 861)
assert.equal(w9Store.get(freshIgRow.id).publish_results.instagram_reels.metrics.views, 420)

// runScheduledSocialTick wires syncPublishedPostMetrics when syncMetrics: true even when 0 pending posts
staleIgRow.publish_results.instagram_reels.metrics = { views: 0, likes: 0, comments: 0, shares: 0, fetched_at: '2026-12-20T13:00:00Z' }
const w9Tick = await runScheduledSocialTick(w9Sql, {
  now: '2026-12-20T14:25:00Z',
  skipSeason1Setup: true,
  syncMetrics: true,
  connections: { instagram: { access_token: 'ig_tok', account_id: '178400', api_base: 'https://graph.facebook.com/v23.0' } },
  apiEnv: {},
  fetch: async url => {
    if (url.includes('/18090597890322642/insights')) {
      return new Response(JSON.stringify({
        data: [{ name: 'views', values: [{ value: 861 }] }]
      }), { status: 200 })
    }
    return new Response(JSON.stringify({ like_count: 49, comments_count: 6 }), { status: 200 })
  }
})
assert.equal(w9Tick.ok, true)
assert.equal(w9Tick.checked, 0)
assert.equal(w9Tick.metrics_sync.synced_posts, 1)
assert.equal(w9Store.get(staleIgRow.id).publish_results.instagram_reels.metrics.views, 861)

// 30. Wave 12: Anti-Ban MAX 1/day cadence migration, manual date preservation, staggered B1 YT retry_after & <= 18h yt_preschedule lookahead
const w12Store = new Map([
  ['w12-intro', {
    id: 'w12-intro', slug: 'md-s01-intro-story', platform: 'instagram_story', target_platforms: ['instagram_story', 'youtube_shorts'],
    title: 'Intro', caption: 'Intro', hashtags: '#pinsetmantar', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4?v=2',
    media_type: 'video', status: 'planlandi', live_url: '', scheduled_date: '2026-12-20',
    platform_overrides: { release_cleanup_done: true, scheduled_at: '2026-12-20T15:30:00Z', youtube_tags: ['pinset'] },
    publish_results: {
      instagram_story: { ok: true, status: 'published', external_id: '18140517850737697', url: 'https://www.instagram.com/stories/pinset.mantar/4056355223080668718', published_at: '2026-12-20T14:01:45.084Z' },
      youtube_shorts: { ok: false, status: 'deferred_quota', external_id: '', url: '', retry_after: '2026-12-21T07:00:00Z', error: 'Deferred' }
    }
  }],
  ['w12-b1', {
    id: 'w12-b1', slug: 'md-s01-b1-tesis-acildi', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B1', caption: 'B1', hashtags: '#pinsetmantar', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4?v=2',
    media_type: 'video', status: 'planlandi', live_url: 'https://www.instagram.com/reel/DhLEk2mACxA/', scheduled_date: '2026-12-20',
    platform_overrides: { scheduled_at: '2026-12-20T16:30:00Z', youtube_tags: ['pinset'] },
    publish_results: {
      instagram_reels: { ok: true, status: 'published', external_id: '18103539923654289', url: 'https://www.instagram.com/reel/DhLEk2mACxA/', published_at: '2026-12-20T14:03:07+0000' },
      // Existing Wave 7 deferred_quota at 21 Ara 10:00 TRT -> must stagger to 22 Ara 10:00 TRT!
      youtube_shorts: { ok: false, status: 'deferred_quota', external_id: '', url: '', retry_after: '2026-12-21T07:00:00Z', error: 'Deferred' }
    }
  }],
  ['w12-b2', {
    id: 'w12-b2', slug: 'md-s01-b2-yari-fiyatina-sabotaj', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B2', caption: 'B2', hashtags: '#pinsetmantar', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4?v=2',
    media_type: 'video', status: 'planlandi', live_url: '', scheduled_date: '2026-12-21',
    platform_overrides: { scheduled_at: '2026-12-21T09:30:00.000Z', youtube_tags: ['pinset'] },
    publish_results: {}
  }],
  ['w12-b3-custom', {
    id: 'w12-b3-custom', slug: 'md-s01-b3-sef-masasi', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B3 Custom', caption: 'B3', hashtags: '#pinsetmantar', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b3-sef-masasi.mp4?v=2',
    media_type: 'video', status: 'planlandi', live_url: '', scheduled_date: '2026-12-29',
    // Custom manual date -> MUST NOT be overwritten!
    platform_overrides: { scheduled_at: '2026-12-29T18:00:00Z', youtube_tags: ['pinset'] },
    publish_results: {}
  }],
  ['w12-b4-published-ig', {
    id: 'w12-b4-published-ig', slug: 'md-s01-b4-kamyondan-sizan', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B4 Already Has IG ID', caption: 'B4', hashtags: '#pinsetmantar', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b4-kamyondan-sizan.mp4?v=2',
    media_type: 'video', status: 'planlandi', live_url: '', scheduled_date: '2026-12-22',
    // Legacy schedule but already has IG external_id -> MUST NOT be migrated!
    platform_overrides: { scheduled_at: '2026-12-22T09:30:00Z', youtube_tags: ['pinset'] },
    publish_results: { instagram_reels: { ok: true, status: 'published', external_id: 'ig_already_live' } }
  }],
  ['w12-b5', {
    id: 'w12-b5', slug: 'md-s01-b5-tekel-kiriliyor', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B5', caption: 'B5', hashtags: '#pinsetmantar', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b5-tekel-kiriliyor.mp4?v=2',
    media_type: 'video', status: 'planlandi', live_url: '', scheduled_date: '2026-12-22',
    platform_overrides: { scheduled_at: '2026-12-22T16:30:00Z', youtube_tags: ['pinset'] },
    publish_results: {}
  }],
  ['w12-b6', {
    id: 'w12-b6', slug: 'md-s01-b6-imparatorluk-coker', platform: 'instagram_reels', target_platforms: ['instagram_reels', 'youtube_shorts'],
    title: 'B6', caption: 'B6', hashtags: '#pinsetmantar', media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b6-imparatorluk-coker.mp4?v=2',
    media_type: 'video', status: 'planlandi', live_url: '', scheduled_date: '2026-12-23',
    platform_overrides: { scheduled_at: '2026-12-23T16:30:00Z', youtube_tags: ['pinset'] },
    publish_results: {}
  }]
])
const w12Sql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.includes("'md-s01-intro-story'") && q.includes('WHERE slug IN')) {
    return [...w12Store.values()]
      .filter(r => r.slug.startsWith('md-s01-'))
      .map(r => ({ ...r, scheduled_date_text: r.scheduled_date || '' }))
  }
  if (q.includes("'rek02-rifki-gizli-gorev'") && q.includes('WHERE slug IN')) {
    return []
  }
  if (q.startsWith('UPDATE pinset_social_posts SET media_url =')) {
    const row = w12Store.get(vals[6])
    if (row) {
      row.media_url = vals[0]
      row.live_url = vals[1]
      row.status = vals[2]
      row.scheduled_date = vals[3]
      row.publish_results = JSON.parse(vals[4] || '{}')
      row.platform_overrides = JSON.parse(vals[5] || '{}')
      return [{ ...row, scheduled_date_text: row.scheduled_date || '' }]
    }
    return []
  }
  if (q.startsWith('UPDATE pinset_social_posts SET publish_results')) {
    const row = w12Store.get(vals[3])
    if (row) {
      row.publish_results = JSON.parse(vals[0] || '{}')
      row.status = vals[1]
      row.live_url = vals[2]
    }
    return []
  }
  throw new Error('Unexpected w12Sql: ' + q)
}

// 30a) At 2026-12-20T15:00:00Z: migrates legacy 2/day b2/b5/b6, preserves custom b3 & live-ID b4, staggers b1 YT retry_after, skips yt_preschedule (>18h away!)
let w12YtUploadsEarly = 0
const w12ResEarly = await ensureSeason1ReleaseSetup(w12Sql, {
  now: '2026-12-20T15:00:00Z',
  connections: { youtube: { access_token: 'yt_tok' } },
  apiEnv: {},
  fetch: async url => {
    w12YtUploadsEarly++
    throw new Error('Must NOT pre-schedule YT > 18h ahead: ' + url)
  }
})
assert.equal(w12ResEarly.ok, true)
assert.equal(w12YtUploadsEarly, 0)
assert.equal(w12ResEarly.yt_prescheduled.length, 0)
assert.equal(w12Store.get('w12-intro').publish_results.youtube_shorts.retry_after, '2026-12-21T07:00:00Z')
assert.equal(w12Store.get('w12-b1').publish_results.youtube_shorts.retry_after, '2026-12-22T07:00:00Z')
assert.equal(w12Store.get('w12-b2').platform_overrides.scheduled_at, '2026-12-23T16:30:00Z')
assert.equal(w12Store.get('w12-b2').scheduled_date, '2026-12-23')
assert.equal(w12Store.get('w12-b3-custom').platform_overrides.scheduled_at, '2026-12-29T18:00:00Z')
assert.equal(w12Store.get('w12-b3-custom').scheduled_date, '2026-12-29')
assert.equal(w12Store.get('w12-b4-published-ig').platform_overrides.scheduled_at, '2026-12-22T09:30:00Z')
assert.equal(w12Store.get('w12-b4-published-ig').scheduled_date, '2026-12-22')
assert.equal(w12Store.get('w12-b5').platform_overrides.scheduled_at, '2026-12-26T16:30:00Z')
assert.equal(w12Store.get('w12-b5').scheduled_date, '2026-12-26')
assert.equal(w12Store.get('w12-b6').platform_overrides.scheduled_at, '2026-12-27T16:30:00Z')
assert.equal(w12Store.get('w12-b6').scheduled_date, '2026-12-27')

// 30b) At 2026-12-22T12:00:00Z (b2 is 28.5h away > 18h, b4 already past due): 0 yt_preschedule calls
const w12Res28h = await ensureSeason1ReleaseSetup(w12Sql, {
  now: '2026-12-22T12:00:00Z',
  connections: { youtube: { access_token: 'yt_tok' } },
  apiEnv: {},
  fetch: async url => {
    throw new Error('Must NOT pre-schedule b2 when 28.5h away: ' + url)
  }
})
assert.equal(w12Res28h.yt_prescheduled.length, 0)

// 30c) At 2026-12-23T06:00:00Z (b2 is 10.5h away <= 18h, b5/b6/b3 are > 18h away): pre-schedules ONLY b2!
const w12UploadedPublishAt = []
const w12YtFetch = async (url, opts) => {
  if (url.startsWith('https://cdn.pinsetmantar.com/social/md-s01-')) {
    return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'Content-Type': 'video/mp4' } })
  }
  if (url.startsWith('https://www.googleapis.com/upload/youtube/v3/videos')) {
    const body = JSON.parse(opts.body)
    w12UploadedPublishAt.push(body.status.publishAt)
    return new Response('', { status: 200, headers: { Location: 'https://www.googleapis.com/upload/session/w12_b2' } })
  }
  if (url === 'https://www.googleapis.com/upload/session/w12_b2') {
    return new Response(JSON.stringify({ id: 'yt_w12_b2_ok' }), { status: 200 })
  }
  throw new Error('Unexpected w12YtFetch: ' + url)
}
const w12Res10h = await ensureSeason1ReleaseSetup(w12Sql, {
  now: '2026-12-23T06:00:00Z',
  connections: { youtube: { access_token: 'yt_tok' } },
  apiEnv: {},
  fetch: w12YtFetch
})
assert.equal(w12Res10h.yt_prescheduled.length, 1)
assert.equal(w12Res10h.yt_prescheduled[0].slug, 'md-s01-b2-yari-fiyatina-sabotaj')
assert.equal(w12Res10h.yt_prescheduled[0].external_id, 'yt_w12_b2_ok')
assert.deepEqual(w12UploadedPublishAt, ['2026-12-23T16:30:00.000Z'])

// 30d) Next tick 15m later: b2 already scheduled, b5/b6/b3 still > 18h away -> 0 uploads!
const w12ResNextTick = await ensureSeason1ReleaseSetup(w12Sql, {
  now: '2026-12-23T06:15:00Z',
  connections: { youtube: { access_token: 'yt_tok' } },
  apiEnv: {},
  fetch: async url => {
    throw new Error('Must NOT batch-upload future episodes > 18h ahead: ' + url)
  }
})
assert.equal(w12ResNextTick.yt_prescheduled.length, 0)

// 30e) sanitizePlatformOverrides preserves has_real_human, content_format, ai_disclosure & rejects invalid content_format
const humanCoachSaved = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  target_platforms: ['instagram_reels', 'youtube_shorts'],
  title: 'Gerçek İnsan Kamerası Testi',
  caption: 'Canlı çekim',
  status: 'taslak',
  platform_overrides: {
    has_real_human: true,
    content_format: 'real_human_camera',
    ai_disclosure: false
  }
})).json()
assert.equal(humanCoachSaved.platform_overrides.has_real_human, true)
assert.equal(humanCoachSaved.platform_overrides.content_format, 'real_human_camera')
assert.equal(humanCoachSaved.platform_overrides.ai_disclosure, false)

const hybridSaved = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  title: 'Hibrit Oyun + Kamera Testi',
  status: 'taslak',
  platform_overrides: {
    has_real_human: true,
    content_format: 'hybrid_gameplay',
    ai_disclosure: true
  }
})).json()
assert.equal(hybridSaved.platform_overrides.has_real_human, true)
assert.equal(hybridSaved.platform_overrides.content_format, 'hybrid_gameplay')
assert.equal(hybridSaved.platform_overrides.ai_disclosure, true)

const invalidFormatSaved = await (await social(sql, owner, 'POST', {
  action: 'save_post',
  platform: 'instagram_reels',
  title: 'Geçersiz Format Testi',
  status: 'taslak',
  platform_overrides: {
    has_real_human: 'yes',
    content_format: 'ai_slop_invalid',
    ai_disclosure: 'true'
  }
})).json()
assert.equal(invalidFormatSaved.platform_overrides.has_real_human, undefined)
assert.equal(invalidFormatSaved.platform_overrides.content_format, undefined)
assert.equal(invalidFormatSaved.platform_overrides.ai_disclosure, undefined)

console.log('PASS social auth, secret masking, api_env booleans, wizard, SSRF guard, webhook, CRUD/409, feed bundle, bulk_import seed idempotency, pinset-open, cast-lock, crosspost crypto/oauth/r2/postiz/direct/metrics/caption/yt-branding/r2-catalog/dedupe/guard/ig-insights/ig-processing-lifecycle/ig-recovery/ig-story-admin-fallback/yt-hardening/run-scheduler-now/delete-remote-video/md-s01-scheduler/yt-tags-backfill/wave7/wave9/wave12-antiban')
