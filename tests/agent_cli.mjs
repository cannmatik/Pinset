import assert from 'node:assert/strict'
import {
  CLI_VERSION,
  parseArgs,
  redactSecrets,
  parseDotEnv,
  encryptJson,
  decryptJson,
  buildNeonSqlEndpoint,
  createNeonHttpClient,
  parseIsoDurationSeconds,
  extractIgShortcode,
  toTrtDate,
  validateBanShield,
  EXTERNAL_SERVICES,
  computeFinanceQuotaLevel,
  signR2ListRequest,
  parseR2ListXml,
  runCli
} from '../scripts/pinset-agent-cli.mjs'

const jsonRes = (body, status = 200, extraHeaders = {}) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders }
  })

const FIXED_NOW_MS = Date.parse('2026-12-23T09:00:00Z') // 12:00 TRT on 2026-12-23
const TEST_SECRET = 'test-social-token-secret-2026'
const POST_UUID = '11111111-2222-4333-8444-555555555555'

let passed = 0
function ok(label) {
  passed++
  console.log(`  [PASS] ${label}`)
}

console.log('Running Pinset Agent CLI test suite...')

// ---------------------------------------------------------------------------
// 1. Unit tests: parseArgs, redactSecrets, parseDotEnv, crypto, Neon HTTP, helpers
// ---------------------------------------------------------------------------
{
  const p1 = parseArgs(['posts', 'create', '--slug', 'demo-1', '--has-real-human', '--ai-disclosure=false', '--json'])
  assert.equal(p1.group, 'posts')
  assert.equal(p1.action, 'create')
  assert.equal(p1.flags.slug, 'demo-1')
  assert.equal(p1.flags['has-real-human'], true)
  assert.equal(p1.flags['ai-disclosure'], false)
  assert.equal(p1.flags.json, true)

  const p2 = parseArgs(['youtube', 'playlists', 'reorder', '--playlist-id=PL123456', '--video-ids', 'vid1111,vid2222', '--confirm'])
  assert.equal(p2.group, 'youtube')
  assert.equal(p2.action, 'playlists')
  assert.equal(p2.subaction, 'reorder')
  assert.equal(p2.flags['playlist-id'], 'PL123456')
  assert.equal(p2.flags['video-ids'], 'vid1111,vid2222')
  assert.equal(p2.flags.confirm, true)

  const p3 = parseArgs(['-h'])
  assert.equal(p3.flags.help, true)
  ok('parseArgs handles groups, subactions, =values, booleans, short flags')
}

{
  const secretDb = 'postgresql://user:superSecretPass@ep-test.eu-central-1.aws.neon.tech/neondb?sslmode=require'
  const secretFb = 'EAAGm0PX4ZCpsBA1234567890abcdef'
  const secretIg = 'IGQWRP1234567890abcdef'
  const secretGoogle = 'ya29.a0AfB_byC1234567890abcdef'
  const secretCustom = 'MY_SUPER_CUSTOM_SECRET_999'
  const raw = `db=${secretDb} fb=${secretFb} ig=${secretIg} g=${secretGoogle} Bearer myJwtToken123456 custom=${secretCustom}`
  const scrubbed = redactSecrets(raw, [secretCustom])
  assert.equal(scrubbed.includes('superSecretPass'), false)
  assert.equal(scrubbed.includes(secretFb), false)
  assert.equal(scrubbed.includes(secretIg), false)
  assert.equal(scrubbed.includes(secretGoogle), false)
  assert.equal(scrubbed.includes('myJwtToken123456'), false)
  assert.equal(scrubbed.includes(secretCustom), false)
  ok('redactSecrets masks DB URLs, Meta/IG/Google tokens, Bearers, and custom secrets')
}

{
  const parsedEnv = parseDotEnv('\uFEFF# comment\nFOO=bar\nexport QUOTED="hello world"\nSINGLE=\'abc\'\n')
  assert.equal(parsedEnv.FOO, 'bar')
  assert.equal(parsedEnv.QUOTED, 'hello world')
  assert.equal(parsedEnv.SINGLE, 'abc')

  const payload = { access_token: 'tok-abc-123', refresh_token: 'ref-xyz-456' }
  const cipher = encryptJson(payload, TEST_SECRET)
  assert.ok(cipher.startsWith('v1.'))
  assert.deepEqual(decryptJson(cipher, TEST_SECRET), payload)
  assert.throws(() => decryptJson(cipher, 'wrong-secret-key-999'))

  assert.equal(
    buildNeonSqlEndpoint('postgresql://u:p@ep-cool-123-pooler.c-2.eu-central-1.aws.neon.tech/neondb'),
    'https://api.c-2.eu-central-1.aws.neon.tech/sql'
  )
  assert.equal(parseIsoDurationSeconds('PT42S'), 42)
  assert.equal(parseIsoDurationSeconds('PT1M15S'), 75)
  assert.equal(parseIsoDurationSeconds('PT1H2M3S'), 3723)
  assert.equal(extractIgShortcode('https://www.instagram.com/reel/DhLEk2mACxA/'), 'DhLEk2mACxA')
  assert.equal(toTrtDate('2026-12-23T21:30:00Z'), '2026-12-24') // 00:30 TRT next day!
  ok('parseDotEnv, AES-256-GCM crypto, Neon endpoint, duration & TRT helpers')
}

{
  // Neon HTTP SQL client wire compatibility (array + jsonb + bool coercion & array param serialization)
  let capturedReq = null
  const sql = createNeonHttpClient(
    'postgresql://u:p@ep-demo.eu-central-1.aws.neon.tech/neondb',
    async (url, init) => {
      capturedReq = { url, headers: init.headers, body: JSON.parse(init.body) }
      return jsonRes({
        fields: [
          { name: 'id', dataTypeID: 25 },
          { name: 'ok', dataTypeID: 16 },
          { name: 'platforms', dataTypeID: 1009 },
          { name: 'meta', dataTypeID: 3802 }
        ],
        rows: [['row-1', 't', '{instagram_reels,youtube_shorts}', '{"views":42}']]
      })
    },
    []
  )
  const rows = await sql('SELECT * FROM test WHERE tags = $1', [['a', 'b']])
  assert.equal(capturedReq.url, 'https://api.eu-central-1.aws.neon.tech/sql')
  assert.equal(capturedReq.body.params[0], '{"a","b"}')
  assert.equal(rows[0].id, 'row-1')
  assert.equal(rows[0].ok, true)
  assert.deepEqual(rows[0].platforms, ['instagram_reels', 'youtube_shorts'])
  assert.deepEqual(rows[0].meta, { views: 42 })
  ok('createNeonHttpClient serializes PG arrays & parses Neon rows zero-dep')
}

// ---------------------------------------------------------------------------
// 2. Temmuz 2026 AI Ban Shield validation unit tests
// ---------------------------------------------------------------------------
{
  const existingPosts = [
    {
      id: 'p1',
      slug: 'md-s01-b2-yari-fiyatina-sabotaj',
      status: 'planlandi',
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      scheduled_date: '2026-12-23',
      platform_overrides: { scheduled_at: '2026-12-23T16:30:00Z', has_real_human: false },
      publish_results: {}
    }
  ]

  // A) Non-human second post on same TRT day -> BLOCKED (ANTIBAN_MAX_1_PER_DAY)
  const vDay = validateBanShield({
    candidate: {
      slug: 'md-s01-extra',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      scheduled_at: '2026-12-23T18:00:00Z',
      has_real_human: false,
      ai_disclosure: false
    },
    existingPosts,
    nowMs: FIXED_NOW_MS
  })
  assert.equal(vDay.ok, false)
  assert.ok(vDay.violations.some(v => v.code === 'ANTIBAN_MAX_1_PER_DAY' && v.platform === 'instagram'))
  assert.ok(vDay.violations.some(v => v.code === 'ANTIBAN_MAX_1_PER_DAY' && v.platform === 'youtube'))
  assert.ok(vDay.warnings.some(w => w.code === 'YT_AI_DISCLOSURE_RECOMMENDED'))

  // B) Real-human post on same TRT day -> ALLOWED (exempt from automated MAX 1/day cap)
  const vHuman = validateBanShield({
    candidate: {
      slug: 'founder-vlog-1',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      scheduled_at: '2026-12-23T15:00:00Z',
      has_real_human: true,
      ai_disclosure: false
    },
    existingPosts,
    nowMs: FIXED_NOW_MS
  })
  assert.equal(vHuman.ok, true)
  assert.equal(vHuman.violations.length, 0)
  assert.equal(vHuman.warnings.length, 0)

  // C) YouTube pre-schedule > 18h ahead -> BLOCKED (YT_PRESCHEDULE_WINDOW_EXCEEDED)
  const vWindow = validateBanShield({
    candidate: {
      slug: 'md-s01-future',
      target_platforms: ['youtube_shorts'],
      scheduled_at: '2026-12-25T16:30:00Z', // 55.5h ahead > 18h
      has_real_human: false,
      ai_disclosure: true
    },
    existingPosts,
    nowMs: FIXED_NOW_MS
  })
  assert.equal(vWindow.ok, false)
  assert.ok(vWindow.violations.some(v => v.code === 'YT_PRESCHEDULE_WINDOW_EXCEEDED'))

  // D) Clean animated post on open day within <= 18h window + ai_disclosure -> PASS
  const vClean = validateBanShield({
    candidate: {
      slug: 'md-s01-b3-sef-masasi',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      scheduled_at: '2026-12-24T01:00:00Z', // 16h ahead, 2026-12-24 TRT (open day!)
      has_real_human: false,
      ai_disclosure: true
    },
    existingPosts,
    nowMs: FIXED_NOW_MS
  })
  assert.equal(vClean.ok, true)
  assert.equal(vClean.yt_preschedule_hours, 16)
  assert.equal(vClean.warnings.length, 0)
  ok('validateBanShield enforces MAX 1/day TRT, <= 18h YT window, real-human exemption & ai_disclosure')
}

