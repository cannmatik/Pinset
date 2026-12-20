import assert from 'node:assert/strict'
import fs from 'node:fs'
import commentsFn from '../netlify/functions/pinset-comments.mjs'
import {
  COMMENTS_GRAPH_BASE,
  DEFAULT_YOUTUBE_CHANNEL_ID,
  CANNED_REPLIES,
  commentsHandler
} from '../netlify/functions/_lib/comments.mjs'
import { encryptJson } from '../netlify/functions/_lib/social-crypto.mjs'

const owner = {
  sub: 'owner-1',
  auth_time: Math.floor(Date.now() / 1000),
  email: 'owner@example.org',
  email_verified: true,
  firebase: { sign_in_provider: 'google.com' }
}
const editor = { ...owner, sub: 'editor-1', email: 'editor@example.org' }
const stranger = { ...owner, sub: 'stranger-1', email: 'stranger@example.org' }

const prevOwnerEmail = process.env.PINSET_OWNER_EMAIL
const prevSecret = process.env.SOCIAL_TOKEN_SECRET
const prevYtClientId = process.env.YOUTUBE_CLIENT_ID
const prevYtClientSecret = process.env.YOUTUBE_CLIENT_SECRET
const prevMetaAdminLower = process.env.pinset_meta_admin_api_key
const prevMetaAdminUpper = process.env.PINSET_META_ADMIN_API_KEY

process.env.PINSET_OWNER_EMAIL = owner.email
process.env.SOCIAL_TOKEN_SECRET = 'test-comments-secret-key-987654'
process.env.YOUTUBE_CLIENT_ID = 'yt-client-id-test'
process.env.YOUTUBE_CLIENT_SECRET = 'yt-client-secret-test-999'
delete process.env.pinset_meta_admin_api_key
delete process.env.PINSET_META_ADMIN_API_KEY

const editors = new Set([editor.email])
let mockConnections = []
let mockPosts = []

const sql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.startsWith('SELECT 1 FROM pinset_editors')) return editors.has(vals[0]) ? [{}] : []
  if (q.includes('FROM pinset_social_connections')) return mockConnections
  if (q.includes('FROM pinset_social_posts')) return mockPosts
  return []
}

const jsonRes = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' }
})

