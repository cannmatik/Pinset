#!/usr/bin/env node
/**
 * Pinset Meta Ads — STRICTLY READ-ONLY Live CLI Audit Script
 *
 * Usage:
 *   node scripts/audit-meta-ads.mjs
 *
 * Security & Safety:
 * - Read-only HTTP GET requests ONLY. Never mutates campaigns, ad sets, ads, or budgets.
 * - Never prints, echoes, or logs tokens, NETLIFY_DATABASE_URL, SOCIAL_TOKEN_SECRET, or .env values.
 * - Sends Meta access token via Authorization: Bearer header (never in URL query strings).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';
import { decryptJson } from '../netlify/functions/_lib/social-crypto.mjs';
import {
  DEFAULT_AD_ACCOUNT_ID,
  resolveAdAccountConfig,
  isAccountDiscoveryError,
  formatDiscoveredAdAccounts,
  pickBestAdAccount,
} from '../netlify/functions/_lib/ads.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_PATH = path.join(ROOT, '.env');
const GRAPH_VERSION = 'v23.0';
const FB_GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const IG_GRAPH_BASE = `https://graph.instagram.com/${GRAPH_VERSION}`;

const TARGETS = {
  portfolio_id: '1847831342188581',
  campaign_id: '120252559679610189',
  adset_id: '120252559679620189',
  ads: {
    NS05: '120252559710030189',
    NS03: '120252559679630189',
    rek02: '120252559777430189',
  },
};

function parseDotEnv(filePath) {
  const map = new Map();
  if (!fs.existsSync(filePath)) return map;
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    map.set(key, val);
  }
  return map;
}

const NETLIFY_ENV_COMMANDS = {
  NETLIFY_DATABASE_URL: [
    'npx.cmd -y netlify-cli env:get NETLIFY_DATABASE_URL',
    'npx.cmd -y netlify-cli env:get NETLIFY_DATABASE_URL --context production --scope functions',
  ],
  SOCIAL_TOKEN_SECRET: [
    'npx.cmd -y netlify-cli env:get SOCIAL_TOKEN_SECRET',
    'npx.cmd -y netlify-cli env:get SOCIAL_TOKEN_SECRET --context production --scope functions',
  ],
};

function getNetlifyEnv(varName) {
  const cmds = NETLIFY_ENV_COMMANDS[varName];
  if (!cmds) {
    throw new Error('Disallowed Netlify env lookup.');
  }
  for (const cmd of cmds) {
    try {
      const out = execSync(cmd, {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 30000,
      });
      const value = String(out || '').replace(/^\uFEFF/, '').trim();
      if (!value || /^no value set/i.test(value)) continue;
      // netlify-cli can emit a warning line before the value; take last non-empty line
      const lines = value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const last = lines[lines.length - 1] || '';
      if (last && !/^no value set/i.test(last)) return last;
    } catch {
      // Try next context/scope
    }
  }
  return '';
}

function scrubSecrets(text, secrets = []) {
  let out = String(text || '');
  for (const s of secrets) {
    if (s && s.length >= 6) {
      out = out.split(s).join('[REDACTED]');
    }
  }
  out = out.replace(/access_token=[^&\s"']+/gi, 'access_token=[REDACTED]');
  out = out.replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, 'postgresql://[REDACTED]');
  out = out.replace(/\bEAA[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_FB_TOKEN]');
  out = out.replace(/\bIG[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_IG_TOKEN]');
  return out;
}

function classifyTokenFormat(token) {
  if (!token) return 'none';
  if (token.startsWith('EAA')) return 'facebook_eaa';
  if (token.startsWith('IG')) return 'instagram_ig';
  return 'other';
}

function readEnvOrDotEnv(dotEnv, keyName) {
  const fromProc = typeof process.env[keyName] === 'string' ? process.env[keyName].trim() : '';
  if (fromProc) return { value: fromProc, origin: `process.env.${keyName}` };
  const fromDot = dotEnv.has(keyName) ? String(dotEnv.get(keyName) || '').trim() : '';
  if (fromDot) return { value: fromDot, origin: `.env:${keyName}` };
  return { value: '', origin: '' };
}

async function resolveMetaToken(dotEnv) {
  for (const keyName of [
    'pinset_meta_admin_api_key',
    'PINSET_META_ADMIN_API_KEY',
    'META_ADS_ACCESS_TOKEN',
    'META_SYSTEM_USER_TOKEN',
  ]) {
    const found = readEnvOrDotEnv(dotEnv, keyName);
    if (found.value) {
      return {
        token: found.value,
        source: found.origin,
        token_format: classifyTokenFormat(found.value),
        connection_meta: null,
        secrets: [found.value],
      };
    }
  }

  // Fallback 1: decrypt `instagram` row from Neon `pinset_social_connections`
  let dbFallbackError = '';
  try {
    let dbUrl = process.env.NETLIFY_DATABASE_URL || dotEnv.get('NETLIFY_DATABASE_URL') || '';
    let dbUrlSource = dbUrl ? 'env_or_dotenv' : '';
    if (!dbUrl) {
      dbUrl = getNetlifyEnv('NETLIFY_DATABASE_URL');
      dbUrlSource = 'netlify-cli:env:get';
    }
    if (!dbUrl) {
      throw new Error('NETLIFY_DATABASE_URL is not exposed via env/.env or netlify-cli env:get.');
    }

    let secret = process.env.SOCIAL_TOKEN_SECRET || dotEnv.get('SOCIAL_TOKEN_SECRET') || '';
    let secretSource = secret ? 'env_or_dotenv' : '';
    if (!secret) {
      secret = getNetlifyEnv('SOCIAL_TOKEN_SECRET');
      secretSource = 'netlify-cli:env:get';
    }
    if (!secret) {
      throw new Error('Could not resolve SOCIAL_TOKEN_SECRET.');
    }

    const sql = neon(dbUrl);
    const rows = await sql`
      SELECT provider, mode, account_id, account_name, encrypted_tokens, scopes, token_expires_at, updated_at
      FROM pinset_social_connections
      WHERE provider = 'instagram'
      LIMIT 1
    `;
    if (!rows.length || !rows[0].encrypted_tokens) {
      throw new Error('No encrypted instagram row found in pinset_social_connections.');
    }
    const row = rows[0];
    const decrypted = decryptJson(row.encrypted_tokens, secret);
    const token = String(
      decrypted?.access_token ||
      decrypted?.page_access_token ||
      decrypted?.user_access_token ||
      ''
    ).trim();
    if (!token) {
      throw new Error('Decrypted instagram connection row does not contain an access_token field.');
    }

    return {
      token,
      source: `neon:pinset_social_connections.instagram (db:${dbUrlSource}, key:${secretSource})`,
      token_format: classifyTokenFormat(token),
      connection_meta: {
        provider: row.provider,
        mode: row.mode,
        account_id: row.account_id || null,
        account_name: row.account_name || null,
        stored_scopes: row.scopes || null,
        token_expires_at: row.token_expires_at || null,
        updated_at: row.updated_at || null,
        decrypted_token_keys: Object.keys(decrypted || {}).filter(k => Boolean(decrypted[k])),
      },
      secrets: [token, dbUrl, secret, row.encrypted_tokens],
    };
  } catch (err) {
    dbFallbackError = scrubSecrets(err?.message || String(err));
  }

  // Fallback 2: generic META_ACCESS_TOKEN / FB_ACCESS_TOKEN
  for (const keyName of ['META_ACCESS_TOKEN', 'FB_ACCESS_TOKEN']) {
    const found = readEnvOrDotEnv(dotEnv, keyName);
    if (found.value) {
      return {
        token: found.value,
        source: found.origin,
        token_format: classifyTokenFormat(found.value),
        connection_meta: null,
        secrets: [found.value],
      };
    }
  }

  throw new Error(
    `No Meta token found (checked pinset_meta_admin_api_key, PINSET_META_ADMIN_API_KEY, META_ADS_ACCESS_TOKEN, META_SYSTEM_USER_TOKEN, pinset_social_connections.instagram [${dbFallbackError || 'unavailable'}], META_ACCESS_TOKEN, FB_ACCESS_TOKEN).`
  );
}

async function graphGet(baseUrl, pathname, query, token, secrets) {
  const url = new URL(`${baseUrl}${pathname}`);
  if (query && typeof query === 'object') {
    for (const [k, v] of Object.entries(query)) {
      url.searchParams.set(k, String(v));
    }
  }
  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(20000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = body?.error || {};
      return {
        ok: false,
        http_status: res.status,
        error: {
          message: scrubSecrets(e.message || `HTTP ${res.status}`, secrets),
          type: e.type || null,
          code: e.code ?? null,
          error_subcode: e.error_subcode ?? null,
          fbtrace_id: e.fbtrace_id || null,
        },
      };
    }
    return {
      ok: true,
      http_status: res.status,
      data: body,
    };
  } catch (err) {
    return {
      ok: false,
      http_status: null,
      error: {
        message: scrubSecrets(err?.message || String(err), secrets),
      },
    };
  }
}

async function fetchAccountAuditData(adAccountId, token, secrets) {
  const [
    accountRes,
    campaignsRes,
    adsetsRes,
    adsRes,
    insights7dRes,
    insightsTodayRes,
  ] = await Promise.all([
    graphGet(
      FB_GRAPH_BASE,
      `/${adAccountId}`,
      { fields: 'name,account_status,currency,amount_spent,spend_cap,balance' },
      token,
      secrets
    ),
    graphGet(
      FB_GRAPH_BASE,
      `/${adAccountId}/campaigns`,
      { fields: 'id,name,objective,status,effective_status,daily_budget,lifetime_budget,created_time', limit: 50 },
      token,
      secrets
    ),
    graphGet(
      FB_GRAPH_BASE,
      `/${adAccountId}/adsets`,
      { fields: 'id,name,status,effective_status,daily_budget,optimization_goal,billing_event,targeting,learning_stage_info', limit: 50 },
      token,
      secrets
    ),
    graphGet(
      FB_GRAPH_BASE,
      `/${adAccountId}/ads`,
      { fields: 'id,name,status,effective_status,adset_id,configured_status,issues_info,creative{id,name,object_story_id,instagram_permalink_url}', limit: 100 },
      token,
      secrets
    ),
    graphGet(
      FB_GRAPH_BASE,
      `/${adAccountId}/insights`,
      {
        date_preset: 'last_7d',
        level: 'ad',
        fields: 'ad_id,ad_name,spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,actions',
        limit: 100,
      },
      token,
      secrets
    ),
    graphGet(
      FB_GRAPH_BASE,
      `/${adAccountId}/insights`,
      {
        date_preset: 'today',
        level: 'campaign',
        fields: 'campaign_id,campaign_name,spend,impressions,reach,clicks,inline_link_clicks,actions',
        limit: 50,
      },
      token,
      secrets
    ),
  ]);
  return { accountRes, campaignsRes, adsetsRes, adsRes, insights7dRes, insightsTodayRes };
}

async function main() {
  const dotEnv = parseDotEnv(ENV_PATH);
  const rawMetaAdAccountId = readEnvOrDotEnv(dotEnv, 'META_AD_ACCOUNT_ID').value;
  const rawAdminApiId =
    readEnvOrDotEnv(dotEnv, 'pinset_meta_admin_api_id').value ||
    readEnvOrDotEnv(dotEnv, 'PINSET_META_ADMIN_API_ID').value;
  const resolvedAcct = resolveAdAccountConfig(rawMetaAdAccountId, rawAdminApiId);
  let activeAccountId = resolvedAcct.accountId;

  const report = {
    audit_timestamp_utc: new Date().toISOString(),
    mode: 'READ_ONLY_GET',
    graph_version: GRAPH_VERSION,
    configured_ad_account_id: resolvedAcct.accountId,
    ad_account_id: activeAccountId,
    ad_account_id_source: resolvedAcct.accountIdSource,
    ...(resolvedAcct.systemUserId ? { system_user_id: resolvedAcct.systemUserId } : {}),
    portfolio_id: TARGETS.portfolio_id,
    token_info: null,
    permissions: null,
    ad_permissions_summary: null,
    discovered_ad_accounts: null,
    account: null,
    campaigns: null,
    adsets: null,
    ads: null,
    insights_last_7d_by_ad: null,
    insights_today_by_campaign: null,
    targets_check: null,
    instagram_graph_check: null,
  };

  let auth;
  try {
    auth = await resolveMetaToken(dotEnv);
  } catch (err) {
    report.token_info = {
      resolved: false,
      error: scrubSecrets(err?.message || String(err)),
      next_step:
        'Provide a Meta Business Portfolio (1847831342188581) System User Token with ads_read (and ads_management for owner actions) as pinset_meta_admin_api_key (preferred) or META_ADS_ACCESS_TOKEN in Pinset/.env or process.env, then re-run node scripts/audit-meta-ads.mjs.',
    };
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = 1;
    return;
  }

  const { token, secrets } = auth;
  report.token_info = {
    resolved: true,
    source: auth.source,
    token_format: auth.token_format,
    connection_meta: auth.connection_meta,
  };

  const [permissionsRes, initialOverview] = await Promise.all([
    graphGet(FB_GRAPH_BASE, '/me/permissions', null, token, secrets),
    fetchAccountAuditData(activeAccountId, token, secrets),
  ]);

  let overview = initialOverview;
  if (!overview.accountRes.ok) {
    const initialCode = Number(overview.accountRes.error?.code || 0) || null;
    if (isAccountDiscoveryError(initialCode, overview.accountRes.http_status)) {
      const discoverRes = await graphGet(
        FB_GRAPH_BASE,
        '/me/adaccounts',
        { fields: 'id,name,account_status,currency', limit: 25 },
        token,
        secrets
      );
      if (discoverRes.ok) {
        const discovered = formatDiscoveredAdAccounts(discoverRes.data);
        if (discovered.length) {
          report.discovered_ad_accounts = discovered;
          const picked = pickBestAdAccount(discovered, DEFAULT_AD_ACCOUNT_ID);
          if (picked && picked.id !== activeAccountId) {
            activeAccountId = picked.id;
            report.ad_account_id = activeAccountId;
            overview = await fetchAccountAuditData(activeAccountId, token, secrets);
          }
        }
      }
    }
  }

  const { accountRes, campaignsRes, adsetsRes, adsRes, insights7dRes, insightsTodayRes } = overview;

  report.permissions = permissionsRes;
  if (permissionsRes.ok && Array.isArray(permissionsRes.data?.data)) {
    const perms = permissionsRes.data.data;
    const findPerm = name => perms.find(p => p.permission === name)?.status || 'missing';
    report.ad_permissions_summary = {
      ads_read: findPerm('ads_read'),
      ads_management: findPerm('ads_management'),
      all_granted: perms.filter(p => p.status === 'granted').map(p => p.permission),
      all_declined_or_other: perms.filter(p => p.status !== 'granted'),
    };
  } else {
    report.ad_permissions_summary = {
      ads_read: 'unknown',
      ads_management: 'unknown',
      note: 'Could not read /me/permissions from graph.facebook.com',
    };
  }

  report.account = accountRes;
  report.campaigns = campaignsRes;
  report.adsets = adsetsRes;
  report.ads = adsRes;
  report.insights_last_7d_by_ad = insights7dRes;
  report.insights_today_by_campaign = insightsTodayRes;

  // Check expected target IDs
  const campList = campaignsRes.ok && Array.isArray(campaignsRes.data?.data) ? campaignsRes.data.data : [];
  const adsetList = adsetsRes.ok && Array.isArray(adsetsRes.data?.data) ? adsetsRes.data.data : [];
  const adList = adsRes.ok && Array.isArray(adsRes.data?.data) ? adsRes.data.data : [];
  report.targets_check = {
    campaign_found: campList.find(c => String(c.id) === TARGETS.campaign_id) || null,
    adset_found: adsetList.find(s => String(s.id) === TARGETS.adset_id) || null,
    ads_found: Object.fromEntries(
      Object.entries(TARGETS.ads).map(([label, id]) => [
        label,
        adList.find(a => String(a.id) === id) || null,
      ])
    ),
    total_ads_on_account: adsRes.ok ? adList.length : null,
  };

  // Supplemental read-only Instagram Graph check (useful if token is IG-only)
  const igMe = await graphGet(
    IG_GRAPH_BASE,
    '/me',
    { fields: 'user_id,username,media_count,followers_count' },
    token,
    secrets
  );
  const igMedia = igMe.ok
    ? await graphGet(
        IG_GRAPH_BASE,
        '/me/media',
        { fields: 'id,caption,media_type,permalink,timestamp,like_count,comments_count', limit: 15 },
        token,
        secrets
      )
    : null;
  report.instagram_graph_check = {
    me: igMe,
    recent_media_count: igMedia?.ok && Array.isArray(igMedia.data?.data) ? igMedia.data.data.length : null,
    recent_media: igMedia?.ok && Array.isArray(igMedia.data?.data)
      ? igMedia.data.data.map(m => ({
          id: m.id,
          media_type: m.media_type,
          permalink: m.permalink,
          timestamp: m.timestamp,
          like_count: m.like_count ?? null,
          comments_count: m.comments_count ?? null,
          title_snippet: String(m.caption || '').replace(/\s+/g, ' ').slice(0, 70),
        }))
      : (igMedia || null),
  };

  // Final safety pass on serialized output
  const output = scrubSecrets(JSON.stringify(report, null, 2), secrets);
  console.log(output);
}

main().catch(err => {
  console.log(JSON.stringify({ ok: false, fatal: scrubSecrets(err?.message || String(err)) }, null, 2));
  process.exitCode = 1;
});