// ---------------------------------------------------------------------------
// 3. Help output (--help)
// ---------------------------------------------------------------------------
{
  const h = await runCli(['--help'])
  assert.equal(h.exitCode, 0)
  assert.ok(h.output.includes(`v${CLI_VERSION}`))
  assert.ok(h.output.includes('--confirm'))
  assert.ok(h.output.includes('PAUSED'))
  const hJson = await runCli(['--help', '--json'])
  assert.equal(hJson.exitCode, 0)
  assert.equal(JSON.parse(hJson.output).ok, true)
  ok('--help and --help --json succeed with exitCode 0')
}

// ---------------------------------------------------------------------------
// 4. Posts commands (list, recent, create, retry, sync-metrics) — Admin API + Direct
// ---------------------------------------------------------------------------
{
  const mockPosts = [
    {
      id: POST_UUID,
      slug: 'md-s01-b1-tesis-acildi',
      title: 'Bölüm 1 — Tesis Açıldı',
      status: 'yayimlandi',
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      scheduled_date: '2026-12-20',
      media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4?v=2',
      live_url: 'https://www.instagram.com/reel/DhLEk2mACxA/',
      platform_overrides: { scheduled_at: '2026-12-20T16:30:00Z', has_real_human: false, ai_disclosure: true },
      publish_results: {
        instagram_reels: {
          ok: true,
          status: 'published',
          external_id: '18103539923654289',
          url: 'https://www.instagram.com/reel/DhLEk2mACxA/',
          published_at: '2026-12-20T14:03:07Z',
          metrics: { views: 1200, likes: 55, comments: 4, shares: 3 }
        },
        youtube_shorts: {
          ok: false,
          status: 'deferred_quota',
          retry_after: '2026-12-24T07:00:00Z',
          error: 'quotaExceeded'
        }
      }
    },
    {
      id: '22222222-2222-4333-8444-555555555555',
      slug: 'ns05-viral-efsane',
      title: '3 Mantar Efsanesi',
      status: 'yayimlandi',
      platform: 'youtube_shorts',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      scheduled_date: '2026-12-19',
      media_url: 'https://cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4',
      platform_overrides: { has_real_human: false },
      publish_results: {
        youtube_shorts: {
          ok: true,
          status: 'published',
          external_id: 'mXDdhKQZ-kw',
          url: 'https://youtube.com/shorts/mXDdhKQZ-kw',
          published_at: '2026-12-19T15:00:00Z',
          metrics: { views: 974, likes: 5, comments: 1, shares: 0 }
        }
      }
    }
  ]

  let lastApiCall = null
  const apiFetch = async (url, init = {}) => {
    lastApiCall = { url, method: init.method || 'GET', headers: init.headers, body: init.body ? JSON.parse(init.body) : null }
    if (url.endsWith('/pinset-social') && (init.method || 'GET') === 'GET') {
      return jsonRes({ owner: true, posts: mockPosts })
    }
    if (url.endsWith('/pinset-social') && init.method === 'POST') {
      const b = JSON.parse(init.body)
      if (b.action === 'save_post') return jsonRes({ id: 'new-post-id', ...b }, 201)
      if (b.action === 'publish_multi') return jsonRes({ ok: true, results: { youtube_shorts: { ok: true, status: 'published', url: 'https://youtube.com/shorts/new123' } } })
      if (b.action === 'sync_metrics') return jsonRes({ updated_count: 2, finalized_targets: [], warnings: [] })
    }
    throw new Error(`Unexpected API URL: ${url}`)
  }

  const apiDeps = {
    env: { PINSET_ADMIN_BEARER: 'firebase-bearer-secret-token-xyz' },
    fetchImpl: apiFetch,
    nowMs: FIXED_NOW_MS
  }

  // posts list
  const listRes = await runCli(['posts', 'list', '--status', 'yayimlandi', '--platform', 'ig', '--json'], apiDeps)
  assert.equal(listRes.exitCode, 0)
  const listJson = JSON.parse(listRes.output)
  assert.equal(listJson.mode, 'api')
  assert.equal(listJson.count, 2)
  assert.equal(listRes.output.includes('firebase-bearer-secret-token-xyz'), false)

  // posts recent
  const recRes = await runCli(['posts', 'recent', '--limit', '5', '--json'], apiDeps)
  assert.equal(recRes.exitCode, 0)
  const recJson = JSON.parse(recRes.output)
  assert.equal(recJson.count, 2)
  assert.equal(recJson.items[0].platform, 'instagram_reels')
  assert.equal(recJson.totals.ig_views, 1200)
  assert.equal(recJson.totals.yt_views, 974)

  // posts create WITHOUT --confirm or --dry-run -> BLOCKED (exitCode 2, zero HTTP POST!)
  lastApiCall = null
  const noConf = await runCli([
    'posts', 'create',
    '--slug', 'test-real-1',
    '--title', 'Beşiktaş Yer Arayışı',
    '--caption', 'Bugün 3 dükkan gezdik.',
    '--platforms', 'instagram_reels,youtube_shorts',
    '--has-real-human',
    '--json'
  ], apiDeps)
  assert.equal(noConf.exitCode, 2)
  assert.equal(JSON.parse(noConf.output).code, 'CONFIRM_REQUIRED')
  assert.equal(lastApiCall, null)

  // posts create --dry-run (valid) -> ZERO POST calls!
  const dryCreate = await runCli([
    'posts', 'create',
    '--slug', 'test-real-1',
    '--title', 'Beşiktaş Yer Arayışı',
    '--caption', 'Bugün 3 dükkan gezdik.',
    '--platforms', 'instagram_reels,youtube_shorts',
    '--media-url', 'https://cdn.pinsetmantar.com/social/test-real-1.mp4',
    '--scheduled-at', '2026-12-23T16:30:00Z',
    '--has-real-human',
    '--dry-run',
    '--json'
  ], apiDeps)
  assert.equal(dryCreate.exitCode, 0)
  const dryObj = JSON.parse(dryCreate.output)
  assert.equal(dryObj.dry_run, true)
  assert.equal(dryObj.ban_shield.ok, true)
  assert.equal(dryObj.planned_payload.platform_overrides.has_real_human, true)
  assert.equal(lastApiCall.method, 'GET') // only fetched existing posts for Ban Shield check!

  // posts create --confirm (violates YT > 18h window) -> REFUSED (exitCode 3, zero POST!)
  const badWindow = await runCli([
    'posts', 'create',
    '--slug', 'too-far-ahead',
    '--title', 'Çok İleri Plan',
    '--caption', 'Test',
    '--platforms', 'youtube_shorts',
    '--scheduled-at', '2026-12-26T16:30:00Z',
    '--ai-disclosure',
    '--confirm',
    '--json'
  ], apiDeps)
  assert.equal(badWindow.exitCode, 3)
  assert.equal(JSON.parse(badWindow.output).ban_shield.violations[0].code, 'YT_PRESCHEDULE_WINDOW_EXCEEDED')
  assert.equal(lastApiCall.method, 'GET')

  // posts create --confirm (valid) -> calls Admin API POST with Origin header!
  const confCreate = await runCli([
    'posts', 'create',
    '--slug', 'test-real-2',
    '--title', 'Gerçek Kurucu Videosu',
    '--caption', 'Eğitim notlarımız.',
    '--platforms', 'instagram_reels,youtube_shorts',
    '--scheduled-at', '2026-12-23T15:00:00Z',
    '--has-real-human',
    '--ai-disclosure',
    '--confirm',
    '--json'
  ], apiDeps)
  assert.equal(confCreate.exitCode, 0)
  assert.equal(lastApiCall.method, 'POST')
  assert.equal(lastApiCall.headers.Origin, 'https://pinsetmantar.com')
  assert.equal(lastApiCall.body.action, 'save_post')
  assert.equal(lastApiCall.body.platform_overrides.has_real_human, true)
  assert.equal(lastApiCall.body.platform_overrides.ai_disclosure, true)

  // posts retry respects deferred_quota lock unless --force
  const quotaBlocked = await runCli(['posts', 'retry', '--id', POST_UUID, '--platform', 'youtube_shorts', '--confirm', '--json'], apiDeps)
  assert.equal(quotaBlocked.exitCode, 3)
  assert.equal(JSON.parse(quotaBlocked.output).code, 'DEFERRED_QUOTA_ACTIVE')

  const retryForced = await runCli(['posts', 'retry', '--id', POST_UUID, '--platform', 'youtube_shorts', '--force', '--confirm', '--json'], apiDeps)
  assert.equal(retryForced.exitCode, 0)
  assert.equal(lastApiCall.body.action, 'publish_multi')
  assert.equal(lastApiCall.body.force_republish, true)

  // posts sync-metrics requires --confirm
  const syncNoConf = await runCli(['posts', 'sync-metrics', '--json'], apiDeps)
  assert.equal(syncNoConf.exitCode, 2)
  const syncOk = await runCli(['posts', 'sync-metrics', '--confirm', '--json'], apiDeps)
  assert.equal(syncOk.exitCode, 0)
  assert.equal(JSON.parse(syncOk.output).updated_count, 2)
  ok('posts list, recent, create (Ban Shield + confirm + dry-run), retry (deferred_quota) & sync-metrics')
}

