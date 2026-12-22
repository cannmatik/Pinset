import assert from 'node:assert/strict'
import fs from 'node:fs'
import adsFn from '../netlify/functions/pinset-ads.mjs'
import {
  DEFAULT_AD_ACCOUNT_ID,
  DEFAULT_PORTFOLIO_ID,
  DEFAULT_PAGE_ID,
  DEFAULT_IG_USER_ID,
  normalizeAdAccountId,
  resolveAdAccountConfig,
  buildAdsSetupSteps,
  adsHandler
} from '../netlify/functions/_lib/ads.mjs'
import { extractGoogleAdsError } from '../netlify/functions/_lib/google-ads.mjs'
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
const prevPinsetAdminKeyLower = process.env.pinset_meta_admin_api_key
const prevPinsetAdminKeyUpper = process.env.PINSET_META_ADMIN_API_KEY
const prevPinsetAdminIdLower = process.env.pinset_meta_admin_api_id
const prevPinsetAdminIdUpper = process.env.PINSET_META_ADMIN_API_ID
const prevAdsToken = process.env.META_ADS_ACCESS_TOKEN
const prevSysToken = process.env.META_SYSTEM_USER_TOKEN
const prevMetaToken = process.env.META_ACCESS_TOKEN
const prevAdAccount = process.env.META_AD_ACCOUNT_ID
const prevSecret = process.env.SOCIAL_TOKEN_SECRET

process.env.PINSET_OWNER_EMAIL = owner.email
delete process.env.pinset_meta_admin_api_key
delete process.env.PINSET_META_ADMIN_API_KEY
delete process.env.pinset_meta_admin_api_id
delete process.env.PINSET_META_ADMIN_API_ID
delete process.env.META_ADS_ACCESS_TOKEN
delete process.env.META_SYSTEM_USER_TOKEN
delete process.env.META_ACCESS_TOKEN
delete process.env.META_AD_ACCOUNT_ID
process.env.SOCIAL_TOKEN_SECRET = 'test-social-secret-key-123456'

const editors = new Set([editor.email])
let mockConnections = []
const sql = async (parts, ...vals) => {
  const q = parts.join(' ').replace(/\s+/g, ' ').trim()
  if (q.startsWith('SELECT 1 FROM pinset_editors')) return editors.has(vals[0]) ? [{}] : []
  if (q.includes('FROM pinset_social_connections')) return mockConnections
  return []
}

const jsonRes = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' }
})

