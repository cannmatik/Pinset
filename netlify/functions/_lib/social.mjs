import { lookup } from 'node:dns/promises'
import { isIP, isIPv4, isIPv6 } from 'node:net'
import { response } from './access.mjs'
import {
  ALLOWED_MEDIA_MIME_TYPES,
  buildSocialMediaKey,
  decryptJson,
  encryptJson,
  presignR2Put
} from './social-crypto.mjs'
import {
  fetchPostizIntegrations,
  publishMultiPlatform,
  publishYouTubeShorts,
  deleteYouTubeVideo,
  deleteInstagramMediaAttempt,
  finalizeInstagramContainer,
  isIgInFlightStatus,
  mapTargetToProvider,
  syncPostMetrics,
  updateYouTubeVideoSnippet,
  fetchInstagramMediaList,
  fetchYouTubeChannelVideos,
  fetchTikTokVideoList,
  setupYouTubeChannelBranding,
  resolveInstagramApiBase,
  findPublishedIgMediaByCaption,
  findPublishedIgStory
} from './social-publishers.mjs'

const DEFAULT_YOUTUBE_BANNER_URL = 'https://cdn.pinsetmantar.com/social/branding/02-youtube-banner-2048x1152-v4.png'
const DEFAULT_YOUTUBE_WATERMARK_URL = 'https://cdn.pinsetmantar.com/social/branding/03-youtube-watermark-150x150.png?v=3'
const DEFAULT_YOUTUBE_DESCRIPTION = 'Ücretsiz PİNSET oyunu ve Beşiktaş Mantar Savaşları mini dizisi yayında!\n\nBeşiktaş merkezli 3 arkadaş (Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu) olarak Yüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık mantar yetiştiriciliği eğitimimizi tamamladık; birkaç ay içinde ilk mantar tesisimizi kuracağız. Henüz ürün ve tesis açılmadığı için hikâyemizi ve mücadelemizi tarayıcıda indirmeden oynanan ücretsiz piksel oyunumuza dönüştürdük.\n\nGelecek vizyonumuz:\n- Faz 1: Sıfır plastik, nefes alan kraft kutularda taze gurme istiridye, kral istiridye ve şef tadım tedariki\n- Faz 2: %100 meyve gövdesi ve UV koyu kehribar eczane camında Aslan Yelesi ve Reishi konsepti\n\nÜcretsiz oyna: https://pinsetmantar.com/game\nResmi site ve marka hikâyemiz: https://pinsetmantar.com/\nTüm bağlantılar: https://pinsetmantar.com/links/\nInstagram & TikTok: @pinset.mantar\nİletişim: info@pinsetmantar.com'
const DEFAULT_YOUTUBE_KEYWORDS = '"pinset mantar" "beşiktaş mantar savaşları" beşiktaş "gurme mantar" "tıbbi mikoloji" "istiridye mantarı" "kral istiridye" "aslan yelesi" "reishi" "raisa kalkay" "mantar yetiştiriciliği" "mini dizi" "türkçe indie oyun" "piksel oyun" shorts'
export const DEFAULT_YOUTUBE_TAGS = [
  'Shorts',
  'pinset',
  'pinset mantar',
  'beşiktaş',
  'indie oyun',
  'piksel oyun',
  'türkçe oyun',
  'mantar'
]

export const KNOWN_IG_SHORTCODE_TO_SLUG = {
  DhIX5IYoYQk: 'ad01-oyun-ici-tanitim',
  DhLEk2mACxA: 'md-s01-b1-tesis-acildi',
  'DhLEyxABJO-': 'rek02-rifki-gizli-gorev'
}

export function extractIgShortcode(url) {
  if (!url || typeof url !== 'string') return ''
  const m = /\/(?:reel|p)\/([A-Za-z0-9_-]+)/.exec(url)
  return m ? m[1] : ''
}

function normalizeMatchText(text) {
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
}

function hasCommonPrefix(a, b, minLen = 24) {
  const na = normalizeMatchText(a)
  const nb = normalizeMatchText(b)
  if (na.length < minLen || nb.length < minLen) return false
  return na.slice(0, minLen) === nb.slice(0, minLen)
}

function collectPostExternalIds(post) {
  const ids = new Set()
  for (const info of Object.values(post?.publish_results || {})) {
    const ext = String(info?.external_id || '').trim()
    if (ext) ids.add(ext)
  }
  return ids
}

function collectPostIgShortcodes(post) {
  const codes = new Set()
  const addUrl = u => {
    const c = extractIgShortcode(u)
    if (c) codes.add(c)
  }
  addUrl(post?.live_url)
  for (const info of Object.values(post?.publish_results || {})) {
    addUrl(info?.url)
  }
  return codes
}

function mergeMetrics(a, b) {
  if (!a && !b) return undefined
  if (!a) return { ...b }
  if (!b) return { ...a }
  const ta = Date.parse(a.fetched_at || '') || 0
  const tb = Date.parse(b.fetched_at || '') || 0
  const freshestAt = tb >= ta ? (b.fetched_at || a.fetched_at) : (a.fetched_at || b.fetched_at)
  return {
    views: Math.max(Number(a.views || 0), Number(b.views || 0)),
    likes: Math.max(Number(a.likes || 0), Number(b.likes || 0)),
    comments: Math.max(Number(a.comments || 0), Number(b.comments || 0)),
    shares: Math.max(Number(a.shares || 0), Number(b.shares || 0)),
    ...(freshestAt ? { fetched_at: freshestAt } : {})
  }
}

function mergePublishResultEntry(base, incoming) {
  if (!base) return incoming ? { ...incoming } : incoming
  if (!incoming) return { ...base }
  const basePub = base.status === 'published'
  const incPub = incoming.status === 'published'
  const status = (basePub || incPub)
    ? 'published'
    : (incoming.ok ? incoming.status : (base.ok ? base.status : (incoming.status || base.status)))
  const mergedMetrics = mergeMetrics(base.metrics, incoming.metrics)
  const preferIncoming = incPub && !basePub
  const merged = {
    ...base,
    ...incoming,
    ok: Boolean(base.ok || incoming.ok),
    status,
    url: preferIncoming ? (incoming.url || base.url || '') : (base.url || incoming.url || ''),
    external_id: preferIncoming ? (incoming.external_id || base.external_id || '') : (base.external_id || incoming.external_id || ''),
    published_at: preferIncoming ? (incoming.published_at || base.published_at || null) : (base.published_at || incoming.published_at || null),
    error: (basePub || incPub || base.ok || incoming.ok) ? '' : (incoming.error || base.error || ''),
    ...(mergedMetrics ? { metrics: mergedMetrics } : {})
  }
  const hasRealExternalId = Boolean(
    merged.external_id &&
    (!merged.container_id || merged.external_id !== merged.container_id) &&
    !(incoming.needs_media_lookup && !incoming.external_id)
  )
  if (status === 'published' && hasRealExternalId) {
    delete merged.container_id
    delete merged.status_code
    delete merged.needs_media_lookup
    delete merged.expired
  }
  return merged
}

function mergePublishResultsMap(baseMap, dupMap) {
  const merged = { ...(baseMap || {}) }
  for (const [target, info] of Object.entries(dupMap || {})) {
    merged[target] = mergePublishResultEntry(merged[target], info)
  }
  return merged
}

export function findMatchingPost(candidate, existingPosts) {
  if (!candidate || !Array.isArray(existingPosts) || !existingPosts.length) return null
  const canonicalSlugs = new Set(R2_CATALOG_POSTS.map(p => p.slug))
  const ordered = [
    ...existingPosts.filter(p => canonicalSlugs.has(p.slug)),
    ...existingPosts.filter(p => !canonicalSlugs.has(p.slug))
  ]

  const candExtIds = new Set()
  if (candidate.external_id) candExtIds.add(String(candidate.external_id).trim())
  for (const id of collectPostExternalIds(candidate)) candExtIds.add(id)

  const candCodes = new Set()
  const directCode = extractIgShortcode(candidate.url)
  if (directCode) candCodes.add(directCode)
  for (const c of collectPostIgShortcodes(candidate)) candCodes.add(c)

  // 1) external_id equality
  if (candExtIds.size) {
    for (const post of ordered) {
      if (candidate.id && post.id === candidate.id) continue
      const postIds = collectPostExternalIds(post)
      for (const id of candExtIds) {
        if (postIds.has(id)) return post
      }
    }
  }

  // 2) IG shortcode -> KNOWN_IG_SHORTCODE_TO_SLUG -> canonical slug
  for (const code of candCodes) {
    const knownSlug = KNOWN_IG_SHORTCODE_TO_SLUG[code]
    if (knownSlug) {
      const hit = ordered.find(p => p.slug === knownSlug && (!candidate.id || p.id !== candidate.id))
      if (hit) return hit
    }
  }

  // 3) IG shortcode equality against another post's live_url or publish_results[target].url
  if (candCodes.size) {
    for (const post of ordered) {
      if (candidate.id && post.id === candidate.id) continue
      const postCodes = collectPostIgShortcodes(post)
      for (const c of candCodes) {
        if (postCodes.has(c)) return post
      }
    }
  }

  // 4) Normalized caption or title prefix (>= 24 chars)
  for (const post of ordered) {
    if (candidate.id && post.id === candidate.id) continue
    if (hasCommonPrefix(candidate.caption, post.caption, 24)) return post
    if (hasCommonPrefix(candidate.title, post.title, 24)) return post
  }

  return null
}

function postsMatchForDedupe(canonical, other) {
  if (!canonical || !other || canonical.id === other.id) return false
  const canonExt = collectPostExternalIds(canonical)
  const otherExt = collectPostExternalIds(other)
  for (const id of otherExt) {
    if (canonExt.has(id)) return true
  }
  const canonCodes = collectPostIgShortcodes(canonical)
  const otherCodes = collectPostIgShortcodes(other)
  for (const code of otherCodes) {
    if (KNOWN_IG_SHORTCODE_TO_SLUG[code] === canonical.slug) return true
    if (canonCodes.has(code)) return true
  }
  if (hasCommonPrefix(canonical.caption, other.caption, 24)) return true
  if (hasCommonPrefix(canonical.title, other.title, 24)) return true
  return false
}

export async function mergeAndDedupePosts(sql, allPosts) {
  const canonicalSlugs = new Set(R2_CATALOG_POSTS.map(p => p.slug))
  const deletedIds = new Set()
  let mergedDuplicates = 0

  for (const canonical of allPosts) {
    if (!canonicalSlugs.has(canonical.slug) || deletedIds.has(canonical.id)) continue
    let changed = false
    let nextResults = { ...(canonical.publish_results || {}) }
    let nextLiveUrl = canonical.live_url || ''
    let nextStatus = canonical.status

    for (const candidate of allPosts) {
      if (candidate.id === canonical.id || deletedIds.has(candidate.id)) continue
      if (canonicalSlugs.has(candidate.slug)) continue
      if (!postsMatchForDedupe(canonical, candidate)) continue

      nextResults = mergePublishResultsMap(nextResults, candidate.publish_results)
      if (!nextLiveUrl && candidate.live_url) nextLiveUrl = candidate.live_url
      const anyPublished = Object.values(nextResults).some(r => r?.ok && r?.status === 'published')
      if (anyPublished) nextStatus = 'yayimlandi'

      deletedIds.add(candidate.id)
      mergedDuplicates++
      changed = true

      try {
        await sql`DELETE FROM pinset_social_posts WHERE id = ${candidate.id}`
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
      }
    }

    if (changed) {
      canonical.publish_results = nextResults
      canonical.live_url = nextLiveUrl
      canonical.status = nextStatus
      try {
        const updRows = await sql`
          UPDATE pinset_social_posts SET
            publish_results = ${JSON.stringify(nextResults)}::jsonb,
            status = ${nextStatus},
            live_url = ${nextLiveUrl},
            edited = now()
          WHERE id = ${canonical.id}
          RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                    caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                    status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                    target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        `
        if (updRows.length) Object.assign(canonical, presentPost(updRows[0]))
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
      }
    }
  }

  return {
    posts: allPosts.filter(p => !deletedIds.has(p.id)),
    merged_duplicates: mergedDuplicates
  }
}