// ---------------------------------------------------------------------------
// 5. Videos catalog commands (list, inspect, --check-urls)
// ---------------------------------------------------------------------------
{
  const headCalls = []
  const vidDeps = {
    env: {},
    fetchImpl: async (url, init) => {
      headCalls.push({ url, method: init.method })
      return new Response(null, { status: 200, headers: { 'content-length': '84421170', 'content-type': 'video/mp4', etag: '"abc"' } })
    }
  }
  const vl = await runCli(['videos', 'list', '--series', 'besiktas-mantar-savaslari', '--json'], vidDeps)
  assert.equal(vl.exitCode, 0)
  const vlObj = JSON.parse(vl.output)
  assert.equal(vlObj.count, 7)
  assert.equal(vlObj.v2_remastered_count, 7)
  assert.ok(vlObj.items[0].effective_r2_url.endsWith('?v=2'))

  const vi = await runCli(['videos', 'inspect', 'S01E01', '--check-urls', '--json'], vidDeps)
  assert.equal(vi.exitCode, 0)
  const viObj = JSON.parse(vi.output)
  assert.equal(viObj.video.id, 'md-s01-b1-tesis-acildi')
  assert.equal(viObj.video.url_check.ok, true)
  assert.equal(viObj.video.url_check.status, 200)
  assert.equal(headCalls[0].method, 'HEAD')
  assert.ok(headCalls[0].url.endsWith('md-s01-b1-tesis-acildi.mp4?v=2'))
  ok('videos list, videos inspect (by slug or episode code) & --check-urls HEAD check')
}

// ---------------------------------------------------------------------------
// 6. Comments commands (list, reply, hide) — Direct mode with encrypted Neon OAuth + safety locks
// ---------------------------------------------------------------------------
{
  const ytEnc = encryptJson({ access_token: 'ya29.yt_secret_tok', refresh_token: '1//yt_refresh_secret' }, TEST_SECRET)
  const igEnc = encryptJson({ access_token: 'IG_SECRET_TOKEN_ABC123456' }, TEST_SECRET)
  const calls = []

  const mockSql = async (query) => {
    if (query.includes('FROM pinset_social_connections')) {
      return [
        { provider: 'instagram', account_id: '17841447513795642', account_name: '@pinset.mantar', encrypted_tokens: igEnc },
        { provider: 'youtube', account_id: 'UC4FJ3IXzpO-1_ZOP7TckNVg', account_name: 'Pinset Mantar', encrypted_tokens: ytEnc }
      ]
    }
    if (query.includes('FROM pinset_social_posts')) {
      return [{
        title: 'Bölüm 1',
        live_url: 'https://www.instagram.com/reel/DhLEk2mACxA/',
        publish_results: {
          instagram_reels: { ok: true, status: 'published', external_id: '18103539923654289', url: 'https://www.instagram.com/reel/DhLEk2mACxA/' }
        }
      }]
    }
    return []
  }

  const mockFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body })
    if (url.includes('/18103539923654289/comments')) {
      return jsonRes({
        data: [
          { id: 'ig_c_1', username: 'ali', text: 'Harika oyun!', timestamp: '2026-12-23T08:00:00Z', like_count: 2, hidden: false, replies: { data: [] } },
          { id: 'ig_c_2', username: 'veli', text: 'Tebrikler', timestamp: '2026-12-23T07:00:00Z', like_count: 1, hidden: false, replies: { data: [{ id: 'r1', username: 'pinset.mantar', text: 'Teşekkürler!', timestamp: '2026-12-23T07:10:00Z' }] } }
        ]
      })
    }
    if (url.includes('/commentThreads')) {
      return jsonRes({
        items: [{
          id: 'yt_th_1',
          snippet: {
            videoId: 'mXDdhKQZ-kw',
            topLevelComment: {
              id: 'yt_c_1',
              snippet: { authorDisplayName: 'Ayşe', textOriginal: 'Ne zaman açılıyor?', publishedAt: '2026-12-23T08:30:00Z', likeCount: 3 }
            }
          }
        }]
      })
    }
    if (url.includes('/ig_c_1/replies') && init.method === 'POST') {
      return jsonRes({ id: 'ig_reply_99' })
    }
    if (url.includes('/ig_c_1?hide=true') && init.method === 'POST') {
      return jsonRes({ success: true })
    }
    if (url.includes('/youtube/v3/comments?part=snippet') && init.method === 'POST') {
      return jsonRes({ id: 'yt_reply_88' })
    }
    throw new Error(`Unexpected comments fetch: ${url}`)
  }

  const directDeps = {
    env: { SOCIAL_TOKEN_SECRET: TEST_SECRET },
    sql: mockSql,
    fetchImpl: mockFetch,
    nowMs: FIXED_NOW_MS
  }

  const cList = await runCli(['comments', 'list', '--unanswered', '--limit', '10', '--json'], directDeps)
  assert.equal(cList.exitCode, 0)
  const cObj = JSON.parse(cList.output)
  assert.equal(cObj.mode, 'direct')
  assert.equal(cObj.count, 2) // ig_c_1 and yt_c_1 (ig_c_2 already replied by pinset.mantar!)
  assert.equal(cList.output.includes('IG_SECRET_TOKEN_ABC123456'), false)
  assert.equal(cList.output.includes('ya29.yt_secret_tok'), false)

  // Reply & Hide MUST refuse without --confirm (zero POST!)
  const beforeCalls = calls.length
  assert.equal((await runCli(['comments', 'reply', '--platform', 'instagram', '--id', 'ig_c_1', '--text', 'Teşekkürler!', '--json'], directDeps)).exitCode, 2)
  assert.equal((await runCli(['comments', 'hide', '--platform', 'instagram', '--id', 'ig_c_1', '--json'], directDeps)).exitCode, 2)
  assert.equal(calls.length, beforeCalls)

  // Reply & Hide with --confirm
  const repIg = await runCli(['comments', 'reply', '--platform', 'instagram', '--id', 'ig_c_1', '--text', 'Teşekkürler!', '--confirm', '--json'], directDeps)
  assert.equal(repIg.exitCode, 0)
  assert.equal(JSON.parse(repIg.output).reply_id, 'ig_reply_99')

  const repYt = await runCli(['comments', 'reply', '--platform', 'youtube', '--id', 'yt_c_1', '--text', 'Çok yakında!', '--confirm', '--json'], directDeps)
  assert.equal(repYt.exitCode, 0)
  assert.equal(JSON.parse(repYt.output).reply_id, 'yt_reply_88')

  const hideIg = await runCli(['comments', 'hide', '--platform', 'instagram', '--id', 'ig_c_1', '--confirm', '--json'], directDeps)
  assert.equal(hideIg.exitCode, 0)
  assert.equal(JSON.parse(hideIg.output).hidden, true)
  ok('comments list (--unanswered), reply & hide (--confirm guard + Direct decrypted OAuth)')
}

