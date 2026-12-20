import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import financeFn from '../netlify/functions/pinset-finance.mjs'
import {
  DEFAULT_USD_TRY_RATE,
  DEFAULT_SUBSCRIPTIONS,
  EXTERNAL_SERVICES,
  SUBSCRIPTION_CATEGORIES,
  LEDGER_CATEGORIES,
  computeQuotaLevel,
  sanitizeFinanceSecrets,
  signR2GetRequest,
  parseR2ListObjectsXml,
  fetchR2StorageQuota,
  computeFinancialSummary,
  buildExternalServices,
  groupExternalServices,
  financeHandler
} from '../netlify/functions/_lib/finance.mjs'

const owner = {
  sub: 'owner-1',
  auth_time: Math.floor(Date.now() / 1000),
  email: 'owner@pinset.test',
  email_verified: true,
  firebase: { sign_in_provider: 'google.com' }
}
const editor = { ...owner, sub: 'editor-1', email: 'editor@pinset.test' }
const stranger = { ...owner, sub: 'stranger-1', email: 'stranger@pinset.test' }

const prevOwnerEmail = process.env.PINSET_OWNER_EMAIL
process.env.PINSET_OWNER_EMAIL = owner.email

function createMockDb() {
  const state = {
    editors: new Set([editor.email]),
    subscriptions: new Map(),
    ledger: new Map(),
    settings: new Map(),
    dbBytes: 18 * 1024 * 1024, // 18 MB
    opens30d: 412,
    socialPosts: []
  }

  const sql = async (parts, ...vals) => {
    const q = parts.join(' ').replace(/\s+/g, ' ').trim()

    if (q.startsWith('CREATE TABLE') || q.startsWith('CREATE INDEX')) {
      return []
    }
    if (q.startsWith('SELECT 1 FROM pinset_editors')) {
      return state.editors.has(vals[0]) ? [{}] : []
    }
    if (q.includes('pg_database_size')) {
      return [{ bytes: String(state.dbBytes) }]
    }
    if (q.includes('FROM pinset_opens')) {
      return [{ total: state.opens30d }]
    }
    if (q.includes('FROM pinset_social_posts')) {
      return state.socialPosts
    }
    if (q.includes("FROM pinset_finance_settings WHERE key = 'seeded_defaults_v1'")) {
      const v = state.settings.get('seeded_defaults_v1')
      return v ? [{ value_json: v }] : []
    }
    if (q.includes("FROM pinset_finance_settings WHERE key = 'finance_config'")) {
      const v = state.settings.get('finance_config')
      return v ? [{ value_json: v }] : []
    }
    if (q.startsWith('SELECT COUNT(*)::int AS cnt FROM pinset_finance_subscriptions')) {
      return [{ cnt: state.subscriptions.size }]
    }
    if (q.startsWith('SELECT * FROM pinset_finance_subscriptions')) {
      return Array.from(state.subscriptions.values()).sort((a, b) =>
        `${a.category}:${a.name}`.localeCompare(`${b.category}:${b.name}`)
      )
    }
    if (q.startsWith('SELECT * FROM pinset_finance_ledger')) {
      return Array.from(state.ledger.values()).sort((a, b) =>
        String(b.entry_date).localeCompare(String(a.entry_date))
      )
    }
    if (q.startsWith('INSERT INTO pinset_finance_settings')) {
      const isSeeded = q.includes("'seeded_defaults_v1'")
      const key = isSeeded ? 'seeded_defaults_v1' : 'finance_config'
      const parsed = JSON.parse(vals[0])
      if (q.includes('DO NOTHING')) {
        if (!state.settings.has(key)) state.settings.set(key, parsed)
      } else {
        state.settings.set(key, parsed)
      }
      return []
    }
    if (q.startsWith('INSERT INTO pinset_finance_subscriptions')) {
      const row = {
        id: vals[0],
        name: vals[1],
        provider: vals[2],
        category: vals[3],
        plan_name: vals[4],
        billing_cycle: vals[5],
        amount: vals[6],
        currency: vals[7],
        status: vals[8],
        renewal_date: vals[9],
        console_url: vals[10],
        quota_label: vals[11],
        quota_used: vals[12],
        quota_limit: vals[13],
        quota_unit: vals[14],
        notes: vals[15],
        updated_at: new Date().toISOString(),
        created_at: state.subscriptions.get(vals[0])?.created_at || new Date().toISOString()
      }
      if (q.includes('DO NOTHING')) {
        if (!state.subscriptions.has(row.id)) state.subscriptions.set(row.id, row)
      } else {
        state.subscriptions.set(row.id, row)
      }
      return q.includes('RETURNING') ? [state.subscriptions.get(row.id)] : []
    }
    if (q.startsWith('DELETE FROM pinset_finance_subscriptions')) {
      const id = vals[0]
      if (!state.subscriptions.has(id)) return []
      state.subscriptions.delete(id)
      return [{ id }]
    }
    if (q.startsWith('INSERT INTO pinset_finance_ledger')) {
      const row = {
        id: vals[0],
        entry_type: vals[1],
        category: vals[2],
        title: vals[3],
        platform: vals[4],
        amount: vals[5],
        currency: vals[6],
        entry_date: vals[7],
        notes: vals[8],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
      state.ledger.set(row.id, row)
      return [row]
    }
    if (q.startsWith('UPDATE pinset_finance_ledger')) {
      const id = vals[8]
      const prev = state.ledger.get(id)
      if (!prev) return []
      const updated = {
        ...prev,
        entry_type: vals[0],
        category: vals[1],
        title: vals[2],
        platform: vals[3],
        amount: vals[4],
        currency: vals[5],
        entry_date: vals[6],
        notes: vals[7],
        updated_at: new Date().toISOString()
      }
      state.ledger.set(id, updated)
      return [updated]
    }
    if (q.startsWith('DELETE FROM pinset_finance_ledger')) {
      const id = vals[0]
      if (!state.ledger.has(id)) return []
      state.ledger.delete(id)
      return [{ id }]
    }
    return []
  }

  return { sql, state }
}

try {
  // 1. Migration SQL & zero OS emoji audit across all finance files
  {
    const files = [
      'netlify/database/migrations/202612210001_finance/migration.sql',
      'netlify/functions/_lib/finance.mjs',
      'netlify/functions/pinset-finance.mjs'
    ]
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
    for (const rel of files) {
      const src = fs.readFileSync(path.resolve(rel), 'utf8')
      assert.equal(emojiRe.test(src), false, `OS emoji found in ${rel}`)
    }
    const migrationSql = fs.readFileSync(path.resolve(files[0]), 'utf8')
    assert.ok(migrationSql.includes('pinset_finance_subscriptions'))
    assert.ok(migrationSql.includes('pinset_finance_ledger'))
    assert.ok(migrationSql.includes('pinset_finance_settings'))
    assert.ok(migrationSql.includes('pinset_finance_ledger_date_idx'))
  }

  // 2. Wrapper & authorization checks
  {
    assert.equal((await financeFn(new Request('https://example.org/.netlify/functions/pinset-finance'))).status, 401)
    assert.equal((await financeFn(new Request('https://example.org/.netlify/functions/pinset-finance', { method: 'DELETE' }))).status, 405)

    const { sql } = createMockDb()
    assert.equal((await financeHandler(sql, stranger, 'GET', {})).status, 403)
    assert.equal((await financeHandler(sql, { ...owner, email_verified: false }, 'GET', {})).status, 403)
    assert.equal((await financeHandler(sql, editor, 'POST', { action: 'add_entry' })).status, 403)
  }

  // 3. Quota threshold helper & secret redaction
  {
    assert.equal(computeQuotaLevel(0), 'ok')
    assert.equal(computeQuotaLevel(69.9), 'ok')
    assert.equal(computeQuotaLevel(70), 'warn')
    assert.equal(computeQuotaLevel(89.9), 'warn')
    assert.equal(computeQuotaLevel(90), 'critical')
    assert.equal(computeQuotaLevel(75, { warnAt: 80, criticalAt: 95 }), 'ok')
    assert.equal(computeQuotaLevel(80, { warnAt: 80, criticalAt: 95 }), 'warn')
    assert.equal(computeQuotaLevel(95, { warnAt: 80, criticalAt: 95 }), 'critical')
    assert.equal(computeQuotaLevel(null), 'ok')

    const leak = 'ERR AIzaSyABC1234567890XYZ postgres://u:p@host/db ya29.a0ARrdaM12345 SUPER_SECRET_999 Bearer tok_1234567890abcd'
    const clean = sanitizeFinanceSecrets(leak, ['SUPER_SECRET_999'])
    assert.ok(!clean.includes('AIzaSy'))
    assert.ok(!clean.includes('postgres://'))
    assert.ok(!clean.includes('ya29.'))
    assert.ok(!clean.includes('SUPER_SECRET_999'))
    assert.ok(!clean.includes('tok_1234567890abcd'))
  }

  // 4. R2 SigV4 signing, XML parsing & multi-page live fetch + graceful error
  {
    const signed = signR2GetRequest({
      host: 'acct123.r2.cloudflarestorage.com',
      canonicalUri: '/pinset-game-assets',
      queryParams: { 'max-keys': '1000', 'list-type': '2', 'continuation-token': 'a/b+c=' },
      accessKeyId: 'AKIA_TEST_KEY',
      secretAccessKey: 'SECRET_TEST_VALUE_123456',
      date: new Date('2026-12-20T12:00:00.000Z')
    })
    assert.equal(signed.canonicalQuery, 'continuation-token=a%2Fb%2Bc%3D&list-type=2&max-keys=1000')
    assert.ok(signed.headers.Authorization.startsWith('AWS4-HMAC-SHA256 Credential=AKIA_TEST_KEY/20261220/auto/s3/aws4_request'))
    assert.equal(signed.headers['x-amz-date'], '20261220T120000Z')
    assert.ok(signed.url.includes('https://acct123.r2.cloudflarestorage.com/pinset-game-assets?continuation-token='))

    const parsed = parseR2ListObjectsXml(`
      <ListBucketResult>
        <IsTruncated>true</IsTruncated>
        <NextContinuationToken>tok&amp;2</NextContinuationToken>
        <Contents><Key>a.bin</Key><Size>1048576</Size></Contents>
        <Contents><Key>b.mp4</Key><Size>2097152</Size></Contents>
      </ListBucketResult>
    `)
    assert.equal(parsed.totalBytes, 3145728)
    assert.equal(parsed.objectCount, 2)
    assert.equal(parsed.isTruncated, true)
    assert.equal(parsed.nextContinuationToken, 'tok&2')

    let callCount = 0
    const r2Ok = await fetchR2StorageQuota({
      env: {
        R2_ACCOUNT_ID: 'acct123',
        R2_ACCESS_KEY_ID: 'R2_ACCESS_SECRET_AAA',
        R2_SECRET_ACCESS_KEY: 'R2_SECRET_SECRET_BBB',
        R2_BUCKET: 'pinset-game-assets'
      },
      fetchImpl: async (url) => {
        callCount += 1
        if (callCount === 1) {
          assert.ok(url.includes('list-type=2'))
          return new Response(`
            <ListBucketResult>
              <IsTruncated>true</IsTruncated>
              <NextContinuationToken>page2</NextContinuationToken>
              <Contents><Size>5242880</Size></Contents>
            </ListBucketResult>
          `, { status: 200 })
        }
        assert.ok(url.includes('continuation-token=page2'))
        return new Response(`
          <ListBucketResult>
            <IsTruncated>false</IsTruncated>
            <Contents><Size>5242880</Size></Contents>
          </ListBucketResult>
        `, { status: 200 })
      }
    })
    assert.equal(callCount, 2)
    assert.equal(r2Ok.ok, true)
    assert.equal(r2Ok.source, 'live')
    assert.equal(r2Ok.used_mb, 10)
    assert.equal(r2Ok.object_count, 2)
    assert.equal(r2Ok.truncated, false)

    // Graceful degradation + secret scrubbing when R2 throws
    const r2Fail = await fetchR2StorageQuota({
      env: {
        R2_ACCOUNT_ID: 'acct123',
        R2_ACCESS_KEY_ID: 'R2_ACCESS_SECRET_AAA',
        R2_SECRET_ACCESS_KEY: 'R2_SECRET_SECRET_BBB',
        R2_BUCKET: 'pinset-game-assets'
      },
      fetchImpl: async () => {
        throw new Error('Auth failed for R2_SECRET_SECRET_BBB')
      }
    })
    assert.equal(r2Fail.ok, false)
    assert.equal(r2Fail.source, 'tracked')
    assert.ok(!r2Fail.error.includes('R2_SECRET_SECRET_BBB'))
  }

  // 5. External services directory completeness
  {
    const services = buildExternalServices()
    const groups = groupExternalServices(services)
    assert.equal(services.length, EXTERNAL_SERVICES.length)
    assert.ok(groups.length >= 5)
    const allUrls = services.flatMap(s => [s.url, ...s.links.map(l => l.url)])
    for (const mustHave of [
      'https://app.netlify.com/projects/pinset/overview',
      'https://dash.cloudflare.com/',
      'https://cdn.pinsetmantar.com',
      'https://console.neon.tech/app/projects/green-forest-23816632',
      'https://console.firebase.google.com/project/pinset-mushroom-empire/overview',
      'https://console.cloud.google.com/home/dashboard?project=pinset-mushroom-empire',
      'https://console.cloud.google.com/home/dashboard?project=pinset-gemini-paid',
      'https://console.cloud.google.com/billing/01EAE5-0A08CB-6EE077',
      'https://console.cloud.google.com/billing/016152-AE0DD3-E15C61',
      'https://aistudio.google.com/app/api-keys',
      'https://aistudio.google.com/app/usage',
      'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=1505473848188480',
      'https://business.facebook.com/latest/home?business_id=1847831342188581',
      'https://ads.google.com/aw/overview',
      'https://analytics.google.com/analytics/web/#/a421578659p571045154/reports/intelligenthome',
      'https://search.google.com/search-console?resource_id=sc-domain%3Apinsetmantar.com',
      'https://studio.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',
      'https://www.youtube.com/@PinsetMantar',
      'https://www.instagram.com/pinset.mantar/',
      'https://www.tiktok.com/@pinset.mantar',
      'https://github.com/cannmatik/Pinset',
      'https://pinsetmantar.com/',
      'https://pinsetmantar.com/links/',
      'https://pinsetmantar.com/game/'
    ]) {
      assert.ok(allUrls.includes(mustHave), `Missing required external service URL: ${mustHave}`)
    }
  }

  // 6. Financial summary calculation precision
  {
    const calc = computeFinancialSummary({
      subscriptions: [
        { id: 's1', billing_cycle: 'monthly', amount: 10, currency: 'USD', status: 'active' }, // 500 TRY
        { id: 's2', billing_cycle: 'yearly', amount: 1200, currency: 'TRY', status: 'active' }, // 100 TRY/mo
        { id: 's3', billing_cycle: 'monthly', amount: 999, currency: 'TRY', status: 'paused' }, // ignored
        { id: 's4', billing_cycle: 'free', amount: 0, currency: 'TRY', status: 'free' }
      ],
      entries: [
        { id: 'e1', entry_type: 'expense', category: 'tesis_egitim', amount: 1000, currency: 'TRY', entry_date: '2026-12-10' },
        { id: 'e2', entry_type: 'expense', category: 'api_ai', amount: 2, currency: 'USD', entry_date: '2026-11-15' }, // 100 TRY
        { id: 'e3', entry_type: 'income', category: 'sponsorluk', amount: 5000, currency: 'TRY', entry_date: '2026-12-18' }
      ],
      liveAds: {
        meta: { connected: true, amount_spent_usd: 4 }, // 200 TRY
        google: { ok: true, total_spend_try: 50 } // 50 TRY
      },
      settings: { usd_try_rate: 50 },
      selectedMonth: '2026-12',
      alertsCount: 2,
      now: new Date('2026-12-20T15:00:00Z')
    })

    assert.equal(calc.summary.monthly_fixed_try, 600)
    assert.equal(calc.summary.ad_spend_try, 250)
    assert.equal(calc.summary.totals_try.ledger_expense, 1100)
    assert.equal(calc.summary.totals_try.ledger_income, 5000)
    assert.equal(calc.summary.totals_try.total_expense, 1950) // 1100 + 250 + 600
    assert.equal(calc.summary.totals_try.net_cashflow, 3050) // 5000 - 1950
    assert.equal(calc.summary.totals_usd.net_cashflow, 61)
    assert.equal(calc.summary.totals_try.month_ledger_expense, 1000)
    assert.equal(calc.summary.totals_try.month_ledger_income, 5000)
    assert.equal(calc.monthly_series.length, 6)
    assert.equal(calc.monthly_series[5].month, '2026-12')
    assert.equal(calc.monthly_series[5].income_try, 5000)
    assert.equal(calc.monthly_series[5].expense_try, 1850) // 1000 + 250 + 600
    assert.ok(calc.category_breakdown.some(c => c.category === 'sponsorluk' && c.amount_try === 5000))
    assert.ok(calc.category_breakdown.some(c => c.category === 'reklam' && c.amount_try === 250))
  }

  // 7. End-to-end GET + Idempotent Seeding + Live Quotas + Alerts + Secret Redaction
  {
    const { sql, state } = createMockDb()
    state.socialPosts = [
      {
        platform: 'instagram_reels',
        status: 'yayimlandi',
        edited: '2026-12-20T14:00:00Z',
        publish_results: {
          instagram_reels: { status: 'published', ok: true, published_at: '2026-12-20T14:00:00Z' },
          youtube_shorts: { status: 'published', ok: true, published_at: '2026-12-20T14:05:00Z' }
        }
      }
    ]
    const fakeEnv = {
      GEMINI_API_KEY_FREE_CREDITS: 'AIzaSyFakeFreeKey123456789012345678901',
      GEMINI_API_KEY_PAID: 'AIzaSyFakePaidKey123456789012345678901',
      R2_ACCOUNT_ID: 'r2acct123',
      R2_ACCESS_KEY_ID: 'R2_KEY_SECRET_NEVER_EXPOSE',
      R2_SECRET_ACCESS_KEY: 'R2_SECRET_NEVER_EXPOSE_987654',
      R2_BUCKET: 'pinset-game-assets',
      GOOGLE_ADS_CUSTOMER_ID: '6306333245'
    }

    const res = await financeHandler(
      sql,
      editor,
      'GET',
      {},
      null,
      new Request('https://pinsetmantar.com/.netlify/functions/pinset-finance?month=2026-12'),
      {
        env: fakeEnv,
        now: new Date('2026-12-20T15:00:00Z'),
        fetchR2StorageQuotaFn: async () => ({
          ok: true,
          source: 'live',
          bucket: 'pinset-game-assets',
          used_bytes: 209715200,
          used_mb: 200,
          object_count: 42,
          truncated: false,
          error: null
        }),
        fetchLiveMetaAdsFn: async () => ({
          connected: true,
          account_id: 'act_1505473848188480',
          account_status: 1,
          currency: 'USD',
          amount_spent_usd: 3.75,
          account_balance_usd: 0.34,
          spend_cap_usd: null,
          error: null
        }),
        fetchLiveGoogleAdsFn: async () => ({
          ok: true,
          configured: true,
          customer_id: '6306333245',
          currency: 'TRY',
          total_spend_try: 420,
          total_budget_try: 500,
          remaining_budget_try: 80,
          error_code: null,
          error: null
        })
      }
    )

    assert.equal(res.status, 200)
    const rawJson = await res.text()
    // Zero raw secrets in response!
    assert.ok(!rawJson.includes('AIzaSyFakeFreeKey'))
    assert.ok(!rawJson.includes('AIzaSyFakePaidKey'))
    assert.ok(!rawJson.includes('R2_KEY_SECRET_NEVER_EXPOSE'))
    assert.ok(!rawJson.includes('R2_SECRET_NEVER_EXPOSE'))

    const data = JSON.parse(rawJson)
    assert.equal(data.ok, true)
    assert.equal(data.owner, false)
    assert.equal(data.selected_month, '2026-12')
    assert.equal(data.settings.usd_try_rate, DEFAULT_USD_TRY_RATE)
    assert.equal(data.subscriptions.length, DEFAULT_SUBSCRIPTIONS.length)

    // Both GCP subscriptions seeded as 'active'
    const gcpFreeSub = data.subscriptions.find(s => s.id === 'gcp-gemini-free')
    const gcpPaidSub = data.subscriptions.find(s => s.id === 'gcp-gemini-paid')
    assert.equal(gcpFreeSub.status, 'active')
    assert.equal(gcpPaidSub.status, 'active')

    // Quotas verification
    const r2Q = data.quotas.find(q => q.id === 'cloudflare_r2')
    assert.equal(r2Q.source, 'live')
    assert.equal(r2Q.used, 200)
    assert.equal(r2Q.limit, 10240)
    assert.equal(r2Q.level, 'ok')

    const neonQ = data.quotas.find(q => q.id === 'neon_storage')
    assert.equal(neonQ.source, 'live')
    assert.equal(neonQ.used, 18)
    assert.equal(neonQ.limit, 512)

    const metaQ = data.quotas.find(q => q.id === 'meta_ads_balance')
    assert.equal(metaQ.source, 'live')
    assert.equal(metaQ.level, 'warn') // $0.34 < $2

    const gadsQ = data.quotas.find(q => q.id === 'google_ads_budget')
    assert.equal(gadsQ.source, 'live')
    assert.equal(gadsQ.pct, 84) // 420 / 500 >= 80% -> warn
    assert.equal(gadsQ.level, 'warn')

    const igQ = data.quotas.find(q => q.id === 'instagram_antiban')
    assert.equal(igQ.source, 'calculated')
    assert.equal(igQ.used, 1)
    assert.equal(igQ.level, 'warn')

    const ytQ = data.quotas.find(q => q.id === 'youtube_api_quota')
    assert.equal(ytQ.source, 'calculated')
    assert.equal(ytQ.used, 1600)

    const gcpFreeQ = data.quotas.find(q => q.id === 'gcp_gemini_free')
    assert.equal(gcpFreeQ.status, 'active')
    assert.equal(gcpFreeQ.meta.key_configured, true)

    assert.ok(data.alerts.some(a => a.id === 'meta_ads_balance'))
    assert.ok(data.alerts.some(a => a.id === 'google_ads_budget'))
    assert.ok(data.alerts.some(a => a.id === 'instagram_antiban'))

    // 8. Full POST CRUD + Validation + Preserving user edits on re-seed
    // 8a. Add entry
    const addRes = await financeHandler(sql, owner, 'POST', {
      action: 'add_entry',
      entry_type: 'expense',
      category: 'tesis_egitim',
      title: 'Beşiktaş tesis keşif ulaşım',
      platform: 'Yerel',
      amount: 350.5,
      currency: 'TRY',
      entry_date: '2026-12-20',
      notes: 'Keşif notu'
    })
    assert.equal(addRes.status, 200)
    const added = await addRes.json()
    assert.equal(added.ok, true)
    assert.equal(added.entry.amount, 350.5)
    const entryId = added.entry.id

    // 8b. Update entry
    const updRes = await financeHandler(sql, owner, 'POST', {
      action: 'update_entry',
      id: entryId,
      entry_type: 'income',
      category: 'sponsorluk',
      title: 'Mini dizi sponsorluk avansı',
      platform: 'YouTube',
      amount: 7500,
      currency: 'TRY',
      entry_date: '2026-12-20',
      notes: 'Güncellendi'
    })
    assert.equal(updRes.status, 200)
    const updated = await updRes.json()
    assert.equal(updated.entry.entry_type, 'income')
    assert.equal(updated.entry.amount, 7500)

    // 8c. Update missing entry -> 404
    const missingUpd = await financeHandler(sql, owner, 'POST', {
      action: 'update_entry',
      id: 'fin_does_not_exist',
      entry_type: 'expense',
      category: 'diger',
      title: 'X',
      amount: 10,
      currency: 'TRY',
      entry_date: '2026-12-20'
    })
    assert.equal(missingUpd.status, 404)

    // 8d. Validation failures -> 400
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'add_entry', entry_type: 'bad', category: 'diger', title: 'X', amount: 10 })).status, 400)
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'add_entry', entry_type: 'expense', category: 'diger', title: 'X', amount: -5 })).status, 400)
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'add_entry', entry_type: 'expense', category: 'diger', title: 'X', amount: 5, entry_date: '20-12-2026' })).status, 400)
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'unknown_action' })).status, 400)

    // 8e. Delete entry
    const delRes = await financeHandler(sql, owner, 'POST', { action: 'delete_entry', id: entryId })
    assert.equal(delRes.status, 200)
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'delete_entry', id: entryId })).status, 404)

    // 8f. Upsert subscription (edit existing default + verify not overwritten by GET!)
    const badUrlSub = await financeHandler(sql, owner, 'POST', {
      action: 'upsert_subscription',
      id: 'bad-url',
      name: 'Bad URL',
      category: 'yazilim',
      console_url: 'javascript:alert(1)'
    })
    assert.equal(badUrlSub.status, 400)

    const editSub = await financeHandler(sql, owner, 'POST', {
      action: 'upsert_subscription',
      id: 'netlify-free',
      name: 'Netlify Pro (Test)',
      provider: 'Netlify',
      category: 'altyapi',
      plan_name: 'Pro',
      billing_cycle: 'monthly',
      amount: 19,
      currency: 'USD',
      status: 'active',
      renewal_date: '2027-01-20',
      console_url: 'https://app.netlify.com/projects/pinset/usage',
      notes: 'Kullanıcı düzenlemesi'
    })
    assert.equal(editSub.status, 200)

    // Create custom sub and delete it
    const customSub = await financeHandler(sql, owner, 'POST', {
      action: 'upsert_subscription',
      name: 'Figma Starter',
      provider: 'Figma',
      category: 'yazilim',
      plan_name: 'Starter',
      billing_cycle: 'monthly',
      amount: 12,
      currency: 'USD',
      status: 'needs_attention'
    })
    assert.equal(customSub.status, 200)
    const customSubId = (await customSub.json()).subscription.id

    // Update settings (rate + manual meter -> trigger critical Netlify alert >= 90%)
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'update_settings', usd_try_rate: 0 })).status, 400)
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'update_settings', manual_meters: { invalid_key: 10 } })).status, 400)

    const setRes = await financeHandler(sql, owner, 'POST', {
      action: 'update_settings',
      usd_try_rate: 52.5,
      manual_meters: { netlify_credits_used: 280 }
    })
    assert.equal(setRes.status, 200)
    const setJson = await setRes.json()
    assert.equal(setJson.settings.usd_try_rate, 52.5)
    assert.equal(setJson.settings.manual_meters.netlify_credits_used, 280)

    // Verify GET preserves edited subscription, updated settings, and raises critical alert
    const afterRes = await financeHandler(sql, owner, 'GET', {}, null, null, {
      env: fakeEnv,
      fetchR2StorageQuotaFn: async () => ({ ok: false, source: 'tracked', bucket: 'pinset-game-assets', used_bytes: null, used_mb: null, object_count: null, truncated: false, error: 'skip' }),
      fetchLiveMetaAdsFn: async () => ({ connected: false, account_id: 'act_1505473848188480', account_status: null, currency: 'USD', amount_spent_usd: null, account_balance_usd: null, spend_cap_usd: null, error: null }),
      fetchLiveGoogleAdsFn: async () => ({ ok: false, configured: true, customer_id: '6306333245', currency: 'TRY', total_spend_try: 0, total_budget_try: 500, remaining_budget_try: 500, error_code: 'CUSTOMER_NOT_ENABLED', error: 'wait' })
    })
    const afterData = await afterRes.json()
    assert.equal(afterData.subscriptions.find(s => s.id === 'netlify-free').name, 'Netlify Pro (Test)')
    assert.equal(afterData.settings.usd_try_rate, 52.5)
    const netlifyQ = afterData.quotas.find(q => q.id === 'netlify_credits')
    assert.equal(netlifyQ.used, 280)
    assert.equal(netlifyQ.level, 'critical') // 280/300 = 93.33% >= 90%
    assert.ok(afterData.alerts.some(a => a.id === 'netlify_credits' && a.severity === 'error'))
    assert.ok(afterData.alerts.some(a => a.id === `sub_${customSubId}`))

    // Delete custom subscription
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'delete_subscription', id: customSubId })).status, 200)
    assert.equal((await financeHandler(sql, owner, 'POST', { action: 'delete_subscription', id: customSubId })).status, 404)
  }

  assert.ok(SUBSCRIPTION_CATEGORIES.includes('ai'))
  assert.ok(LEDGER_CATEGORIES.includes('sponsorluk'))

  console.log('FINANCE_TESTS_OK')
} finally {
  if (prevOwnerEmail === undefined) delete process.env.PINSET_OWNER_EMAIL
  else process.env.PINSET_OWNER_EMAIL = prevOwnerEmail
}