try {
  // 1. Exports & helpers
  assert.equal(DEFAULT_AD_ACCOUNT_ID, 'act_1505473848188480')
  assert.equal(DEFAULT_PORTFOLIO_ID, '1847831342188581')
  assert.equal(DEFAULT_PAGE_ID, '1504405679429157')
  assert.equal(DEFAULT_IG_USER_ID, '17841447513795642')

  assert.equal(normalizeAdAccountId('1505473848188480'), 'act_1505473848188480')
  assert.equal(normalizeAdAccountId('act_1505473848188480'), 'act_1505473848188480')
  assert.equal(normalizeAdAccountId('ACT_1505473848188480'), 'act_1505473848188480')
  assert.equal(normalizeAdAccountId('bad'), '')

  const steps = buildAdsSetupSteps()
  assert.ok(Array.isArray(steps) && steps.length >= 4)
  assert.ok(steps.some(s => s.includes('1847831342188581')))
  assert.ok(steps.some(s => s.includes('pinset_meta_admin_api_key')))
  assert.ok(steps.some(s => s.includes('META_ADS_ACCESS_TOKEN')))
  assert.ok(steps.some(s => s.includes('ads_read') && s.includes('ads_management') && s.includes('instagram_manage_insights')))

  // 2. Auth wrapper (401 / 405)
  assert.equal((await adsFn(new Request('https://example.org/.netlify/functions/pinset-ads'))).status, 401)
  assert.equal((await adsFn(new Request('https://example.org/.netlify/functions/pinset-ads', { method: 'DELETE' }))).status, 405)

  // 3. Handler auth: stranger rejected, unverified owner rejected, editor cannot POST
  assert.equal((await adsHandler(sql, stranger, 'GET', {})).status, 403)
  assert.equal((await adsHandler(sql, { ...owner, email_verified: false }, 'GET', {})).status, 403)
  assert.equal((await adsHandler(sql, editor, 'POST', { action: 'update_status', entity_id: '123456789', status: 'PAUSED' })).status, 403)

  // 4. Missing token -> graceful 200 connected: false
  {
    const res = await adsHandler(sql, editor, 'GET', {})
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.connected, false)
    assert.equal(data.api_version, 'v23.0')
    assert.equal(data.configured_account_id, DEFAULT_AD_ACCOUNT_ID)
    assert.equal(data.portfolio_id, DEFAULT_PORTFOLIO_ID)
    assert.deepEqual(data.missing_permissions, ['ads_read', 'ads_management', 'instagram_manage_insights'])
    assert.deepEqual(data.campaigns, [])
    assert.deepEqual(data.adsets, [])
    assert.deepEqual(data.ads, [])
    assert.deepEqual(data.insights, { today: null, last_7d: null, by_ad: [] })
    assert.deepEqual(data.daily_series, [])
    assert.equal(data.google_ads.ok, true)
    assert.equal(data.google_ads.configured, false)
    assert.equal(data.google_ads.api_version, 'v26')
    assert.equal(data.google_ads.setup_steps.length, 3)
  }

  // 5. Missing ads_read diagnostic (never 500, never leaks token!)
  {
    const secretTok = 'SUPER_SECRET_TOKEN_XYZ_987'
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      accessToken: secretTok,
      fetchFn: async (url) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({
            data: [
              { permission: 'instagram_manage_insights', status: 'granted' },
              { permission: 'ads_read', status: 'declined' }
            ]
          })
        }
        throw new Error(`Unexpected call: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const raw = await res.text()
    assert.ok(!raw.includes(secretTok), 'Token must never leak in response')
    const data = JSON.parse(raw)
    assert.equal(data.connected, false)
    assert.equal(data.token_source, 'deps')
    assert.equal(data.permissions.instagram_manage_insights, true)
    assert.equal(data.permissions.ads_read, false)
    assert.ok(data.missing_permissions.includes('ads_read'))
    assert.ok(data.missing_permissions.includes('ads_management'))
    assert.ok(data.error.includes('ads_read'))
  }

  // 6. Account permission error (code 200) -> graceful connected: false
  {
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      accessToken: 'tok-perm-200',
      fetchFn: async (url) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_read', status: 'granted' }] })
        }
        if (url.includes(`/${DEFAULT_AD_ACCOUNT_ID}?fields=`)) {
          return jsonRes({ error: { code: 200, message: 'Permissions error' } }, 403)
        }
        return jsonRes({ data: [] })
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.connected, false)
    assert.equal(data.meta_error_code, 200)
    assert.ok(data.error.includes('200'))
  }

  // 7. Token lookup priority: decrypted instagram row used when META_ADS_ACCESS_TOKEN missing
  {
    const igTok = 'IG_OAUTH_DECRYPTED_TOKEN_111'
    mockConnections = [{
      provider: 'instagram',
      mode: 'oauth',
      base_url: '',
      account_id: DEFAULT_IG_USER_ID,
      account_name: '@pinset.mantar',
      integrations: '[]',
      encrypted_tokens: encryptJson({ access_token: igTok }, process.env.SOCIAL_TOKEN_SECRET),
      token_expires_at: null,
      scopes: '',
      updated_at: '2026-12-20T00:00:00Z'
    }]
    let seenAuth = ''
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      fetchFn: async (_url, init) => {
        seenAuth = init?.headers?.Authorization || ''
        return jsonRes({ error: { code: 190, message: `Invalid OAuth access token ${igTok}` } }, 400)
      }
    })
    assert.equal(seenAuth, `Bearer ${igTok}`)
    const raw = await res.text()
    assert.ok(!raw.includes(igTok), 'Decrypted token must be redacted from error messages')
    const data = JSON.parse(raw)
    assert.equal(data.connected, false)
    assert.equal(data.token_source, 'oauth:instagram')
    mockConnections = []
  }

  // 8. Connected overview parsing (cents -> USD, insights)
  {
    const secretTok = 'LIVE_ADS_TOKEN_ABC'
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      accessToken: secretTok,
      fetchFn: async (url) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({
            data: [
              { permission: 'ads_read', status: 'granted' },
              { permission: 'ads_management', status: 'granted' },
              { permission: 'instagram_manage_insights', status: 'granted' }
            ]
          })
        }
        if (url.includes(`/${DEFAULT_AD_ACCOUNT_ID}?fields=name`)) {
          return jsonRes({
            id: DEFAULT_AD_ACCOUNT_ID,
            name: 'Pinset Ad Account',
            account_status: 1,
            currency: 'USD',
            amount_spent: '12345',
            spend_cap: '50000',
            balance: '678'
          })
        }
        if (url.includes('/campaigns?')) {
          return jsonRes({
            data: [{
              id: '111222333',
              name: 'Pinset Reels Boost',
              objective: 'OUTCOME_TRAFFIC',
              status: 'ACTIVE',
              effective_status: 'ACTIVE',
              daily_budget: '500',
              lifetime_budget: '0',
              created_time: '2026-12-19T10:00:00+0000'
            }]
          })
        }
        if (url.includes('/adsets?')) {
          return jsonRes({
            data: [{
              id: '222333444',
              name: 'Besiktas 18-34',
              campaign_id: '111222333',
              status: 'ACTIVE',
              effective_status: 'ACTIVE',
              daily_budget: '1000',
              optimization_goal: 'LINK_CLICKS',
              billing_event: 'IMPRESSIONS',
              destination_type: 'WEBSITE',
              targeting: { age_min: 18, age_max: 34 },
              learning_stage_info: { status: 'LEARNING' }
            }]
          })
        }
        if (url.includes('/ads?')) {
          return jsonRes({
            data: [{
              id: '333444555',
              name: 'AD01 Reel',
              adset_id: '222333444',
              status: 'PAUSED',
              effective_status: 'PAUSED',
              configured_status: 'PAUSED',
              issues_info: [],
              creative: {
                id: '444555666',
                name: 'AD01 Creative',
                object_story_id: '1504405679429157_987654321',
                instagram_permalink_url: 'https://www.instagram.com/reel/DhIX5IYoYQk/'
              }
            }]
          })
        }
        if (url.includes('date_preset=today')) {
          return jsonRes({
            data: [{
              spend: '3.25',
              impressions: '1200',
              reach: '980',
              clicks: '42',
              inline_link_clicks: '31',
              ctr: '3.5',
              cpc: '0.077',
              cpm: '2.71',
              actions: [{ action_type: 'link_click', value: '31' }]
            }]
          })
        }
        if (url.includes('date_preset=last_7d&level=account')) {
          return jsonRes({
            data: [{
              spend: '24.50',
              impressions: '9500',
              reach: '7100',
              clicks: '310',
              inline_link_clicks: '220',
              ctr: '3.26',
              cpc: '0.079',
              cpm: '2.58',
              actions: []
            }]
          })
        }
        if (url.includes('date_preset=last_7d&level=ad')) {
          return jsonRes({
            data: [{
              ad_id: '333444555',
              ad_name: 'AD01 Reel',
              spend: '12.00',
              impressions: '4200',
              reach: '3300',
              clicks: '140',
              inline_link_clicks: '105',
              ctr: '3.33',
              cpc: '0.086',
              cpm: '2.86',
              actions: []
            }]
          })
        }
        if (url.includes('date_preset=last_14d&time_increment=1')) {
          assert.ok(url.startsWith('https://graph.facebook.com/v23.0/'), 'Must use Graph API v23.0')
          return jsonRes({
            data: [
              {
                date_start: '2026-12-19',
                spend: '4.10',
                impressions: '1500',
                clicks: '55',
                inline_link_clicks: '40',
                ctr: '3.67',
                actions: [{ action_type: 'video_view', value: '820' }]
              },
              {
                date_start: '2026-12-18',
                spend: '2.50',
                impressions: '900',
                clicks: '30',
                inline_link_clicks: '21',
                ctr: '3.33',
                video_thruplay_watched_actions: [{ action_type: 'video_view', value: '310' }]
              }
            ]
          })
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const raw = await res.text()
    assert.ok(!raw.includes(secretTok))
    const data = JSON.parse(raw)
    assert.equal(data.connected, true)
    assert.equal(data.api_version, 'v23.0')
    assert.equal(data.graph_version, 'v23.0')
    assert.equal(data.graph_sunset, '2027-10-08')
    assert.equal(data.amount_spent_usd, 123.45)
    assert.equal(data.account_balance_usd, 6.78)
    assert.equal(data.account.amount_spent, '12345')
    assert.equal(data.account.amount_spent_usd, 123.45)
    assert.equal(data.account.spend_cap_usd, 500)
    assert.equal(data.account.balance_usd, 6.78)
    assert.equal(data.account.account_balance_usd, 6.78)
    assert.equal(data.campaigns[0].daily_budget_usd, 5)
    assert.equal(data.adsets[0].daily_budget_usd, 10)
    assert.equal(data.adsets[0].destination_type, 'WEBSITE')
    assert.equal(data.ads[0].creative.instagram_permalink_url, 'https://www.instagram.com/reel/DhIX5IYoYQk/')
    assert.equal(data.insights.today.spend, 3.25)
    assert.equal(data.insights.last_7d.impressions, 9500)
    assert.equal(data.insights.by_ad[0].ad_id, '333444555')
    assert.deepEqual(data.daily_series, [
      { date: '2026-12-18', spend: 2.5, impressions: 900, clicks: 30, link_clicks: 21, video_views: 310, ctr: 3.33 },
      { date: '2026-12-19', spend: 4.1, impressions: 1500, clicks: 55, link_clicks: 40, video_views: 820, ctr: 3.67 }
    ])
    assert.equal(data.google_ads.ok, true)
    assert.equal(data.google_ads.configured, false)
    assert.equal(data.google_ads.api_version, 'v26')
    assert.deepEqual(data.missing_permissions, [])
  }

  // 9. POST missing ads_management -> 403 Turkish error
  {
    const res = await adsHandler(sql, owner, 'POST', {
      action: 'update_status',
      entity_id: '333444555',
      status: 'PAUSED'
    }, null, null, {
      accessToken: 'read-only-tok',
      fetchFn: async () => jsonRes({ data: [{ permission: 'ads_read', status: 'granted' }] })
    })
    assert.equal(res.status, 403)
    const data = await res.json()
    assert.ok(data.error.includes('ads_management'))
    assert.ok(data.error.includes('META_ADS_ACCESS_TOKEN'))
  }

  // 10. POST update_status
  {
    const calls = []
    const res = await adsHandler(sql, owner, 'POST', {
      action: 'update_status',
      entity_id: '333444555',
      status: 'PAUSED'
    }, null, null, {
      accessToken: 'mgmt-tok',
      fetchFn: async (url, init) => {
        calls.push({ url, method: init?.method || 'GET', body: init?.body })
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
        }
        return jsonRes({ success: true })
      }
    })
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { ok: true, entity_id: '333444555', status: 'PAUSED' })
    assert.equal(calls[1].method, 'POST')
    assert.ok(calls[1].url.endsWith('/333444555'))
    assert.equal(calls[1].body, 'status=PAUSED')

    // Invalid status rejected
    const bad = await adsHandler(sql, owner, 'POST', {
      action: 'update_status',
      entity_id: '333444555',
      status: 'DELETED'
    }, null, null, {
      accessToken: 'mgmt-tok',
      fetchFn: async () => jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
    })
    assert.equal(bad.status, 400)
  }

  // 11. POST update_budget ($1..$50 cap + >25% learning_warning + confirm_budget)
  {
    const permOnlyFetch = async () => jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })

    const low = await adsHandler(sql, owner, 'POST', {
      action: 'update_budget',
      adset_id: '222333444',
      daily_budget_usd: 0.5
    }, null, null, { accessToken: 'mgmt-tok', fetchFn: permOnlyFetch })
    assert.equal(low.status, 400)

    const high = await adsHandler(sql, owner, 'POST', {
      action: 'update_budget',
      adset_id: '222333444',
      daily_budget_usd: 51
    }, null, null, { accessToken: 'mgmt-tok', fetchFn: permOnlyFetch })
    assert.equal(high.status, 400)

    let postedBudget = null
    const mockBudgetFetch = async (url, init) => {
      if (url.endsWith('/me/permissions')) {
        return jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
      }
      if ((init?.method || 'GET') === 'GET') {
        return jsonRes({ id: '222333444', name: 'Besiktas 18-34', daily_budget: '1000' }) // $10.00
      }
      postedBudget = init?.body
      return jsonRes({ success: true })
    }

    // +50% increase without confirm_budget -> warning, NOT executed
    const warnRes = await adsHandler(sql, owner, 'POST', {
      action: 'update_budget',
      adset_id: '222333444',
      daily_budget_usd: 15
    }, null, null, { accessToken: 'mgmt-tok', fetchFn: mockBudgetFetch })
    assert.equal(warnRes.status, 200)
    const warnData = await warnRes.json()
    assert.equal(warnData.ok, false)
    assert.equal(warnData.requires_confirmation, true)
    assert.equal(warnData.learning_warning, true)
    assert.equal(postedBudget, null)

    // +50% increase WITH confirm_budget: true -> executed (1500 cents)
    const okRes = await adsHandler(sql, owner, 'POST', {
      action: 'update_budget',
      adset_id: '222333444',
      daily_budget_usd: 15,
      confirm_budget: true
    }, null, null, { accessToken: 'mgmt-tok', fetchFn: mockBudgetFetch })
    assert.equal(okRes.status, 200)
    const okData = await okRes.json()
    assert.equal(okData.ok, true)
    assert.equal(okData.learning_warning, true)
    assert.equal(okData.daily_budget, '1500')
    assert.equal(postedBudget, 'daily_budget=1500')

    // +20% increase (<=25%) -> executes immediately without confirm_budget
    postedBudget = null
    const smallRes = await adsHandler(sql, owner, 'POST', {
      action: 'update_budget',
      adset_id: '222333444',
      daily_budget_usd: 12
    }, null, null, { accessToken: 'mgmt-tok', fetchFn: mockBudgetFetch })
    assert.equal(smallRes.status, 200)
    const smallData = await smallRes.json()
    assert.equal(smallData.ok, true)
    assert.equal(smallData.learning_warning, false)
    assert.equal(postedBudget, 'daily_budget=1200')
  }

  // 12. POST create_paused_reel_ad -> ALWAYS sends status: 'PAUSED'
  {
    const sent = []
    const res = await adsHandler(sql, owner, 'POST', {
      action: 'create_paused_reel_ad',
      adset_id: '222333444',
      name: 'MD S01E01 Test Draft',
      ig_media_id: '18012345678901234',
      utm_url: 'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=paid&utm_campaign=md-s01e01',
      status: 'ACTIVE' // Caller attempt to force ACTIVE MUST be ignored!
    }, null, null, {
      accessToken: 'mgmt-tok',
      fetchFn: async (url, init) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
        }
        const parsed = init?.body ? JSON.parse(init.body) : null
        sent.push({ url, payload: parsed })
        if (url.endsWith('/adcreatives')) return jsonRes({ id: '999000111' })
        if (url.endsWith('/ads')) return jsonRes({ id: '888000222' })
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.deepEqual(data, {
      ok: true,
      ad_id: '888000222',
      creative_id: '999000111',
      adset_id: '222333444',
      name: 'MD S01E01 Test Draft',
      status: 'PAUSED'
    })
    assert.equal(sent.length, 2)
    assert.ok(sent[0].url.endsWith(`/${DEFAULT_AD_ACCOUNT_ID}/adcreatives`))
    assert.equal(sent[0].payload.instagram_user_id, DEFAULT_IG_USER_ID)
    assert.equal(sent[0].payload.source_instagram_media_id, '18012345678901234')
    assert.equal(sent[0].payload.object_id, DEFAULT_PAGE_ID)
    assert.equal(sent[0].payload.call_to_action.value.link, 'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=paid&utm_campaign=md-s01e01')
    assert.ok(sent[1].url.endsWith(`/${DEFAULT_AD_ACCOUNT_ID}/ads`))
    assert.equal(sent[1].payload.status, 'PAUSED')

    // Reject non-https utm_url
    const badUtm = await adsHandler(sql, owner, 'POST', {
      action: 'create_paused_reel_ad',
      adset_id: '222333444',
      name: 'Bad UTM',
      ig_media_id: '18012345678901234',
      utm_url: 'http://pinsetmantar.com/game/'
    }, null, null, {
      accessToken: 'mgmt-tok',
      fetchFn: async () => jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
    })
    assert.equal(badUtm.status, 400)
  }

  // 13. pinset_meta_admin_api_key priority over PINSET_META_ADMIN_API_KEY, META_ADS_ACCESS_TOKEN, and DB IG token
  {
    const adminLowerTok = 'ADMIN_LOWER_KEY_SECRET_001'
    const adminUpperTok = 'ADMIN_UPPER_KEY_SECRET_002'
    const envAdsTok = 'ENV_META_ADS_SECRET_003'
    const igDbTok = 'DB_IG_OAUTH_SECRET_004'
    mockConnections = [{
      provider: 'instagram',
      mode: 'oauth',
      base_url: '',
      account_id: DEFAULT_IG_USER_ID,
      account_name: '@pinset.mantar',
      integrations: '[]',
      encrypted_tokens: encryptJson({ access_token: igDbTok }, process.env.SOCIAL_TOKEN_SECRET),
      token_expires_at: null,
      scopes: '',
      updated_at: '2026-12-20T00:00:00Z'
    }]

    // 13a. Case-sensitive check via Netlify.env.get (Linux/production parity even on Windows)
    const prevNetlify = globalThis.Netlify
    const mockEnv = new Map([
      ['pinset_meta_admin_api_key', adminLowerTok],
      ['PINSET_META_ADMIN_API_KEY', adminUpperTok],
      ['META_ADS_ACCESS_TOKEN', envAdsTok]
    ])
    globalThis.Netlify = { env: { get: (k) => mockEnv.get(k) } }
    try {
      let seenAuth = ''
      const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
        fetchFn: async (_url, init) => {
          seenAuth = init?.headers?.Authorization || ''
          return jsonRes({ error: { code: 190, message: `Invalid token ${adminLowerTok}` } }, 400)
        }
      })
      assert.equal(seenAuth, `Bearer ${adminLowerTok}`)
      const raw = await res.text()
      assert.ok(!raw.includes(adminLowerTok), 'pinset_meta_admin_api_key must never leak')
      assert.ok(!raw.includes(adminUpperTok))
      assert.ok(!raw.includes(envAdsTok))
      assert.ok(!raw.includes(igDbTok))
      const data = JSON.parse(raw)
      assert.equal(data.token_source, 'env:pinset_meta_admin_api_key')

      // 13b. Fallback to PINSET_META_ADMIN_API_KEY when lowercase is unset
      mockEnv.delete('pinset_meta_admin_api_key')
      const resUpper = await adsHandler(sql, owner, 'GET', {}, null, null, {
        fetchFn: async (_url, init) => {
          seenAuth = init?.headers?.Authorization || ''
          return jsonRes({ error: { code: 190, message: `Invalid token ${adminUpperTok}` } }, 400)
        }
      })
      assert.equal(seenAuth, `Bearer ${adminUpperTok}`)
      const dataUpper = await resUpper.json()
      assert.equal(dataUpper.token_source, 'env:PINSET_META_ADMIN_API_KEY')
    } finally {
      if (prevNetlify === undefined) delete globalThis.Netlify
      else globalThis.Netlify = prevNetlify
    }

    // 13c. Real process.env priority over META_ADS_ACCESS_TOKEN and DB IG token
    process.env.pinset_meta_admin_api_key = adminLowerTok
    process.env.META_ADS_ACCESS_TOKEN = envAdsTok
    let seenProcAuth = ''
    const resProc = await adsHandler(sql, owner, 'GET', {}, null, null, {
      fetchFn: async (_url, init) => {
        seenProcAuth = init?.headers?.Authorization || ''
        return jsonRes({ error: { code: 190, message: `Invalid token ${adminLowerTok}` } }, 400)
      }
    })
    assert.equal(seenProcAuth, `Bearer ${adminLowerTok}`)
    const dataProc = await resProc.json()
    assert.equal(dataProc.token_source, 'env:pinset_meta_admin_api_key')

    delete process.env.pinset_meta_admin_api_key
    delete process.env.PINSET_META_ADMIN_API_KEY
    delete process.env.META_ADS_ACCESS_TOKEN
    mockConnections = []
  }

  // 14. pinset_meta_admin_api_id holding a System User ID (999111222333) does NOT become act_999111222333
  {
    assert.deepEqual(resolveAdAccountConfig('', '999111222333'), {
      accountId: DEFAULT_AD_ACCOUNT_ID,
      systemUserId: '999111222333',
      accountIdSource: 'default'
    })
    assert.deepEqual(resolveAdAccountConfig('act_777888999000', '999111222333'), {
      accountId: 'act_777888999000',
      systemUserId: '999111222333',
      accountIdSource: 'META_AD_ACCOUNT_ID'
    })
    assert.deepEqual(resolveAdAccountConfig('', 'act_555666777888'), {
      accountId: 'act_555666777888',
      systemUserId: null,
      accountIdSource: 'pinset_meta_admin_api_id'
    })
    assert.deepEqual(resolveAdAccountConfig('', '1505473848188480'), {
      accountId: DEFAULT_AD_ACCOUNT_ID,
      systemUserId: null,
      accountIdSource: 'pinset_meta_admin_api_id'
    })
    assert.deepEqual(resolveAdAccountConfig('', 'not-a-numeric-secret'), {
      accountId: DEFAULT_AD_ACCOUNT_ID,
      systemUserId: null,
      accountIdSource: 'default'
    })

    process.env.pinset_meta_admin_api_id = '999111222333'
    const requestedUrls = []
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      accessToken: 'sys-id-tok',
      fetchFn: async (url) => {
        requestedUrls.push(url)
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_read', status: 'granted' }] })
        }
        if (url.includes(`/${DEFAULT_AD_ACCOUNT_ID}?fields=`)) {
          return jsonRes({ id: DEFAULT_AD_ACCOUNT_ID, name: 'Pinset Ads', account_status: 1, currency: 'USD' })
        }
        return jsonRes({ data: [] })
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.connected, true)
    assert.equal(data.configured_account_id, DEFAULT_AD_ACCOUNT_ID)
    assert.equal(data.account_id, DEFAULT_AD_ACCOUNT_ID)
    assert.equal(data.system_user_id, '999111222333')
    assert.ok(!requestedUrls.some(u => u.includes('act_999111222333')), 'Must never query act_999111222333')
    delete process.env.pinset_meta_admin_api_id
  }

  // 15. /me/adaccounts auto-discovery fallback on Meta error code 100 and 200
  {
    const discoveredId = 'act_444555666777'
    const seenUrls = []
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      accessToken: 'discover-tok-100',
      adAccountId: 'act_111111111111',
      fetchFn: async (url) => {
        seenUrls.push(url)
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_read', status: 'granted' }] })
        }
        if (url.includes('/act_111111111111?fields=')) {
          return jsonRes({ error: { code: 100, message: 'Unsupported get request' } }, 400)
        }
        if (url.includes('/me/adaccounts?')) {
          return jsonRes({
            data: [
              { id: 'act_222222222222', name: 'Disabled Account', account_status: 2, currency: 'TRY' },
              { id: discoveredId, name: 'Active Pinset Account', account_status: 1, currency: 'USD' }
            ]
          })
        }
        if (url.includes(`/${discoveredId}?fields=`)) {
          return jsonRes({ id: discoveredId, name: 'Active Pinset Account', account_status: 1, currency: 'USD', amount_spent: '500' })
        }
        if (url.includes(`/${discoveredId}/campaigns?`)) {
          return jsonRes({ data: [{ id: '900100200', name: 'Discovered Campaign', status: 'ACTIVE' }] })
        }
        return jsonRes({ data: [] })
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.connected, true)
    assert.equal(data.configured_account_id, 'act_111111111111')
    assert.equal(data.account_id, discoveredId)
    assert.equal(data.account.amount_spent_usd, 5)
    assert.equal(data.campaigns[0].id, '900100200')
    assert.deepEqual(data.discovered_ad_accounts, [
      { id: 'act_222222222222', name: 'Disabled Account', account_status: 2, currency: 'TRY' },
      { id: discoveredId, name: 'Active Pinset Account', account_status: 1, currency: 'USD' }
    ])
    assert.ok(seenUrls.some(u => u.includes('/me/adaccounts?fields=id,name,account_status,currency&limit=25')))

    // Also verify code 200 prefers DEFAULT_AD_ACCOUNT_ID when listed
    const res200 = await adsHandler(sql, owner, 'GET', {}, null, null, {
      accessToken: 'discover-tok-200',
      adAccountId: 'act_333333333333',
      fetchFn: async (url) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_read', status: 'granted' }] })
        }
        if (url.includes('/act_333333333333?fields=')) {
          return jsonRes({ error: { code: 200, message: 'Permissions error' } }, 403)
        }
        if (url.includes('/me/adaccounts?')) {
          return jsonRes({
            data: [
              { id: 'act_888888888888', name: 'Other Active', account_status: 1, currency: 'TRY' },
              { id: DEFAULT_AD_ACCOUNT_ID, name: 'Primary Pinset', account_status: 1, currency: 'USD' }
            ]
          })
        }
        if (url.includes(`/${DEFAULT_AD_ACCOUNT_ID}?fields=`)) {
          return jsonRes({ id: DEFAULT_AD_ACCOUNT_ID, name: 'Primary Pinset', account_status: 1, currency: 'USD' })
        }
        return jsonRes({ data: [] })
      }
    })
    assert.equal(res200.status, 200)
    const data200 = await res200.json()
    assert.equal(data200.connected, true)
    assert.equal(data200.account_id, DEFAULT_AD_ACCOUNT_ID)
    assert.equal(data200.discovered_ad_accounts.length, 2)
  }

  // 16. Embedded Google Ads v26 (configured GAQL response, TrueView metrics, developer-token optional, zero secret leaks)
  {
    const gDevToken = 'DEV_TOKEN_SECRET_ABC123'
    const gClientSecret = 'YT_SECRET_XYZ987'
    const gRefresh = '1//0gGOOGLE_ADS_REFRESH_SECRET'
    const gAccess = 'ya29.GOOGLE_ADS_ACCESS_SECRET'
    const gadsCalls = []

    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      env: {
        GOOGLE_ADS_DEVELOPER_TOKEN: gDevToken,
        GOOGLE_ADS_CUSTOMER_ID: '123-456-7890',
        GOOGLE_ADS_LOGIN_CUSTOMER_ID: '987-654-3210',
        GOOGLE_ADS_REFRESH_TOKEN: gRefresh,
        YOUTUBE_CLIENT_ID: 'yt-client-id-123',
        YOUTUBE_CLIENT_SECRET: gClientSecret
      },
      fetchFn: async (url, init) => {
        gadsCalls.push({ url, method: init?.method || 'GET', headers: init?.headers || {}, body: init?.body })
        if (url === 'https://oauth2.googleapis.com/token') {
          return jsonRes({ access_token: gAccess, expires_in: 3600 })
        }
        if (url === 'https://googleads.googleapis.com/v26/customers/1234567890/googleAds:searchStream') {
          assert.equal(init.headers['developer-token'], gDevToken)
          assert.equal(init.headers['login-customer-id'], '9876543210')
          assert.equal(init.headers.Authorization, `Bearer ${gAccess}`)
          const body = JSON.parse(init.body)
          if (body.query.includes('segments.date')) {
            assert.ok(body.query.includes('metrics.video_trueview_views'))
            assert.ok(body.query.includes('metrics.trueview_average_cpv'))
            return jsonRes([
              {
                results: [
                  {
                    campaign: { id: '5001', name: 'Shorts Fragman', status: 'ENABLED', advertisingChannelType: 'DEMAND_GEN' },
                    campaignBudget: { amountMicros: '150000000' },
                    customer: { currencyCode: 'TRY' },
                    segments: { date: '2026-12-19' },
                    metrics: { costMicros: '45000000', impressions: '3000', clicks: '90', videoTrueviewViews: '1500', trueviewAverageCpv: 0.03, ctr: 0.03 }
                  },
                  {
                    campaign: { id: '5001', name: 'Shorts Fragman', status: 'ENABLED', advertisingChannelType: 'DEMAND_GEN' },
                    campaignBudget: { amountMicros: '150000000' },
                    customer: { currencyCode: 'TRY' },
                    segments: { date: '2026-12-18' },
                    metrics: { costMicros: '30000000', impressions: '2000', clicks: '60', videoTrueviewViews: '1000', trueviewAverageCpv: 0.03, ctr: 0.03 }
                  }
                ]
              }
            ])
          }
          return jsonRes([
            {
              results: [
                {
                  campaign: { id: '5001', name: 'Shorts Fragman', status: 'ENABLED', advertisingChannelType: 'DEMAND_GEN' },
                  campaignBudget: { amountMicros: '150000000' },
                  customer: { currencyCode: 'TRY' }
                },
                {
                  campaign: { id: '5002', name: 'Duraklatılmış Video', status: 'PAUSED', advertisingChannelType: 'VIDEO' },
                  campaignBudget: { amountMicros: '50000000' },
                  customer: { currencyCode: 'TRY' }
                }
              ]
            }
          ])
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const raw = await res.text()
    assert.ok(!raw.includes(gDevToken) && !raw.includes(gClientSecret) && !raw.includes(gRefresh) && !raw.includes(gAccess))
    const data = JSON.parse(raw)
    assert.equal(data.google_ads.ok, true)
    assert.equal(data.google_ads.configured, true)
    assert.equal(data.google_ads.api_version, 'v26')
    assert.equal(data.google_ads.customer_id, '1234567890')
    assert.equal(data.google_ads.campaigns.length, 2)
    assert.equal(data.google_ads.campaigns[0].spend, 75)
    assert.equal(data.google_ads.campaigns[0].daily_budget, 150)
    assert.equal(data.google_ads.campaigns[0].video_views, 2500)
    assert.equal(data.google_ads.campaigns[0].avg_cpv, 0.03)
    assert.equal(data.google_ads.campaigns[0].ctr, 3)
    assert.deepEqual(data.google_ads.daily_series, [
      { date: '2026-12-18', spend: 30, impressions: 2000, clicks: 60, video_views: 1000, ctr: 3 },
      { date: '2026-12-19', spend: 45, impressions: 3000, clicks: 90, video_views: 1500, ctr: 3 }
    ])
    assert.equal(data.google_ads.summary.total_spend, 75)
    assert.equal(data.google_ads.summary.daily_budget_total, 150)
    assert.equal(data.google_ads.summary.total_impressions, 5000)
    assert.equal(data.google_ads.summary.total_clicks, 150)
    assert.equal(data.google_ads.summary.total_video_views, 2500)
    assert.equal(data.google_ads.summary.avg_cpv, 0.03)
    assert.equal(data.google_ads.summary.avg_ctr, 3)
    assert.equal(data.google_ads.summary.currency, 'TRY')
  }

  // 17. Google Ads DEVELOPER_TOKEN_NOT_APPROVED -> graceful Turkish error, zero secret leaks
  {
    const testDevTok = 'TEST_ONLY_DEV_TOKEN_999'
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      env: {
        GOOGLE_ADS_DEVELOPER_TOKEN: testDevTok,
        GOOGLE_ADS_CUSTOMER_ID: '1234567890',
        GOOGLE_ADS_REFRESH_TOKEN: '1//0gREFRESH_TOK_999',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec'
      },
      fetchFn: async (url) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          return jsonRes({ access_token: 'ya29.ACCESS_999' })
        }
        return jsonRes([{
          error: {
            code: 403,
            message: 'The caller does not have permission',
            details: [{
              errors: [{
                errorCode: { authorizationError: 'DEVELOPER_TOKEN_NOT_APPROVED' },
                message: `The developer token ${testDevTok} is only approved for use with test accounts.`
              }]
            }]
          }
        }], 403)
      }
    })
    assert.equal(res.status, 200)
    const raw = await res.text()
    assert.ok(!raw.includes(testDevTok))
    const data = JSON.parse(raw)
    assert.equal(data.google_ads.ok, false)
    assert.equal(data.google_ads.configured, true)
    assert.equal(data.google_ads.error_code, 'authorizationError.DEVELOPER_TOKEN_NOT_APPROVED')
    assert.ok(data.google_ads.error.includes('test hesaplarında onaylı'))
  }

  // 18. Google Ads YT OAuth fallback WITHOUT developer token (post-Sep 2026 GCP Explorer flow)
  {
    const ytRef = '1//0gYT_SHARED_REFRESH_TOKEN'
    mockConnections = [{
      provider: 'youtube',
      encrypted_tokens: encryptJson({ refresh_token: ytRef }, process.env.SOCIAL_TOKEN_SECRET)
    }]
    let usedRefresh = ''
    let sawDevTokenHeader = false
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      env: {
        GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
        GOOGLE_ADS_USE_YT_OAUTH: '1',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec',
        SOCIAL_TOKEN_SECRET: process.env.SOCIAL_TOKEN_SECRET
      },
      fetchFn: async (url, init) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          usedRefresh = new URLSearchParams(init.body).get('refresh_token')
          return jsonRes({ access_token: 'ya29.FALLBACK_ACCESS' })
        }
        if (init?.headers?.['developer-token']) sawDevTokenHeader = true
        return jsonRes([{ results: [] }])
      }
    })
    assert.equal(res.status, 200)
    assert.equal(usedRefresh, ytRef)
    assert.equal(sawDevTokenHeader, false, 'Must omit developer-token header when not set')
    const data = await res.json()
    assert.equal(data.google_ads.ok, true)
    assert.equal(data.google_ads.customer_id, '6306333245')
    assert.equal(data.google_ads.refresh_token_source, 'oauth:youtube')
    mockConnections = []
  }

  // 19. Google Ads Campaign Total Budget (campaign_budget.total_amount_micros + period: CUSTOM_PERIOD)
  {
    const seenQueries = []
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      env: {
        GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
        GOOGLE_ADS_REFRESH_TOKEN: '1//0gTOTAL_BUDGET_REFRESH',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec'
      },
      fetchFn: async (url, init) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          return jsonRes({ access_token: 'ya29.TOTAL_BUDGET_ACCESS' })
        }
        const body = JSON.parse(init.body)
        seenQueries.push(body.query)
        if (body.query.includes('segments.date')) {
          return jsonRes([{
            results: [{
              campaign: {
                id: '6001',
                name: 'PINSET_YT_VideoViews_TR_2026-12',
                status: 'ENABLED',
                advertisingChannelType: 'VIDEO'
              },
              campaignBudget: {
                totalAmountMicros: '500000000',
                period: 'CUSTOM_PERIOD'
              },
              customer: { currencyCode: 'TRY' },
              segments: { date: '2026-12-20' },
              metrics: {
                costMicros: '75000000',
                impressions: '4000',
                clicks: '80',
                videoTrueviewViews: '2500',
                trueviewAverageCpv: 0.03,
                ctr: 0.02
              }
            }]
          }])
        }
        return jsonRes([{
          results: [{
            campaign: {
              id: '6001',
              name: 'PINSET_YT_VideoViews_TR_2026-12',
              status: 'ENABLED',
              advertisingChannelType: 'VIDEO'
            },
            campaignBudget: {
              totalAmountMicros: '500000000',
              period: 'CUSTOM_PERIOD'
            },
            customer: { currencyCode: 'TRY' }
          }]
        }])
      }
    })
    assert.equal(res.status, 200)
    assert.equal(seenQueries.length, 2)
    for (const q of seenQueries) {
      assert.ok(q.includes('campaign_budget.amount_micros'), 'GAQL must select amount_micros')
      assert.ok(q.includes('campaign_budget.total_amount_micros'), 'GAQL must select total_amount_micros')
      assert.ok(q.includes('campaign_budget.period'), 'GAQL must select period')
    }
    const data = await res.json()
    assert.equal(data.google_ads.ok, true)
    assert.equal(data.google_ads.campaigns.length, 1)
    assert.equal(data.google_ads.campaigns[0].name, 'PINSET_YT_VideoViews_TR_2026-12')
    assert.equal(data.google_ads.campaigns[0].daily_budget, 0)
    assert.equal(data.google_ads.campaigns[0].total_budget, 500)
    assert.equal(data.google_ads.campaigns[0].budget_period, 'CUSTOM_PERIOD')
    assert.equal(data.google_ads.summary.daily_budget_total, 0)
    assert.equal(data.google_ads.summary.total_budget_total, 500)
    assert.equal(data.google_ads.summary.remaining_total_budget, 425)
    assert.equal(data.google_ads.summary.total_spend, 75)

    // Paused total-budget campaign with zero metric rows must still report total_budget 500 (not 0)
    const pausedRes = await adsHandler(sql, owner, 'GET', {}, null, null, {
      env: {
        GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
        GOOGLE_ADS_REFRESH_TOKEN: '1//0gPAUSED_TOTAL_REFRESH',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec'
      },
      fetchFn: async (url, init) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          return jsonRes({ access_token: 'ya29.PAUSED_TOTAL_ACCESS' })
        }
        const body = JSON.parse(init.body)
        if (body.query.includes('segments.date')) return jsonRes([{ results: [] }])
        return jsonRes([{
          results: [{
            campaign: {
              id: '6002',
              name: 'PINSET_YT_VideoViews_TR_2026-12',
              status: 'PAUSED',
              advertisingChannelType: 'VIDEO'
            },
            campaignBudget: {
              totalAmountMicros: '500000000',
              period: 'CUSTOM_PERIOD'
            },
            customer: { currencyCode: 'TRY' }
          }]
        }])
      }
    })
    const pausedData = await pausedRes.json()
    assert.equal(pausedData.google_ads.campaigns[0].total_budget, 500)
    assert.equal(pausedData.google_ads.campaigns[0].budget_period, 'CUSTOM_PERIOD')
    assert.equal(pausedData.google_ads.summary.total_budget_total, 500)
    assert.equal(pausedData.google_ads.summary.remaining_total_budget, 500)
  }

  // 20. Google Ads CUSTOMER_NOT_ENABLED specific Turkish guidance (not generic OAuth scope blame)
  {
    const secretTok = 'ya29.SECRET_CUSTOMER_NOT_ENABLED_TOK'
    const directErr = extractGoogleAdsError({
      error: {
        code: 403,
        status: 'PERMISSION_DENIED',
        message: 'The caller does not have permission',
        details: [{
          errors: [{
            errorCode: { authorizationError: 'CUSTOMER_NOT_ENABLED' },
            message: `The customer account can't be accessed because it is not yet enabled or has been deactivated. ${secretTok}`
          }]
        }]
      }
    }, 403, [secretTok])
    assert.equal(directErr.error_code, 'authorizationError.CUSTOMER_NOT_ENABLED')
    assert.ok(!directErr.error.includes(secretTok), 'Secret must be redacted')
    assert.ok(directErr.error.includes('CUSTOMER_NOT_ENABLED'))
    assert.ok(/prepaid|ön ödemeli/i.test(directErr.error))
    assert.ok(/gecikme/i.test(directErr.error))
    assert.ok(!/adwords OAuth kapsamı/i.test(directErr.error), 'Must not blame generic OAuth scope')

    // Message-only fallback without structured errorCode
    const msgOnlyErr = extractGoogleAdsError({
      error: {
        code: 403,
        message: "The customer account can't be accessed because it is not yet enabled or has been deactivated."
      }
    }, 403, [])
    assert.equal(msgOnlyErr.error_code, 'CUSTOMER_NOT_ENABLED')
    assert.ok(/ön ödemeli|prepaid/i.test(msgOnlyErr.error))

    // End-to-end through adsHandler
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      env: {
        GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
        GOOGLE_ADS_REFRESH_TOKEN: '1//0gREFRESH_NOT_ENABLED',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec'
      },
      fetchFn: async (url) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          return jsonRes({ access_token: secretTok })
        }
        return jsonRes([{
          error: {
            code: 403,
            status: 'PERMISSION_DENIED',
            message: 'The caller does not have permission',
            details: [{
              errors: [{
                errorCode: { authorizationError: 'CUSTOMER_NOT_ENABLED' },
                message: "The customer account can't be accessed because it is not yet enabled or has been deactivated."
              }]
            }]
          }
        }], 403)
      }
    })
    assert.equal(res.status, 200)
    const raw = await res.text()
    assert.ok(!raw.includes(secretTok))
    const data = JSON.parse(raw)
    assert.equal(data.google_ads.ok, false)
    assert.equal(data.google_ads.configured, true)
    assert.equal(data.google_ads.error_code, 'authorizationError.CUSTOMER_NOT_ENABLED')
    assert.ok(data.google_ads.error.includes('CUSTOMER_NOT_ENABLED'))
    assert.ok(!data.google_ads.error.includes('adwords OAuth kapsamı'))
  }

  // 21. AdsTab.jsx UI contract verification (total_budget display, zero OS emojis, MUI v9 clean)
  {
    const adsTabSrc = fs.readFileSync(new URL('../web/admin/social-studio/src/components/AdsTab.jsx', import.meta.url), 'utf8')
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(adsTabSrc), 'AdsTab.jsx must contain zero OS emojis')
    assert.ok(adsTabSrc.includes('total_budget'), 'AdsTab.jsx must support total_budget')
    assert.ok(adsTabSrc.includes('Toplam:'), 'AdsTab.jsx must format Campaign Total budget as Toplam:')
    assert.ok(adsTabSrc.includes('Kalan Kampanya Bütçesi'), 'AdsTab.jsx KPI card must handle total-budget campaigns')
    assert.ok(adsTabSrc.includes('CUSTOMER_NOT_ENABLED'), 'AdsTab.jsx must surface CUSTOMER_NOT_ENABLED cleanly')
  }

  // 22. create_paused_reel_ad auto-fallback to /promote_pages (1507339925798139) when DEFAULT_PAGE_ID fails
  {
    const attempts = []
    const res = await adsHandler(sql, owner, 'POST', {
      action: 'create_paused_reel_ad',
      adset_id: '222333444',
      name: 'Fallback Promote Page Draft',
      ig_media_id: '18099988877766655',
      utm_url: 'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=paid_social&utm_campaign=fallback'
    }, null, null, {
      accessToken: 'mgmt-fallback-tok',
      fetchFn: async (url, init) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
        }
        if (url.includes('/promote_pages?fields=id,name&limit=10')) {
          attempts.push({ type: 'promote_pages', url })
          return jsonRes({
            data: [
              { id: DEFAULT_PAGE_ID, name: 'Default Page' },
              { id: '1507339925798139', name: 'Accessible Pinset Page' }
            ]
          })
        }
        if (url.endsWith('/adcreatives')) {
          const payload = JSON.parse(init.body)
          attempts.push({ type: 'creative', object_id: payload.object_id })
          if (payload.object_id === DEFAULT_PAGE_ID) {
            return jsonRes({
              error: { code: 10, message: '(#10) Application does not have permission for this action' }
            }, 403)
          }
          assert.equal(payload.object_id, '1507339925798139')
          return jsonRes({ id: '777111222' })
        }
        if (url.endsWith('/ads')) {
          const payload = JSON.parse(init.body)
          attempts.push({ type: 'ad', status: payload.status, creative_id: payload.creative.creative_id })
          return jsonRes({ id: '666222333' })
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.deepEqual(data, {
      ok: true,
      ad_id: '666222333',
      creative_id: '777111222',
      adset_id: '222333444',
      name: 'Fallback Promote Page Draft',
      status: 'PAUSED'
    })
    assert.deepEqual(attempts.map(a => a.type), ['creative', 'promote_pages', 'creative', 'ad'])
    assert.equal(attempts[0].object_id, DEFAULT_PAGE_ID)
    assert.equal(attempts[2].object_id, '1507339925798139')
    assert.equal(attempts[3].status, 'PAUSED')
  }

  // 23. Meta 400 validation error returns HTTP 400 (not 502) with error_user_title / error_user_msg & zero token leak
  {
    const secretTok = 'META_VAL_ERR_SECRET_TOKEN_777'
    const res = await adsHandler(sql, owner, 'POST', {
      action: 'create_paused_reel_ad',
      adset_id: '222333444',
      name: 'Invalid Placement Draft',
      ig_media_id: '18011122233344455',
      utm_url: 'https://pinsetmantar.com/game/'
    }, null, null, {
      accessToken: secretTok,
      fetchFn: async (url) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
        }
        if (url.endsWith('/adcreatives')) {
          return jsonRes({
            error: {
              message: `Invalid parameter ${secretTok}`,
              code: 100,
              error_subcode: 1487390,
              error_user_title: 'Yerleşim Uyumsuzluğu',
              error_user_msg: `Bu reklam seti yalnızca profil ziyareti destekliyor (${secretTok}).`
            }
          }, 400)
        }
        if (url.includes('/promote_pages?')) {
          throw new Error('Unexpected promote_pages failure')
        }
        throw new Error(`Unexpected URL: ${url}`)
      }
    })
    assert.equal(res.status, 400, 'Meta 400 validation error must return HTTP 400, not 502')
    const raw = await res.text()
    assert.ok(!raw.includes(secretTok), 'Token must never leak in validation error')
    const data = JSON.parse(raw)
    assert.ok(data.error.includes('kod 100'))
    assert.ok(data.error.includes('alt kod 1487390'))
    assert.ok(data.error.includes('Yerleşim Uyumsuzluğu'))
    assert.ok(data.error.includes('Bu reklam seti yalnızca profil ziyareti destekliyor'))
  }

  // 24. update_budget on CBO adset (daily_budget missing/null/0) returns 400 gracefully
  {
    for (const cboPayload of [
      { id: '222333444', name: 'CBO Missing' },
      { id: '222333444', name: 'CBO Null', daily_budget: null },
      { id: '222333444', name: 'CBO Zero', daily_budget: '0' }
    ]) {
      let wroteBudget = false
      const res = await adsHandler(sql, owner, 'POST', {
        action: 'update_budget',
        adset_id: '222333444',
        daily_budget_usd: 10
      }, null, null, {
        accessToken: 'mgmt-cbo-tok',
        fetchFn: async (url, init) => {
          if (url.endsWith('/me/permissions')) {
            return jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
          }
          if ((init?.method || 'GET') === 'GET') {
            return jsonRes(cboPayload)
          }
          wroteBudget = true
          return jsonRes({ success: true })
        }
      })
      assert.equal(res.status, 400)
      assert.equal(wroteBudget, false)
      const data = await res.json()
      assert.equal(data.error, 'Bu reklam seti kampanya bütçeli (CBO); bütçe kampanya seviyesinde yönetilir.')
    }
  }

  // 25. Meta API TimeoutError returns clean 504 message (never hangs past Netlify timeout)
  {
    const res = await adsHandler(sql, owner, 'POST', {
      action: 'update_status',
      entity_id: '333444555',
      status: 'PAUSED'
    }, null, null, {
      accessToken: 'mgmt-timeout-tok',
      fetchFn: async (url, init) => {
        if (url.endsWith('/me/permissions')) {
          return jsonRes({ data: [{ permission: 'ads_management', status: 'granted' }] })
        }
        assert.ok(init?.signal, 'graphRequest must pass AbortSignal.timeout')
        const err = new Error('The operation was aborted due to timeout')
        err.name = 'TimeoutError'
        throw err
      }
    })
    assert.equal(res.status, 502)
    const data = await res.json()
    assert.ok(data.error.includes('Meta API zaman aşımına uğradı (6.5 sn).'))
  }

  // 26. Google Ads v26 resource_name + budget_resource_name returned in GET overview
  {
    const res = await adsHandler(sql, owner, 'GET', {}, null, null, {
      env: {
        GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
        GOOGLE_ADS_REFRESH_TOKEN: '1//0gRES_NAME_REFRESH',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec'
      },
      fetchFn: async (url, init) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          return jsonRes({ access_token: 'ya29.RES_NAME_ACCESS' })
        }
        const body = JSON.parse(init.body)
        assert.ok(body.query.includes('campaign.resource_name'))
        assert.ok(body.query.includes('campaign_budget.resource_name'))
        if (body.query.includes('segments.date')) return jsonRes([{ results: [] }])
        return jsonRes([{
          results: [{
            campaign: {
              id: '24661692235',
              resourceName: 'customers/6306333245/campaigns/24661692235',
              name: 'PINSET_YT_VideoViews_TR_2026-12',
              status: 'ENABLED',
              advertisingChannelType: 'VIDEO'
            },
            campaignBudget: {
              resourceName: 'customers/6306333245/campaignBudgets/99887766',
              totalAmountMicros: '500000000',
              period: 'CUSTOM_PERIOD'
            },
            customer: { currencyCode: 'TRY' }
          }]
        }])
      }
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.equal(data.google_ads.campaigns[0].resource_name, 'customers/6306333245/campaigns/24661692235')
    assert.equal(data.google_ads.campaigns[0].budget_resource_name, 'customers/6306333245/campaignBudgets/99887766')
  }

  // 27. POST google_update_status works WITHOUT Meta token, owner-only, zero secret leak
  {
    const gSecret = 'ya29.SECRET_G_MUTATE_STATUS'
    const editorDenied = await adsHandler(sql, editor, 'POST', {
      action: 'google_update_status',
      campaign_id: '24661692235',
      status: 'PAUSED'
    }, null, null, {
      env: {
        GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
        GOOGLE_ADS_REFRESH_TOKEN: '1//0gMUTATE_REFRESH',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec'
      }
    })
    assert.equal(editorDenied.status, 403)

    let mutateCall = null
    const okRes = await adsHandler(sql, owner, 'POST', {
      action: 'google_update_status',
      campaign_id: '24661692235',
      status: 'PAUSED'
    }, null, null, {
      env: {
        GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
        GOOGLE_ADS_REFRESH_TOKEN: '1//0gMUTATE_REFRESH',
        YOUTUBE_CLIENT_ID: 'yt-id',
        YOUTUBE_CLIENT_SECRET: 'yt-sec'
      },
      fetchFn: async (url, init) => {
        if (url === 'https://oauth2.googleapis.com/token') {
          return jsonRes({ access_token: gSecret })
        }
        mutateCall = { url, method: init?.method, body: JSON.parse(init?.body || '{}') }
        return jsonRes({ results: [{ resourceName: 'customers/6306333245/campaigns/24661692235' }] })
      }
    })
    assert.equal(okRes.status, 200)
    const raw = await okRes.text()
    assert.ok(!raw.includes(gSecret))
    assert.deepEqual(JSON.parse(raw), {
      ok: true,
      campaign_id: '24661692235',
      resource_name: 'customers/6306333245/campaigns/24661692235',
      status: 'PAUSED'
    })
    assert.equal(mutateCall.method, 'POST')
    assert.equal(mutateCall.url, 'https://googleads.googleapis.com/v26/customers/6306333245/campaigns:mutate')
    assert.deepEqual(mutateCall.body, {
      operations: [{
        updateMask: 'status',
        update: {
          resourceName: 'customers/6306333245/campaigns/24661692235',
          status: 'PAUSED'
        }
      }]
    })

    // Invalid status rejected
    const badStatus = await adsHandler(sql, owner, 'POST', {
      action: 'google_update_status',
      campaign_id: '24661692235',
      status: 'REMOVED'
    }, null, null, { env: {} })
    assert.equal(badStatus.status, 400)
  }

  // 28. POST google_update_budget (daily + total), out-of-range 400, CUSTOMER_NOT_ENABLED 403
  {
    const gEnv = {
      GOOGLE_ADS_CUSTOMER_ID: '630-633-3245',
      GOOGLE_ADS_REFRESH_TOKEN: '1//0gBUDGET_MUTATE_REFRESH',
      YOUTUBE_CLIENT_ID: 'yt-id',
      YOUTUBE_CLIENT_SECRET: 'yt-sec'
    }
    const calls = []
    const dailyRes = await adsHandler(sql, owner, 'POST', {
      action: 'google_update_budget',
      budget_resource_name: 'customers/6306333245/campaignBudgets/99887766',
      amount: 120.5,
      budget_type: 'daily'
    }, null, null, {
      env: gEnv,
      fetchFn: async (url, init) => {
        if (url === 'https://oauth2.googleapis.com/token') return jsonRes({ access_token: 'ya29.BUD_TOK' })
        calls.push({ url, body: JSON.parse(init.body) })
        return jsonRes({ results: [{ resourceName: 'customers/6306333245/campaignBudgets/99887766' }] })
      }
    })
    assert.equal(dailyRes.status, 200)
    assert.deepEqual(calls[0].body, {
      operations: [{
        updateMask: 'amount_micros',
        update: {
          resourceName: 'customers/6306333245/campaignBudgets/99887766',
          amountMicros: '120500000'
        }
      }]
    })

    const totalRes = await adsHandler(sql, owner, 'POST', {
      action: 'google_update_budget',
      budget_resource_name: 'customers/6306333245/campaignBudgets/99887766',
      amount: 750,
      budget_type: 'total'
    }, null, null, {
      env: gEnv,
      fetchFn: async (url, init) => {
        if (url === 'https://oauth2.googleapis.com/token') return jsonRes({ access_token: 'ya29.BUD_TOK' })
        calls.push({ url, body: JSON.parse(init.body) })
        return jsonRes({ results: [{ resourceName: 'customers/6306333245/campaignBudgets/99887766' }] })
      }
    })
    assert.equal(totalRes.status, 200)
    assert.deepEqual(calls[1].body, {
      operations: [{
        updateMask: 'total_amount_micros',
        update: {
          resourceName: 'customers/6306333245/campaignBudgets/99887766',
          totalAmountMicros: '750000000'
        }
      }]
    })

    const outOfRange = await adsHandler(sql, owner, 'POST', {
      action: 'google_update_budget',
      budget_resource_name: 'customers/6306333245/campaignBudgets/99887766',
      amount: 5001,
      budget_type: 'total'
    }, null, null, { env: gEnv })
    assert.equal(outOfRange.status, 400)

    const notEnabledRes = await adsHandler(sql, owner, 'POST', {
      action: 'google_update_budget',
      budget_resource_name: 'customers/6306333245/campaignBudgets/99887766',
      amount: 600,
      budget_type: 'total'
    }, null, null, {
      env: gEnv,
      fetchFn: async (url) => {
        if (url === 'https://oauth2.googleapis.com/token') return jsonRes({ access_token: 'ya29.SECRET_NOT_EN' })
        return jsonRes({
          error: {
            code: 403,
            details: [{
              errors: [{
                errorCode: { authorizationError: 'CUSTOMER_NOT_ENABLED' },
                message: 'The customer account is not yet enabled.'
              }]
            }]
          }
        }, 403)
      }
    })
    assert.equal(notEnabledRes.status, 403)
    const neRaw = await notEnabledRes.text()
    assert.ok(!neRaw.includes('ya29.SECRET_NOT_EN'))
    const neData = JSON.parse(neRaw)
    assert.equal(neData.error_code, 'authorizationError.CUSTOMER_NOT_ENABLED')
    assert.ok(neData.error.includes('CUSTOMER_NOT_ENABLED'))
  }

  // 29. AdsTab.jsx unified view & Google Ads live controls contract
  {
    const adsTabSrc = fs.readFileSync(new URL('../web/admin/social-studio/src/components/AdsTab.jsx', import.meta.url), 'utf8')
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(adsTabSrc), 'AdsTab.jsx must contain zero OS emojis')
    assert.ok(adsTabSrc.includes('Birleşik (Meta + Google)'), 'AdsTab.jsx must include unified tab')
    assert.ok(adsTabSrc.includes('updateGoogleCampaignStatus'), 'AdsTab.jsx must wire Google status mutate')
    assert.ok(adsTabSrc.includes('updateGoogleCampaignBudget'), 'AdsTab.jsx must wire Google budget mutate')
  }

  console.log('ADS_TESTS_OK')
} finally {
  if (prevOwnerEmail === undefined) delete process.env.PINSET_OWNER_EMAIL
  else process.env.PINSET_OWNER_EMAIL = prevOwnerEmail
  if (prevPinsetAdminKeyLower === undefined) delete process.env.pinset_meta_admin_api_key
  else process.env.pinset_meta_admin_api_key = prevPinsetAdminKeyLower
  if (prevPinsetAdminKeyUpper === undefined) delete process.env.PINSET_META_ADMIN_API_KEY
  else process.env.PINSET_META_ADMIN_API_KEY = prevPinsetAdminKeyUpper
  if (prevPinsetAdminIdLower === undefined) delete process.env.pinset_meta_admin_api_id
  else process.env.pinset_meta_admin_api_id = prevPinsetAdminIdLower
  if (prevPinsetAdminIdUpper === undefined) delete process.env.PINSET_META_ADMIN_API_ID
  else process.env.PINSET_META_ADMIN_API_ID = prevPinsetAdminIdUpper
  if (prevAdsToken === undefined) delete process.env.META_ADS_ACCESS_TOKEN
  else process.env.META_ADS_ACCESS_TOKEN = prevAdsToken
  if (prevSysToken === undefined) delete process.env.META_SYSTEM_USER_TOKEN
  else process.env.META_SYSTEM_USER_TOKEN = prevSysToken
  if (prevMetaToken === undefined) delete process.env.META_ACCESS_TOKEN
  else process.env.META_ACCESS_TOKEN = prevMetaToken
  if (prevAdAccount === undefined) delete process.env.META_AD_ACCOUNT_ID
  else process.env.META_AD_ACCOUNT_ID = prevAdAccount
  if (prevSecret === undefined) delete process.env.SOCIAL_TOKEN_SECRET
  else process.env.SOCIAL_TOKEN_SECRET = prevSecret
}