// ---------------------------------------------------------------------------
// 7. Ads commands (status Meta v23.0 + Google Ads v26, draft-meta PAUSED invariant, toggle-meta)
// ---------------------------------------------------------------------------
{
  const metaSecret = 'EAAG_META_ADS_SUPER_SECRET_123456'
  const adCalls = []

  const adsFetch = async (url, init = {}) => {
    adCalls.push({ url, method: init.method || 'GET', body: init.body })
    if (url.includes('/me/permissions')) {
      return jsonRes({ data: [{ permission: 'ads_read', status: 'granted' }, { permission: 'ads_management', status: 'granted' }] })
    }
    if (url.includes('/act_1505473848188480?fields=')) {
      return jsonRes({ id: 'act_1505473848188480', name: 'Pinset', account_status: 1, currency: 'USD', amount_spent: '375', balance: '34' })
    }
    if (url.includes('/campaigns?')) {
      return jsonRes({ data: [{ id: '120252559679610189', name: 'PINSET_Trafik', objective: 'OUTCOME_TRAFFIC', status: 'PAUSED', effective_status: 'PAUSED', daily_budget: '500' }] })
    }
    if (url.includes('/adsets?')) return jsonRes({ data: [] })
    if (url.includes('/ads?')) return jsonRes({ data: [] })
    if (url.includes('/insights?')) return jsonRes({ data: [{ spend: '3.75', impressions: '12000', clicks: '150' }] })
    if (url.includes('oauth2.googleapis.com/token')) return jsonRes({ access_token: 'ya29.gads_fresh_token' })
    if (url.includes('googleads.googleapis.com/v26/customers/6306333245/googleAds:searchStream')) {
      return jsonRes({ error: { message: 'CUSTOMER_NOT_ENABLED: customer is not enabled yet' } }, 403)
    }
    if (url.includes('/adcreatives') && init.method === 'POST') return jsonRes({ id: 'cr_999' })
    if (url.includes('/ads') && init.method === 'POST') {
      const parsedBody = JSON.parse(init.body)
      assert.equal(parsedBody.status, 'PAUSED', 'CRITICAL: draft-meta MUST ALWAYS send status: PAUSED!')
      return jsonRes({ id: 'ad_888' })
    }
    if (url.includes('/120252559679610189') && init.method === 'POST') {
      return jsonRes({ success: true })
    }
    throw new Error(`Unexpected ads fetch: ${url}`)
  }

  const adsDeps = {
    env: {
      pinset_meta_admin_api_key: metaSecret,
      GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
      GOOGLE_ADS_REFRESH_TOKEN: '1//gads_refresh_secret',
      YOUTUBE_CLIENT_ID: 'yt-cid',
      YOUTUBE_CLIENT_SECRET: 'yt-csec-secret'
    },
    fetchImpl: adsFetch,
    nowMs: FIXED_NOW_MS
  }

  const stRes = await runCli(['ads', 'status', '--platform', 'all', '--json'], adsDeps)
  assert.equal(stRes.exitCode, 0)
  const stObj = JSON.parse(stRes.output)
  assert.equal(stObj.meta.connected, true)
  assert.equal(stObj.meta.amount_spent_usd, 3.75)
  assert.equal(stObj.meta.active_campaigns, 0)
  assert.equal(stObj.google.api_version, 'v26')
  assert.equal(stObj.google.error_code, 'CUSTOMER_NOT_ENABLED')
  assert.equal(stRes.output.includes(metaSecret), false)
  assert.equal(stRes.output.includes('ya29.gads_fresh_token'), false)

  // draft-meta REJECTS --status ACTIVE even in --dry-run!
  const activeReject = await runCli([
    'ads', 'draft-meta',
    '--reel-url', 'https://www.instagram.com/reel/DhLEk2mACxA/',
    '--name', 'Test Ad',
    '--daily-budget-usd', '3',
    '--status', 'ACTIVE',
    '--dry-run',
    '--json'
  ], adsDeps)
  assert.equal(activeReject.exitCode, 2)
  assert.equal(JSON.parse(activeReject.output).code, 'DRAFT_MUST_BE_PAUSED')

  // draft-meta requires --confirm (or --dry-run)
  const draftNoConf = await runCli([
    'ads', 'draft-meta',
    '--reel-url', 'https://www.instagram.com/reel/DhLEk2mACxA/',
    '--name', 'S01E01 Draft',
    '--daily-budget-usd', '3',
    '--json'
  ], adsDeps)
  assert.equal(draftNoConf.exitCode, 2)

  // draft-meta --dry-run enforces PAUSED
  const draftDry = await runCli([
    'ads', 'draft-meta',
    '--reel-url', 'https://www.instagram.com/reel/DhLEk2mACxA/',
    '--name', 'S01E01 Draft',
    '--daily-budget-usd', '3',
    '--dry-run',
    '--json'
  ], adsDeps)
  assert.equal(draftDry.exitCode, 0)
  assert.equal(JSON.parse(draftDry.output).planned_payload.status, 'PAUSED')

  // draft-meta --confirm creates creative + PAUSED ad
  const draftOk = await runCli([
    'ads', 'draft-meta',
    '--reel-url', 'https://www.instagram.com/reel/DhLEk2mACxA/',
    '--ig-media-id', '18103539923654289',
    '--name', 'S01E01 Draft',
    '--daily-budget-usd', '3',
    '--confirm',
    '--json'
  ], adsDeps)
  assert.equal(draftOk.exitCode, 0)
  const draftOkObj = JSON.parse(draftOk.output)
  assert.equal(draftOkObj.status, 'PAUSED')
  assert.equal(draftOkObj.ad_id, 'ad_888')

  // toggle-meta refuses without --confirm, succeeds with --confirm
  assert.equal((await runCli(['ads', 'toggle-meta', '--entity', 'campaign', '--id', '120252559679610189', '--status', 'PAUSED', '--json'], adsDeps)).exitCode, 2)
  const togOk = await runCli(['ads', 'toggle-meta', '--entity', 'campaign', '--id', '120252559679610189', '--status', 'PAUSED', '--confirm', '--json'], adsDeps)
  assert.equal(togOk.exitCode, 0)
  assert.equal(JSON.parse(togOk.output).status, 'PAUSED')
  ok('ads status (Meta v23.0 + Google Ads v26), draft-meta (PAUSED invariant) & toggle-meta')
}

// ---------------------------------------------------------------------------
// 8. Analytics overview (Direct GA4 14d + Realtime + 8-step funnel + GSC 28d + Admin API)
// ---------------------------------------------------------------------------
{
  const analyticsFetch = async (url, init = {}) => {
    if (url.includes('oauth2.googleapis.com/token')) return jsonRes({ access_token: 'ya29.ga4_secret_tok' })
    if (url.includes(':runRealtimeReport')) {
      return jsonRes({ rows: [{ metricValues: [{ value: '7' }] }] })
    }
    if (url.includes(':runReport')) {
      const b = JSON.parse(init.body)
      if (b.dimensions?.[0]?.name === 'date') {
        return jsonRes({
          rows: [{ dimensionValues: [{ value: '20261223' }], metricValues: [{ value: '120' }, { value: '150' }, { value: '310' }, { value: '900' }, { value: '12' }] }]
        })
      }
      return jsonRes({
        rows: [
          { dimensionValues: [{ value: 'site_play_cta_click' }], metricValues: [{ value: '80' }, { value: '65' }] },
          { dimensionValues: [{ value: 'first_harvest' }], metricValues: [{ value: '40' }, { value: '38' }] }
        ]
      })
    }
    if (url.includes('searchAnalytics/query')) {
      const b = JSON.parse(init.body)
      if (b.dimensions) {
        return jsonRes({ rows: [{ keys: ['pinset mantar'], clicks: 34, impressions: 420, ctr: 0.081, position: 2.3 }] })
      }
      return jsonRes({ rows: [{ clicks: 52, impressions: 900, ctr: 0.0578, position: 4.1 }] })
    }
    throw new Error(`Unexpected analytics URL: ${url}`)
  }

  const anDeps = {
    env: {
      GA4_PROPERTY_ID: '123456789',
      GSC_SITE_URL: 'https://pinsetmantar.com/',
      GOOGLE_ANALYTICS_REFRESH_TOKEN: '1//ga4_refresh_secret',
      YOUTUBE_CLIENT_ID: 'yt-cid',
      YOUTUBE_CLIENT_SECRET: 'yt-csec-secret'
    },
    fetchImpl: analyticsFetch,
    nowMs: FIXED_NOW_MS
  }

  const anRes = await runCli(['analytics', 'overview', '--json'], anDeps)
  assert.equal(anRes.exitCode, 0)
  const anObj = JSON.parse(anRes.output)
  assert.equal(anObj.mode, 'direct')
  assert.equal(anObj.ga4.realtime_active_users, 7)
  assert.equal(anObj.ga4.summary.active_users, 120)
  assert.equal(anObj.ga4.funnel_events.length, 8)
  assert.equal(anObj.ga4.funnel_events[0].count, 80)
  assert.equal(anObj.search_console.summary.clicks, 52)
  assert.equal(anObj.search_console.top_queries[0].query, 'pinset mantar')
  assert.equal(anRes.output.includes('ya29.ga4_secret_tok'), false)
  ok('analytics overview (GA4 14d + realtime + 8-step funnel + GSC 28d)')
}