export const R2_CATALOG_POSTS = [
  {
    slug: 'ad01-oyun-ici-tanitim',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts', 'tiktok'],
    pillar: 'Tanıtım',
    title: 'Oyun İçi Tanıtım (Balkondan Tesise)',
    caption: 'Gerçek tesisimizi henüz kurmadık ama hikâyesini şimdiden oynanabilir yaptık.\n\nCan Matik, Doğaç Berk Erenoğlu ve Sude Erenoğlu, Raisa Kalkay ile 1 yıllık mantar eğitimini tamamladı; şimdi Beşiktaş\'ta yer bakıyoruz. Tarayıcıda açılan piksel oyunda ise balkondan atölyeye uzanan heyecanlı bir yarış var.\n\nİlk hangi özelliği denemek istersin? Yorumlara yaz, pinsetmantar.com/game linki profilde.',
    hashtags: '#pinsetmantar #besiktas #indieoyun',
    campaign_slug: 'ad01-oyun-ici-tanitim',
    media_url: 'https://cdn.pinsetmantar.com/social/ad01-oyun-ici-tanitim.mp4',
    media_type: 'video',
    platform_overrides: {
      youtube_title: 'Gerçek Tesis Yerini Ararken Hikâyesini Oyun Yaptık! #Shorts',
      youtube_tags: [
        'pinset mantar',
        'pinset',
        'beşiktaş',
        'indie oyun',
        'piksel oyun',
        'türkçe oyun',
        'tarayıcı oyunu',
        'mantar',
        'balkondan tesise',
        'raisa kalkay',
        'shorts'
      ],
      youtube_privacy: 'public',
      tiktok_mode: 'inbox',
      instagram_share_to_feed: true,
      captions: {
        youtube_shorts: 'Gerçek tesisimizi henüz kurmadık ama hikâyesini şimdiden oynanabilir yaptık.\n\nCan Matik, Doğaç Berk Erenoğlu ve Sude Erenoğlu, Raisa Kalkay ile 1 yıllık mantar eğitimini tamamladı; şimdi Beşiktaş\'ta yer bakıyoruz. Tarayıcıda açılan piksel oyunda ise balkondan atölyeye uzanan heyecanlı bir yarış var.\n\nİlk hangi özelliği denemek istersin? Yorumlara yaz, pinsetmantar.com/game linki profilde.\n\n#pinsetmantar #besiktas #indieoyun #Shorts',
        tiktok: 'Mantar eğitimini bitirdik, Beşiktaş\'ta yer bakıyoruz; oyunumuz şimdiden yayında! İlk hangi özelliği denersin? pinsetmantar.com/game #pinsetmantar #besiktas #indieoyun'
      }
    }
  },
  {
    slug: 'md-s01-intro-story',
    platform: 'instagram_story',
    target_platforms: ['instagram_story', 'youtube_shorts'],
    pillar: 'Tanıtım',
    title: 'Sezon 1 Tanıtım — Beşiktaş Mantar Savaşları',
    caption: 'Kral Rıfkı kapıya dayandı, 4 arkadaş ve mentor Raisa Hoca geri adım atmadı!\n\nBeşiktaş Mantar Savaşları 6 bölümlük mini diziyle başlıyor. İlk iki raftan Beşiktaş esnafına uzanan bu mücadeleyi tarayıcıda ücretsiz oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #besiktasmantarsavaslari #besiktas #minidizi #indieoyun #turkceoyun',
    campaign_slug: 'md-s01-intro-story',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-intro-story.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      scheduled_at: '2026-12-20T15:30:00Z',
      youtube_title: '4 Arkadaş vs Kral Rıfkı: Beşiktaş Mantar Savaşları! #Shorts',
      youtube_tags: [
        'beşiktaş mantar savaşları',
        'pinset mantar',
        'kral rıfkı',
        'raisa hoca',
        'beşiktaş',
        'mantar oyunu',
        'türkçe indie oyun',
        'piksel oyun',
        'mini dizi',
        'tarayıcı oyunu',
        'shorts'
      ],
      youtube_privacy: 'public',
      instagram_share_to_feed: true,
      pinned_comment: 'Takımını şimdiden seç: 4 arkadaş ve Raisa Hoca mı, yoksa Kral Rıfkı\'nın mavi kamyonu mu? Bölüm 1 yayına girdiğinde görmek için takip et. Tarayıcıda ücretsiz oyna: https://pinsetmantar.com/game',
      captions: {
        youtube_shorts: 'Kral Rıfkı kapıya dayandı, 4 arkadaş ve mentor Raisa Hoca geri adım atmadı!\n\nBeşiktaş Mantar Savaşları 6 bölümlük mini diziyle başlıyor. İlk iki raftan Beşiktaş esnafına uzanan bu mücadeleyi tarayıcıda ücretsiz oyna: pinsetmantar.com/game\n\n#pinsetmantar #besiktasmantarsavaslari #besiktas #minidizi #indieoyun #turkceoyun #Shorts'
      }
    }
  },
  {
    slug: 'md-s01-b1-tesis-acildi',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    pillar: 'Kısa Film',
    title: 'Bölüm 1 — Tesis Açıldı',
    caption: '2 rafla açtığımız gün Kral Rıfkı adamlarıyla kapıya dayandı!\n\n4 arkadaş ve mentor Raisa Hoca ilk hasada hazırlanırken Selçuk sert çıktı, Nihat ise taze mantarın kokusunu övüp pot kırdı. Rıfkı yarın Köyiçi\'nde fiyatı yarıya indireceğine yemin etti.\n\nSence ekip bu iki rafı koruyabilecek mi? Tarayıcıda ücretsiz oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #besiktasmantarsavaslari #minidizi #besiktas #kralrifki #indieoyun',
    campaign_slug: 'md-s01-b1-tesis-acildi',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      scheduled_at: '2026-12-20T16:30:00Z',
      youtube_title: '2 Rafla Başladık, Rıfkı Kapıya Dayandı! Bölüm 1/6 #Shorts',
      youtube_tags: [
        'beşiktaş mantar savaşları',
        'pinset mantar',
        'bölüm 1',
        'kral rıfkı',
        'selçuk',
        'nihat',
        'raisa hoca',
        'köyiçi',
        'beşiktaş',
        'türkçe indie oyun',
        'mini dizi',
        'shorts'
      ],
      youtube_privacy: 'public',
      instagram_share_to_feed: true,
      pinned_comment: 'Nihat\'ın pot kırmasına kaç puan? Sence Bölüm 2\'de Köyiçi esnafı kimin tarafında duracak? Oyunda kendi raflarını kur: https://pinsetmantar.com/game',
      captions: {
        youtube_shorts: '2 rafla açtığımız gün Kral Rıfkı adamlarıyla kapıya dayandı!\n\n4 arkadaş ve mentor Raisa Hoca ilk hasada hazırlanırken Selçuk sert çıktı, Nihat ise taze mantarın kokusunu övüp pot kırdı. Rıfkı yarın Köyiçi\'nde fiyatı yarıya indireceğine yemin etti.\n\nSence ekip bu iki rafı koruyabilecek mi? Tarayıcıda ücretsiz oyna: pinsetmantar.com/game\n\n#pinsetmantar #besiktasmantarsavaslari #minidizi #besiktas #kralrifki #indieoyun #Shorts'
      }
    }
  },
  {
    slug: 'md-s01-b2-yari-fiyatina-sabotaj',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    pillar: 'Kısa Film',
    title: 'Bölüm 2 — Yarı Fiyatına Sabotaj',
    caption: 'Rıfkı fiyatı yarıya kırdı, Sude\'nin taze sepeti Köyiçi\'nde elinde kaldı!\n\nCan hesapları kontrol ederken Doğaç zararına satmayı reddetti, Doğa yeni bir kapı aradı. Tam umutlar düşerken mentor Raisa Hoca yönü çevirdi: "Yarın Akaretler\'e gidin!"\n\nSen olsan fiyatı kırar mıydın, yoksa yeni müşteri mi arardın? Oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #besiktasmantarsavaslari #minidizi #koyici #besiktas #indieoyun',
    campaign_slug: 'md-s01-b2-yari-fiyatina-sabotaj',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      scheduled_at: '2026-12-23T16:30:00Z',
      youtube_title: 'Rıfkı Fiyatı Yarıya Kırdı! Kriz Patladı · Bölüm 2/6 #Shorts',
      youtube_tags: [
        'beşiktaş mantar savaşları',
        'pinset mantar',
        'bölüm 2',
        'köyiçi',
        'kral rıfkı',
        'raisa hoca',
        'akaretler',
        'fiyat sabotajı',
        'türkçe indie oyun',
        'mini dizi',
        'beşiktaş',
        'shorts'
      ],
      youtube_privacy: 'public',
      instagram_share_to_feed: true,
      pinned_comment: 'Senin hamlen hangisi olurdu: (1) Fiyatı yarıya indir (2) Akaretler\'de şeflerin kapısını çal? Bölüm 3\'te kör tadım var! Ücretsiz oyna: https://pinsetmantar.com/game',
      captions: {
        youtube_shorts: 'Rıfkı fiyatı yarıya kırdı, Sude\'nin taze sepeti Köyiçi\'nde elinde kaldı!\n\nCan hesapları kontrol ederken Doğaç zararına satmayı reddetti, Doğa yeni bir kapı aradı. Tam umutlar düşerken mentor Raisa Hoca yönü çevirdi: "Yarın Akaretler\'e gidin!"\n\nSen olsan fiyatı kırar mıydın, yoksa yeni müşteri mi arardın? Oyna: pinsetmantar.com/game\n\n#pinsetmantar #besiktasmantarsavaslari #minidizi #koyici #besiktas #indieoyun #Shorts'
      }
    }
  },
  {
    slug: 'md-s01-b3-sef-masasi',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    pillar: 'Kısa Film',
    title: 'Bölüm 3 — Şef Masası',
    caption: 'Akaretler\'de kör tadım: 3 günlük kamyon mantarı vs 4 arkadaşın taze hasadı!\n\nMentor Raisa Hoca sırrı anlattı; Doğaç nefes alan kese kâğıdına paketledi, Can ve Doğa zamanlamayı tutturdu. Selçuk ve Nihat camdan izlerken şef kararını açıkladı.\n\nSen olsan hangi tabağı seçerdin? Tarayıcıda ücretsiz oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #besiktasmantarsavaslari #minidizi #akaretler #besiktas #indieoyun',
    campaign_slug: 'md-s01-b3-sef-masasi',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b3-sef-masasi.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      scheduled_at: '2026-12-24T16:30:00Z',
      youtube_title: 'Kör Tadım Şef Masası: Kim Kazandı? Bölüm 3/6 #Shorts',
      youtube_tags: [
        'beşiktaş mantar savaşları',
        'pinset mantar',
        'bölüm 3',
        'akaretler',
        'kör tadım',
        'şef masası',
        'raisa hoca',
        'istiridye mantarı',
        'beşiktaş',
        'türkçe indie oyun',
        'mini dizi',
        'shorts'
      ],
      youtube_privacy: 'public',
      instagram_share_to_feed: true,
      pinned_comment: 'Kese kâğıdı mı, naylon kasa mı? Şefin kararından önce sen kimi favori gösterdin? Hikâyeyi tarayıcıda oyna: https://pinsetmantar.com/game',
      captions: {
        youtube_shorts: 'Akaretler\'de kör tadım: 3 günlük kamyon mantarı vs 4 arkadaşın taze hasadı!\n\nMentor Raisa Hoca sırrı anlattı; Doğaç nefes alan kese kâğıdına paketledi, Can ve Doğa zamanlamayı tutturdu. Selçuk ve Nihat camdan izlerken şef kararını açıkladı.\n\nSen olsan hangi tabağı seçerdin? Tarayıcıda ücretsiz oyna: pinsetmantar.com/game\n\n#pinsetmantar #besiktasmantarsavaslari #minidizi #akaretler #besiktas #indieoyun #Shorts'
      }
    }
  },
  {
    slug: 'md-s01-b4-kamyondan-sizan',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    pillar: 'Kısa Film',
    title: 'Bölüm 4 — Kamyondan Sızan',
    caption: 'Fulya Hal\'de iade kasaları yağdı, Selçuk gizli fişi bizim ekibe uzattı!\n\nNihat naylon kutunun su saldığını itiraf etti. Sude ve Can yeni siparişleri hazırlarken Rıfkı karanlıkta gizli patronunu aradı.\n\nTelefonun ucundaki isim sence kim? Ücretsiz oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #besiktasmantarsavaslari #minidizi #fulyahal #besiktas #indieoyun',
    campaign_slug: 'md-s01-b4-kamyondan-sizan',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b4-kamyondan-sizan.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      scheduled_at: '2026-12-25T16:30:00Z',
      youtube_title: 'Kamyon Sızdırdı, Selçuk Saf Değiştirdi! Bölüm 4/6 #Shorts',
      youtube_tags: [
        'beşiktaş mantar savaşları',
        'pinset mantar',
        'bölüm 4',
        'fulya hal',
        'selçuk',
        'nihat',
        'kral rıfkı',
        'misel muhittin',
        'beşiktaş',
        'türkçe indie oyun',
        'mini dizi',
        'shorts'
      ],
      youtube_privacy: 'public',
      instagram_share_to_feed: true,
      pinned_comment: 'Büyük ters köşe: Selçuk\'un taraf değiştirmesini bekleyen var mıydı? Telefonun ucundaki ismi tahmin et! Ücretsiz oyna: https://pinsetmantar.com/game',
      captions: {
        youtube_shorts: 'Fulya Hal\'de iade kasaları yağdı, Selçuk gizli fişi bizim ekibe uzattı!\n\nNihat naylon kutunun su saldığını itiraf etti. Sude ve Can yeni siparişleri hazırlarken Rıfkı karanlıkta gizli patronunu aradı.\n\nTelefonun ucundaki isim sence kim? Ücretsiz oyna: pinsetmantar.com/game\n\n#pinsetmantar #besiktasmantarsavaslari #minidizi #fulyahal #besiktas #indieoyun #Shorts'
      }
    }
  },
  {
    slug: 'md-s01-b5-tekel-kiriliyor',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    pillar: 'Kısa Film',
    title: 'Bölüm 5 — Tekel Kırılıyor',
    caption: 'Mavi kamyon Beşiktaş\'tan ilk kez bomboş geri döndü!\n\nKöyiçi, Akaretler ve Ortaköy esnafı tek tek Pinset\'e geçti. Raflar taşınca 4 arkadaş ve mentor Raisa Hoca birbirine baktı: Balkon artık yetmiyor, yeni tesise mi geçiyoruz?\n\nFinal bölümü için takip et, tarayıcıda ücretsiz oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #besiktasmantarsavaslari #minidizi #ortakoy #besiktas #indieoyun',
    campaign_slug: 'md-s01-b5-tekel-kiriliyor',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b5-tekel-kiriliyor.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      scheduled_at: '2026-12-26T16:30:00Z',
      youtube_title: 'Mavi Kamyon Boş Döndü! Tekel Kırıldı · Bölüm 5/6 #Shorts',
      youtube_tags: [
        'beşiktaş mantar savaşları',
        'pinset mantar',
        'bölüm 5',
        'ortaköy',
        'akaretler',
        'köyiçi',
        'kral rıfkı',
        'raisa hoca',
        'beşiktaş',
        'türkçe indie oyun',
        'mini dizi',
        'shorts'
      ],
      youtube_privacy: 'public',
      instagram_share_to_feed: true,
      pinned_comment: 'Köyiçi, Akaretler, Ortaköy derken sıra hangi semtte? Bölüm 6 finalinde Rıfkı\'yı ne bekliyor? Oyunda kendi tesisini kur: https://pinsetmantar.com/game',
      captions: {
        youtube_shorts: 'Mavi kamyon Beşiktaş\'tan ilk kez bomboş geri döndü!\n\nKöyiçi, Akaretler ve Ortaköy esnafı tek tek Pinset\'e geçti. Raflar taşınca 4 arkadaş ve mentor Raisa Hoca birbirine baktı: Balkon artık yetmiyor, yeni tesise mi geçiyoruz?\n\nFinal bölümü için takip et, tarayıcıda ücretsiz oyna: pinsetmantar.com/game\n\n#pinsetmantar #besiktasmantarsavaslari #minidizi #ortakoy #besiktas #indieoyun #Shorts'
      }
    }
  },
  {
    slug: 'md-s01-b6-imparatorluk-coker',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts'],
    pillar: 'Kısa Film',
    title: 'Bölüm 6 — İmparatorluk Çöker (Sezon Finali)',
    caption: 'Sezon finali: Rıfkı yenildi ama karanlık ofiste telefon yeniden çaldı!\n\n4 arkadaş ve mentor Raisa Hoca yeni büyük atölyeyi açarken hattın ucundaki ses her şeyi değiştirdi: "Alo… Rıfkı düştü demek. Sıra bende." Misel Muhittin devreye girdi.\n\nSezon 2\'de ne olmalı? Yoruma yaz ve tarayıcıda ücretsiz oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #besiktasmantarsavaslari #sezonfinali #miselmuhittin #minidizi #indieoyun',
    campaign_slug: 'md-s01-b6-imparatorluk-coker',
    media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b6-imparatorluk-coker.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      scheduled_at: '2026-12-27T16:30:00Z',
      youtube_title: 'Final: Rıfkı Düştü, Muhittin Aradı! Bölüm 6/6 #Shorts',
      youtube_tags: [
        'beşiktaş mantar savaşları',
        'pinset mantar',
        'sezon finali',
        'bölüm 6',
        'misel muhittin',
        'kral rıfkı',
        'raisa hoca',
        'sezon 2',
        'beşiktaş',
        'türkçe indie oyun',
        'mini dizi',
        'shorts'
      ],
      youtube_privacy: 'public',
      instagram_share_to_feed: true,
      pinned_comment: 'Sezon 2 senaryosunu birlikte yazalım! Misel Muhittin ilk hamlesini nerede yapsın: Gayrettepe mi, Nişantaşı mı, yoksa Kadıköy mü? Tarayıcıda oyna: https://pinsetmantar.com/game',
      captions: {
        youtube_shorts: 'Sezon finali: Rıfkı yenildi ama karanlık ofiste telefon yeniden çaldı!\n\n4 arkadaş ve mentor Raisa Hoca yeni büyük atölyeyi açarken hattın ucundaki ses her şeyi değiştirdi: "Alo… Rıfkı düştü demek. Sıra bende." Misel Muhittin devreye girdi.\n\nSezon 2\'de ne olmalı? Yoruma yaz ve tarayıcıda ücretsiz oyna: pinsetmantar.com/game\n\n#pinsetmantar #besiktasmantarsavaslari #sezonfinali #miselmuhittin #minidizi #indieoyun #Shorts'
      }
    }
  },
  {
    slug: 'ns03-viral-uyarlama',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts', 'tiktok'],
    pillar: 'Kısa Film',
    title: 'Sarı Damlalar: Çöpe mi Atıyoruz? (Viral Uyarlama)',
    caption: '"Sakın ellemeyin, çöpe atmayın!" Raisa Hoca rafta bir şey gördü.\n\nCan sarı damlaları görünce panikledi, Doğaç karantina için koşturdu, Sude sabahki sepet sözünü düşündü, Doğa ise herkesi durdurup hocayı aradı. Hoca muzipçe gülümsedi ve sustu.\n\nSence o sarı damlalar ne? A) Küf · B) Mantarın doğal sıvısı · C) Susuzluk. Tahminini yoruma yaz, cevabı pinsetmantar.com/game defterinde gör.',
    hashtags: '#pinsetmantar #mantarbilimi #minidizi',
    campaign_slug: 'ns03-viral-uyarlama',
    media_url: 'https://cdn.pinsetmantar.com/social/ns03-viral-uyarlama.mp4',
    media_type: 'video',
    platform_overrides: {
      youtube_title: 'Rafta Sarı Damlalar Çıktı! Çöpe mi Atıyoruz? #Shorts',
      youtube_tags: [
        'pinset mantar',
        'pinset',
        'sarı damlalar',
        'mantar bilimi',
        'istiridye mantarı',
        'raisa hoca',
        'beşiktaş',
        'indie oyun',
        'piksel oyun',
        'mini dizi',
        'shorts'
      ],
      youtube_privacy: 'public',
      tiktok_mode: 'inbox',
      instagram_share_to_feed: true,
      captions: {
        youtube_shorts: '"Sakın ellemeyin, çöpe atmayın!" Raisa Hoca rafta bir şey gördü.\n\nCan sarı damlaları görünce panikledi, Doğaç karantina için koşturdu, Sude sabahki sepet sözünü düşündü, Doğa ise herkesi durdurup hocayı aradı. Hoca muzipçe gülümsedi ve sustu.\n\nSence o sarı damlalar ne? A) Küf · B) Mantarın doğal sıvısı · C) Susuzluk. Tahminini yoruma yaz, cevabı pinsetmantar.com/game defterinde gör.\n\n#pinsetmantar #mantarbilimi #minidizi #Shorts',
        tiktok: 'Raisa Hoca \'sakın atmayın\' dedi! A) Küf B) Doğal sıvı C) Susuzluk — sence hangisi? pinsetmantar.com/game #pinsetmantar #mantarbilimi #minidizi'
      }
    }
  },
  {
    slug: 'ns05-viral-efsane',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts', 'tiktok'],
    pillar: 'Kısa Film',
    title: '3 Mantar Efsanesi vs Gerçek',
    caption: 'Mantar sanıp çöpe atılan üç şeyi 26 saniyede ayırdık!\n\nBembeyaz saran ağ sağlıklı misel, sap dibindeki minik tüyler taze hava isteği, naylon yerine nefes alan kese kâğıdı ise tazelik sırrı. 4 arkadaş ve mentor Raisa Hoca en çok yapılan hataları tek tek gösterdi.\n\nÜçte kaçını zaten biliyordun? Skorunu yoruma yaz, kaydet ve pinsetmantar.com/game üzerinden deftere bak.',
    hashtags: '#pinsetmantar #mantarbilimi #besiktas',
    campaign_slug: 'ns05-viral-efsane',
    media_url: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
    media_type: 'video',
    platform_overrides: {
      youtube_title: '3 Mantar Efsanesi vs Gerçek! Üçte Kaç Bildin? #Shorts',
      youtube_tags: [
        'pinset mantar',
        'pinset',
        'mantar efsaneleri',
        'mantar bilimi',
        'istiridye mantarı',
        'raisa hoca',
        'beşiktaş',
        'indie oyun',
        'piksel oyun',
        'türkçe oyun',
        'shorts'
      ],
      youtube_privacy: 'public',
      tiktok_mode: 'inbox',
      instagram_share_to_feed: true,
      captions: {
        youtube_shorts: 'Mantar sanıp çöpe atılan üç şeyi 26 saniyede ayırdık!\n\nBembeyaz saran ağ sağlıklı misel, sap dibindeki minik tüyler taze hava isteği, naylon yerine nefes alan kese kâğıdı ise tazelik sırrı. 4 arkadaş ve mentor Raisa Hoca en çok yapılan hataları tek tek gösterdi.\n\nÜçte kaçını zaten biliyordun? Skorunu yoruma yaz, kaydet ve pinsetmantar.com/game üzerinden deftere bak.\n\n#pinsetmantar #mantarbilimi #besiktas #Shorts',
        tiktok: 'Çöpe atmadan önce izle! Beyaz ağ, tüylenme ve kese kâğıdı sırrı — 3\'te kaç bildin? pinsetmantar.com/game #pinsetmantar #mantarbilimi #besiktas'
      }
    }
  },
  {
    slug: 'ns06-viral-pov-besiktas',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts', 'tiktok'],
    pillar: 'Kısa Film',
    title: 'POV: Beşiktaş\'ta 4 Arkadaşın Sabah 06:00 Rotası',
    caption: 'POV: Saat 06:00 ve Beşiktaş\'ın en sakin piksel mantar oyununu buldun.\n\nBalkonda nem ayarıyla başlayıp Dikilitaş, Ihlamurdere, Köyiçi, Akaretler ve Ortaköy üzerinden İskele vapuruna yetişiyoruz. Can, Doğa, Doğaç, Sude ve Raisa Hoca ile her durak ayrı telaş.\n\nSıradaki güncellemede hangi semti açalım? Yorumlara yaz, pinsetmantar.com/game ile sabah rotasına katıl.',
    hashtags: '#pinsetmantar #besiktas #indieoyun',
    campaign_slug: 'ns06-viral-pov-besiktas',
    media_url: 'https://cdn.pinsetmantar.com/social/ns06-viral-pov-besiktas.mp4',
    media_type: 'video',
    platform_overrides: {
      youtube_title: 'POV: Beşiktaş\'ta Sabah 06:00 Mantar Rotası #Shorts',
      youtube_tags: [
        'pinset mantar',
        'pinset',
        'beşiktaş',
        'pov',
        'indie oyun',
        'piksel oyun',
        'türkçe oyun',
        'tarayıcı oyunu',
        'cozy oyun',
        'mantar',
        'shorts'
      ],
      youtube_privacy: 'public',
      tiktok_mode: 'inbox',
      instagram_share_to_feed: true,
      captions: {
        youtube_shorts: 'POV: Saat 06:00 ve Beşiktaş\'ın en sakin piksel mantar oyununu buldun.\n\nBalkonda nem ayarıyla başlayıp Dikilitaş, Ihlamurdere, Köyiçi, Akaretler ve Ortaköy üzerinden İskele vapuruna yetişiyoruz. Can, Doğa, Doğaç, Sude ve Raisa Hoca ile her durak ayrı telaş.\n\nSıradaki güncellemede hangi semti açalım? Yorumlara yaz, pinsetmantar.com/game ile sabah rotasına katıl.\n\n#pinsetmantar #besiktas #indieoyun #Shorts',
        tiktok: 'Balkondan vapura 7 durak! Sıradaki güncellemede hangi semt açılsın? pinsetmantar.com/game #pinsetmantar #besiktas #indieoyun'
      }
    }
  },
  {
    slug: 'rek02-rifki-gizli-gorev',
    platform: 'instagram_reels',
    target_platforms: ['instagram_reels', 'youtube_shorts', 'tiktok'],
    pillar: 'Reklam',
    title: 'Rıfkı\'nın Gizli Görevi: On Üçüncü Kasa',
    caption: 'Gece 02:30\'da Fulya Hal\'de gizli görev: Rıfkı\'nın adamları etiketleri değiştirip bizim mantarı bize satmaya kalktı!\n\nSelçuk imzayı kopyaladı, Nihat ise kamyonun anahtarını on üçüncü kırmızı kasada unuttu. Can\'ın telefonu kasanın altında çalınca tüm oyun bozuldu; Raisa Hoca ise Rıfkı\'nın gölge patronunu hoparlöre aldı.\n\n4 arkadaş ve mentor Raisa Hoca ile bu kapışmayı tarayıcıda ücretsiz oyna: pinsetmantar.com/game',
    hashtags: '#pinsetmantar #minidizi #indieoyun #besiktas',
    campaign_slug: 'rek02-rifki-gizli-gorev',
    media_url: 'https://cdn.pinsetmantar.com/social/rek02-rifki-gizli-gorev.mp4?v=2',
    media_type: 'video',
    platform_overrides: {
      youtube_title: 'Rıfkı\'nın Gizli Görevi Patladı! On Üçüncü Kasa #Shorts',
      youtube_tags: [
        'pinset mantar',
        'pinset',
        'kral rıfkı',
        'fulya hal',
        'beşiktaş mantar savaşları',
        'beşiktaş',
        'mini dizi',
        'indie oyun',
        'piksel oyun',
        'türkçe oyun',
        'shorts'
      ],
      youtube_privacy: 'public',
      tiktok_mode: 'inbox',
      instagram_share_to_feed: true,
      captions: {
        youtube_shorts: 'Gece 02:30\'da Fulya Hal\'de gizli görev: Rıfkı\'nın adamları etiketleri değiştirip bizim mantarı bize satmaya kalktı!\n\nSelçuk imzayı kopyaladı, Nihat ise kamyonun anahtarını on üçüncü kırmızı kasada unuttu. Can\'ın telefonu kasanın altında çalınca tüm oyun bozuldu; Raisa Hoca ise Rıfkı\'nın gölge patronunu hoparlöre aldı.\n\n4 arkadaş ve mentor Raisa Hoca ile bu kapışmayı tarayıcıda ücretsiz oyna: pinsetmantar.com/game\n\n#pinsetmantar #minidizi #indieoyun #besiktas #Shorts',
        tiktok: 'Rıfkı bizim mantarı bize satmaya kalktı, adamı kamyonun anahtarını kasada unuttu! Tarayıcıda ücretsiz oyna: pinsetmantar.com/game #pinsetmantar #minidizi #indieoyun'
      }
    }
  }
]