try {
  // 1. Constants & Canned Replies truthfulness check (AGENTS.md compliance)
  assert.equal(COMMENTS_GRAPH_BASE, 'https://graph.facebook.com/v23.0')
  assert.equal(DEFAULT_YOUTUBE_CHANNEL_ID, 'UC4FJ3IXzpO-1_ZOP7TckNVg')
  assert.equal(CANNED_REPLIES.length, 6)
  assert.ok(CANNED_REPLIES.some(r => r.text.includes('pinsetmantar.com/game')))
  for (const reply of CANNED_REPLIES) {
    assert.ok(reply.id && reply.label && reply.text)
    assert.ok(!/balkonda denedik|kendi hasadımız|ilk hasadımız|hasat ettik/i.test(reply.text), `Fake harvest claim found: ${reply.text}`)
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(reply.text), `OS emoji forbidden: ${reply.text}`)
  }

  // 2. Auth wrapper (401 / 405)
  assert.equal((await commentsFn(new Request('https://example.org/.netlify/functions/pinset-comments'))).status, 401)
  assert.equal((await commentsFn(new Request('https://example.org/.netlify/functions/pinset-comments', { method: 'DELETE' }))).status, 405)

  // 3. Handler auth (403 stranger, 403 unverified owner, 403 non-owner hide_ig)
  assert.equal((await commentsHandler(sql, stranger, 'GET', {})).status, 403)
  assert.equal((await commentsHandler(sql, { ...owner, email_verified: false }, 'GET', {})).status, 403)
  assert.equal((await commentsHandler(sql, editor, 'POST', {
    action: 'hide_ig',
    comment_id: '179000111222',
    hide: true
  })).status, 403)

  // 4. Unified GET aggregation (IG + YT), sorting newest-first, replied_by_owner, max 10 IG posts cap
  {
    mockPosts = Array.from({ length: 12 }, (_, i) => ({
      id: `post-${i}`,
      title: `Reel ${i}`,
      platform: 'instagram_reels',
      live_url: `https://www.instagram.com/reel/R${i}/`,
      publish_results: {
        instagram_reels: {
          external_id: `18000000000000${String(i).padStart(2, '0')}`,
          url: `https://www.instagram.com/reel/R${i}/`,
          status: 'published'
        },
        ...(i === 0 ? {
          youtube_shorts: {
            external_id: 'ytVid001',
            url: 'https://www.youtube.com/shorts/ytVid001',
            status: 'published'
          }
        } : {})
      },
      edited: `2026-12-${String(20 - i).padStart(2, '0')}T10:00:00Z`
    }))

    const igTok = 'EAA_SECRET_IG_TOKEN_XYZ_123'
    const ytTok = 'ya29.SECRET_YT_TOKEN_XYZ_456'
    const igUrls = []
    let ytUrl = ''

    const res = await commentsHandler(sql, owner, 'GET', {}, null, null, {
      igAccessToken: igTok,
      ytAccessToken: ytTok,
      fetchFn: async (url, init) => {
        assert.ok(!url.includes(igTok), 'IG token must not appear in URL')
        assert.ok(!url.includes(ytTok), 'YT token must not appear in URL')
        if (url.startsWith(COMMENTS_GRAPH_BASE)) {
          assert.equal(init.headers.Authorization, `Bearer ${igTok}`)
          igUrls.push(url)
          if (url.includes('/1800000000000000/comments')) {
            return jsonRes({
              data: [
                {
                  id: 'ig-c-old',
                  text: 'Harika fikir!',
                  username: 'ayse_bjk',
                  timestamp: '2026-12-19T12:00:00Z',
                  like_count: 5,
                  hidden: false,
                  replies: {
                    data: [{
                      id: 'ig-r-1',
                      text: 'Çok teşekkürler!',
                      username: 'pinset.mantar',
                      timestamp: '2026-12-19T12:30:00Z',
                      like_count: 1
                    }]
                  }
                },
                {
                  id: 'ig-c-new',
                  text: 'Oyun linki var mı?',
                  username: 'mehmet_34',
                  timestamp: '2026-12-20T11:00:00Z',
                  like_count: 2,
                  hidden: false
                }
              ]
            })
          }
          return jsonRes({ data: [] })
        }
        if (url.includes('youtube/v3/commentThreads')) {
          assert.equal(init.headers.Authorization, `Bearer ${ytTok}`)
          ytUrl = url
          return jsonRes({
            items: [
              {
                id: 'yt-t-1',
                snippet: {
                  videoId: 'ytVid001',
                  topLevelComment: {
                    id: 'yt-c-1',
                    snippet: {
                      videoId: 'ytVid001',
                      authorDisplayName: 'Deniz Kaya',
                      textOriginal: 'Shorts çok güzel olmuş!',
                      publishedAt: '2026-12-20T09:00:00Z',
                      likeCount: 7
                    }
                  }
                },
                replies: { comments: [] }
              },
              {
                id: 'yt-t-2',
                snippet: {
                  videoId: 'ytVid999',
                  topLevelComment: {
                    id: 'yt-c-2',
                    snippet: {
                      videoId: 'ytVid999',
                      authorDisplayName: 'Caner Yılmaz',
                      textOriginal: 'Beşiktaş neresinde açacaksınız?',
                      publishedAt: '2026-12-18T08:00:00Z',
                      likeCount: 3
                    }
                  }
                },
                replies: {
                  comments: [{
                    id: 'yt-r-2',
                    snippet: {
                      authorDisplayName: 'Pinset Mantar',
                      authorChannelId: { value: DEFAULT_YOUTUBE_CHANNEL_ID },
                      textOriginal: 'Şu an yer bakıyoruz, netleşince paylaşacağız!',
                      publishedAt: '2026-12-18T09:00:00Z',
                      likeCount: 2
                    }
                  }]
                }
              }
            ]
          })
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })

    assert.equal(res.status, 200)
    const raw = await res.text()
    assert.ok(!raw.includes(igTok) && !raw.includes(ytTok), 'Tokens must never leak')
    const data = JSON.parse(raw)
    assert.equal(data.ok, true)
    assert.equal(data.owner, true)
    assert.equal(igUrls.length, 10, 'Must cap IG comment fetches to 10 most recent posts')
    assert.ok(ytUrl.includes(`allThreadsRelatedToChannelId=${DEFAULT_YOUTUBE_CHANNEL_ID}`))
    assert.deepEqual(data.summary, {
      total: 4,
      unreplied: 2,
      instagram_count: 2,
      youtube_count: 2
    })
    assert.deepEqual(data.warnings, [])
    // Newest-first order
    assert.deepEqual(data.comments.map(c => c.id), ['ig-c-new', 'yt-c-1', 'ig-c-old', 'yt-c-2'])
    assert.equal(data.comments[0].replied_by_owner, false)
    assert.equal(data.comments[1].media_title, 'Reel 0')
    assert.equal(data.comments[1].media_url, 'https://www.youtube.com/shorts/ytVid001')
    assert.equal(data.comments[2].replied_by_owner, true)
    assert.equal(data.comments[3].replied_by_owner, true)
    assert.equal(data.comments[3].replies.length, 1)
  }

  // 5. Partial warning resilience (YT fails, IG still returns 200!) + zero secret leaks
  {
    const secretIgTok = 'EAA_LIVE_ADMIN_KEY_55555'
    const secretYtRefresh = '1//0gSECRET_REFRESH_TOKEN_777'
    mockPosts = [{
      id: 'post-ig-only',
      title: 'Tek Reel',
      platform: 'instagram_reels',
      live_url: 'https://www.instagram.com/reel/ONE/',
      publish_results: {
        instagram_reels: { external_id: '1800000000999999', url: 'https://www.instagram.com/reel/ONE/' }
      },
      edited: '2026-12-20T12:00:00Z'
    }]
    mockConnections = [{
      provider: 'youtube',
      mode: 'oauth',
      account_id: DEFAULT_YOUTUBE_CHANNEL_ID,
      account_name: 'Pinset Mantar',
      encrypted_tokens: encryptJson({
        access_token: '',
        refresh_token: secretYtRefresh
      }, process.env.SOCIAL_TOKEN_SECRET),
      token_expires_at: '2020-01-01T00:00:00Z'
    }]
    process.env.pinset_meta_admin_api_key = secretIgTok

    const res = await commentsHandler(sql, editor, 'GET', {}, null, null, {
      fetchFn: async (url) => {
        if (url.includes('oauth2.googleapis.com/token')) {
          return jsonRes({ error: 'invalid_grant', error_description: `Bad token ${secretYtRefresh}` }, 400)
        }
        if (url.startsWith(`${COMMENTS_GRAPH_BASE}/1800000000999999/comments`)) {
          return jsonRes({
            data: [{
              id: 'ig-partial-1',
              text: 'Başarılar!',
              username: 'selin',
              timestamp: '2026-12-20T12:10:00Z',
              like_count: 1
            }]
          })
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const raw = await res.text()
    assert.ok(!raw.includes(secretIgTok), 'Admin key must never leak')
    assert.ok(!raw.includes(secretYtRefresh), 'Refresh token must never leak')
    const data = JSON.parse(raw)
    assert.equal(data.ok, true)
    assert.equal(data.owner, false)
    assert.equal(data.comments.length, 1)
    assert.equal(data.comments[0].id, 'ig-partial-1')
    assert.equal(data.warnings.length, 1)
    assert.ok(data.warnings[0].includes('YouTube'))

    delete process.env.pinset_meta_admin_api_key
    mockConnections = []
  }

  // 6. YouTube OAuth auto-refresh on expired token
  {
    const freshYtTok = 'ya29.FRESH_REFRESHED_TOKEN_888'
    mockPosts = []
    mockConnections = [{
      provider: 'youtube',
      mode: 'oauth',
      account_id: DEFAULT_YOUTUBE_CHANNEL_ID,
      account_name: 'Pinset Mantar',
      encrypted_tokens: encryptJson({
        access_token: 'ya29.EXPIRED_OLD_TOKEN',
        refresh_token: '1//0gVALID_REFRESH_TOKEN'
      }, process.env.SOCIAL_TOKEN_SECRET),
      token_expires_at: '2020-01-01T00:00:00Z'
    }]

    let refreshed = false
    let usedAuth = ''
    const res = await commentsHandler(sql, owner, 'GET', {}, null, null, {
      fetchFn: async (url, init) => {
        if (url.includes('oauth2.googleapis.com/token')) {
          refreshed = true
          return jsonRes({ access_token: freshYtTok, expires_in: 3600 })
        }
        if (url.includes('youtube/v3/commentThreads')) {
          usedAuth = init.headers.Authorization
          return jsonRes({ items: [] })
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    assert.equal(refreshed, true)
    assert.equal(usedAuth, `Bearer ${freshYtTok}`)
    const data = await res.json()
    assert.equal(data.warnings.length, 1, 'IG missing token warning expected')
    assert.ok(data.warnings[0].includes('Instagram'))
    mockConnections = []
  }

  // 7. POST reply (Instagram & YouTube) + validation
  {
    // Bad validation
    assert.equal((await commentsHandler(sql, editor, 'POST', { action: 'reply', platform: 'tiktok', comment_id: '12345', text: 'hi' })).status, 400)
    assert.equal((await commentsHandler(sql, editor, 'POST', { action: 'reply', platform: 'instagram', comment_id: '12345', text: '   ' })).status, 400)
    assert.equal((await commentsHandler(sql, editor, 'POST', { action: 'reply', platform: 'instagram', comment_id: '12345', text: 'a'.repeat(1001) })).status, 400)

    // IG reply
    let igCall = null
    const igRes = await commentsHandler(sql, editor, 'POST', {
      action: 'reply',
      platform: 'instagram',
      comment_id: '179111222333',
      text: 'Çok teşekkürler!'
    }, null, null, {
      igAccessToken: 'EAA_REPLY_TOK',
      fetchFn: async (url, init) => {
        igCall = { url, method: init.method, body: init.body, auth: init.headers.Authorization }
        return jsonRes({ id: '179999888777' })
      }
    })
    assert.equal(igRes.status, 200)
    const igData = await igRes.json()
    assert.equal(igData.ok, true)
    assert.equal(igData.reply_id, '179999888777')
    assert.equal(igCall.url, `${COMMENTS_GRAPH_BASE}/179111222333/replies`)
    assert.equal(igCall.method, 'POST')
    assert.equal(new URLSearchParams(igCall.body).get('message'), 'Çok teşekkürler!')

    // YT reply
    let ytCall = null
    const ytRes = await commentsHandler(sql, editor, 'POST', {
      action: 'reply',
      platform: 'youtube',
      comment_id: 'UgzThreadParentId123',
      text: 'Bekleriz!'
    }, null, null, {
      ytAccessToken: 'ya29.YT_REPLY_TOK',
      fetchFn: async (url, init) => {
        ytCall = { url, method: init.method, body: JSON.parse(init.body) }
        return jsonRes({ id: 'UgzReplyId999', snippet: { publishedAt: '2026-12-20T13:00:00Z' } })
      }
    })
    assert.equal(ytRes.status, 200)
    const ytData = await ytRes.json()
    assert.equal(ytData.ok, true)
    assert.equal(ytData.reply_id, 'UgzReplyId999')
    assert.equal(ytCall.url, 'https://www.googleapis.com/youtube/v3/comments?part=snippet')
    assert.deepEqual(ytCall.body, {
      snippet: {
        parentId: 'UgzThreadParentId123',
        textOriginal: 'Bekleriz!'
      }
    })
  }

  // 8. POST hide_ig (owner-only, exact Graph v23.0 query)
  {
    assert.equal((await commentsHandler(sql, owner, 'POST', {
      action: 'hide_ig',
      comment_id: '179111222333',
      hide: 'true'
    }, null, null, { igAccessToken: 'EAA_HIDE_TOK' })).status, 400)

    let hideUrl = ''
    const hideRes = await commentsHandler(sql, owner, 'POST', {
      action: 'hide_ig',
      comment_id: '179111222333',
      hide: true
    }, null, null, {
      igAccessToken: 'EAA_HIDE_TOK',
      fetchFn: async (url, init) => {
        assert.equal(init.method, 'POST')
        hideUrl = url
        return jsonRes({ success: true })
      }
    })
    assert.equal(hideRes.status, 200)
    assert.deepEqual(await hideRes.json(), {
      ok: true,
      platform: 'instagram',
      comment_id: '179111222333',
      hidden: true
    })
    assert.equal(hideUrl, `${COMMENTS_GRAPH_BASE}/179111222333?hide=true`)
  }

  // 9. Skip instagram_story, non-published statuses, and Meta unavailable object errors (code 100 / subcode 33 / does not exist)
  {
    mockPosts = [
      {
        id: 'story-post',
        title: 'Story Tanıtım',
        platform: 'instagram_story',
        publish_results: {
          instagram_story: { external_id: '1899999999990001', status: 'published' }
        },
        edited: '2026-12-20T13:00:00Z'
      },
      {
        id: 'prep-post',
        title: 'Preparing Reel',
        platform: 'instagram_reels',
        publish_results: {
          instagram_reels: { external_id: '1899999999990002', status: 'preparing' }
        },
        edited: '2026-12-20T12:55:00Z'
      },
      {
        id: 'deleted-status-post',
        title: 'Deleted Status Reel',
        platform: 'instagram_reels',
        publish_results: {
          instagram_reels: { external_id: '1899999999990003', status: 'deleted' }
        },
        edited: '2026-12-20T12:50:00Z'
      },
      {
        id: 'missing-on-meta-post',
        title: 'Deleted On Meta',
        platform: 'instagram_reels',
        publish_results: {
          instagram_reels: { external_id: '1899999999990004', status: 'published' }
        },
        edited: '2026-12-20T12:45:00Z'
      },
      {
        id: 'subcode-33-post',
        title: 'Subcode 33',
        platform: 'instagram_reels',
        publish_results: {
          instagram_reels: { external_id: '1899999999990005', status: 'published' }
        },
        edited: '2026-12-20T12:40:00Z'
      },
      {
        id: 'valid-reel',
        title: 'Live Reel',
        platform: 'instagram_reels',
        publish_results: {
          instagram_reels: { external_id: '1899999999990006', status: 'published' }
        },
        edited: '2026-12-20T12:35:00Z'
      }
    ]
    const queriedIds = []
    const res = await commentsHandler(sql, owner, 'GET', {}, null, null, {
      igAccessToken: 'EAA_SKIP_TOK',
      ytAccessToken: 'ya29.SKIP_YT_TOK',
      fetchFn: async (url) => {
        if (url.includes('youtube/v3/commentThreads')) return jsonRes({ items: [] })
        const m = url.match(/\/(\d+)\/comments/)
        if (m) queriedIds.push(m[1])
        if (url.includes('/1899999999990004/comments')) {
          return jsonRes({
            error: {
              message: "Unsupported get request. Object with ID '1899999999990004' does not exist",
              type: 'GraphMethodException',
              code: 100
            }
          }, 400)
        }
        if (url.includes('/1899999999990005/comments')) {
          return jsonRes({
            error: {
              message: 'Object cannot be loaded',
              code: 190,
              error_subcode: 33
            }
          }, 400)
        }
        if (url.includes('/1899999999990006/comments')) {
          return jsonRes({
            data: [{
              id: 'ig-live-c1',
              text: 'Güzel içerik',
              username: 'zeynep',
              timestamp: '2026-12-20T12:36:00Z',
              like_count: 1
            }]
          })
        }
        throw new Error(`Unexpected URL queried: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.ok(!queriedIds.includes('1899999999990001'), 'instagram_story must never be queried for /comments')
    assert.ok(!queriedIds.includes('1899999999990002'), 'preparing IG target must be skipped')
    assert.ok(!queriedIds.includes('1899999999990003'), 'deleted IG target must be skipped')
    assert.deepEqual(queriedIds.sort(), ['1899999999990004', '1899999999990005', '1899999999990006'])
    assert.equal(data.warnings.length, 0, 'Unavailable IG objects must not push warnings')
    assert.equal(data.skipped_unavailable, 2)
    assert.equal(data.comments.length, 1)
    assert.equal(data.comments[0].id, 'ig-live-c1')
  }

  // 10. Per-platform counts, hidden IG comments excluded from unreplied, and media grouping metadata
  {
    mockPosts = [{
      id: 'post-group-1',
      title: 'Beşiktaş Mantar Savaşları — Bölüm 1',
      platform: 'instagram_reels',
      live_url: 'https://www.instagram.com/reel/EP01/',
      publish_results: {
        instagram_reels: { external_id: '1800000000777001', url: 'https://www.instagram.com/reel/EP01/', status: 'published' },
        youtube_shorts: { external_id: 'ytEp01', url: 'https://www.youtube.com/shorts/ytEp01', status: 'published' }
      },
      edited: '2026-12-20T14:00:00Z'
    }]
    const res = await commentsHandler(sql, owner, 'GET', {}, null, null, {
      igAccessToken: 'EAA_GROUP_TOK',
      ytAccessToken: 'ya29.YT_GROUP_TOK',
      fetchFn: async (url) => {
        if (url.includes('/1800000000777001/comments')) {
          return jsonRes({
            data: [
              { id: 'ig-open', text: 'Ne zaman açılıyor?', username: 'ali_bjk', timestamp: '2026-12-20T14:10:00Z', like_count: 3, hidden: false },
              { id: 'ig-hidden', text: 'Spam mesaj', username: 'bot99', timestamp: '2026-12-20T14:05:00Z', like_count: 0, hidden: true },
              {
                id: 'ig-replied',
                text: 'Çok iyi',
                username: 'ece',
                timestamp: '2026-12-20T14:01:00Z',
                like_count: 2,
                hidden: false,
                replies: { data: [{ id: 'ig-r-ok', text: 'Teşekkürler!', username: 'pinset.mantar', timestamp: '2026-12-20T14:02:00Z' }] }
              }
            ]
          })
        }
        if (url.includes('youtube/v3/commentThreads')) {
          return jsonRes({
            items: [
              {
                id: 'yt-t-a',
                snippet: {
                  videoId: 'ytEp01',
                  topLevelComment: {
                    id: 'yt-open',
                    snippet: { videoId: 'ytEp01', authorDisplayName: 'Mert', textOriginal: 'Oyun harika', publishedAt: '2026-12-20T14:08:00Z', likeCount: 4 }
                  }
                },
                replies: { comments: [] }
              },
              {
                id: 'yt-t-b',
                snippet: {
                  videoId: 'ytEp01',
                  topLevelComment: {
                    id: 'yt-replied',
                    snippet: { videoId: 'ytEp01', authorDisplayName: 'Defne', textOriginal: 'Devamı gelsin', publishedAt: '2026-12-20T14:03:00Z', likeCount: 1 }
                  }
                },
                replies: {
                  comments: [{
                    id: 'yt-r-ok',
                    snippet: { authorDisplayName: 'Pinset Mantar', authorChannelId: { value: DEFAULT_YOUTUBE_CHANNEL_ID }, textOriginal: 'Geliyor!', publishedAt: '2026-12-20T14:04:00Z' }
                  }]
                }
              }
            ]
          })
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.deepEqual(data.summary, {
      total: 5,
      unreplied: 2,
      instagram_count: 3,
      youtube_count: 2
    })
    for (const c of data.comments) {
      assert.ok(c.platform === 'instagram' || c.platform === 'youtube')
      assert.ok(c.media_id && c.media_title && c.media_url, `Comment ${c.id} must have media grouping fields`)
    }
  }

  // 11. CommentsInboxTab.jsx UI redesign contract check (zero OS emojis, MUI v9 slotProps, platform tabs, grouping, mobile drawer)
  {
    const uiSrc = fs.readFileSync(new URL('../web/admin/social-studio/src/components/CommentsInboxTab.jsx', import.meta.url), 'utf8')
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(uiSrc), 'CommentsInboxTab.jsx must contain zero OS emojis')
    assert.ok(!/\b(PaperProps|componentsProps)\b/.test(uiSrc), 'CommentsInboxTab.jsx must use MUI v9 slotProps instead of deprecated props')
    assert.ok(uiSrc.includes('groupCommentsByContent'), 'Comments must be grouped by platform + content item')
    assert.ok(uiSrc.includes("value: 'instagram'") && uiSrc.includes("value: 'youtube'") && uiSrc.includes("value: 'all'"), 'Must expose Instagram | YouTube | Tümü platform tabs')
    assert.ok(uiSrc.includes('Yanıt Bekliyor') && uiSrc.includes('Yanıtlandı') && uiSrc.includes('Gizli'), 'Must display clear status pills')
    assert.ok(uiSrc.includes("position: 'sticky'"), 'Filter/platform tab bar must be sticky')
    assert.ok(uiSrc.includes("anchor={isMobile ? 'bottom' : 'right'}"), 'Reply drawer must adapt to bottom sheet on mobile')
    assert.ok(uiSrc.includes('replyComment(') && uiSrc.includes('hideIgComment('), 'Must preserve existing pinset-comments API contract')
  }

  console.log('COMMENTS_TESTS_OK')
} finally {
  if (prevOwnerEmail === undefined) delete process.env.PINSET_OWNER_EMAIL
  else process.env.PINSET_OWNER_EMAIL = prevOwnerEmail
  if (prevSecret === undefined) delete process.env.SOCIAL_TOKEN_SECRET
  else process.env.SOCIAL_TOKEN_SECRET = prevSecret
  if (prevYtClientId === undefined) delete process.env.YOUTUBE_CLIENT_ID
  else process.env.YOUTUBE_CLIENT_ID = prevYtClientId
  if (prevYtClientSecret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET
  else process.env.YOUTUBE_CLIENT_SECRET = prevYtClientSecret
  if (prevMetaAdminLower === undefined) delete process.env.pinset_meta_admin_api_key
  else process.env.pinset_meta_admin_api_key = prevMetaAdminLower
  if (prevMetaAdminUpper === undefined) delete process.env.PINSET_META_ADMIN_API_KEY
  else process.env.PINSET_META_ADMIN_API_KEY = prevMetaAdminUpper
}