// ---------------------------------------------------------------------------
// 9. YouTube Channel & Playlists (videos, playlists list/create/add/reorder, video update + 401 refresh)
// ---------------------------------------------------------------------------
{
  const ytEnc = encryptJson({ access_token: 'ya29.expired_yt_token', refresh_token: '1//yt_refresh_secret_abc' }, TEST_SECRET)
  let refreshedOnce = false
  const putOrders = []
  let updatedVideoPayload = null

  const ytSql = async (query) => {
    if (query.includes('FROM pinset_social_connections')) {
      return [{ provider: 'youtube', account_id: 'UC4FJ3IXzpO-1_ZOP7TckNVg', account_name: 'Pinset Mantar', encrypted_tokens: ytEnc }]
    }
    return []
  }

  const ytFetch = async (url, init = {}) => {
    const authHdr = init.headers?.Authorization || ''
    if (url.includes('oauth2.googleapis.com/token')) {
      refreshedOnce = true
      return jsonRes({ access_token: 'ya29.fresh_yt_token_999' })
    }
    // Simulate 401 on expired access token to test automatic OAuth refresh & retry
    if (authHdr === 'Bearer ya29.expired_yt_token') {
      return jsonRes({ error: { message: 'Invalid Credentials' } }, 401)
    }
    if (url.includes('/channels?part=id,snippet,contentDetails,statistics&mine=true')) {
      return jsonRes({
        items: [{
          id: 'UC4FJ3IXzpO-1_ZOP7TckNVg',
          snippet: { title: 'Pinset Mantar' },
          contentDetails: { relatedPlaylists: { uploads: 'UU4FJ3IXzpO-1_ZOP7TckNVg' } }
        }]
      })
    }
    if (url.includes('/playlistItems') && (init.method || 'GET') === 'GET') {
      if (url.includes('playlistId=UU4FJ3IXzpO-1_ZOP7TckNVg')) {
        return jsonRes({
          items: [
            { id: 'pi_u1', contentDetails: { videoId: 'mXDdhKQZ-kw' }, snippet: { position: 0, title: '3 Mantar Efsanesi' } },
            { id: 'pi_u2', contentDetails: { videoId: '7ACIOFJ6y0I' }, snippet: { position: 1, title: 'Sarı Damlalar' } }
          ]
        })
      }
      return jsonRes({
        items: [
          { id: 'pli_a', contentDetails: { videoId: '7ACIOFJ6y0I' }, snippet: { position: 0, title: 'Sarı Damlalar' } },
          { id: 'pli_b', contentDetails: { videoId: 'mXDdhKQZ-kw' }, snippet: { position: 1, title: '3 Mantar Efsanesi' } }
        ]
      })
    }
    if (url.includes('/videos?part=snippet,contentDetails,statistics,status')) {
      return jsonRes({
        items: [
          {
            id: 'mXDdhKQZ-kw',
            snippet: { title: '3 Mantar Efsanesi #Shorts', publishedAt: '2026-12-19T12:00:00Z', tags: ['pinset'] },
            contentDetails: { duration: 'PT43S' },
            statistics: { viewCount: '974', likeCount: '5', commentCount: '1' },
            status: { privacyStatus: 'public' }
          },
          {
            id: '7ACIOFJ6y0I',
            snippet: { title: 'Sarı Damlalar #Shorts', publishedAt: '2026-12-19T13:00:00Z', tags: ['mantar'] },
            contentDetails: { duration: 'PT45S' },
            statistics: { viewCount: '644', likeCount: '1', commentCount: '0' },
            status: { privacyStatus: 'public' }
          }
        ]
      })
    }
    if (url.includes('/videos?part=snippet,status&id=mXDdhKQZ-kw') && (init.method || 'GET') === 'GET') {
      return jsonRes({
        items: [{
          id: 'mXDdhKQZ-kw',
          snippet: { title: 'Eski Başlık', description: 'Eski açıklama', categoryId: '22', tags: ['eski'] },
          status: { privacyStatus: 'public' }
        }]
      })
    }
    if (url.includes('/videos?part=snippet') && init.method === 'PUT') {
      updatedVideoPayload = JSON.parse(init.body)
      return jsonRes({ id: 'mXDdhKQZ-kw', snippet: updatedVideoPayload.snippet })
    }
    if (url.includes('/playlists?part=id,snippet,status,contentDetails&mine=true')) {
      return jsonRes({
        items: [{
          id: 'PL_SEZON_1',
          snippet: { title: 'Beşiktaş Mantar Savaşları — Sezon 1', description: 'Mini dizi', publishedAt: '2026-12-20T10:00:00Z' },
          status: { privacyStatus: 'public' },
          contentDetails: { itemCount: 2 }
        }]
      })
    }
    if (url.includes('/playlists?part=snippet,status') && init.method === 'POST') {
      const b = JSON.parse(init.body)
      return jsonRes({ id: 'PL_NEW_123', snippet: b.snippet, status: b.status })
    }
    if (url.includes('/playlistItems?part=snippet') && init.method === 'POST') {
      const b = JSON.parse(init.body)
      return jsonRes({ id: 'pli_new_1', snippet: b.snippet })
    }
    if (url.includes('/playlistItems?part=snippet') && init.method === 'PUT') {
      const b = JSON.parse(init.body)
      putOrders.push({ id: b.id, videoId: b.snippet.resourceId.videoId, position: b.snippet.position })
      return jsonRes(b)
    }
    throw new Error(`Unexpected YouTube URL: ${init.method || 'GET'} ${url}`)
  }

  const ytDeps = {
    env: {
      SOCIAL_TOKEN_SECRET: TEST_SECRET,
      YOUTUBE_CLIENT_ID: 'yt-cid',
      YOUTUBE_CLIENT_SECRET: 'yt-csec-secret'
    },
    sql: ytSql,
    fetchImpl: ytFetch,
    nowMs: FIXED_NOW_MS
  }

  // youtube videos (triggers automatic 401 refresh!)
  const yv = await runCli(['youtube', 'videos', '--limit', '20', '--json'], ytDeps)
  assert.equal(yv.exitCode, 0)
  assert.equal(refreshedOnce, true)
  const yvObj = JSON.parse(yv.output)
  assert.equal(yvObj.count, 2)
  assert.equal(yvObj.videos[0].duration_sec, 43)
  assert.equal(yvObj.videos[0].views, 974)
  assert.equal(yv.output.includes('ya29.fresh_yt_token_999'), false)

  // youtube playlists list
  const ypl = await runCli(['youtube', 'playlists', 'list', '--json'], ytDeps)
  assert.equal(ypl.exitCode, 0)
  assert.equal(JSON.parse(ypl.output).playlists[0].id, 'PL_SEZON_1')

  // youtube playlists create (confirm guard + dry-run + confirm)
  assert.equal((await runCli(['youtube', 'playlists', 'create', '--title', 'Test', '--json'], ytDeps)).exitCode, 2)
  const ypcDry = await runCli(['youtube', 'playlists', 'create', '--title', 'Mantar Bilimi', '--description', 'Rehber', '--privacy', 'public', '--dry-run', '--json'], ytDeps)
  assert.equal(ypcDry.exitCode, 0)
  assert.equal(JSON.parse(ypcDry.output).dry_run, true)
  const ypcOk = await runCli(['youtube', 'playlists', 'create', '--title', 'Mantar Bilimi', '--description', 'Rehber', '--privacy', 'public', '--confirm', '--json'], ytDeps)
  assert.equal(ypcOk.exitCode, 0)
  assert.equal(JSON.parse(ypcOk.output).playlist.id, 'PL_NEW_123')

  // youtube playlists add (confirm guard + confirm)
  assert.equal((await runCli(['youtube', 'playlists', 'add', '--playlist-id', 'PL_SEZON_1', '--video-id', 'mXDdhKQZ-kw', '--json'], ytDeps)).exitCode, 2)
  const ypaOk = await runCli(['youtube', 'playlists', 'add', '--playlist-id', 'PL_SEZON_1', '--video-id', 'mXDdhKQZ-kw', '--position', '0', '--confirm', '--json'], ytDeps)
  assert.equal(ypaOk.exitCode, 0)
  assert.equal(JSON.parse(ypaOk.output).position, 0)

  // youtube playlists reorder (confirm guard + confirm)
  assert.equal((await runCli(['youtube', 'playlists', 'reorder', '--playlist-id', 'PL_SEZON_1', '--video-ids', 'mXDdhKQZ-kw,7ACIOFJ6y0I', '--json'], ytDeps)).exitCode, 2)
  const yprOk = await runCli(['youtube', 'playlists', 'reorder', '--playlist-id', 'PL_SEZON_1', '--video-ids', 'mXDdhKQZ-kw,7ACIOFJ6y0I', '--confirm', '--json'], ytDeps)
  assert.equal(yprOk.exitCode, 0)
  assert.deepEqual(putOrders, [
    { id: 'pli_b', videoId: 'mXDdhKQZ-kw', position: 0 },
    { id: 'pli_a', videoId: '7ACIOFJ6y0I', position: 1 }
  ])

  // youtube video update preserves unspecified fields & enforces --confirm
  assert.equal((await runCli(['youtube', 'video', 'update', '--video-id', 'mXDdhKQZ-kw', '--title', 'Yeni Başlık', '--json'], ytDeps)).exitCode, 2)
  const yvuOk = await runCli(['youtube', 'video', 'update', '--video-id', 'mXDdhKQZ-kw', '--title', 'Yeni Başlık', '--tags', 'pinset,beşiktaş', '--confirm', '--json'], ytDeps)
  assert.equal(yvuOk.exitCode, 0)
  assert.equal(updatedVideoPayload.snippet.title, 'Yeni Başlık')
  assert.equal(updatedVideoPayload.snippet.description, 'Eski açıklama') // preserved!
  assert.deepEqual(updatedVideoPayload.snippet.tags, ['pinset', 'beşiktaş'])

  // youtube playlists list --with-items & reorder missing video check + --add-missing
  const yplItems = await runCli(['youtube', 'playlists', 'list', '--with-items', '--json'], ytDeps)
  assert.equal(yplItems.exitCode, 0)
  assert.equal(JSON.parse(yplItems.output).playlists[0].items.length, 2)

  const yprMissing = await runCli(['youtube', 'playlists', 'reorder', '--playlist-id', 'PL_SEZON_1', '--video-ids', 'mXDdhKQZ-kw,NEWVID1234', '--confirm', '--json'], ytDeps)
  assert.equal(yprMissing.exitCode, 1)
  assert.ok(JSON.parse(yprMissing.output).error.includes('NEWVID1234'))

  const yprAddMissing = await runCli(['youtube', 'playlists', 'reorder', '--playlist-id', 'PL_SEZON_1', '--video-ids', 'mXDdhKQZ-kw,NEWVID1234', '--add-missing', '--confirm', '--json'], ytDeps)
  assert.equal(yprAddMissing.exitCode, 0)
  assert.equal(JSON.parse(yprAddMissing.output).applied.some(a => a.op === 'insert' && a.video_id === 'NEWVID1234'), true)
  ok('youtube videos, playlists (list/create/add/reorder/--with-items/--add-missing), video update & 401 OAuth auto-refresh')
}