const CATALOG_YT_TAGS_BY_SLUG = new Map(
  R2_CATALOG_POSTS
    .filter(item => item?.slug && Array.isArray(item?.platform_overrides?.youtube_tags) && item.platform_overrides.youtube_tags.length > 0)
    .map(item => [item.slug, item.platform_overrides.youtube_tags])
)

export async function backfillYouTubeTags(sql, posts) {
  if (!Array.isArray(posts) || !posts.length) return 0
  let updated = 0
  for (const post of posts) {
    if (!post?.id) continue
    const statusKey = String(post.status || '').trim().toLowerCase()
    const slugKey = String(post.slug || '').trim().toLowerCase()
    if (statusKey === 'deleted' || statusKey === 'arsiv' || slugKey.startsWith('live-')) continue

    const targets = Array.isArray(post.target_platforms) ? post.target_platforms : []
    const pr = post.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
    const ytEntry = pr.youtube_shorts
    const ytLiveOrScheduled = Boolean(
      ytEntry && typeof ytEntry === 'object' &&
      (ytEntry.status === 'published' || ytEntry.status === 'scheduled' || (!ytEntry.status && ytEntry.ok))
    )
    const targetsYt = targets.includes('youtube_shorts') || post.platform === 'youtube_shorts' || ytLiveOrScheduled
    if (!targetsYt) continue

    const overrides = post.platform_overrides && typeof post.platform_overrides === 'object' && !Array.isArray(post.platform_overrides)
      ? post.platform_overrides
      : {}
    const existingTags = Array.isArray(overrides.youtube_tags)
      ? overrides.youtube_tags.filter(t => String(t || '').trim())
      : []
    if (existingTags.length > 0) continue

    const tailored = post.slug ? CATALOG_YT_TAGS_BY_SLUG.get(post.slug) : null
    const tagsToApply = tailored ? [...tailored] : [...DEFAULT_YOUTUBE_TAGS]
    const nextOverrides = {
      ...overrides,
      youtube_tags: tagsToApply
    }

    try {
      const updRows = await sql`
        UPDATE pinset_social_posts SET
          platform_overrides = ${JSON.stringify(nextOverrides)}::jsonb,
          edited = now()
        WHERE id = ${post.id}
        RETURNING id
      `
      if (Array.isArray(updRows) && updRows.length > 0) {
        post.platform_overrides = nextOverrides
        updated++
      }
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
    }
  }
  return updated
}

export const PROFILE_PLATFORMS = ['instagram', 'tiktok', 'youtube', 'x']
export const CONNECTION_PROVIDERS = ['postiz', 'instagram', 'tiktok', 'youtube', 'x']
export const POST_PLATFORMS = ['instagram_reels', 'tiktok', 'youtube_shorts', 'instagram_carousel', 'instagram_story', 'x_post']
export const POST_STATUSES = ['taslak', 'cekilecek', 'hazir', 'planlandi', 'yayimlandi']
export const MEDIA_TYPES = ['', 'video', 'image']
export const PUBLISH_MODES = ['auto', 'postiz', 'direct']
const MAX_VIDEO_BYTES = 150 * 1024 * 1024
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
export const UUID_RE = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const GA4_ID_RE = /^G-[A-Z0-9]{4,20}$/
export const META_PIXEL_RE = /^\d{5,25}$/
export const TIKTOK_PIXEL_RE = /^[A-Z0-9]{6,32}$/

const BLOCKED_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.localdomain', '.home.arpa', '.invalid', '.test']
const PLATFORM_TO_PROFILE = {
  instagram_reels: 'instagram',
  instagram_carousel: 'instagram',
  instagram_story: 'instagram',
  tiktok: 'tiktok',
  youtube_shorts: 'youtube',
  x_post: 'x'
}

export function isValidDate(value) {
  if (!DATE_RE.test(value)) return false
  const parsed = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value
}

export function sanitizeSlug(value, maxLen = 80) {
  if (typeof value !== 'string') return ''
  return value
    .trim()
    .replaceAll('İ', 'i').replaceAll('I', 'i')
    .replaceAll('Ğ', 'g').replaceAll('ğ', 'g')
    .replaceAll('Ü', 'u').replaceAll('ü', 'u')
    .replaceAll('Ş', 's').replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('Ö', 'o').replaceAll('ö', 'o')
    .replaceAll('Ç', 'c').replaceAll('ç', 'c')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
}

export function buildUtmUrl(platform, campaignSlug, medium = 'social') {
  const source = PLATFORM_TO_PROFILE[platform] || (PROFILE_PLATFORMS.includes(platform) ? platform : 'site')
  const url = new URL('https://pinsetmantar.com/game/')
  url.searchParams.set('utm_source', source)
  url.searchParams.set('utm_medium', sanitizeSlug(medium, 32) || 'social')
  const slug = sanitizeSlug(campaignSlug, 80)
  if (slug) url.searchParams.set('utm_campaign', slug)
  return url.toString()
}

export function isPublicIp(address) {
  const ip = String(address || '').trim().replace(/^\[|\]$/g, '').split('%')[0]
  if (isIPv4(ip)) {
    const parts = ip.split('.').map(Number)
    if (parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false
    const [a, b, c] = parts
    if (a === 0 || a === 10 || a === 127) return false
    if (a === 100 && b >= 64 && b <= 127) return false
    if (a === 169 && b === 254) return false
    if (a === 172 && b >= 16 && b <= 31) return false
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return false
    if (a === 192 && b === 88 && c === 99) return false
    if (a === 192 && b === 168) return false
    if (a === 198 && (b === 18 || b === 19)) return false
    if (a === 198 && b === 51 && c === 100) return false
    if (a === 203 && b === 0 && c === 113) return false
    if (a >= 224) return false
    return true
  }
  if (isIPv6(ip)) {
    const low = ip.toLowerCase()
    if (low === '::' || low === '::1') return false
    if (low.startsWith('::ffff:')) {
      const rest = low.slice(7)
      if (isIPv4(rest)) return isPublicIp(rest)
      const hex = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(rest)
      if (hex) {
        const hi = parseInt(hex[1], 16)
        const lo = parseInt(hex[2], 16)
        return isPublicIp(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`)
      }
      return false
    }
    if (low.startsWith('fc') || low.startsWith('fd')) return false
    if (/^fe[89ab]/.test(low)) return false
    if (low.startsWith('ff')) return false
    if (low.startsWith('2001:db8:') || low.startsWith('2001:0db8:')) return false
    if (low.startsWith('64:ff9b:')) return false
    if (low.startsWith('100::')) return false
    return true
  }
  return false
}

export function validateHttpsUrl(raw, { maxLen = 400, allowEmpty = true, blockPrivateHost = false } = {}) {
  if (raw === undefined || raw === null) return allowEmpty ? '' : null
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return allowEmpty ? '' : null
  if (trimmed.length > maxLen) return null
  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:') return null
  if (parsed.username || parsed.password) return null
  if (blockPrivateHost && parsed.port && parsed.port !== '443') return null
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '')
  if (!host) return null
  if (blockPrivateHost) {
    if (host === 'localhost' || BLOCKED_HOST_SUFFIXES.some(suffix => host.endsWith(suffix))) return null
    const bare = host.replace(/^\[|\]$/g, '')
    if (isIP(bare)) {
      if (!isPublicIp(bare)) return null
    } else {
      // Reject alternate IPv4 representations (decimal, hex, octal)
      if (/^(?:0x[0-9a-f]+|\d+)$/i.test(bare)) return null
      const labels = bare.split('.')
      if (labels.length >= 2 && labels.every(l => /^(?:0x[0-9a-f]+|\d+)$/i.test(l))) return null
      if (!bare.includes('.')) return null
    }
  }
  return parsed.toString()
}

export async function assertSafeWebhookTarget(raw, resolveHost = host => lookup(host, { all: true })) {
  const safeUrl = validateHttpsUrl(raw, { maxLen: 500, allowEmpty: false, blockPrivateHost: true })
  if (!safeUrl) return { ok: false, reason: 'Geçerli, herkese açık bir https:// webhook adresi girin.' }
  const host = new URL(safeUrl).hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '')
  if (isIP(host)) {
    return isPublicIp(host)
      ? { ok: true, url: safeUrl }
      : { ok: false, reason: 'Özel veya yerel IP adreslerine webhook gönderilemez.' }
  }
  let records
  try {
    records = await resolveHost(host)
  } catch {
    return { ok: false, reason: 'Webhook alan adı çözümlenemedi.' }
  }
  if (!Array.isArray(records) || !records.length) {
    return { ok: false, reason: 'Webhook alan adı çözümlenemedi.' }
  }
  for (const record of records) {
    if (!isPublicIp(record?.address)) {
      return { ok: false, reason: 'Özel veya yerel ağa çözümlenen adreslere webhook gönderilemez.' }
    }
  }
  return { ok: true, url: safeUrl }
}

function isSchemaMismatchError(err) {
  if (!err) return false
  if (err.code === '42703' || err.code === '42P01') return true
  const msg = String(err.message || '')
  return /column .* does not exist|relation .* does not exist/i.test(msg)
}

function readEnv(key) {
  const val = (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined) ?? process.env[key]
  return typeof val === 'string' ? val.trim() : ''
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

function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function inferMediaTypeFromUrl(url) {
  if (!url) return ''
  try {
    const pathname = new URL(url).pathname.toLowerCase()
    if (pathname.endsWith('.mp4') || pathname.endsWith('.mov')) return 'video'
    if (/\.(jpe?g|png|webp)$/.test(pathname)) return 'image'
  } catch {}
  return ''
}

function sanitizePlatformOverrides(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out = {}
  if (typeof raw.youtube_title === 'string') {
    const t = raw.youtube_title.trim().slice(0, 100)
    if (t) out.youtube_title = t
  }
  if (typeof raw.youtube_privacy === 'string' && ['public', 'unlisted', 'private'].includes(raw.youtube_privacy)) {
    out.youtube_privacy = raw.youtube_privacy
  }
  if (Array.isArray(raw.youtube_tags) || typeof raw.youtube_tags === 'string') {
    const rawList = Array.isArray(raw.youtube_tags) ? raw.youtube_tags : raw.youtube_tags.split(',')
    const tags = []
    for (const item of rawList) {
      const clean = String(item || '').replace(/[<>,#]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
      if (!clean) continue
      if (tags.some(x => x.toLowerCase() === clean.toLowerCase())) continue
      if (tags.length >= 15) break
      if (tags.reduce((s, x) => s + x.length, 0) + clean.length > 400) break
      tags.push(clean)
    }
    if (tags.length) out.youtube_tags = tags
  }
  if (typeof raw.tiktok_mode === 'string' && ['inbox', 'direct'].includes(raw.tiktok_mode)) {
    out.tiktok_mode = raw.tiktok_mode
  }
  if (typeof raw.instagram_share_to_feed === 'boolean') {
    out.instagram_share_to_feed = raw.instagram_share_to_feed
  }
  if (typeof raw.pinned_comment === 'string') {
    const pc = raw.pinned_comment.trim().slice(0, 500)
    if (pc) out.pinned_comment = pc
  }
  if (typeof raw.scheduled_at === 'string' && raw.scheduled_at.trim()) {
    const ts = Date.parse(raw.scheduled_at.trim())
    if (Number.isFinite(ts)) {
      out.scheduled_at = new Date(ts).toISOString()
    }
  }
  if (typeof raw.has_real_human === 'boolean') {
    out.has_real_human = raw.has_real_human
  }
  if (typeof raw.content_format === 'string' && ['real_human_camera', 'hybrid_gameplay', 'animation_story'].includes(raw.content_format)) {
    out.content_format = raw.content_format
  }
  if (typeof raw.ai_disclosure === 'boolean') {
    out.ai_disclosure = raw.ai_disclosure
  }
  if (raw.captions && typeof raw.captions === 'object' && !Array.isArray(raw.captions)) {
    const captions = {}
    for (const [k, v] of Object.entries(raw.captions)) {
      const key = String(k || '').trim().toLowerCase()
      if (POST_PLATFORMS.includes(key) && typeof v === 'string') {
        const trimmed = v.trim().slice(0, 5000)
        if (trimmed) captions[key] = trimmed
      }
    }
    if (Object.keys(captions).length) out.captions = captions
  }
  return out
}

function normalizeHashtags(raw) {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map(item => String(item || '').trim())
      .filter(Boolean)
      .map(tag => (tag.startsWith('#') ? tag : '#' + tag))
    return cleaned.join(' ').slice(0, 600)
  }
  if (typeof raw === 'string') return raw.trim().slice(0, 600)
  return ''
}

export function normalizePostInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Geçersiz gönderi verisi.' }
  }
  const platform = String(input.platform || '').trim().toLowerCase()
  if (!POST_PLATFORMS.includes(platform)) {
    return { error: 'Geçersiz platform değeri.' }
  }
  const status = String(input.status || 'taslak').trim().toLowerCase()
  if (!POST_STATUSES.includes(status)) {
    return { error: 'Geçersiz durum değeri.' }
  }
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title || title.length > 140) {
    return { error: 'Başlık 1-140 karakter arasında olmalıdır.' }
  }
  const pillar = typeof input.pillar === 'string' && input.pillar.trim()
    ? input.pillar.trim()
    : 'Gerçek Tesis'
  if (pillar.length > 48) return { error: 'Kategori en fazla 48 karakter olabilir.' }

  const hook = typeof input.hook === 'string' ? input.hook.trim() : ''
  const visual_brief = typeof input.visual_brief === 'string' ? input.visual_brief.trim() : ''
  const script = typeof input.script === 'string' ? input.script.trim() : ''
  const caption = typeof input.caption === 'string' ? input.caption.trim() : ''
  if (hook.length > 300 || visual_brief.length > 1600 || script.length > 4000 || caption.length > 2200) {
    return { error: 'Metin alanları izin verilen uzunluk sınırını aşıyor.' }
  }

  const hashtags = normalizeHashtags(input.hashtags)
  if (hashtags.length > 600) return { error: 'Etiketler en fazla 600 karakter olabilir.' }

  const rawSlug = input.slug !== undefined ? input.slug : (input.seed_id !== undefined ? input.seed_id : (input.id && !UUID_RE.test(String(input.id)) ? input.id : undefined))
  const slug = rawSlug ? sanitizeSlug(String(rawSlug), 80) : null
  if (slug && !SLUG_RE.test(slug)) return { error: 'Geçersiz içerik kodu (slug).' }

  const campaign_slug = sanitizeSlug(String(input.campaign_slug || ''), 80)
  const rawDate = input.scheduled_date === undefined || input.scheduled_date === null ? '' : String(input.scheduled_date).trim()
  if (rawDate && !isValidDate(rawDate)) return { error: 'Tarih YYYY-AA-GG biçiminde olmalıdır.' }
  const scheduled_date = rawDate || null

  const live_url = validateHttpsUrl(input.live_url, { maxLen: 400, allowEmpty: true })
  if (live_url === null) return { error: 'Yayın bağlantısı https:// ile başlamalıdır.' }

  let week = null
  if (input.week !== undefined && input.week !== null && input.week !== '') {
    const w = Number(input.week)
    if (!Number.isInteger(w) || w < 1 || w > 52) return { error: 'Hafta 1-52 arasında olmalıdır.' }
    week = w
  }
  let day = null
  if (input.day !== undefined && input.day !== null && input.day !== '') {
    const d = Number(input.day)
    if (!Number.isInteger(d) || d < 1 || d > 7) return { error: 'Gün 1-7 arasında olmalıdır.' }
    day = d
  }

  const featured_on_site = Boolean(input.featured_on_site)

  let target_platforms = [platform]
  if (input.target_platforms !== undefined && input.target_platforms !== null) {
    if (!Array.isArray(input.target_platforms)) {
      return { error: 'Hedef platformlar bir dizi olmalıdır.' }
    }
    const unique = []
    for (const item of input.target_platforms) {
      const p = String(item || '').trim().toLowerCase()
      if (!POST_PLATFORMS.includes(p)) return { error: `Geçersiz hedef platform: ${p}` }
      if (!unique.includes(p)) unique.push(p)
    }
    target_platforms = unique.length ? unique : [platform]
  }

  const media_url = validateHttpsUrl(input.media_url, { maxLen: 600, allowEmpty: true })
  if (media_url === null) return { error: 'Medya bağlantısı https:// ile başlamalıdır.' }

  let media_type = input.media_type === undefined || input.media_type === null
    ? ''
    : String(input.media_type).trim().toLowerCase()
  if (!MEDIA_TYPES.includes(media_type)) {
    return { error: 'Medya türü boş, video veya image olmalıdır.' }
  }
  if (media_url && !media_type) {
    media_type = inferMediaTypeFromUrl(media_url)
  }

  const cover_url = validateHttpsUrl(input.cover_url, { maxLen: 600, allowEmpty: true })
  if (cover_url === null) return { error: 'Kapak görseli bağlantısı https:// ile başlamalıdır.' }

  const platform_overrides = sanitizePlatformOverrides(input.platform_overrides)

  return {
    value: {
      slug, week, day, platform, pillar, title, hook, visual_brief,
      script, caption, hashtags, campaign_slug, scheduled_date,
      status, live_url, featured_on_site,
      target_platforms, media_url, media_type, cover_url, platform_overrides
    }
  }
}

export async function authorizeEditor(sql, user) {
  const email = user?.email?.toLowerCase().trim()
  const founder = process.env.PINSET_OWNER_EMAIL?.trim().toLowerCase()
  if (!email || !founder || user.email_verified !== true || user.firebase?.sign_in_provider !== 'google.com') {
    return null
  }
  const owner = email === founder
  if (!owner && !(await sql`SELECT 1 FROM pinset_editors WHERE email=${email}`).length) {
    return null
  }
  return { email, owner }
}

function getApiEnvFlags() {
  const hasEnv = key => readEnv(key).length > 0
  return {
    instagram: hasEnv('META_ACCESS_TOKEN') && hasEnv('META_IG_USER_ID'),
    tiktok: hasEnv('TIKTOK_CLIENT_KEY') && hasEnv('TIKTOK_CLIENT_SECRET'),
    youtube: hasEnv('YOUTUBE_CLIENT_ID'),
    x: hasEnv('X_API_KEY') || hasEnv('X_CLIENT_ID'),
    has_meta_admin_token: Boolean(
      readEnv('pinset_meta_admin_api_key') ||
      readEnv('PINSET_META_ADMIN_API_KEY') ||
      readEnv('META_ADS_ACCESS_TOKEN') ||
      readEnv('META_SYSTEM_USER_TOKEN')
    )
  }
}

function getOAuthEnvFlags() {
  const hasEnv = key => readEnv(key).length > 0
  const useTiktokSandbox = readEnv('TIKTOK_USE_SANDBOX') !== '0'
  const hasTiktokSandbox = hasEnv('TIKTOK_CLIENT_KEY_SB') && hasEnv('TIKTOK_CLIENT_SECRET_SB')
  const hasTiktokProd = hasEnv('TIKTOK_CLIENT_KEY') && hasEnv('TIKTOK_CLIENT_SECRET')
  return {
    instagram: (hasEnv('META_APP_ID') || hasEnv('INSTAGRAM_APP_ID')) && (hasEnv('META_APP_SECRET') || hasEnv('INSTAGRAM_APP_SECRET')),
    tiktok: (useTiktokSandbox && hasTiktokSandbox) || hasTiktokProd,
    youtube: hasEnv('YOUTUBE_CLIENT_ID') && hasEnv('YOUTUBE_CLIENT_SECRET'),
    postiz_secret_ready: readEnv('SOCIAL_TOKEN_SECRET').length >= 8
  }
}

function getR2Config(override) {
  return {
    accountId: override?.accountId ?? readEnv('R2_ACCOUNT_ID'),
    accessKeyId: override?.accessKeyId ?? readEnv('R2_ACCESS_KEY_ID'),
    secretAccessKey: override?.secretAccessKey ?? readEnv('R2_SECRET_ACCESS_KEY'),
    bucket: override?.bucket ?? (readEnv('R2_BUCKET') || 'pinset-game-assets'),
    publicBaseUrl: override?.publicBaseUrl ?? (readEnv('R2_PUBLIC_BASE_URL') || 'https://cdn.pinsetmantar.com')
  }
}

function isR2UploadReady(override) {
  const cfg = getR2Config(override)
  return Boolean(cfg.accountId && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucket)
}

function presentConnection(row, owner) {
  const integrations = parseJsonArray(row.integrations).map(item => ({
    id: String(item?.id || ''),
    provider: String(item?.provider || '').toLowerCase(),
    name: String(item?.name || ''),
    picture: String(item?.picture || '')
  }))
  return {
    provider: row.provider,
    mode: row.mode || 'oauth',
    base_url: owner ? (row.base_url || '') : '',
    account_id: row.account_id || '',
    account_name: row.account_name || '',
    connected: Boolean(row.encrypted_tokens || row.mode === 'env'),
    integrations,
    token_expires_at: row.token_expires_at || null,
    updated_at: row.updated_at || null
  }
}

function getTokenSecret(deps) {
  const secret = deps?.tokenSecret ?? readEnv('SOCIAL_TOKEN_SECRET')
  return typeof secret === 'string' && secret.trim().length >= 8 ? secret : ''
}

export function getPublisherApiEnv() {
  return {
    meta_access_token: readEnv('META_ACCESS_TOKEN'),
    meta_ig_user_id: readEnv('META_IG_USER_ID'),
    meta_login_config_id: readEnv('META_LOGIN_CONFIG_ID'),
    meta_admin_token:
      readEnv('pinset_meta_admin_api_key') ||
      readEnv('PINSET_META_ADMIN_API_KEY') ||
      readEnv('META_ADS_ACCESS_TOKEN') ||
      readEnv('META_SYSTEM_USER_TOKEN'),
    meta_admin_id: readEnv('pinset_meta_admin_api_id') || readEnv('PINSET_META_ADMIN_API_ID'),
    tiktok_access_token: readEnv('TIKTOK_ACCESS_TOKEN'),
    youtube_access_token: readEnv('YOUTUBE_ACCESS_TOKEN'),
    youtube_refresh_token: readEnv('YOUTUBE_REFRESH_TOKEN'),
    youtube_client_id: readEnv('YOUTUBE_CLIENT_ID'),
    youtube_client_secret: readEnv('YOUTUBE_CLIENT_SECRET')
  }
}

async function loadPostRowById(sql, id) {
  let rows
  try {
    rows = await sql`
      SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
             caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
             status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
             target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      FROM pinset_social_posts WHERE id = ${id}
    `
  } catch (err) {
    if (!isSchemaMismatchError(err)) throw err
    rows = await sql`
      SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
             caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
             status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
      FROM pinset_social_posts WHERE id = ${id}
    `
  }
  return rows?.[0] || null
}

export async function loadDecryptedConnections(sql, deps) {
  let connRows = []
  try {
    connRows = await sql`
      SELECT provider, mode, base_url, account_id, account_name,
             integrations, encrypted_tokens, token_expires_at, scopes, updated_at
      FROM pinset_social_connections
    `
  } catch (err) {
    if (!isSchemaMismatchError(err)) throw err
    connRows = []
  }

  const secret = getTokenSecret(deps)
  const decryptedConns = {}
  for (const row of connRows) {
    let tokenObj = {}
    if (row.encrypted_tokens && secret) {
      try {
        tokenObj = decryptJson(row.encrypted_tokens, secret)
      } catch {
        tokenObj = {}
      }
    }
    decryptedConns[row.provider] = {
      provider: row.provider,
      mode: row.mode,
      base_url: row.base_url || '',
      account_id: row.account_id || '',
      account_name: row.account_name || '',
      integrations: parseJsonArray(row.integrations),
      api_key: tokenObj.api_key || '',
      access_token: tokenObj.access_token || '',
      refresh_token: tokenObj.refresh_token || '',
      api_base: tokenObj.api_base || ''
    }
  }
  return decryptedConns
}

function presentProfile(row, owner, apiEnv = {}) {
  return {
    platform: row.platform,
    handle: row.handle || '',
    profile_url: row.profile_url || '',
    bio_link: row.bio_link || '',
    tagline: row.tagline || '',
    is_active: Boolean(row.is_active),
    webhook_configured: Boolean(row.webhook_url),
    api_env_configured: Boolean(apiEnv[row.platform]),
    webhook_url: owner ? (row.webhook_url || '') : '',
    updated_at: row.updated_at || null
  }
}

export function presentPost(row) {
  const targets = Array.isArray(row.target_platforms) && row.target_platforms.length
    ? row.target_platforms.filter(p => POST_PLATFORMS.includes(p))
    : []
  return {
    id: row.id,
    slug: row.slug || '',
    week: row.week ?? null,
    day: row.day ?? null,
    platform: row.platform,
    target_platforms: targets.length ? targets : [row.platform],
    pillar: row.pillar || 'Gerçek Tesis',
    title: row.title,
    hook: row.hook || '',
    visual_brief: row.visual_brief || '',
    script: row.script || '',
    caption: row.caption || '',
    hashtags: row.hashtags || '',
    campaign_slug: row.campaign_slug || '',
    utm_url: buildUtmUrl(row.platform, row.campaign_slug),
    scheduled_date: row.scheduled_date_text || (typeof row.scheduled_date === 'string' ? row.scheduled_date.slice(0, 10) : ''),
    status: row.status,
    live_url: row.live_url || '',
    media_url: row.media_url || '',
    media_type: row.media_type || '',
    cover_url: row.cover_url || '',
    platform_overrides: parseJsonObject(row.platform_overrides),
    publish_results: parseJsonObject(row.publish_results),
    featured_on_site: Boolean(row.featured_on_site),
    webhook_last_sent_at: row.webhook_last_sent_at || null,
    revision: row.revision ?? 1,
    edited: row.edited || null
  }
}

export async function publicSocialBundle(sql) {
  const profiles = await sql`
    SELECT platform, handle, profile_url, bio_link, tagline, is_active
    FROM pinset_social_profiles
    WHERE is_active
    ORDER BY CASE platform
      WHEN 'instagram' THEN 1
      WHEN 'tiktok' THEN 2
      WHEN 'youtube' THEN 3
      WHEN 'x' THEN 4
      ELSE 5
    END
  `
  const socialPosts = await sql`
    SELECT id, platform, pillar, title, hook, caption, campaign_slug,
           scheduled_date::text AS scheduled_date, live_url
    FROM pinset_social_posts
    WHERE featured_on_site AND status = 'yayimlandi'
    ORDER BY scheduled_date DESC NULLS LAST, edited DESC
    LIMIT 6
  `
  return {
    profiles: profiles.map(p => ({
      platform: p.platform,
      handle: p.handle || '',
      profile_url: p.profile_url || '',
      bio_link: p.bio_link || '',
      tagline: p.tagline || ''
    })),
    socialPosts: socialPosts.map(p => ({
      id: p.id,
      platform: p.platform,
      pillar: p.pillar,
      title: p.title,
      hook: p.hook || '',
      caption: (p.caption || '').slice(0, 260),
      utm_url: buildUtmUrl(p.platform, p.campaign_slug),
      date: p.scheduled_date || '',
      live_url: p.live_url || ''
    }))
  }
}

export async function social(sql, user, method, body, _probe, _req, deps = {}) {
  const auth = await authorizeEditor(sql, user)
  if (!auth) return response(403)
  const { owner } = auth

  if (method === 'GET') {
    const profileRows = await sql`
      SELECT platform, handle, profile_url, bio_link, tagline, webhook_url, is_active, updated_at
      FROM pinset_social_profiles
      ORDER BY CASE platform
        WHEN 'instagram' THEN 1
        WHEN 'tiktok' THEN 2
        WHEN 'youtube' THEN 3
        WHEN 'x' THEN 4
        ELSE 5
      END
    `
    let postRows
    try {
      postRows = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
               target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        FROM pinset_social_posts
        ORDER BY scheduled_date ASC NULLS LAST, week ASC NULLS LAST, day ASC NULLS LAST, edited DESC
      `
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
      postRows = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
        FROM pinset_social_posts
        ORDER BY scheduled_date ASC NULLS LAST, week ASC NULLS LAST, day ASC NULLS LAST, edited DESC
      `
    }
    let marketing = { ga4_measurement_id: 'G-0SJPHFD1Z8', meta_pixel_id: '', tiktok_pixel_id: '' }
    try {
      const mkRows = await sql`
        SELECT ga4_measurement_id, meta_pixel_id, tiktok_pixel_id
        FROM pinset_marketing_settings WHERE id = 1
      `
      if (mkRows?.[0]) {
        marketing = {
          ga4_measurement_id: mkRows[0].ga4_measurement_id || 'G-0SJPHFD1Z8',
          meta_pixel_id: mkRows[0].meta_pixel_id || '',
          tiktok_pixel_id: mkRows[0].tiktok_pixel_id || ''
        }
      }
    } catch {}
    let connections = []
    try {
      const connRows = await sql`
        SELECT provider, mode, base_url, account_id, account_name,
               integrations, encrypted_tokens, token_expires_at, scopes, updated_at
        FROM pinset_social_connections
        ORDER BY CASE provider
          WHEN 'postiz' THEN 1
          WHEN 'instagram' THEN 2
          WHEN 'tiktok' THEN 3
          WHEN 'youtube' THEN 4
          WHEN 'x' THEN 5
          ELSE 6
        END
      `
      connections = connRows.map(row => presentConnection(row, owner))
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
      connections = []
    }
    const apiEnv = getApiEnvFlags()
    return response(200, {
      owner,
      profiles: profileRows.map(row => presentProfile(row, owner, apiEnv)),
      posts: postRows.map(presentPost),
      marketing,
      api_env: apiEnv,
      connections,
      r2_upload_ready: isR2UploadReady(deps.r2Env),
      oauth_env: getOAuthEnvFlags()
    })
  }

  const action = body?.action
  if (action === 'save_marketing') {
    if (!owner) return response(403, { error: 'Pazarlama ve piksel ayarlarını yalnızca pano sahibi değiştirebilir.' })
    const ga4 = typeof body.ga4_measurement_id === 'string' ? body.ga4_measurement_id.trim().toUpperCase() : ''
    const meta = typeof body.meta_pixel_id === 'string' ? body.meta_pixel_id.trim() : ''
    const tiktok = typeof body.tiktok_pixel_id === 'string' ? body.tiktok_pixel_id.trim().toUpperCase() : ''
    if (ga4 && !GA4_ID_RE.test(ga4)) return response(400, { error: 'Geçersiz GA4 Measurement ID (ör. G-0SJPHFD1Z8).' })
    if (meta && !META_PIXEL_RE.test(meta)) return response(400, { error: 'Geçersiz Meta Pixel ID (yalnızca rakamlar).' })
    if (tiktok && !TIKTOK_PIXEL_RE.test(tiktok)) return response(400, { error: 'Geçersiz TikTok Pixel ID.' })
    const rows = await sql`
      INSERT INTO pinset_marketing_settings (id, ga4_measurement_id, meta_pixel_id, tiktok_pixel_id, updated_at)
      VALUES (1, ${ga4}, ${meta}, ${tiktok}, now())
      ON CONFLICT (id) DO UPDATE SET
        ga4_measurement_id = excluded.ga4_measurement_id,
        meta_pixel_id = excluded.meta_pixel_id,
        tiktok_pixel_id = excluded.tiktok_pixel_id,
        updated_at = now()
      RETURNING ga4_measurement_id, meta_pixel_id, tiktok_pixel_id
    `
    return response(200, rows[0])
  }
  if (action === 'save_profile') {
    const platform = String(body.platform || '').trim().toLowerCase()
    if (!PROFILE_PLATFORMS.includes(platform)) return response(400, { error: 'Geçersiz platform.' })
    const handle = typeof body.handle === 'string' ? body.handle.trim() : ''
    if (handle.length > 80) return response(400, { error: 'Kullanıcı adı en fazla 80 karakter olabilir.' })
    const tagline = typeof body.tagline === 'string' ? body.tagline.trim() : ''
    if (tagline.length > 120) return response(400, { error: 'Açıklama en fazla 120 karakter olabilir.' })
    const profile_url = validateHttpsUrl(body.profile_url, { maxLen: 300, allowEmpty: true })
    if (profile_url === null) return response(400, { error: 'Profil bağlantısı https:// ile başlamalıdır.' })
    const bio_link = validateHttpsUrl(body.bio_link, { maxLen: 300, allowEmpty: true })
    if (bio_link === null) return response(400, { error: 'Bio bağlantısı https:// ile başlamalıdır.' })
    const is_active = body.is_active !== false

    if (body.webhook_url !== undefined) {
      if (!owner) return response(403, { error: 'Webhook ayarını yalnızca pano sahibi değiştirebilir.' })
      const rawHook = typeof body.webhook_url === 'string' ? body.webhook_url.trim() : ''
      const webhook_url = rawHook
        ? validateHttpsUrl(rawHook, { maxLen: 500, allowEmpty: false, blockPrivateHost: true })
        : ''
      if (webhook_url === null) {
        return response(400, { error: 'Webhook adresi herkese açık bir https:// URL olmalıdır.' })
      }
      const rows = await sql`
        INSERT INTO pinset_social_profiles (platform, handle, profile_url, bio_link, tagline, webhook_url, is_active, updated_at)
        VALUES (${platform}, ${handle}, ${profile_url}, ${bio_link}, ${tagline}, ${webhook_url}, ${is_active}, now())
        ON CONFLICT (platform) DO UPDATE SET
          handle = excluded.handle,
          profile_url = excluded.profile_url,
          bio_link = excluded.bio_link,
          tagline = excluded.tagline,
          webhook_url = excluded.webhook_url,
          is_active = excluded.is_active,
          updated_at = now()
        RETURNING platform, handle, profile_url, bio_link, tagline, webhook_url, is_active, updated_at
      `
      return response(200, presentProfile(rows[0], owner, getApiEnvFlags()))
    }

    const rows = await sql`
      INSERT INTO pinset_social_profiles (platform, handle, profile_url, bio_link, tagline, is_active, updated_at)
      VALUES (${platform}, ${handle}, ${profile_url}, ${bio_link}, ${tagline}, ${is_active}, now())
      ON CONFLICT (platform) DO UPDATE SET
        handle = excluded.handle,
        profile_url = excluded.profile_url,
        bio_link = excluded.bio_link,
        tagline = excluded.tagline,
        is_active = excluded.is_active,
        updated_at = now()
      RETURNING platform, handle, profile_url, bio_link, tagline, webhook_url, is_active, updated_at
    `
    return response(200, presentProfile(rows[0], owner, getApiEnvFlags()))
  }

  if (action === 'save_post') {
    const parsed = normalizePostInput(body)
    if (parsed.error) return response(400, { error: parsed.error })
    const v = parsed.value
    const id = body.id ? String(body.id).trim() : null
    if (id) {
      if (!UUID_RE.test(id) || !Number.isInteger(body.revision)) {
        return response(400, { error: 'Geçersiz gönderi kimliği veya revizyon.' })
      }
      let rows
      try {
        rows = await sql`
          UPDATE pinset_social_posts SET
            slug = ${v.slug},
            week = ${v.week},
            day = ${v.day},
            platform = ${v.platform},
            pillar = ${v.pillar},
            title = ${v.title},
            hook = ${v.hook},
            visual_brief = ${v.visual_brief},
            script = ${v.script},
            caption = ${v.caption},
            hashtags = ${v.hashtags},
            campaign_slug = ${v.campaign_slug},
            scheduled_date = ${v.scheduled_date},
            status = ${v.status},
            live_url = ${v.live_url},
            featured_on_site = ${v.featured_on_site},
            target_platforms = ${v.target_platforms},
            media_url = ${v.media_url},
            media_type = ${v.media_type},
            cover_url = ${v.cover_url},
            platform_overrides = ${JSON.stringify(v.platform_overrides)}::jsonb,
            revision = revision + 1,
            edited = now()
          WHERE id = ${id} AND revision = ${body.revision}
          RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                    caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                    status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                    target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        `
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
        rows = await sql`
          UPDATE pinset_social_posts SET
            slug = ${v.slug},
            week = ${v.week},
            day = ${v.day},
            platform = ${v.platform},
            pillar = ${v.pillar},
            title = ${v.title},
            hook = ${v.hook},
            visual_brief = ${v.visual_brief},
            script = ${v.script},
            caption = ${v.caption},
            hashtags = ${v.hashtags},
            campaign_slug = ${v.campaign_slug},
            scheduled_date = ${v.scheduled_date},
            status = ${v.status},
            live_url = ${v.live_url},
            featured_on_site = ${v.featured_on_site},
            revision = revision + 1,
            edited = now()
          WHERE id = ${id} AND revision = ${body.revision}
          RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                    caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                    status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
        `
      }
      return rows.length ? response(200, presentPost(rows[0])) : response(409, { error: 'Gönderi başka biri tarafından güncellendi.' })
    }
    let rows
    try {
      rows = await sql`
        INSERT INTO pinset_social_posts (
          slug, week, day, platform, pillar, title, hook, visual_brief, script,
          caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site,
          target_platforms, media_url, media_type, cover_url, platform_overrides
        ) VALUES (
          ${v.slug}, ${v.week}, ${v.day}, ${v.platform}, ${v.pillar}, ${v.title}, ${v.hook}, ${v.visual_brief}, ${v.script},
          ${v.caption}, ${v.hashtags}, ${v.campaign_slug}, ${v.scheduled_date}, ${v.status}, ${v.live_url}, ${v.featured_on_site},
          ${v.target_platforms}, ${v.media_url}, ${v.media_type}, ${v.cover_url}, ${JSON.stringify(v.platform_overrides)}::jsonb
        )
        RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                  caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                  status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                  target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      `
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
      rows = await sql`
        INSERT INTO pinset_social_posts (
          slug, week, day, platform, pillar, title, hook, visual_brief, script,
          caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site
        ) VALUES (
          ${v.slug}, ${v.week}, ${v.day}, ${v.platform}, ${v.pillar}, ${v.title}, ${v.hook}, ${v.visual_brief}, ${v.script},
          ${v.caption}, ${v.hashtags}, ${v.campaign_slug}, ${v.scheduled_date}, ${v.status}, ${v.live_url}, ${v.featured_on_site}
        )
        RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                  caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                  status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
      `
    }
    return response(201, presentPost(rows[0]))
  }

  if (action === 'delete_post') {
    const id = String(body.id || '').trim()
    if (!UUID_RE.test(id)) return response(400, { error: 'Geçersiz gönderi kimliği.' })
    const rows = await sql`DELETE FROM pinset_social_posts WHERE id = ${id} RETURNING id`
    return rows.length ? response(204) : response(404)
  }

  if (action === 'bulk_import') {
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) {
      return response(400, { error: 'İçe aktarım 1-100 öğelik bir dizi olmalıdır.' })
    }
    let inserted = 0
    let skipped = 0
    const errors = []
    for (let i = 0; i < body.items.length; i++) {
      const parsed = normalizePostInput(body.items[i])
      if (parsed.error) {
        errors.push({ index: i, error: parsed.error })
        continue
      }
      const v = parsed.value
      let rows
      try {
        rows = v.slug
          ? await sql`
              INSERT INTO pinset_social_posts (
                slug, week, day, platform, pillar, title, hook, visual_brief, script,
                caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site,
                target_platforms, media_url, media_type, cover_url, platform_overrides
              ) VALUES (
                ${v.slug}, ${v.week}, ${v.day}, ${v.platform}, ${v.pillar}, ${v.title}, ${v.hook}, ${v.visual_brief}, ${v.script},
                ${v.caption}, ${v.hashtags}, ${v.campaign_slug}, ${v.scheduled_date}, ${v.status}, ${v.live_url}, ${v.featured_on_site},
                ${v.target_platforms}, ${v.media_url}, ${v.media_type}, ${v.cover_url}, ${JSON.stringify(v.platform_overrides)}::jsonb
              )
              ON CONFLICT (slug) DO NOTHING
              RETURNING id
            `
          : await sql`
              INSERT INTO pinset_social_posts (
                slug, week, day, platform, pillar, title, hook, visual_brief, script,
                caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site,
                target_platforms, media_url, media_type, cover_url, platform_overrides
              ) VALUES (
                NULL, ${v.week}, ${v.day}, ${v.platform}, ${v.pillar}, ${v.title}, ${v.hook}, ${v.visual_brief}, ${v.script},
                ${v.caption}, ${v.hashtags}, ${v.campaign_slug}, ${v.scheduled_date}, ${v.status}, ${v.live_url}, ${v.featured_on_site},
                ${v.target_platforms}, ${v.media_url}, ${v.media_type}, ${v.cover_url}, ${JSON.stringify(v.platform_overrides)}::jsonb
              )
              RETURNING id
            `
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
        rows = v.slug
          ? await sql`
              INSERT INTO pinset_social_posts (
                slug, week, day, platform, pillar, title, hook, visual_brief, script,
                caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site
              ) VALUES (
                ${v.slug}, ${v.week}, ${v.day}, ${v.platform}, ${v.pillar}, ${v.title}, ${v.hook}, ${v.visual_brief}, ${v.script},
                ${v.caption}, ${v.hashtags}, ${v.campaign_slug}, ${v.scheduled_date}, ${v.status}, ${v.live_url}, ${v.featured_on_site}
              )
              ON CONFLICT (slug) DO NOTHING
              RETURNING id
            `
          : await sql`
              INSERT INTO pinset_social_posts (
                slug, week, day, platform, pillar, title, hook, visual_brief, script,
                caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site
              ) VALUES (
                NULL, ${v.week}, ${v.day}, ${v.platform}, ${v.pillar}, ${v.title}, ${v.hook}, ${v.visual_brief}, ${v.script},
                ${v.caption}, ${v.hashtags}, ${v.campaign_slug}, ${v.scheduled_date}, ${v.status}, ${v.live_url}, ${v.featured_on_site}
              )
              RETURNING id
            `
      }
      if (rows.length) inserted++
      else skipped++
    }
    if (!inserted && !skipped && errors.length) {
      return response(400, { error: 'Geçerli içerik bulunamadı.', errors: errors.slice(0, 10) })
    }
    return response(200, { inserted, skipped, errors: errors.slice(0, 10) })
  }

  if (action === 'presign_media') {
    const contentType = String(body.content_type || '').trim().toLowerCase()
    if (!ALLOWED_MEDIA_MIME_TYPES[contentType]) {
      return response(400, { error: 'Desteklenmeyen dosya türü. İzin verilenler: MP4, MOV, JPEG, PNG, WEBP.' })
    }
    const size = Number(body.size)
    const isVideo = contentType.startsWith('video/')
    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
    if (!Number.isFinite(size) || size <= 0) {
      return response(400, { error: 'Geçerli bir dosya boyutu gönderilmelidir.' })
    }
    if (size > maxBytes) {
      return response(400, {
        error: isVideo
          ? 'Video boyutu en fazla 150 MB olabilir.'
          : 'Görsel boyutu en fazla 15 MB olabilir.'
      })
    }
    if (body.filename !== undefined && (typeof body.filename !== 'string' || body.filename.length > 180)) {
      return response(400, { error: 'Geçersiz dosya adı.' })
    }
    const r2Cfg = getR2Config(deps.r2Env)
    if (!r2Cfg.accountId || !r2Cfg.accessKeyId || !r2Cfg.secretAccessKey) {
      return response(503, { error: 'R2 medya yükleme anahtarları yapılandırılmamış.' })
    }
    try {
      const key = buildSocialMediaKey(contentType)
      const presigned = presignR2Put({
        accountId: r2Cfg.accountId,
        accessKeyId: r2Cfg.accessKeyId,
        secretAccessKey: r2Cfg.secretAccessKey,
        bucket: r2Cfg.bucket,
        key,
        contentType,
        expiresSec: 300,
        publicBaseUrl: r2Cfg.publicBaseUrl
      })
      return response(200, presigned)
    } catch (err) {
      return response(400, { error: err.message })
    }
  }

  if (action === 'save_postiz_config') {
    if (!owner) return response(403, { error: 'Postiz bağlantısını yalnızca pano sahibi yapılandırabilir.' })
    const secret = getTokenSecret(deps)
    if (!secret) return response(503, { error: 'SOCIAL_TOKEN_SECRET ortam değişkeni tanımlı değil.' })
    const urlCheck = await assertSafeWebhookTarget(body.base_url, deps.resolveHost)
    if (!urlCheck.ok) return response(400, { error: urlCheck.reason })
    const baseUrl = urlCheck.url.replace(/\/+$/, '')

    let apiKey = typeof body.api_key === 'string' ? body.api_key.trim() : ''
    let existingIntegrations = []
    if (!apiKey) {
      const prevRows = await sql`
        SELECT encrypted_tokens, integrations FROM pinset_social_connections WHERE provider = 'postiz'
      `
      if (prevRows?.[0]?.encrypted_tokens) {
        try {
          const prevSecret = decryptJson(prevRows[0].encrypted_tokens, secret)
          apiKey = String(prevSecret?.api_key || '').trim()
          existingIntegrations = parseJsonArray(prevRows[0].integrations)
        } catch {}
      }
    }
    if (!apiKey || apiKey.length > 512) {
      return response(400, { error: 'Geçerli bir Postiz API anahtarı girin.' })
    }

    let integrations = existingIntegrations
    if (body.sync !== false) {
      try {
        integrations = await fetchPostizIntegrations(baseUrl, apiKey, deps.fetch || fetch)
      } catch (err) {
        return response(502, { error: err.message })
      }
    }

    const encrypted = encryptJson({ api_key: apiKey }, secret)
    const rows = await sql`
      INSERT INTO pinset_social_connections (
        provider, mode, base_url, account_id, account_name,
        integrations, encrypted_tokens, token_expires_at, scopes, updated_at
      ) VALUES (
        'postiz', 'postiz', ${baseUrl}, '', 'Postiz',
        ${JSON.stringify(integrations)}::jsonb, ${encrypted}, NULL, '', now()
      )
      ON CONFLICT (provider) DO UPDATE SET
        mode = 'postiz',
        base_url = excluded.base_url,
        integrations = excluded.integrations,
        encrypted_tokens = excluded.encrypted_tokens,
        updated_at = now()
      RETURNING provider, mode, base_url, account_id, account_name,
                integrations, encrypted_tokens, token_expires_at, scopes, updated_at
    `
    return response(200, presentConnection(rows[0], true))
  }

  if (action === 'sync_postiz') {
    if (!owner) return response(403, { error: 'Postiz kanallarını yalnızca pano sahibi yenileyebilir.' })
    const secret = getTokenSecret(deps)
    if (!secret) return response(503, { error: 'SOCIAL_TOKEN_SECRET ortam değişkeni tanımlı değil.' })
    const existing = await sql`
      SELECT provider, mode, base_url, encrypted_tokens FROM pinset_social_connections WHERE provider = 'postiz'
    `
    const row = existing?.[0]
    if (!row?.base_url || !row?.encrypted_tokens) {
      return response(404, { error: 'Önce Postiz bağlantısını kaydedin.' })
    }
    const urlCheck = await assertSafeWebhookTarget(row.base_url, deps.resolveHost)
    if (!urlCheck.ok) return response(400, { error: urlCheck.reason })
    let apiKey = ''
    try {
      const decrypted = decryptJson(row.encrypted_tokens, secret)
      apiKey = String(decrypted?.api_key || '')
    } catch {
      return response(500, { error: 'Kayıtlı Postiz anahtarı çözülemedi.' })
    }
    let integrations
    try {
      integrations = await fetchPostizIntegrations(urlCheck.url.replace(/\/+$/, ''), apiKey, deps.fetch || fetch)
    } catch (err) {
      return response(502, { error: err.message })
    }
    const updated = await sql`
      UPDATE pinset_social_connections SET
        integrations = ${JSON.stringify(integrations)}::jsonb,
        updated_at = now()
      WHERE provider = 'postiz'
      RETURNING provider, mode, base_url, account_id, account_name,
                integrations, encrypted_tokens, token_expires_at, scopes, updated_at
    `
    return response(200, presentConnection(updated[0], true))
  }

  if (action === 'disconnect_connection') {
    if (!owner) return response(403, { error: 'Hesap bağlantısını yalnızca pano sahibi kesebilir.' })
    const provider = String(body.provider || '').trim().toLowerCase()
    if (!CONNECTION_PROVIDERS.includes(provider)) {
      return response(400, { error: 'Geçersiz bağlantı sağlayıcısı.' })
    }
    const deleted = await sql`
      DELETE FROM pinset_social_connections WHERE provider = ${provider} RETURNING provider
    `
    return deleted.length ? response(204) : response(404)
  }

  if (action === 'publish_multi') {
    if (!owner) return response(403, { error: 'Çoklu platform yayını yalnızca pano sahibindedir.' })
    const id = String(body.id || '').trim()
    if (!UUID_RE.test(id)) return response(400, { error: 'Geçersiz gönderi kimliği.' })

    if (!Array.isArray(body.targets) || !body.targets.length) {
      return response(400, { error: 'En az bir hedef platform seçin.' })
    }
    const targets = []
    for (const item of body.targets) {
      const p = String(item || '').trim().toLowerCase()
      if (!POST_PLATFORMS.includes(p)) return response(400, { error: `Geçersiz hedef platform: ${p}` })
      if (!targets.includes(p)) targets.push(p)
    }

    const mode = String(body.mode || 'auto').trim().toLowerCase()
    if (!PUBLISH_MODES.includes(mode)) {
      return response(400, { error: 'Geçersiz yayın modu (auto, postiz, direct).' })
    }

    let scheduleAt = null
    if (body.schedule_at !== undefined && body.schedule_at !== null && String(body.schedule_at).trim() !== '') {
      const parsedTs = Date.parse(String(body.schedule_at))
      if (!Number.isFinite(parsedTs)) {
        return response(400, { error: 'Geçersiz zamanlama tarihi.' })
      }
      scheduleAt = new Date(parsedTs).toISOString()
    }

    const postRow = await loadPostRowById(sql, id)
    if (!postRow) return response(404, { error: 'Gönderi bulunamadı.' })
    const post = presentPost(postRow)

    const isAlreadyPublishedEntry = entry => Boolean(entry?.ok && (!entry?.status || entry?.status === 'published'))
    const forceRepublish = body.force_republish === true
    const skippedTargets = forceRepublish
      ? []
      : targets.filter(t => isAlreadyPublishedEntry(post.publish_results?.[t]))
    const toPublish = forceRepublish
      ? targets
      : targets.filter(t => !isAlreadyPublishedEntry(post.publish_results?.[t]))

    if (!toPublish.length) {
      return response(200, {
        ok: true,
        skipped_all: true,
        skipped_targets: skippedTargets,
        mode_used: 'skipped',
        results: {},
        post,
        note: 'Seçili tüm platformlarda bu gönderi zaten yayında — tekrar paylaşılmadı.'
      })
    }

    const decryptedConns = await loadDecryptedConnections(sql, deps)
    const apiEnv = getPublisherApiEnv()

    const { mode_used, results } = await publishMultiPlatform({
      post,
      targets: toPublish,
      connections: decryptedConns,
      apiEnv,
      scheduleAt,
      mode,
      forceRepublish,
      fetchImpl: deps.fetch || fetch
    })

    const mergedResults = { ...post.publish_results }
    for (const [t, res] of Object.entries(results)) {
      const prev = post.publish_results?.[t]
      if (prev?.metrics && res?.status === 'published' && res?.external_id && res.external_id === prev.external_id && !res.metrics) {
        mergedResults[t] = { ...res, metrics: prev.metrics }
      } else {
        mergedResults[t] = res
      }
    }
    const anyOk = Object.values(results).some(r => Boolean(r?.ok))
    const publishedTargets = Object.entries(results).filter(([, r]) => r?.ok && r?.status === 'published').map(([k]) => k)
    const processingTargets = Object.entries(results).filter(([, r]) => r?.ok && isIgInFlightStatus(r?.status)).map(([k]) => k)
    const draftTargets = Object.entries(results).filter(([, r]) => r?.ok && ['inbox', 'inbox_draft', 'draft'].includes(r?.status)).map(([k]) => k)
    const scheduledTargets = Object.entries(results).filter(([, r]) => r?.ok && r?.status === 'scheduled').map(([k]) => k)
    const failedTargets = Object.entries(results).filter(([, r]) => !r?.ok).map(([k]) => k)

    const anyPublished = Object.values(mergedResults).some(r => r?.ok && (!r?.status || r?.status === 'published'))
    const anyScheduled = scheduledTargets.length > 0 || Boolean(scheduleAt && anyOk)
    const hasAnyResult = Object.keys(mergedResults).length > 0
    const nextStatus = anyPublished
      ? 'yayimlandi'
      : (anyScheduled ? 'planlandi' : ((hasAnyResult && post.status === 'yayimlandi') ? 'hazir' : post.status))
    const firstUrl = Object.values(mergedResults).find(r => r?.ok && (!r?.status || r?.status === 'published') && r?.url)?.url || ''
    const nextLiveUrl = post.live_url || firstUrl
    const TARGET_SHORT_LABELS = {
      instagram_reels: 'IG Reels',
      instagram_carousel: 'IG Karusel',
      instagram_story: 'IG Hikâye',
      tiktok: 'TikTok',
      youtube_shorts: 'YT Shorts',
      x_post: 'X'
    }
    const note = processingTargets.length
      ? `${processingTargets.map(t => TARGET_SHORT_LABELS[t] || t).join(', ')} hazırlanıyor — henüz yayımlanmadı (Meta video işleme sürüyor). Birkaç saniye sonra otomatik yenilenir veya "Metrikleri Yenile" ile tamamlayın.`
      : ''

    let updatedPost = {
      ...post,
      publish_results: mergedResults,
      status: nextStatus,
      live_url: nextLiveUrl
    }
    try {
      const updatedRows = await sql`
        UPDATE pinset_social_posts SET
          publish_results = ${JSON.stringify(mergedResults)}::jsonb,
          status = ${nextStatus},
          live_url = ${nextLiveUrl},
          edited = now()
        WHERE id = ${id}
        RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                  caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                  status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                  target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      `
      if (updatedRows.length) updatedPost = presentPost(updatedRows[0])
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
    }

    return response(200, {
      ok: anyOk,
      mode_used,
      results,
      skipped_targets: skippedTargets,
      published_targets: publishedTargets,
      processing_targets: processingTargets,
      preparing_targets: processingTargets,
      draft_targets: draftTargets,
      failed_targets: failedTargets,
      ...(note ? { note } : {}),
      post: updatedPost
    })
  }

  if (action === 'sync_metrics') {
    const singleId = body.id ? String(body.id).trim() : null
    if (singleId && !UUID_RE.test(singleId)) {
      return response(400, { error: 'Geçersiz gönderi kimliği.' })
    }

    let targetPosts = []
    if (singleId) {
      const row = await loadPostRowById(sql, singleId)
      if (!row) return response(404, { error: 'Gönderi bulunamadı.' })
      targetPosts = [presentPost(row)]
    } else {
      let rows
      try {
        rows = await sql`
          SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                 caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                 status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                 target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
          FROM pinset_social_posts
          ORDER BY scheduled_date ASC NULLS LAST, week ASC NULLS LAST, day ASC NULLS LAST, edited DESC
        `
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
        rows = await sql`
          SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                 caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                 status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
          FROM pinset_social_posts
          ORDER BY scheduled_date ASC NULLS LAST, week ASC NULLS LAST, day ASC NULLS LAST, edited DESC
        `
      }
      targetPosts = rows
        .map(presentPost)
        .filter(p => Object.values(p.publish_results || {}).some(r => Boolean(String(r?.external_id || r?.container_id || '').trim())))
    }

    const decryptedConns = await loadDecryptedConnections(sql, deps)
    const apiEnv = getPublisherApiEnv()
    const fetchImpl = deps.fetch || fetch

    const warnings = []
    const updatedPosts = []
    const finalizedTargets = []
    let updatedCount = 0

    const settled = await Promise.allSettled(
      targetPosts.map(post => syncPostMetrics({ post, connections: decryptedConns, apiEnv, fetchImpl }))
    )

    for (let i = 0; i < settled.length; i++) {
      const post = targetPosts[i]
      const outcome = settled[i]
      if (outcome.status !== 'fulfilled') {
        warnings.push(`${post.title}: ${outcome.reason?.message || 'Metrik eşitleme hatası.'}`)
        continue
      }
      const { publish_results, updated_targets, finalized_targets, warnings: postWarnings } = outcome.value
      for (const w of postWarnings || []) warnings.push(w)
      for (const ft of finalized_targets || []) finalizedTargets.push({ post_id: post.id, title: post.title, ...ft })

      const hasResults = Object.keys(publish_results || {}).length > 0
      const anyPub = Object.values(publish_results || {}).some(r => r?.ok && (!r?.status || r?.status === 'published'))
      const firstPubUrl = Object.values(publish_results || {}).find(r => r?.ok && (!r?.status || r?.status === 'published') && r?.url)?.url || ''
      const postTargets = Array.isArray(post.target_platforms) && post.target_platforms.length
        ? post.target_platforms
        : [post.platform]
      const allTargetsDone = postTargets.length > 0 && postTargets.every(t => isCompletedEntry(publish_results[t]))
      const nextStatus = (post.status === 'planlandi' && !allTargetsDone)
        ? 'planlandi'
        : (anyPub ? 'yayimlandi' : ((hasResults && post.status === 'yayimlandi') ? 'hazir' : post.status))
      const statusChanged = nextStatus !== post.status
      if (!updated_targets.length && !statusChanged) {
        updatedPosts.push(post)
        continue
      }
      const nextLiveUrl = post.live_url || firstPubUrl
      let savedPost = { ...post, publish_results, status: nextStatus, live_url: nextLiveUrl }
      try {
        const updatedRows = await sql`
          UPDATE pinset_social_posts SET
            publish_results = ${JSON.stringify(publish_results)}::jsonb,
            status = ${nextStatus},
            live_url = ${nextLiveUrl},
            edited = now()
          WHERE id = ${post.id}
          RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                    caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                    status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                    target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        `
        if (updatedRows.length) savedPost = presentPost(updatedRows[0])
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
      }
      updatedPosts.push(savedPost)
      updatedCount++
    }

    return response(200, { updated_count: updatedCount, finalized_targets: finalizedTargets, posts: updatedPosts, warnings })
  }

  if (action === 'update_shared_caption') {
    const id = String(body.id || '').trim()
    if (!UUID_RE.test(id)) return response(400, { error: 'Geçersiz gönderi kimliği.' })

    const row = await loadPostRowById(sql, id)
    if (!row) return response(404, { error: 'Gönderi bulunamadı.' })
    const post = presentPost(row)

    const caption = body.caption !== undefined ? String(body.caption || '').trim() : post.caption
    if (caption.length > 5000) {
      return response(400, { error: 'Açıklama en fazla 5000 karakter olabilir.' })
    }
    const hashtags = body.hashtags !== undefined ? normalizeHashtags(body.hashtags) : post.hashtags
    if (hashtags.length > 600) {
      return response(400, { error: 'Etiketler en fazla 600 karakter olabilir.' })
    }

    const nextOverrides = { ...post.platform_overrides }
    if (body.platform_captions !== undefined) {
      if (body.platform_captions === null || (typeof body.platform_captions === 'object' && !Array.isArray(body.platform_captions))) {
        const cleaned = {}
        for (const [k, v] of Object.entries(body.platform_captions || {})) {
          const key = String(k || '').trim().toLowerCase()
          if (!POST_PLATFORMS.includes(key)) continue
          const txt = String(v || '').trim().slice(0, 5000)
          if (txt) cleaned[key] = txt
        }
        if (Object.keys(cleaned).length) nextOverrides.captions = cleaned
        else delete nextOverrides.captions
      } else {
        return response(400, { error: 'platform_captions bir nesne olmalıdır.' })
      }
    }

    const dbCaption = caption.slice(0, 2200)
    let savedPost = {
      ...post,
      caption: dbCaption,
      hashtags,
      platform_overrides: nextOverrides
    }
    try {
      const updatedRows = await sql`
        UPDATE pinset_social_posts SET
          caption = ${dbCaption},
          hashtags = ${hashtags},
          platform_overrides = ${JSON.stringify(nextOverrides)}::jsonb,
          revision = revision + 1,
          edited = now()
        WHERE id = ${id}
        RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                  caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                  status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                  target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      `
      if (updatedRows.length) savedPost = presentPost(updatedRows[0])
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
    }

    const sync_notes = []
    if (caption.length > 2200) {
      sync_notes.push('Ortak açıklama 2200 karakteri aştığı için IG/TikTok sınırına göre kırpıldı; tam metin YouTube için platform_overrides.captions içinde tutulabilir.')
    }

    if (body.sync_live === true) {
      const results = post.publish_results || {}
      const ytExt = String(results.youtube_shorts?.external_id || '').trim()
      if (ytExt) {
        if (!owner) {
          sync_notes.push('Canlı YouTube açıklaması yalnızca pano sahibi tarafından güncellenebilir.')
        } else {
          const decryptedConns = await loadDecryptedConnections(sql, deps)
          const apiEnv = getPublisherApiEnv()
          const yt = decryptedConns.youtube || {}
          const ytBaseCaption = nextOverrides.captions?.youtube_shorts || caption
          const ytDesc = [ytBaseCaption, hashtags].filter(Boolean).join('\n\n')
          const ytTitle = nextOverrides.youtube_title || post.title
          const ytRes = await updateYouTubeVideoSnippet({
            accessToken: yt.access_token || apiEnv.youtube_access_token || '',
            refreshToken: yt.refresh_token || apiEnv.youtube_refresh_token || '',
            clientId: apiEnv.youtube_client_id || '',
            clientSecret: apiEnv.youtube_client_secret || '',
            videoId: ytExt,
            title: ytTitle,
            description: ytDesc,
            fetchImpl: deps.fetch || fetch
          })
          sync_notes.push(
            ytRes.ok
              ? `YouTube Shorts (${ytExt}) açıklaması canlı olarak güncellendi.`
              : `YouTube canlı güncellemesi başarısız: ${ytRes.error}`
          )
        }
      }
      const hasIgLive = ['instagram_reels', 'instagram_carousel', 'instagram_story'].some(
        t => Boolean(String(results[t]?.external_id || '').trim())
      )
      if (hasIgLive) {
        sync_notes.push('Instagram Graph API yayınlanmış gönderilerde açıklama düzenlemeyi desteklemiyor; değişiklik PİNSET panelinde kaydedildi.')
      }
      if (String(results.tiktok?.external_id || '').trim()) {
        sync_notes.push('TikTok Content Posting API yayın sonrası açıklama düzenlemeyi desteklemiyor; değişiklik PİNSET panelinde kaydedildi.')
      }
      if (String(results.x_post?.external_id || '').trim()) {
        sync_notes.push('X yayın sonrası açıklama düzenleme desteklenmiyor; değişiklik PİNSET panelinde kaydedildi.')
      }
      if (!ytExt && !hasIgLive && !String(results.tiktok?.external_id || '').trim()) {
        sync_notes.push('Henüz canlıya alınmış bir video bulunmadığı için açıklama yalnızca panelde kaydedildi.')
      }
    }

    return response(200, { post: savedPost, sync_notes })
  }

  if (action === 'import_live_posts') {
    const decryptedConns = await loadDecryptedConnections(sql, deps)
    const apiEnv = getPublisherApiEnv()
    const fetchImpl = deps.fetch || fetch

    const warnings = []
    const fetched = []

    const [igSettled, ytSettled, ttSettled] = await Promise.allSettled([
      fetchInstagramMediaList({
        accessToken: decryptedConns.instagram?.access_token || apiEnv.meta_access_token || '',
        igUserId: decryptedConns.instagram?.account_id || apiEnv.meta_ig_user_id || '',
        apiBase: resolveInstagramApiBase(decryptedConns.instagram, apiEnv),
        fallbackAccessToken: apiEnv.meta_admin_token || '',
        fetchImpl
      }),
      fetchYouTubeChannelVideos({
        accessToken: decryptedConns.youtube?.access_token || apiEnv.youtube_access_token || '',
        refreshToken: decryptedConns.youtube?.refresh_token || apiEnv.youtube_refresh_token || '',
        clientId: apiEnv.youtube_client_id || '',
        clientSecret: apiEnv.youtube_client_secret || '',
        fetchImpl
      }),
      fetchTikTokVideoList({
        accessToken: decryptedConns.tiktok?.access_token || apiEnv.tiktok_access_token || '',
        fetchImpl
      })
    ])

    for (const [label, s] of [['instagram', igSettled], ['youtube', ytSettled], ['tiktok', ttSettled]]) {
      if (s.status !== 'fulfilled') {
        const msg = `${label}: ${s.reason?.message || 'İçe aktarım hatası.'}`
        if (!warnings.includes(msg)) warnings.push(msg)
      } else if (!s.value.ok) {
        const msg = `${label}: ${s.value.error}`
        if (!warnings.includes(msg)) warnings.push(msg)
      } else {
        for (const item of s.value.items) fetched.push(item)
        if (Array.isArray(s.value.warnings)) {
          for (const w of s.value.warnings) {
            if (w && !warnings.includes(w)) warnings.push(w)
          }
        }
      }
    }

    let existingRows = []
    try {
      existingRows = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
               target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        FROM pinset_social_posts
      `
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
      existingRows = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
        FROM pinset_social_posts
      `
    }
    const existingPosts = existingRows.map(presentPost)
    let imported = 0
    let updated = 0

    for (const item of fetched) {
      const target = item.target || 'instagram_reels'
      const match = findMatchingPost(item, existingPosts)
      const itemStatus = item.status === 'scheduled' ? 'scheduled' : 'published'
      const entryResult = {
        ok: true,
        status: itemStatus,
        url: item.url || '',
        error: '',
        external_id: item.external_id,
        published_at: item.publish_at || item.timestamp || new Date().toISOString(),
        ...(item.privacy_status ? { privacy_status: item.privacy_status } : {}),
        ...(item.media_product_type ? { media_product_type: item.media_product_type } : {}),
        metrics: item.metrics
      }
      if (match) {
        const merged = {
          ...match.publish_results,
          [target]: mergePublishResultEntry(match.publish_results?.[target], entryResult)
        }
        const anyPublished = Object.values(merged).some(r => r?.ok && (!r?.status || r?.status === 'published'))
        const nextRowStatus = anyPublished
          ? 'yayimlandi'
          : (itemStatus === 'scheduled' ? 'planlandi' : match.status)
        const nextRowLiveUrl = match.live_url || (itemStatus === 'published' ? (item.url || '') : '')
        try {
          const updRows = await sql`
            UPDATE pinset_social_posts SET
              publish_results = ${JSON.stringify(merged)}::jsonb,
              status = ${nextRowStatus},
              live_url = ${nextRowLiveUrl},
              edited = now()
            WHERE id = ${match.id}
            RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                      caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                      status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                      target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
          `
          if (updRows.length) {
            Object.assign(match, presentPost(updRows[0]))
          } else {
            match.publish_results = merged
            match.status = nextRowStatus
            match.live_url = nextRowLiveUrl
          }
        } catch (err) {
          if (!isSchemaMismatchError(err)) throw err
        }
        updated++
        continue
      }

      const titleLine = String(item.title || item.caption || `${target} yayını`).split(/\r?\n/)[0].trim().slice(0, 140) || 'Canlı Yayın'
      const scheduledDate = String(item.publish_at || item.timestamp || '').slice(0, 10)
      const validDate = isValidDate(scheduledDate) ? scheduledDate : null
      const slug = sanitizeSlug(`live-${target}-${item.external_id}`, 80) || null
      const insertStatus = itemStatus === 'scheduled' ? 'planlandi' : 'yayimlandi'
      try {
        const insRows = await sql`
          INSERT INTO pinset_social_posts (
            slug, week, day, platform, pillar, title, hook, visual_brief, script,
            caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site,
            target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
          ) VALUES (
            ${slug}, NULL, NULL, ${target}, 'Canlı Hesap', ${titleLine}, '', '', '',
            ${String(item.caption || '').slice(0, 2200)}, '', '', ${validDate}, ${insertStatus}, ${item.url || ''}, false,
            ${[target]}, '', ${item.media_type || ''}, '', '{}'::jsonb, ${JSON.stringify({ [target]: entryResult })}::jsonb
          )
          RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                    caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                    status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                    target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        `
        if (insRows.length) existingPosts.unshift(presentPost(insRows[0]))
        imported++
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
      }
    }

    const deduped = await mergeAndDedupePosts(sql, existingPosts)
    return response(200, {
      ok: true,
      imported,
      updated,
      merged_duplicates: deduped.merged_duplicates,
      warnings,
      posts: deduped.posts
    })
  }

  if (action === 'setup_youtube_branding') {
    if (!owner) return response(403, { error: 'YouTube kanal markalamasını yalnızca pano sahibi güncelleyebilir.' })
    const decryptedConns = await loadDecryptedConnections(sql, deps)
    const apiEnv = getPublisherApiEnv()
    const yt = decryptedConns.youtube
    const hasToken = Boolean(yt?.access_token || yt?.refresh_token || apiEnv.youtube_access_token || apiEnv.youtube_refresh_token)
    if (!hasToken) {
      return response(400, { error: 'Önce YouTube hesabını OAuth ile bağlayın (Kanallar sekmesi).' })
    }
    const bannerUrl = validateHttpsUrl(body.banner_url, { maxLen: 600, allowEmpty: true }) || DEFAULT_YOUTUBE_BANNER_URL
    const watermarkUrl = validateHttpsUrl(body.watermark_url, { maxLen: 600, allowEmpty: true }) || DEFAULT_YOUTUBE_WATERMARK_URL
    const description = typeof body.description === 'string' && body.description.trim()
      ? body.description.trim().slice(0, 1000)
      : DEFAULT_YOUTUBE_DESCRIPTION
    const keywords = typeof body.keywords === 'string' && body.keywords.trim()
      ? body.keywords.trim().slice(0, 500)
      : DEFAULT_YOUTUBE_KEYWORDS
    const country = typeof body.country === 'string' && body.country.trim()
      ? body.country.trim().toUpperCase().slice(0, 8)
      : 'TR'

    const result = await setupYouTubeChannelBranding({
      accessToken: yt?.access_token || apiEnv.youtube_access_token || '',
      refreshToken: yt?.refresh_token || apiEnv.youtube_refresh_token || '',
      clientId: apiEnv.youtube_client_id || '',
      clientSecret: apiEnv.youtube_client_secret || '',
      bannerUrl,
      watermarkUrl,
      description,
      keywords,
      country,
      fetchImpl: deps.fetch || fetch
    })
    return response(result.ok ? 200 : 502, result)
  }

  if (action === 'sync_r2_catalog') {
    if (!owner) return response(403, { error: 'R2 video kataloğunu yalnızca pano sahibi senkronize edebilir.' })
    let synced = 0
    for (const item of R2_CATALOG_POSTS) {
      const rows = await sql`
        INSERT INTO pinset_social_posts (
          slug, week, day, platform, pillar, title, hook, visual_brief, script,
          caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site,
          target_platforms, media_url, media_type, cover_url, platform_overrides
        ) VALUES (
          ${item.slug}, NULL, NULL, ${item.platform}, ${item.pillar}, ${item.title}, '', '', '',
          ${item.caption}, ${item.hashtags}, ${item.campaign_slug}, NULL, 'hazir', '', false,
          ${item.target_platforms}, ${item.media_url}, 'video', '', ${JSON.stringify(item.platform_overrides)}::jsonb
        )
        ON CONFLICT (slug) DO UPDATE SET
          title = excluded.title,
          caption = excluded.caption,
          hashtags = excluded.hashtags,
          target_platforms = excluded.target_platforms,
          media_url = excluded.media_url,
          media_type = 'video',
          platform_overrides = excluded.platform_overrides,
          edited = now()
        RETURNING id
      `
      if (rows.length) synced++
    }
    let postRows = []
    try {
      postRows = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
               target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        FROM pinset_social_posts
        ORDER BY scheduled_date ASC NULLS LAST, week ASC NULLS LAST, day ASC NULLS LAST, edited DESC
      `
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
      postRows = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
        FROM pinset_social_posts
        ORDER BY scheduled_date ASC NULLS LAST, week ASC NULLS LAST, day ASC NULLS LAST, edited DESC
      `
    }
    const deduped = await mergeAndDedupePosts(sql, postRows.map(presentPost))
    const backfilledYtTags = await backfillYouTubeTags(sql, deduped.posts)
    return response(200, {
      ok: true,
      synced,
      merged_duplicates: deduped.merged_duplicates,
      backfilled_youtube_tags: backfilledYtTags,
      posts: deduped.posts
    })
  }

  if (action === 'trigger_webhook') {
    if (!owner) return response(403, { error: 'Webhook tetikleme yetkisi yalnızca pano sahibindedir.' })
    const id = String(body.id || '').trim()
    if (!UUID_RE.test(id)) return response(400, { error: 'Geçersiz gönderi kimliği.' })
    let posts
    try {
      posts = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
               target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        FROM pinset_social_posts WHERE id = ${id}
      `
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
      posts = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited
        FROM pinset_social_posts WHERE id = ${id}
      `
    }
    if (!posts.length) return response(404, { error: 'Gönderi bulunamadı.' })
    const post = presentPost(posts[0])
    const profileKey = PLATFORM_TO_PROFILE[post.platform] || 'instagram'
    const profiles = await sql`
      SELECT platform, handle, profile_url, bio_link, webhook_url
      FROM pinset_social_profiles WHERE platform = ${profileKey}
    `
    const target = profiles[0]?.webhook_url || ''
    if (!target) return response(400, { error: 'Bu platform için webhook adresi tanımlı değil.' })
    const check = await assertSafeWebhookTarget(target, deps.resolveHost)
    if (!check.ok) return response(400, { error: check.reason })
    const fetchImpl = deps.fetch || fetch
    const sentAt = new Date().toISOString()
    try {
      const res = await fetchImpl(check.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'PinsetAdminWebhook/1.0' },
        body: JSON.stringify({
          event: 'pinset.social.publish',
          source: 'pinset-admin',
          triggered_at: sentAt,
          profile: {
            platform: profileKey,
            handle: profiles[0]?.handle || '',
            profile_url: profiles[0]?.profile_url || '',
            bio_link: profiles[0]?.bio_link || ''
          },
          post
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(5000)
      })
      if (!res.ok) return response(502, { error: `Webhook ${res.status} yanıtı döndü.` })
      await sql`UPDATE pinset_social_posts SET webhook_last_sent_at = now() WHERE id = ${id}`
      return response(200, { ok: true, status: res.status, sent_at: sentAt })
    } catch {
      return response(502, { error: 'Webhook bağlantısı başarısız oldu veya zaman aşımına uğradı.' })
    }
  }

  if (action === 'apply_md_s01_release') {
    if (!owner) return response(403, { error: 'Sezon 1 yayın kurulumunu yalnızca pano sahibi çalıştırabilir.' })
    const summary = await ensureSeason1ReleaseSetup(sql, deps)
    return response(200, summary)
  }

  if (action === 'run_scheduler_now') {
    if (!owner) return response(403, { error: 'Zamanlayıcıyı yalnızca pano sahibi manuel çalıştırabilir.' })
    const summary = await runScheduledSocialTick(sql, { ...deps, fetch: deps.fetch || fetch })
    return response(200, { ok: true, ...summary })
  }

  if (action === 'delete_remote_video') {
    if (!owner) return response(403, { error: 'Uzaktan video silme yetkisi yalnızca pano sahibindedir.' })
    const id = String(body.id || '').trim()
    if (!UUID_RE.test(id)) return response(400, { error: 'Geçersiz gönderi kimliği.' })
    const platform = String(body.platform || '').trim().toLowerCase()
    if (platform !== 'youtube_shorts') {
      return response(400, { error: 'Şu an yalnızca youtube_shorts videoları uzaktan silinebilir.' })
    }
    const postRow = await loadPostRowById(sql, id)
    if (!postRow) return response(404, { error: 'Gönderi bulunamadı.' })
    const post = presentPost(postRow)
    const videoId = String(post.publish_results?.youtube_shorts?.external_id || '').trim()
    if (!videoId) {
      return response(400, { error: 'Bu gönderide silinecek bir YouTube video kimliği bulunamadı.' })
    }
    const decryptedConns = await loadDecryptedConnections(sql, deps)
    const apiEnv = getPublisherApiEnv()
    const yt = decryptedConns.youtube || {}
    const delRes = await deleteYouTubeVideo({
      accessToken: yt.access_token || apiEnv.youtube_access_token || '',
      refreshToken: yt.refresh_token || apiEnv.youtube_refresh_token || '',
      clientId: apiEnv.youtube_client_id || '',
      clientSecret: apiEnv.youtube_client_secret || '',
      videoId,
      fetchImpl: deps.fetch || fetch
    })
    if (!delRes.ok && delRes.status !== 404) {
      const status = delRes.status >= 400 && delRes.status < 600 ? delRes.status : 502
      return response(status, {
        ok: false,
        error: delRes.error || `YouTube videosu silinemedi (HTTP ${delRes.status}).`,
        status_code: delRes.status_code || ''
      })
    }
    const nextResults = { ...(post.publish_results || {}) }
    delete nextResults.youtube_shorts
    const anyPub = Object.values(nextResults).some(r => r?.ok && (!r?.status || r?.status === 'published'))
    const anySched = Object.values(nextResults).some(r => r?.ok && r?.status === 'scheduled')
    const nextStatus = anyPub
      ? 'yayimlandi'
      : ((anySched || (post.status === 'planlandi' && post.platform_overrides?.scheduled_at))
          ? 'planlandi'
          : (post.status === 'yayimlandi' ? 'hazir' : post.status))
    const firstPubUrl = Object.values(nextResults).find(r => r?.ok && (!r?.status || r?.status === 'published') && r?.url)?.url || ''
    const nextLiveUrl = (post.live_url && post.live_url.includes(videoId))
      ? firstPubUrl
      : (post.live_url || firstPubUrl)
    let updatedPost = { ...post, publish_results: nextResults, status: nextStatus, live_url: nextLiveUrl }
    try {
      const updRows = await sql`
        UPDATE pinset_social_posts SET
          publish_results = ${JSON.stringify(nextResults)}::jsonb,
          status = ${nextStatus},
          live_url = ${nextLiveUrl},
          edited = now()
        WHERE id = ${id}
        RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                  caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                  status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                  target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      `
      if (updRows.length) updatedPost = presentPost(updRows[0])
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
    }
    return response(200, {
      ok: true,
      deleted_id: videoId,
      already_gone: delRes.status === 404,
      post: updatedPost
    })
  }

  return response(400, { error: 'Bilinmeyen işlem.' })
}

export const SEASON1_DEPRECATED_YT_IDS = ['6PlWL-lBFoM', '8TqlojiWBOM']
export const SEASON1_DEPRECATED_IG_SHORTCODES = ['DhJFBA2Iztp', 'DhJFn65ovoY']
export const SEASON1_SLUGS = [
  'md-s01-intro-story',
  'md-s01-b1-tesis-acildi',
  'md-s01-b2-yari-fiyatina-sabotaj',
  'md-s01-b3-sef-masasi',
  'md-s01-b4-kamyondan-sizan',
  'md-s01-b5-tekel-kiriliyor',
  'md-s01-b6-imparatorluk-coker'
]
const MAX_SEASON1_YT_PREUPLOADS_PER_TICK = 1

function toTrtDateString(iso) {
  const ms = Date.parse(String(iso || ''))
  if (!Number.isFinite(ms)) return null
  return new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10)
}

const WAVE7_ACTIVE_AFTER_MS = Date.parse('2026-12-20T14:00:00Z')
const WAVE7_YT_RETRY_AFTER = '2026-12-21T07:00:00Z'
const WAVE7_YT_RETRY_AFTER_MS = Date.parse(WAVE7_YT_RETRY_AFTER)
const WAVE12_B1_YT_RETRY_AFTER = '2026-12-22T07:00:00Z'
const WAVE12_B1_YT_RETRY_AFTER_MS = Date.parse(WAVE12_B1_YT_RETRY_AFTER)
const SEASON1_YT_PRESCHEDULE_WINDOW_MS = 18 * 3600 * 1000
const LEGACY_WAVE7_SEASON1_SCHEDULES = {
  'md-s01-b2-yari-fiyatina-sabotaj': '2026-12-21T09:30:00Z',
  'md-s01-b3-sef-masasi': '2026-12-21T16:30:00Z',
  'md-s01-b4-kamyondan-sizan': '2026-12-22T09:30:00Z',
  'md-s01-b5-tekel-kiriliyor': '2026-12-22T16:30:00Z',
  'md-s01-b6-imparatorluk-coker': '2026-12-23T16:30:00Z'
}
const WAVE7_YT_DEFERRED_MSG = 'YouTube 24 saatlik kanal yükleme sınırı sonrası otomatik tam ekran (?v=2) yüklenecek.'

export function isYtQuotaError(message) {
  return /quotaExceeded|uploadLimitExceeded|dailyLimitExceeded|exceeded your quota|daily limit|günlük video yükleme sınırına/i.test(String(message || ''))
}

export async function ensureSeason1ReleaseSetup(sql, deps = {}) {
  const nowMs = deps.now
    ? (deps.now instanceof Date ? deps.now.getTime() : Date.parse(String(deps.now)))
    : Date.now()
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now()
  const nowIso = new Date(safeNowMs).toISOString()
  const fetchImpl = deps.fetch || fetch

  let existingRows = []
  try {
    existingRows = await sql`
      SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
             caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
             status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
             target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      FROM pinset_social_posts
      WHERE slug IN (
        'md-s01-intro-story',
        'md-s01-b1-tesis-acildi',
        'md-s01-b2-yari-fiyatina-sabotaj',
        'md-s01-b3-sef-masasi',
        'md-s01-b4-kamyondan-sizan',
        'md-s01-b5-tekel-kiriliyor',
        'md-s01-b6-imparatorluk-coker'
      )
    `
  } catch (err) {
    if (isSchemaMismatchError(err)) {
      return {
        ok: true,
        skipped_schema: true,
        cleanup_ran: false,
        cleanup_result: null,
        upserted: 0,
        backfilled_youtube_tags: 0,
        yt_prescheduled: [],
        yt_quota_hit: false,
        errors: []
      }
    }
    throw err
  }

  const bySlug = new Map()
  for (const row of Array.isArray(existingRows) ? existingRows : []) {
    const p = presentPost(row)
    if (p.slug) bySlug.set(p.slug, p)
  }

  const connections = deps.connections ?? await loadDecryptedConnections(sql, deps)
  const apiEnv = deps.apiEnv ?? getPublisherApiEnv()
  const ytConn = connections?.youtube || {}
  const ytAccess = ytConn.access_token || apiEnv.youtube_access_token || ''
  const ytRefresh = ytConn.refresh_token || apiEnv.youtube_refresh_token || ''
  const ytClientId = apiEnv.youtube_client_id || ''
  const ytClientSecret = apiEnv.youtube_client_secret || ''
  const hasYtCreds = Boolean(ytAccess || (ytRefresh && ytClientId && ytClientSecret))

  const igConn = connections?.instagram || {}
  const igToken = igConn.access_token || apiEnv.meta_access_token || ''
  const igUserId = igConn.account_id || apiEnv.meta_ig_user_id || ''
  const igApiBase = resolveInstagramApiBase(igConn, apiEnv)

  const errors = []
  let cleanupRan = false
  let cleanupResult = null
  const introExisting = bySlug.get('md-s01-intro-story')
  const cleanupDone = introExisting?.platform_overrides?.release_cleanup_done === true

  // 1) One-time idempotent cleanup of ONLY ns01 & ns02
  if (!cleanupDone) {
    cleanupRan = true
    cleanupResult = { yt: {}, ig: {}, db_deleted: 0, ran_at: nowIso }

    if (hasYtCreds) {
      for (const videoId of SEASON1_DEPRECATED_YT_IDS) {
        const delRes = await deleteYouTubeVideo({
          accessToken: ytAccess,
          refreshToken: ytRefresh,
          clientId: ytClientId,
          clientSecret: ytClientSecret,
          videoId,
          fetchImpl
        })
        const ok = Boolean(delRes.ok || delRes.status === 404)
        cleanupResult.yt[videoId] = {
          ok,
          already_gone: delRes.status === 404,
          status: delRes.status,
          status_code: delRes.status_code || '',
          ...(ok ? {} : { error: delRes.error || '' })
        }
        if (!ok) {
          errors.push({ step: 'cleanup_yt', id: videoId, error: delRes.error || `HTTP ${delRes.status}` })
        }
      }
    } else {
      for (const videoId of SEASON1_DEPRECATED_YT_IDS) {
        cleanupResult.yt[videoId] = { ok: false, status: 0, status_code: 'missing_credentials', error: 'YouTube yetkisi bulunamadı.' }
      }
    }

    if (igToken && igUserId) {
      const listRes = await fetchInstagramMediaList({
        accessToken: igToken,
        igUserId,
        apiBase: igApiBase,
        limit: 50,
        fetchImpl
      })
      if (listRes.ok) {
        const byCode = new Map()
        for (const item of listRes.items || []) {
          const code = extractIgShortcode(item.url)
          if (code && SEASON1_DEPRECATED_IG_SHORTCODES.includes(code)) {
            byCode.set(code, item)
          }
        }
        for (const code of SEASON1_DEPRECATED_IG_SHORTCODES) {
          const match = byCode.get(code)
          if (!match) {
            cleanupResult.ig[code] = { ok: true, already_gone: true, status: 404 }
            continue
          }
          const delAttempt = await deleteInstagramMediaAttempt({
            accessToken: igToken,
            mediaId: match.external_id,
            apiBase: igApiBase,
            fetchImpl
          })
          cleanupResult.ig[code] = {
            ok: Boolean(delAttempt.ok),
            media_id: match.external_id,
            status: delAttempt.status,
            ...(delAttempt.ok ? {} : { error: delAttempt.error || '' })
          }
          if (!delAttempt.ok) {
            errors.push({ step: 'cleanup_ig', id: code, error: delAttempt.error || `HTTP ${delAttempt.status}` })
          }
        }
      } else {
        for (const code of SEASON1_DEPRECATED_IG_SHORTCODES) {
          cleanupResult.ig[code] = { ok: false, status: 0, error: listRes.error || 'Instagram medya listesi alınamadı.' }
        }
        errors.push({ step: 'cleanup_ig_list', error: listRes.error || 'Instagram medya listesi alınamadı.' })
      }
    } else {
      for (const code of SEASON1_DEPRECATED_IG_SHORTCODES) {
        cleanupResult.ig[code] = { ok: false, status: 0, error: 'Instagram yetkisi bulunamadı.' }
      }
    }

    try {
      const delDbRows = await sql`
        DELETE FROM pinset_social_posts
        WHERE slug IN ('ns01-bolum1-iki-raf', 'ns02-bolum2-yari-fiyat')
        RETURNING id
      `
      cleanupResult.db_deleted = Array.isArray(delDbRows) ? delDbRows.length : 0
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
    }
  }

  // 2) Upsert missing Season 1 rows with status = 'planlandi' & TRT scheduled_date
  let upserted = 0
  for (const slug of SEASON1_SLUGS) {
    const item = R2_CATALOG_POSTS.find(p => p.slug === slug)
    if (!item) continue
    const scheduledDate = toTrtDateString(item.platform_overrides?.scheduled_at)
    const isIntro = slug === 'md-s01-intro-story'
    const baseOverrides = {
      ...item.platform_overrides,
      ...(isIntro && cleanupResult
        ? { release_cleanup_done: true, release_cleanup_result: cleanupResult }
        : {})
    }

    if (!bySlug.has(slug)) {
      try {
        const insRows = await sql`
          INSERT INTO pinset_social_posts (
            slug, week, day, platform, pillar, title, hook, visual_brief, script,
            caption, hashtags, campaign_slug, scheduled_date, status, live_url, featured_on_site,
            target_platforms, media_url, media_type, cover_url, platform_overrides
          ) VALUES (
            ${item.slug}, NULL, NULL, ${item.platform}, ${item.pillar}, ${item.title}, '', '', '',
            ${item.caption}, ${item.hashtags}, ${item.campaign_slug}, ${scheduledDate}, 'planlandi', '', false,
            ${item.target_platforms}, ${item.media_url}, 'video', '', ${JSON.stringify(baseOverrides)}::jsonb
          )
          ON CONFLICT (slug) DO NOTHING
          RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                    caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                    status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                    target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        `
        if (insRows?.length) {
          const inserted = presentPost(insRows[0])
          bySlug.set(slug, inserted)
          upserted++
        }
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
      }
    } else {
      const existing = bySlug.get(slug)
      const wave7Active = safeNowMs >= WAVE7_ACTIVE_AFTER_MS
      let rowChanged = false
      let nextMediaUrl = existing.media_url
      let nextLiveUrl = existing.live_url || ''
      let nextScheduledDate = existing.scheduled_date || null
      let nextResults = { ...(existing.publish_results || {}) }
      let nextOverrides = existing.platform_overrides || {}
      let overridesChanged = false

      if (existing.status === 'planlandi' && item.media_url.includes('?v=2') && existing.media_url !== item.media_url) {
        nextMediaUrl = item.media_url
        rowChanged = true
      }

      if (isIntro && cleanupResult && !cleanupDone) {
        nextOverrides = {
          ...nextOverrides,
          scheduled_at: nextOverrides.scheduled_at || item.platform_overrides?.scheduled_at,
          release_cleanup_done: true,
          release_cleanup_result: cleanupResult
        }
        overridesChanged = true
        rowChanged = true
      }

      if (wave7Active && slug === 'md-s01-intro-story') {
        const curStory = nextResults.instagram_story || {}
        if (
          curStory.external_id !== '18140517850737697' ||
          curStory.status !== 'published' ||
          !curStory.ok ||
          curStory.url !== 'https://www.instagram.com/stories/pinset.mantar/4056355223080668718'
        ) {
          nextResults.instagram_story = {
            ...(curStory.external_id === '18140517850737697' && curStory.metrics ? { metrics: curStory.metrics } : {}),
            ok: true,
            status: 'published',
            external_id: '18140517850737697',
            url: 'https://www.instagram.com/stories/pinset.mantar/4056355223080668718',
            published_at: '2026-12-20T14:01:45.084Z',
            error: ''
          }
          rowChanged = true
        }
        const curYt = nextResults.youtube_shorts
        const isOldDraft = curYt?.external_id === '8ZX_DIstqoU'
        const isMissingYt = !curYt || (!curYt.ok && !curYt.external_id && !curYt.status)
        if (isOldDraft || (isMissingYt && safeNowMs < WAVE7_YT_RETRY_AFTER_MS)) {
          nextResults.youtube_shorts = {
            ok: false,
            status: 'deferred_quota',
            external_id: '',
            url: '',
            retry_after: WAVE7_YT_RETRY_AFTER,
            error: WAVE7_YT_DEFERRED_MSG
          }
          rowChanged = true
        }
        if (item.media_url.includes('?v=2') && nextMediaUrl !== item.media_url) {
          nextMediaUrl = item.media_url
          rowChanged = true
        }
      } else if (wave7Active && slug === 'md-s01-b1-tesis-acildi') {
        const curReel = nextResults.instagram_reels || {}
        if (
          curReel.external_id !== '18103539923654289' ||
          curReel.status !== 'published' ||
          !curReel.ok ||
          curReel.url !== 'https://www.instagram.com/reel/DhLEk2mACxA/'
        ) {
          nextResults.instagram_reels = {
            ...(curReel.external_id === '18103539923654289' && curReel.metrics ? { metrics: curReel.metrics } : {}),
            ok: true,
            status: 'published',
            external_id: '18103539923654289',
            url: 'https://www.instagram.com/reel/DhLEk2mACxA/',
            published_at: '2026-12-20T14:03:07+0000',
            error: ''
          }
          rowChanged = true
        }
        const curYt = nextResults.youtube_shorts
        const isOldDraft = curYt?.external_id === 'YpIECn7zkig'
        const isMissingYt = !curYt || (!curYt.ok && !curYt.external_id && !curYt.status)
        const isLegacyDeferredRetry = Boolean(
          curYt?.status === 'deferred_quota' &&
          !curYt.external_id &&
          curYt.retry_after === WAVE7_YT_RETRY_AFTER &&
          safeNowMs < WAVE12_B1_YT_RETRY_AFTER_MS
        )
        if (isOldDraft || (isMissingYt && safeNowMs < WAVE12_B1_YT_RETRY_AFTER_MS) || isLegacyDeferredRetry) {
          nextResults.youtube_shorts = {
            ok: false,
            status: 'deferred_quota',
            external_id: '',
            url: '',
            retry_after: WAVE12_B1_YT_RETRY_AFTER,
            error: WAVE7_YT_DEFERRED_MSG
          }
          rowChanged = true
        }
        if (!nextLiveUrl) {
          nextLiveUrl = 'https://www.instagram.com/reel/DhLEk2mACxA/'
          rowChanged = true
        }
      } else if (wave7Active && existing.status === 'planlandi' && LEGACY_WAVE7_SEASON1_SCHEDULES[slug]) {
        const legacySched = LEGACY_WAVE7_SEASON1_SCHEDULES[slug]
        const curSchedRaw = nextOverrides?.scheduled_at
        const matchesLegacy = typeof curSchedRaw === 'string' && Date.parse(curSchedRaw) === Date.parse(legacySched)
        const hasExternalId = Boolean(
          nextResults.instagram_reels?.external_id ||
          nextResults.instagram_story?.external_id ||
          nextResults.youtube_shorts?.external_id ||
          isIgInFlightStatus(nextResults.instagram_reels?.status) ||
          isIgInFlightStatus(nextResults.instagram_story?.status)
        )
        const targetSchedAt = item.platform_overrides?.scheduled_at
        if (matchesLegacy && !hasExternalId && targetSchedAt && Date.parse(targetSchedAt) !== Date.parse(legacySched)) {
          nextOverrides = { ...nextOverrides, scheduled_at: targetSchedAt }
          nextScheduledDate = toTrtDateString(targetSchedAt)
          overridesChanged = true
          rowChanged = true
        }
      }

      let nextStatus = existing.status
      if (
        wave7Active &&
        (slug === 'md-s01-intro-story' || slug === 'md-s01-b1-tesis-acildi') &&
        nextResults.youtube_shorts?.status === 'deferred_quota' &&
        existing.status === 'yayimlandi'
      ) {
        nextStatus = 'planlandi'
        rowChanged = true
      }

      if (rowChanged) {
        try {
          const updRows = await sql`
            UPDATE pinset_social_posts SET
              media_url = ${nextMediaUrl},
              live_url = ${nextLiveUrl},
              status = ${nextStatus},
              scheduled_date = ${nextScheduledDate},
              publish_results = ${JSON.stringify(nextResults)}::jsonb,
              platform_overrides = ${JSON.stringify(nextOverrides)}::jsonb,
              edited = now()
            WHERE id = ${existing.id}
            RETURNING id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
                      caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
                      status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
                      target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
          `
          if (updRows?.length) {
            bySlug.set(slug, presentPost(updRows[0]))
          } else {
            existing.media_url = nextMediaUrl
            existing.live_url = nextLiveUrl
            existing.status = nextStatus
            existing.scheduled_date = nextScheduledDate || ''
            existing.publish_results = nextResults
            if (overridesChanged) existing.platform_overrides = nextOverrides
          }
        } catch (err) {
          if (!isSchemaMismatchError(err)) throw err
        }
      }
    }
  }

  // 2a) Wave 7 reconciliation for rek02-rifki-gizli-gorev & ns06-viral-pov-besiktas
  if (safeNowMs >= WAVE7_ACTIVE_AFTER_MS) {
    try {
      const extraRows = await sql`
        SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
               caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
               status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
               target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
        FROM pinset_social_posts
        WHERE slug IN ('rek02-rifki-gizli-gorev', 'ns06-viral-pov-besiktas')
      `
      for (const rawRow of Array.isArray(extraRows) ? extraRows : []) {
        const post = presentPost(rawRow)
        const nextResults = { ...(post.publish_results || {}) }
        let nextMediaUrl = post.media_url
        let nextLiveUrl = post.live_url || ''
        let changed = false

        if (post.slug === 'rek02-rifki-gizli-gorev') {
          const targetMedia = 'https://cdn.pinsetmantar.com/social/rek02-rifki-gizli-gorev.mp4?v=2'
          if (nextMediaUrl !== targetMedia) {
            nextMediaUrl = targetMedia
            changed = true
          }
          const curIg = nextResults.instagram_reels || {}
          if (
            curIg.external_id !== '18131956940514169' ||
            curIg.status !== 'published' ||
            !curIg.ok ||
            curIg.url !== 'https://www.instagram.com/reel/DhLEyxABJO-/'
          ) {
            nextResults.instagram_reels = {
              ...(curIg.external_id === '18131956940514169' && curIg.metrics ? { metrics: curIg.metrics } : {}),
              ok: true,
              status: 'published',
              external_id: '18131956940514169',
              url: 'https://www.instagram.com/reel/DhLEyxABJO-/',
              published_at: '2026-12-20T14:04:43+0000',
              error: ''
            }
            changed = true
          }
          if (!nextLiveUrl) {
            nextLiveUrl = 'https://www.instagram.com/reel/DhLEyxABJO-/'
            changed = true
          }
        } else if (post.slug === 'ns06-viral-pov-besiktas') {
          const curIg = nextResults.instagram_reels
          if (curIg?.external_id === '17892546519486322') {
            nextResults.instagram_reels = {
              ...curIg,
              ok: true,
              status: 'published',
              external_id: '18129353137940516',
              url: 'https://www.instagram.com/reel/DhK4NRhz3us/',
              error: ''
            }
            changed = true
          }
          if (nextResults.instagram_story?.external_id === '18129353137940516') {
            delete nextResults.instagram_story
            changed = true
          }
        }

        if (changed) {
          await sql`
            UPDATE pinset_social_posts SET
              media_url = ${nextMediaUrl},
              live_url = ${nextLiveUrl},
              publish_results = ${JSON.stringify(nextResults)}::jsonb,
              edited = now()
            WHERE id = ${post.id}
          `
        }
      }
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
    }
  }

  // 2b) Backfill youtube_tags on any active Season 1 rows missing them
  const backfilledYtTags = await backfillYouTubeTags(sql, [...bySlug.values()])

  // 3) Pre-schedule future YouTube Shorts with native publishAt (max 1 per tick, <= 18h lookahead, anti-ban & quota-safe)
  const ytPrescheduled = []
  let ytQuotaHit = false
  if (hasYtCreds) {
    let attempted = 0
    for (const slug of SEASON1_SLUGS) {
      if (attempted >= MAX_SEASON1_YT_PREUPLOADS_PER_TICK || ytQuotaHit) break
      const post = bySlug.get(slug)
      if (!post) continue
      const targets = Array.isArray(post.target_platforms) ? post.target_platforms : [post.platform]
      if (!targets.includes('youtube_shorts')) continue

      const existingYt = post.publish_results?.youtube_shorts
      if (existingYt?.ok && (existingYt.status === 'published' || existingYt.status === 'scheduled')) continue
      if (existingYt?.external_id) continue
      const ytRetryAfterMs = Date.parse(existingYt?.retry_after || '')
      if (Number.isFinite(ytRetryAfterMs) && ytRetryAfterMs > safeNowMs) continue

      const schedRaw = post.platform_overrides?.scheduled_at
      const schedMs = typeof schedRaw === 'string' && schedRaw.trim() ? Date.parse(schedRaw.trim()) : NaN
      if (!Number.isFinite(schedMs) || schedMs <= safeNowMs + 120_000 || schedMs > safeNowMs + SEASON1_YT_PRESCHEDULE_WINDOW_MS) continue

      attempted++
      const ytDescBase = post.platform_overrides?.captions?.youtube_shorts || post.caption || post.title
      const ytDesc = [ytDescBase, post.hashtags].filter(Boolean).join('\n\n')
      const ytRes = await publishYouTubeShorts({
        accessToken: ytAccess,
        refreshToken: ytRefresh,
        clientId: ytClientId,
        clientSecret: ytClientSecret,
        mediaUrl: post.media_url,
        title: post.platform_overrides?.youtube_title || post.title,
        description: ytDesc,
        privacyStatus: post.platform_overrides?.youtube_privacy || 'public',
        publishAt: new Date(schedMs).toISOString(),
        tags: post.platform_overrides?.youtube_tags || [],
        fetchImpl
      })

      if (!ytRes.ok) {
        errors.push({ step: 'yt_preschedule', slug, error: ytRes.error || 'YouTube planlama hatası.' })
        if (isYtQuotaError(ytRes.error)) {
          ytQuotaHit = true
          break
        }
        continue
      }

      const nextResults = {
        ...(post.publish_results || {}),
        youtube_shorts: ytRes
      }
      try {
        await sql`
          UPDATE pinset_social_posts SET
            publish_results = ${JSON.stringify(nextResults)}::jsonb,
            status = ${post.status},
            live_url = ${post.live_url || ''},
            edited = now()
          WHERE id = ${post.id}
        `
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
      }
      post.publish_results = nextResults
      ytPrescheduled.push({
        id: post.id,
        slug,
        external_id: ytRes.external_id,
        url: ytRes.url,
        published_at: ytRes.published_at
      })
    }
  }

  return {
    ok: true,
    cleanup_ran: cleanupRan,
    cleanup_result: cleanupResult ?? introExisting?.platform_overrides?.release_cleanup_result ?? null,
    upserted,
    backfilled_youtube_tags: backfilledYtTags,
    yt_prescheduled: ytPrescheduled,
    yt_quota_hit: ytQuotaHit,
    errors
  }
}

function isDoneOrInFlightEntry(entry) {
  return Boolean(entry?.ok && (entry.status === 'published' || entry.status === 'scheduled' || isIgInFlightStatus(entry.status)))
}

function isCompletedEntry(entry) {
  return Boolean(entry?.ok && (entry.status === 'published' || entry.status === 'scheduled'))
}

function composeIgCaption(post) {
  const body = String(post?.caption || post?.title || '').trim()
  const tags = String(post?.hashtags || '').trim()
  return [body, tags].filter(Boolean).join('\n\n')
}

export async function syncPublishedPostMetrics(sql, {
  connections,
  apiEnv,
  fetchImpl = fetch,
  nowMs = Date.now(),
  maxAgeMs = 20 * 60 * 1000,
  maxPosts = 12
} = {}) {
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now()
  const fiveMinMs = 5 * 60 * 1000
  let rows = []
  try {
    rows = await sql`
      SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
             caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
             status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
             target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      FROM pinset_social_posts
      WHERE publish_results::text LIKE '%external_id%'
      ORDER BY edited ASC NULLS FIRST
    `
  } catch (err) {
    if (isSchemaMismatchError(err)) {
      return { synced_posts: 0, updated_targets: 0, warnings: [] }
    }
    throw err
  }

  const stalePosts = (Array.isArray(rows) ? rows : [])
    .map(presentPost)
    .filter(post => {
      const results = post.publish_results || {}
      return Object.entries(results).some(([target, info]) => {
        const provider = mapTargetToProvider(target)
        if (provider !== 'instagram' && provider !== 'youtube') return false
        const extId = String(info?.external_id || '').trim()
        if (!extId) return false
        const st = String(info?.status || '').toLowerCase()
        const isPublished = st === 'published' || (!st && Boolean(info?.ok))
        if (!isPublished) return false
        const fetchedMs = Date.parse(String(info?.metrics?.fetched_at || ''))
        if (!Number.isFinite(fetchedMs) || (safeNowMs - fetchedMs) > maxAgeMs) return true
        if (provider === 'instagram' && Number(info?.metrics?.views || 0) === 0) {
          const publishedMs = Date.parse(String(info?.published_at || ''))
          if (Number.isFinite(publishedMs) && (safeNowMs - publishedMs) > fiveMinMs && (safeNowMs - fetchedMs) > fiveMinMs) {
            return true
          }
        }
        return false
      })
    })
    .slice(0, Math.max(0, Math.floor(Number(maxPosts) || 12)))

  if (!stalePosts.length) {
    return { synced_posts: 0, updated_targets: 0, warnings: [] }
  }

  const settled = await Promise.allSettled(
    stalePosts.map(post => syncPostMetrics({ post, connections, apiEnv, fetchImpl }))
  )

  const warnings = []
  let syncedPosts = 0
  let updatedTargetsCount = 0

  for (let i = 0; i < settled.length; i++) {
    const post = stalePosts[i]
    const outcome = settled[i]
    if (outcome.status !== 'fulfilled') {
      warnings.push(`${post.title}: ${outcome.reason?.message || 'Metrik eşitleme hatası.'}`)
      continue
    }
    const { publish_results, updated_targets, warnings: postWarnings } = outcome.value
    for (const w of postWarnings || []) warnings.push(w)
    if (!updated_targets.length) continue

    const hasResults = Object.keys(publish_results || {}).length > 0
    const anyPub = Object.values(publish_results || {}).some(r => r?.ok && (!r?.status || r?.status === 'published'))
    const firstPubUrl = Object.values(publish_results || {}).find(r => r?.ok && (!r?.status || r?.status === 'published') && r?.url)?.url || ''
    const postTargets = Array.isArray(post.target_platforms) && post.target_platforms.length
      ? post.target_platforms
      : [post.platform]
    const allTargetsDone = postTargets.length > 0 && postTargets.every(t => isCompletedEntry(publish_results[t]))
    const nextStatus = (post.status === 'planlandi' && !allTargetsDone)
      ? 'planlandi'
      : (anyPub ? 'yayimlandi' : ((hasResults && post.status === 'yayimlandi') ? 'hazir' : post.status))
    const nextLiveUrl = post.live_url || firstPubUrl

    try {
      await sql`
        UPDATE pinset_social_posts SET
          publish_results = ${JSON.stringify(publish_results)}::jsonb,
          status = ${nextStatus},
          live_url = ${nextLiveUrl},
          edited = now()
        WHERE id = ${post.id}
      `
    } catch (err) {
      if (!isSchemaMismatchError(err)) throw err
    }
    syncedPosts++
    updatedTargetsCount += updated_targets.length
  }

  return { synced_posts: syncedPosts, updated_targets: updatedTargetsCount, warnings }
}

export async function runScheduledSocialTick(sql, deps = {}) {
  const nowMs = deps.now
    ? (deps.now instanceof Date ? deps.now.getTime() : Date.parse(String(deps.now)))
    : Date.now()
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now()
  const nowIso = new Date(safeNowMs).toISOString()
  const fetchImpl = deps.fetch || fetch

  const connections = deps.connections ?? await loadDecryptedConnections(sql, deps)
  const apiEnv = deps.apiEnv ?? getPublisherApiEnv()

  const setup = deps.skipSeason1Setup
    ? null
    : await ensureSeason1ReleaseSetup(sql, { ...deps, now: safeNowMs, connections, apiEnv, fetch: fetchImpl })

  const shouldSyncMetrics = deps.syncMetrics === true || (deps.syncMetrics !== false && fetchImpl === fetch)

  let rows = []
  try {
    rows = await sql`
      SELECT id, slug, week, day, platform, pillar, title, hook, visual_brief, script,
             caption, hashtags, campaign_slug, scheduled_date::text AS scheduled_date_text,
             status, live_url, featured_on_site, webhook_last_sent_at, revision, edited,
             target_platforms, media_url, media_type, cover_url, platform_overrides, publish_results
      FROM pinset_social_posts
      WHERE status = 'planlandi'
         OR publish_results::text LIKE '%processing%'
         OR publish_results::text LIKE '%preparing%'
      ORDER BY scheduled_date ASC NULLS LAST, edited ASC
    `
  } catch (err) {
    if (isSchemaMismatchError(err)) {
      return {
        ok: true,
        skipped_schema: true,
        checked: 0,
        setup,
        finalized: [],
        published: [],
        errors: [],
        metrics_sync: null
      }
    }
    throw err
  }

  const finalized = []
  const published = []
  const errors = []

  const igConn = connections?.instagram || {}
  const igToken = igConn.access_token || apiEnv.meta_access_token || ''
  const igUserId = igConn.account_id || apiEnv.meta_ig_user_id || ''
  const igApiBase = resolveInstagramApiBase(igConn, apiEnv)
  let ytQuotaHitInTick = false

  for (const row of Array.isArray(rows) ? rows : []) {
    const post = presentPost(row)
    const nextResults = { ...(post.publish_results || {}) }
    let rowChanged = false

    // 1) Finalize any preparing/processing Instagram container first
    for (const [target, info] of Object.entries(nextResults)) {
      if (mapTargetToProvider(target) !== 'instagram') continue
      if (!isIgInFlightStatus(info?.status)) continue
      const containerId = String(info?.container_id || info?.external_id || '').trim()
      if (!containerId || !igToken || !igUserId) continue
      const isStory = target === 'instagram_story'
      const mediaType = target === 'instagram_carousel' ? 'image' : (post?.media_type || 'video')

      const fin = await finalizeInstagramContainer({
        accessToken: igToken,
        igUserId,
        containerId,
        apiBase: igApiBase,
        caption: isStory ? '' : composeIgCaption(post),
        isStory,
        mediaType,
        fetchImpl,
        pollAttempts: 2,
        pollDelayMs: fetchImpl === fetch ? 1500 : 0
      })

      if (fin.status === 'published' && fin.ok) {
        const needsLookup = Boolean(fin.needs_media_lookup || !fin.external_id || fin.external_id === containerId)
        const updatedEntry = {
          ...info,
          ok: true,
          status: 'published',
          external_id: needsLookup ? '' : fin.external_id,
          url: fin.url || info.url || '',
          published_at: fin.published_at || nowIso,
          error: ''
        }
        if (needsLookup) {
          updatedEntry.container_id = containerId
          updatedEntry.needs_media_lookup = true
          delete updatedEntry.status_code
          delete updatedEntry.stage
        } else {
          delete updatedEntry.container_id
          delete updatedEntry.status_code
          delete updatedEntry.stage
          delete updatedEntry.needs_media_lookup
        }
        nextResults[target] = updatedEntry
        rowChanged = true
        finalized.push({
          id: post.id,
          slug: post.slug,
          target,
          external_id: updatedEntry.external_id,
          url: updatedEntry.url
        })
      } else if (isIgInFlightStatus(fin.status)) {
        if (fin.status !== info.status || (fin.status_code && fin.status_code !== info.status_code) || (fin.stage && fin.stage !== info.stage)) {
          nextResults[target] = {
            ...info,
            status: fin.status,
            ...(fin.stage ? { stage: fin.stage } : {}),
            ...(fin.status_code ? { status_code: fin.status_code } : {})
          }
          rowChanged = true
        }
      } else {
        const errMsg = fin.error || 'Instagram işleme başarısız.'
        nextResults[target] = {
          ...info,
          ok: false,
          status: 'error',
          container_id: fin.container_id || containerId,
          ...(fin.expired ? { expired: true } : {}),
          ...(fin.status_code ? { status_code: fin.status_code } : {}),
          error: errMsg
        }
        delete nextResults[target].stage
        rowChanged = true
        errors.push({ id: post.id, slug: post.slug, target, error: errMsg })
      }
    }

    // 2) Publish due targets for scheduled posts
    const schedRaw = post.platform_overrides?.scheduled_at
    const schedMs = typeof schedRaw === 'string' && schedRaw.trim() ? Date.parse(schedRaw.trim()) : NaN
    const isDue = post.status === 'planlandi' && Number.isFinite(schedMs) && schedMs <= safeNowMs
    const allTargets = Array.isArray(post.target_platforms) && post.target_platforms.length
      ? post.target_platforms
      : [post.platform]

    if (isDue) {
      let dueTargets = allTargets.filter(t => {
        if (isDoneOrInFlightEntry(nextResults[t])) return false
        if (mapTargetToProvider(t) === 'youtube') {
          if (ytQuotaHitInTick) return false
          const retryMs = Date.parse(nextResults[t]?.retry_after || '')
          if (Number.isFinite(retryMs) && retryMs > safeNowMs) return false
        }
        return true
      })

      if (igToken && igUserId && dueTargets.length > 0) {
        const remaining = []
        for (const target of dueTargets) {
          if (target === 'instagram_reels') {
            const matched = await findPublishedIgMediaByCaption(
              igApiBase,
              igUserId,
              igToken,
              composeIgCaption(post),
              fetchImpl
            )
            if (matched?.id) {
              nextResults[target] = {
                ok: true,
                status: 'published',
                external_id: String(matched.id),
                url: String(matched.permalink || ''),
                published_at: matched.timestamp || nowIso,
                matched_live: true,
                error: ''
              }
              rowChanged = true
              published.push({
                id: post.id,
                slug: post.slug,
                target,
                status: 'published',
                url: String(matched.permalink || '')
              })
              continue
            }
          } else if (target === 'instagram_story') {
            const matched = await findPublishedIgStory(
              igApiBase,
              igUserId,
              igToken,
              { mediaType: post.media_type, afterMs: safeNowMs - 6 * 3600 * 1000, fetchImpl }
            )
            if (matched?.id) {
              nextResults[target] = {
                ok: true,
                status: 'published',
                external_id: String(matched.id),
                url: String(matched.permalink || ''),
                published_at: matched.timestamp || nowIso,
                matched_live: true,
                error: ''
              }
              rowChanged = true
              published.push({
                id: post.id,
                slug: post.slug,
                target,
                status: 'published',
                url: String(matched.permalink || '')
              })
              continue
            }
          }
          remaining.push(target)
        }
        dueTargets = remaining
      }

      if (dueTargets.length > 0) {
        const { results: pubResults } = await publishMultiPlatform({
          post: { ...post, publish_results: nextResults },
          targets: dueTargets,
          connections,
          apiEnv,
          scheduleAt: null,
          mode: 'auto',
          forceRepublish: false,
          fetchImpl
        })
        for (const [target, res] of Object.entries(pubResults || {})) {
          const prev = nextResults[target]
          let entry
          if (prev?.metrics && res?.status === 'published' && res?.external_id && res.external_id === prev.external_id && !res.metrics) {
            entry = { ...res, metrics: prev.metrics }
          } else {
            entry = { ...res }
          }
          if (!res?.ok && mapTargetToProvider(target) === 'youtube' && isYtQuotaError(res?.error)) {
            ytQuotaHitInTick = true
            entry.retry_after = new Date(safeNowMs + 4 * 3600 * 1000).toISOString()
          }
          nextResults[target] = entry
          rowChanged = true
          if (res?.ok) {
            published.push({
              id: post.id,
              slug: post.slug,
              target,
              status: res.status,
              url: res.url || ''
            })
          } else {
            errors.push({
              id: post.id,
              slug: post.slug,
              target,
              error: res?.error || 'Yayın hatası.'
            })
          }
        }
      }
    }

    const allDone = allTargets.length > 0 && allTargets.every(t => isCompletedEntry(nextResults[t]))
    const anyPublished = Object.values(nextResults).some(r => r?.ok && (!r?.status || r?.status === 'published'))
    const firstPubUrl = Object.values(nextResults).find(r => r?.ok && (!r?.status || r?.status === 'published') && r?.url)?.url || ''
    const nextLiveUrl = post.live_url || firstPubUrl

    let nextStatus = post.status
    if (allDone && anyPublished) {
      nextStatus = 'yayimlandi'
    } else if (isDue) {
      nextStatus = 'planlandi'
    } else if (anyPublished && post.status !== 'planlandi') {
      nextStatus = 'yayimlandi'
    }

    if (rowChanged || nextStatus !== post.status || nextLiveUrl !== post.live_url) {
      try {
        await sql`
          UPDATE pinset_social_posts SET
            publish_results = ${JSON.stringify(nextResults)}::jsonb,
            status = ${nextStatus},
            live_url = ${nextLiveUrl},
            edited = now()
          WHERE id = ${post.id}
        `
      } catch (err) {
        if (!isSchemaMismatchError(err)) throw err
      }
    }
  }

  const metricsSync = shouldSyncMetrics
    ? await syncPublishedPostMetrics(sql, { connections, apiEnv, fetchImpl, nowMs: safeNowMs })
    : null

  return {
    ok: true,
    checked: Array.isArray(rows) ? rows.length : 0,
    setup,
    finalized,
    published,
    errors,
    metrics_sync: metricsSync
  }
}