// ---------------------------------------------------------------------------
// 10. Direct DB mode posts create/retry/sync-metrics + Admin API comments/ads/analytics + error redaction
// ---------------------------------------------------------------------------
{
  const ytEnc = encryptJson({ access_token: 'ya29.direct_yt_tok', refresh_token: '1//direct_yt_ref' }, TEST_SECRET)
  const igEnc = encryptJson({ access_token: 'IG_DIRECT_TOK_987654321' }, TEST_SECRET)
  const sqlCalls = []
  const directSql = async (query, params) => {
    sqlCalls.push({ query, params })
    if (query.includes('FROM pinset_social_connections')) {
      return [
        { provider: 'youtube', account_id: 'UC4FJ3IXzpO-1_ZOP7TckNVg', encrypted_tokens: ytEnc },
        { provider: 'instagram', account_id: '17841447513795642', encrypted_tokens: igEnc }
      ]
    }
    if (query.startsWith('INSERT INTO pinset_social_posts')) {
      return [{ id: POST_UUID, slug: params[0], title: params[3], status: params[8] }]
    }
    if (query.includes('WHERE id = $1 LIMIT 1')) {
      return [{
        id: POST_UUID,
        slug: 'md-s01-b2-yari-fiyatina-sabotaj',
        title: 'Bölüm 2',
        caption: 'Açıklama',
        hashtags: '#pinsetmantar',
        media_url: 'https://cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4?v=2',
        media_type: 'video',
        platform_overrides: { youtube_tags: ['pinset'] },
        publish_results: {}
      }]
    }
    if (query.includes('FROM pinset_social_posts')) {
      return [{
        id: POST_UUID,
        slug: 'md-s01-b1-tesis-acildi',
        title: 'Bölüm 1',
        status: 'yayimlandi',
        platform: 'instagram_reels',
        target_platforms: ['instagram_reels', 'youtube_shorts'],
        publish_results: {
          youtube_shorts: { ok: true, status: 'published', external_id: 'mXDdhKQZ-kw' },
          instagram_reels: { ok: true, status: 'published', external_id: '18103539923654289' }
        },
        platform_overrides: {}
      }]
    }
    return []
  }

  const directFetch = async (url, init = {}) => {
    if (url.includes('cdn.pinsetmantar.com/social/md-s01-b2')) {
      return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'content-type': 'video/mp4' } })
    }
    if (url.includes('upload/youtube/v3/videos?uploadType=resumable')) {
      return new Response(null, { status: 200, headers: { location: 'https://upload.example.test/yt-session-1' } })
    }
    if (url === 'https://upload.example.test/yt-session-1' && init.method === 'PUT') {
      return jsonRes({ id: 'yt_uploaded_1' })
    }
    if (url.includes('/videos?part=statistics')) {
      return jsonRes({ items: [{ id: 'mXDdhKQZ-kw', statistics: { viewCount: '1500', likeCount: '22', commentCount: '5' } }] })
    }
    if (url.includes('/18103539923654289?fields=like_count,comments_count')) {
      return jsonRes({ like_count: 48, comments_count: 6 })
    }
    throw new Error(`Unexpected direct fetch: ${url}`)
  }

  const dDeps = { env: { SOCIAL_TOKEN_SECRET: TEST_SECRET }, sql: directSql, fetchImpl: directFetch, nowMs: FIXED_NOW_MS }

  const dCreate = await runCli([
    'posts', 'create',
    '--slug', 'direct-real-1',
    '--title', 'Doğrudan DB Kaydı',
    '--caption', 'Test kaydı.',
    '--platforms', 'instagram_reels',
    '--has-real-human',
    '--confirm',
    '--json'
  ], dDeps)
  assert.equal(dCreate.exitCode, 0)
  assert.equal(JSON.parse(dCreate.output).mode, 'direct')

  const dRetry = await runCli(['posts', 'retry', '--id', POST_UUID, '--platform', 'youtube_shorts', '--confirm', '--json'], dDeps)
  assert.equal(dRetry.exitCode, 0)
  assert.equal(JSON.parse(dRetry.output).result.external_id, 'yt_uploaded_1')

  const dSync = await runCli(['posts', 'sync-metrics', '--confirm', '--json'], dDeps)
  assert.equal(dSync.exitCode, 0)
  assert.equal(JSON.parse(dSync.output).updated_count, 1)

  // Admin API mode for comments, ads, analytics + error secret scrubbing
  const secretBearer = 'SUPER_SECRET_FIREBASE_JWT_TOKEN_987654'
  const apiFetch2 = async (url, init = {}) => {
    if (url.endsWith('/pinset-comments') && (init.method || 'GET') === 'GET') {
      return jsonRes({ ok: true, comments: [{ id: 'c1', platform: 'instagram', author: 'test', text: 'Selam', replied_by_owner: false, hidden: false, timestamp: '2026-12-23T08:00:00Z' }], warnings: [] })
    }
    if (url.endsWith('/pinset-comments') && init.method === 'POST') {
      return jsonRes({ ok: true, reply_id: 'r_api_1' })
    }
    if (url.endsWith('/pinset-ads') && (init.method || 'GET') === 'GET') {
      return jsonRes({ connected: true, api_version: 'v23.0', account_id: 'act_1505473848188480', amount_spent_usd: 3.75, account_balance_usd: 0.34, campaigns: [], google_ads: { ok: true, configured: false, api_version: 'v26' } })
    }
    if (url.endsWith('/pinset-ads') && init.method === 'POST') {
      const b = JSON.parse(init.body)
      return jsonRes({ ok: true, ad_id: 'ad_api_1', status: b.status || 'PAUSED' })
    }
    if (url.endsWith('/pinset-hub')) {
      return jsonRes({ ok: true, generated_at: '2026-12-23T09:00:00Z', reports: { ga4: { ok: true, configured: true, realtime_active_users: 4 }, search_console: { ok: true, configured: true } } })
    }
    return jsonRes({ error: `Upstream failed with ${secretBearer} and EAAGm0PX4ZCpsBA999999999999` }, 502)
  }
  const aDeps2 = { env: { PINSET_ADMIN_BEARER: secretBearer }, fetchImpl: apiFetch2, nowMs: FIXED_NOW_MS }

  assert.equal(JSON.parse((await runCli(['comments', 'list', '--json'], aDeps2)).output).mode, 'api')
  assert.equal((await runCli(['comments', 'reply', '--platform', 'instagram', '--id', 'c1', '--text', 'Merhaba', '--confirm', '--json'], aDeps2)).exitCode, 1) // invalid short comment_id rejected
  assert.equal(JSON.parse((await runCli(['comments', 'reply', '--platform', 'instagram', '--id', 'c100', '--text', 'Merhaba', '--confirm', '--json'], aDeps2)).output).reply_id, 'r_api_1')
  assert.equal(JSON.parse((await runCli(['ads', 'status', '--json'], aDeps2)).output).mode, 'api')
  assert.equal(JSON.parse((await runCli(['ads', 'draft-meta', '--reel-url', 'https://www.instagram.com/reel/DhLEk2mACxA/', '--ig-media-id', '18103539923654289', '--name', 'API Draft', '--daily-budget-usd', '4', '--confirm', '--json'], aDeps2)).output).status, 'PAUSED')
  assert.equal(JSON.parse((await runCli(['analytics', 'overview', '--json'], aDeps2)).output).ga4.realtime_active_users, 4)

  // Verify secrets never leak even in error payloads
  const errLeak = await runCli(['posts', 'list', '--json'], {
    env: { PINSET_ADMIN_BEARER: secretBearer },
    fetchImpl: async () => jsonRes({ error: `Token leaked: ${secretBearer} and postgresql://u:pw@host/db` }, 500)
  })
  assert.equal(errLeak.exitCode, 1)
  assert.equal(errLeak.output.includes(secretBearer), false)
  assert.equal(errLeak.output.includes('pw@host'), false)
  ok('Direct DB posts create/retry/sync-metrics, Admin API mode & error secret scrubbing')
}

// ---------------------------------------------------------------------------
// 11. Zero-dependency static verification
// ---------------------------------------------------------------------------
{
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../scripts/pinset-agent-cli.mjs', import.meta.url), 'utf8')
  const imports = [...src.matchAll(/^\s*import\s+.+?\s+from\s+['"]([^'"]+)['"]/gm)].map(m => m[1])
  assert.ok(imports.length > 0)
  for (const spec of imports) {
    assert.ok(spec.startsWith('node:'), `CLI must be zero-dependency, found non-node import: ${spec}`)
  }
  ok('Static check confirms scripts/pinset-agent-cli.mjs has ZERO external npm dependencies')
}

// ---------------------------------------------------------------------------
// 12. Finance commands (overview, quotas, links, add, sub-upsert, delete-entry) — Direct + Admin API + R2 SigV4
// ---------------------------------------------------------------------------
{
  // A) R2 SigV4 signing, XML parsing, quota thresholds & secret scrubbing
  const signed = signR2ListRequest({
    host: 'acct123.r2.cloudflarestorage.com',
    canonicalUri: '/pinset-game-assets',
    queryParams: { 'list-type': '2', 'max-keys': '1000' },
    accessKeyId: 'R2_ACCESS_KEY_SECRET_ABC',
    secretAccessKey: 'R2_SECRET_KEY_XYZ_999',
    date: new Date('2026-12-23T09:00:00Z')
  })
  assert.ok(signed.url.includes('list-type=2'))
  assert.ok(signed.headers.Authorization.startsWith('AWS4-HMAC-SHA256 Credential=R2_ACCESS_KEY_SECRET_ABC/20261223/auto/s3/aws4_request'))
  assert.equal(redactSecrets(signed.headers.Authorization).includes('R2_ACCESS_KEY_SECRET_ABC'), false)

  const xmlParsed = parseR2ListXml(
    '<ListBucketResult><IsTruncated>true</IsTruncated><NextContinuationToken>tok&amp;1</NextContinuationToken><Contents><Size>1048576</Size></Contents><Contents><Size>2097152</Size></Contents></ListBucketResult>'
  )
  assert.equal(xmlParsed.totalBytes, 3145728)
  assert.equal(xmlParsed.objectCount, 2)
  assert.equal(xmlParsed.isTruncated, true)
  assert.equal(xmlParsed.nextContinuationToken, 'tok&1')

  assert.equal(computeFinanceQuotaLevel(50), 'ok')
  assert.equal(computeFinanceQuotaLevel(70), 'warn')
  assert.equal(computeFinanceQuotaLevel(90), 'critical')
  assert.ok(EXTERNAL_SERVICES.length >= 13)

  // B) Direct mode finance overview + quotas (--warnings-only) + links
  const finSqlCalls = []
  const finSql = async (query, params) => {
    finSqlCalls.push({ query, params })
    if (query.includes('FROM pinset_finance_subscriptions')) {
      return [
        { id: 'cursor-pro', name: 'Cursor Pro', provider: 'Cursor', category: 'yazilim', plan_name: 'Pro', billing_cycle: 'monthly', amount: 20, currency: 'USD', status: 'active', console_url: 'https://cursor.com' },
        { id: 'gcp-gemini-free', name: 'GCP Gemini Free Credits', provider: 'Google Cloud', category: 'ai', plan_name: 'Kredi', billing_cycle: 'prepaid', amount: 0, currency: 'TRY', status: 'active' }
      ]
    }
    if (query.includes('FROM pinset_finance_ledger')) {
      return [
        { id: 'fin_1', entry_type: 'expense', category: 'tesis_egitim', title: 'Raisa Hoca Eğitim Notları', platform: 'Beşiktaş', amount: 1000, currency: 'TRY', entry_date: '2026-12-10', notes: '' },
        { id: 'fin_2', entry_type: 'income', category: 'sponsorluk', title: 'Sezon 1 Pilot Sponsorluk', platform: 'YouTube', amount: 3000, currency: 'TRY', entry_date: '2026-12-20', notes: '' }
      ]
    }
    if (query.includes('FROM pinset_finance_settings')) {
      return [{ value_json: { usd_try_rate: 51, manual_meters: { netlify_credits_used: 240, gcp_paid_spend_try: 85.08, gcp_paid_budget_try: 500 } } }]
    }
    if (query.includes('pg_database_size')) {
      return [{ bytes: String(48 * 1024 * 1024) }]
    }
    if (query.includes('FROM pinset_opens')) {
      return [{ total: 420 }]
    }
    if (query.includes('FROM pinset_social_posts')) {
      return [{
        platform: 'instagram_reels',
        status: 'yayimlandi',
        publish_results: { instagram_reels: { ok: true, status: 'published', published_at: '2026-12-23T08:00:00Z' } },
        edited: '2026-12-23T08:00:00Z'
      }]
    }
    if (query.startsWith('INSERT INTO pinset_finance_ledger')) {
      return [{ id: params[0], entry_type: params[1], category: params[2], title: params[3], amount: params[5], currency: params[6], entry_date: params[7] }]
    }
    if (query.startsWith('INSERT INTO pinset_finance_subscriptions')) {
      return [{ id: params[0], name: params[1], provider: params[2], category: params[3], plan_name: params[4], billing_cycle: params[5], amount: params[6], currency: params[7], status: params[8] }]
    }
    if (query.startsWith('DELETE FROM pinset_finance_ledger')) {
      return params[0] === 'fin_1' ? [{ id: 'fin_1' }] : []
    }
    return []
  }

  const r2Secret = 'R2_SUPER_SECRET_ACCESS_KEY_999'
  const finFetch = async (url) => {
    if (url.includes('r2.cloudflarestorage.com/pinset-game-assets')) {
      return new Response(
        '<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Size>1073741824</Size></Contents></ListBucketResult>',
        { status: 200, headers: { 'Content-Type': 'application/xml' } }
      )
    }
    if (url.includes('/me/permissions')) return jsonRes({ data: [{ permission: 'ads_read', status: 'granted' }] })
    if (url.includes('/act_1505473848188480?fields=')) return jsonRes({ id: 'act_1505473848188480', account_status: 1, currency: 'USD', amount_spent: '375', balance: '34' })
    if (url.includes('/campaigns?') || url.includes('/adsets?') || url.includes('/ads?') || url.includes('/insights?')) return jsonRes({ data: [] })
    throw new Error(`Unexpected finance direct fetch: ${url}`)
  }

  const finDeps = {
    env: {
      R2_ACCOUNT_ID: 'r2acct1',
      R2_ACCESS_KEY_ID: 'R2_KEY_ID_12345',
      R2_SECRET_ACCESS_KEY: r2Secret,
      R2_BUCKET: 'pinset-game-assets',
      pinset_meta_admin_api_key: 'EAAG_FINANCE_META_SECRET_999',
      GEMINI_API_KEY_FREE_CREDITS: 'AIzaSyFreeTestKey12345678901234567890',
      GEMINI_API_KEY_PAID: 'AIzaSyPaidTestKey12345678901234567890'
    },
    sql: finSql,
    fetchImpl: finFetch,
    nowMs: FIXED_NOW_MS
  }

  const ovRes = await runCli(['finance', 'overview', '--month', '2026-12', '--json'], finDeps)
  assert.equal(ovRes.exitCode, 0)
  const ovObj = JSON.parse(ovRes.output)
  assert.equal(ovObj.mode, 'direct')
  assert.equal(ovObj.selected_month, '2026-12')
  assert.equal(ovObj.summary.totals_try.monthly_fixed, 1020) // 20 USD * 51
  assert.equal(ovObj.summary.totals_try.ad_spend, 191.25) // 3.75 USD * 51
  assert.equal(ovObj.summary.totals_try.total_income, 3000)
  assert.equal(ovObj.summary.totals_try.total_expense, 2211.25) // 1000 + 1020 + 191.25
  assert.equal(ovObj.quotas.find(q => q.id === 'cloudflare_r2').used, 1024)
  assert.equal(ovObj.quotas.find(q => q.id === 'cloudflare_r2').source, 'live')
  assert.equal(ovObj.quotas.find(q => q.id === 'neon_storage').used, 48)
  assert.equal(ovObj.quotas.find(q => q.id === 'netlify_credits').level, 'warn') // 240/300 = 80%
  assert.equal(ovObj.quotas.find(q => q.id === 'meta_ads_balance').status, 'needs_attention') // $0.34 < $2
  assert.equal(ovRes.output.includes(r2Secret), false)
  assert.equal(ovRes.output.includes('AIzaSyFreeTestKey'), false)
  assert.equal(ovRes.output.includes('EAAG_FINANCE_META_SECRET_999'), false)

  // finance quotas --warnings-only
  const qWarnRes = await runCli(['finance', 'quotas', '--warnings-only', '--json'], finDeps)
  assert.equal(qWarnRes.exitCode, 0)
  const qWarnObj = JSON.parse(qWarnRes.output)
  assert.equal(qWarnObj.warnings_only, true)
  assert.ok(qWarnObj.quotas.some(q => q.id === 'netlify_credits'))
  assert.ok(qWarnObj.quotas.some(q => q.id === 'meta_ads_balance'))
  assert.ok(qWarnObj.quotas.some(q => q.id === 'instagram_antiban'))
  assert.equal(qWarnObj.quotas.some(q => q.id === 'cloudflare_r2'), false) // 10% -> ok

  // finance links
  const linksRes = await runCli(['finance', 'links', '--category', 'ai', '--json'], finDeps)
  assert.equal(linksRes.exitCode, 0)
  const linksObj = JSON.parse(linksRes.output)
  assert.equal(linksObj.count, 3)
  assert.ok(linksObj.external_services.some(s => s.url.includes('aistudio.google.com/app/api-keys')))

  // C) Safety guards (--confirm required on add, sub-upsert, delete-entry) + --dry-run + Direct DB writes
  assert.equal((await runCli(['finance', 'add', '--type', 'expense', '--category', 'api_ai', '--title', 'Test', '--amount', '50', '--currency', 'TRY', '--json'], finDeps)).exitCode, 2)
  assert.equal((await runCli(['finance', 'sub-upsert', '--id', 'demo', '--name', 'Demo', '--provider', 'Demo', '--category', 'yazilim', '--plan', 'Pro', '--cycle', 'monthly', '--amount', '10', '--currency', 'USD', '--json'], finDeps)).exitCode, 2)
  assert.equal((await runCli(['finance', 'delete-entry', '--id', 'fin_1', '--json'], finDeps)).exitCode, 2)

  const addDry = await runCli(['finance', 'add', '--type', 'income', '--category', 'sponsorluk', '--title', 'Bölüm 2 Sponsor', '--amount', '5000', '--currency', 'TRY', '--platform', 'Instagram', '--date', '2026-12-23', '--note', 'Test not', '--dry-run', '--json'], finDeps)
  assert.equal(addDry.exitCode, 0)
  assert.equal(JSON.parse(addDry.output).dry_run, true)

  const addOk = await runCli(['finance', 'add', '--type', 'income', '--category', 'sponsorluk', '--title', 'Bölüm 2 Sponsor', '--amount', '5000', '--currency', 'TRY', '--platform', 'Instagram', '--date', '2026-12-23', '--confirm', '--json'], finDeps)
  assert.equal(addOk.exitCode, 0)
  assert.equal(JSON.parse(addOk.output).entry.amount, 5000)

  const subOk = await runCli(['finance', 'sub-upsert', '--id', 'canva-pro', '--name', 'Canva Pro', '--provider', 'Canva', '--category', 'yazilim', '--plan', 'Pro', '--cycle', 'monthly', '--amount', '12.99', '--currency', 'USD', '--status', 'active', '--console-url', 'https://www.canva.com', '--confirm', '--json'], finDeps)
  assert.equal(subOk.exitCode, 0)
  assert.equal(JSON.parse(subOk.output).subscription.id, 'canva-pro')

  const delOk = await runCli(['finance', 'delete-entry', '--id', 'fin_1', '--confirm', '--json'], finDeps)
  assert.equal(delOk.exitCode, 0)
  assert.equal(JSON.parse(delOk.output).id, 'fin_1')

  // D) Admin API mode for finance overview, quotas, add, sub-upsert, delete-entry
  let lastFinApi = null
  const finApiDeps = {
    env: { PINSET_ADMIN_BEARER: 'fin-api-bearer-secret-999' },
    fetchImpl: async (url, init = {}) => {
      lastFinApi = { url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null }
      if (url.includes('/pinset-finance') && (init.method || 'GET') === 'GET') {
        return jsonRes({
          ok: true,
          selected_month: '2026-12',
          summary: { usd_try_rate: 51, selected_month: '2026-12', totals_try: { total_expense: 100, total_income: 500, net_cashflow: 400, monthly_fixed: 0, ad_spend: 100 } },
          quotas: [{ id: 'netlify_credits', name: 'Netlify', source: 'tracked', used: 275, limit: 300, unit: 'kredi/ay', pct: 91.67, level: 'critical', status: 'free' }],
          alerts: [{ id: 'netlify_credits', severity: 'error', level: 'critical', title: 'Netlify' }],
          external_services: EXTERNAL_SERVICES
        })
      }
      if (url.includes('/pinset-finance') && init.method === 'POST') {
        const b = JSON.parse(init.body)
        if (b.action === 'add_entry') return jsonRes({ ok: true, entry: { id: 'fin_api_1', ...b } })
        if (b.action === 'upsert_subscription') return jsonRes({ ok: true, subscription: b })
        if (b.action === 'delete_entry') return jsonRes({ ok: true, id: b.id })
      }
      throw new Error(`Unexpected finance API call: ${url}`)
    },
    nowMs: FIXED_NOW_MS
  }

  const apiOv = await runCli(['finance', 'overview', '--month', '2026-11', '--json'], finApiDeps)
  assert.equal(apiOv.exitCode, 0)
  assert.ok(lastFinApi.url.endsWith('/pinset-finance?month=2026-11'))
  assert.equal(JSON.parse(apiOv.output).mode, 'api')

  const apiAdd = await runCli(['finance', 'add', '--type', 'expense', '--category', 'reklam', '--title', 'Test Reklam', '--amount', '250', '--currency', 'TRY', '--confirm', '--json'], finApiDeps)
  assert.equal(apiAdd.exitCode, 0)
  assert.equal(lastFinApi.body.action, 'add_entry')

  const apiSub = await runCli(['finance', 'sub-upsert', '--id', 'test-sub', '--name', 'Test Sub', '--provider', 'Test', '--category', 'yazilim', '--plan', 'Pro', '--cycle', 'monthly', '--amount', '15', '--currency', 'USD', '--confirm', '--json'], finApiDeps)
  assert.equal(apiSub.exitCode, 0)
  assert.equal(lastFinApi.body.action, 'upsert_subscription')

  const apiDel = await runCli(['finance', 'delete-entry', '--id', 'fin_api_1', '--confirm', '--json'], finApiDeps)
  assert.equal(apiDel.exitCode, 0)
  assert.equal(lastFinApi.body.action, 'delete_entry')
  assert.equal(apiOv.output.includes('fin-api-bearer-secret-999'), false)
  ok('finance overview, quotas (--warnings-only), links, add, sub-upsert, delete-entry (Direct + Admin API + R2 SigV4)')
}

console.log(`ALL_AGENT_CLI_TESTS_PASSED (${passed} suites)`)
