#!/usr/bin/env node
/**
 * Pinset — Yerel Site, Oyun, Intro, Admin & Mock API Önizleme Sunucusu (sıfır harici bağımlılık)
 * Kullanım: node scripts/preview_local.mjs [port]
 * Varsayılan adres: http://127.0.0.1:4173/
 *
 * NOT: Bu dosya yalnızca yerel geliştirme/önizleme içindir; üretim kimlik doğrulaması
 * (web/admin/panel.js & netlify/functions/*) hiçbir şekilde değiştirilmez.
 */
import {ballot,report} from '../netlify/functions/_lib/poll.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildSocialMediaKey, presignR2Put } from '../netlify/functions/_lib/social-crypto.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLISH = path.join(ROOT, 'builds', 'web', 'publish');
const LOCAL_STATE_PATH = path.join(ROOT, '.secrets', 'local-social-state.json');
const LIVE_INVENTORY_PATH = path.join(ROOT, 'data', 'social_live_inventory.json');
const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const HOST = '127.0.0.1';
const siteOnly = process.argv.includes('--site-only');

// Silently load local .env into memory (NEVER log, print, or expose values)
(function loadEnvSilently() {
  if (siteOnly) return;
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      if (!key || !/^[A-Z0-9_]+$/i.test(key)) continue;
      if (process.env[key] !== undefined && process.env[key] !== '') continue;
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch {
    // Ignore unreadable .env
  }
})();

function getOAuthEnvFlags() {
  const has = k => Boolean(process.env[k] && String(process.env[k]).trim().length > 0);
  return {
    instagram: (has('META_APP_ID') || has('INSTAGRAM_APP_ID')) && (has('META_APP_SECRET') || has('INSTAGRAM_APP_SECRET')),
    tiktok: has('TIKTOK_CLIENT_KEY') && has('TIKTOK_CLIENT_SECRET'),
    youtube: has('YOUTUBE_CLIENT_ID') && has('YOUTUBE_CLIENT_SECRET'),
    postiz_secret_ready: Boolean(process.env.SOCIAL_TOKEN_SECRET && String(process.env.SOCIAL_TOKEN_SECRET).trim().length >= 8),
  };
}

function getRealR2Config() {
  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucket = String(process.env.R2_BUCKET || 'pinset-game-assets').trim();
  const publicBaseUrl = String(process.env.R2_PUBLIC_BASE_URL || 'https://cdn.pinsetmantar.com').trim();
  if (!accountId || !accessKeyId || !secretAccessKey) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
}

function saveLocalSocialState() {
  try {
    fs.mkdirSync(path.dirname(LOCAL_STATE_PATH), { recursive: true });
    fs.writeFileSync(LOCAL_STATE_PATH, JSON.stringify({
      saved_at: new Date().toISOString(),
      marketing: previewState.marketing,
      profiles: previewState.profiles,
      connections: previewState.connections,
      socialPosts: previewState.socialPosts,
    }, null, 2), 'utf8');
  } catch {
    // Ignore write failures in read-only env
  }
}

function buildPostsFromLiveInventory() {
  if (!fs.existsSync(LIVE_INVENTORY_PATH)) return null;
  try {
    const inv = JSON.parse(fs.readFileSync(LIVE_INVENTORY_PATH, 'utf8'));
    const matrix = Array.isArray(inv.rendered_videos_matrix) ? inv.rendered_videos_matrix : [];
    const igLiveById = new Map();
    for (const lp of inv.accounts?.instagram?.live_posts || []) {
      if (lp?.external_id) igLiveById.set(String(lp.external_id), lp);
    }
    const fetchedAt = inv.audited_at || new Date().toISOString();
    return matrix.map((item, idx) => {
      const igPlat = item.platforms?.instagram_reels || {};
      const ttPlat = item.platforms?.tiktok || {};
      const ytPlat = item.platforms?.youtube_shorts || {};
      const publish_results = {};
      let caption = '';
      let live_url = '';
      let isAnyLive = false;

      if (igPlat.status === 'published' && igPlat.external_id) {
        const lp = igLiveById.get(String(igPlat.external_id));
        const rawMetrics = igPlat.metrics || lp?.metrics || null;
        caption = String(lp?.caption_snippet || '').trim();
        live_url = String(igPlat.url || lp?.url || '');
        isAnyLive = true;
        publish_results.instagram_reels = {
          ok: true,
          status: 'published',
          url: live_url,
          error: '',
          external_id: String(igPlat.external_id),
          published_at: fetchedAt,
          ...(rawMetrics ? {
            metrics: {
              views: Number(rawMetrics.views || 0),
              likes: Number(rawMetrics.likes || 0),
              comments: Number(rawMetrics.comments || 0),
              shares: Number(rawMetrics.shares || 0),
              fetched_at: fetchedAt,
            },
          } : {}),
        };
      }
      if (ttPlat.status === 'published' && ttPlat.external_id) {
        isAnyLive = true;
        publish_results.tiktok = {
          ok: true, status: 'published', url: String(ttPlat.url || ''), error: '',
          external_id: String(ttPlat.external_id), published_at: fetchedAt,
        };
      }
      if (ytPlat.status === 'published' && ytPlat.external_id) {
        isAnyLive = true;
        publish_results.youtube_shorts = {
          ok: true, status: 'published', url: String(ytPlat.url || ''), error: '',
          external_id: String(ytPlat.external_id), published_at: fetchedAt,
        };
      }

      const categoryLabel = item.category === 'kisa-filmler'
        ? 'Kısa Film'
        : (item.category === 'reklamlar' ? 'Reklam' : 'Tanıtım');
      return {
        id: randomUUID(),
        slug: String(item.id || ''),
        week: null,
        day: idx + 1,
        platform: 'instagram_reels',
        target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
        pillar: categoryLabel,
        title: String(item.title || item.id || ''),
        hook: caption ? caption.slice(0, 140) : '',
        visual_brief: igPlat.note || '',
        script: '',
        caption,
        hashtags: '#pinsetmantar #besiktas #oyun',
        campaign_slug: sanitizeSlugForPreview(item.id),
        utm_url: buildUtm('instagram_reels', sanitizeSlugForPreview(item.id)),
        scheduled_date: istanbulDateOffset(isAnyLive ? idx : -(idx + 1)),
        status: isAnyLive ? 'yayimlandi' : 'hazir',
        live_url,
        media_url: '',
        media_type: 'video',
        cover_url: '',
        platform_overrides: {
          youtube_title: String(item.title || '').slice(0, 92),
          youtube_privacy: 'public',
          tiktok_mode: 'inbox',
          instagram_share_to_feed: true,
        },
        publish_results,
        virality_score: item.virality_score ?? null,
        featured_on_site: isAnyLive,
        webhook_last_sent_at: null,
        revision: 1,
        edited: fetchedAt,
      };
    });
  } catch {
    return null;
  }
}

function sanitizeSlugForPreview(val) {
  return String(val || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

function loadLocalSocialState() {
  if (!fs.existsSync(LOCAL_STATE_PATH)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_STATE_PATH, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
};

const PLATFORM_TO_PROFILE = {
  instagram_reels: 'instagram',
  instagram_carousel: 'instagram',
  instagram_story: 'instagram',
  tiktok: 'tiktok',
  youtube_shorts: 'youtube',
  x_post: 'x',
};

function safeJoin(base, rel) {
  const cleanRel = path.posix.normalize('/' + String(rel || '').replaceAll('\\', '/'));
  const full = path.resolve(base, '.' + cleanRel);
  if (!full.startsWith(base + path.sep) && full !== base) return null;
  return full;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(data === undefined ? '' : JSON.stringify(data));
}

function sendRedirect(res, location) {
  res.writeHead(302, { Location: location, 'Cache-Control': 'no-store' });
  res.end();
}

function sendFile(res, filePath, cache = 'no-cache', req = null) {
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const range = req?.headers?.range;
  if (range && (ext === '.mp4' || ext === '.mp3')) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          'Content-Type': type,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Cache-Control': cache,
          'X-Content-Type-Options': 'nosniff',
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(filePath).pipe(res);
}

function readBody(req) {
  return new Promise(resolve => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total <= 1024 * 1024) chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function istanbulDateOffset(daysAgo = 0) {
  const d = new Date(Date.now() - daysAgo * 86400000);
  return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
}

function buildUtm(platform, campaignSlug) {
  const source = PLATFORM_TO_PROFILE[platform] || platform || 'site';
  const url = new URL('https://pinsetmantar.com/game/');
  url.searchParams.set('utm_source', source);
  url.searchParams.set('utm_medium', 'social');
  if (campaignSlug) url.searchParams.set('utm_campaign', campaignSlug);
  return url.toString();
}

const MOCK_R2_MIME_EXT = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MOCK_R2_MAX_VIDEO = 150 * 1024 * 1024;
const MOCK_R2_MAX_IMAGE = 15 * 1024 * 1024;
const mockR2Store = new Map();

function readRawBody(req, maxBytes = MOCK_R2_MAX_VIDEO) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const DEFAULT_POSTIZ_INTEGRATIONS = [
  { id: 'mock-ig-1', provider: 'instagram', name: '@pinset.mantar', picture: '' },
  { id: 'mock-tt-1', provider: 'tiktok', name: '@pinset.mantar', picture: '' },
  { id: 'mock-yt-1', provider: 'youtube', name: 'Pinset Mantar', picture: '' },
];

const MOCK_OAUTH_ACCOUNTS = {
  instagram: { account_id: 'mock-ig-1784', account_name: '@pinset.mantar' },
  tiktok: { account_id: 'mock-tt-open', account_name: '@pinset.mantar' },
  youtube: { account_id: 'UC4FJ3IXzpO-1_ZOP7TckNVg', account_name: 'Pinset Mantar' },
};

function sanitizeTargetPlatforms(raw, fallback) {
  const arr = Array.isArray(raw) ? raw.map(x => String(x || '').trim()).filter(Boolean) : [];
  return arr.length ? [...new Set(arr)] : [fallback || 'instagram_reels'];
}

function sanitizeOverrides(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  if (typeof raw.youtube_title === 'string' && raw.youtube_title.trim()) out.youtube_title = raw.youtube_title.trim().slice(0, 100);
  if (['public', 'unlisted', 'private'].includes(raw.youtube_privacy)) out.youtube_privacy = raw.youtube_privacy;
  if (['inbox', 'direct'].includes(raw.tiktok_mode)) out.tiktok_mode = raw.tiktok_mode;
  if (typeof raw.instagram_share_to_feed === 'boolean') out.instagram_share_to_feed = raw.instagram_share_to_feed;
  if (raw.captions && typeof raw.captions === 'object' && !Array.isArray(raw.captions)) {
    const captions = {};
    for (const [k, v] of Object.entries(raw.captions)) {
      if (typeof v === 'string' && v.trim()) captions[String(k).trim().toLowerCase()] = v.trim().slice(0, 5000);
    }
    if (Object.keys(captions).length) out.captions = captions;
  }
  return out;
}

function makeMockMetrics(views, likes, comments, shares, fetchedAt) {
  return { views, likes, comments, shares, fetched_at: fetchedAt };
}

function seedPublishResultsForPreview(index, fetchedAt) {
  const iso = new Date(Date.now() - (index + 1) * 86400000).toISOString();
  // First 3 posts: fully published across IG Reels, TikTok, YouTube Shorts with rich metrics
  if (index === 0) {
    return {
      target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
      status: 'yayimlandi',
      live_url: 'https://www.instagram.com/pinset.mantar/',
      publish_results: {
        instagram_reels: {
          ok: true, status: 'published', url: 'https://www.instagram.com/pinset.mantar/', error: '',
          external_id: 'ig_demo_1001', published_at: iso,
          metrics: makeMockMetrics(4820, 412, 38, 29, fetchedAt),
        },
        tiktok: {
          ok: true, status: 'published', url: 'https://www.tiktok.com/@pinset.mantar', error: '',
          external_id: 'tt_demo_1001', published_at: iso,
          metrics: makeMockMetrics(9140, 864, 67, 54, fetchedAt),
        },
        youtube_shorts: {
          ok: true, status: 'published', url: 'https://youtube.com/shorts/demo1001', error: '',
          external_id: 'yt_demo_1001', published_at: iso,
          metrics: makeMockMetrics(3290, 205, 19, 0, fetchedAt),
        },
      },
    };
  }
  if (index === 1) {
    return {
      target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
      status: 'yayimlandi',
      live_url: 'https://www.instagram.com/pinset.mantar/',
      publish_results: {
        instagram_reels: {
          ok: true, status: 'published', url: 'https://www.instagram.com/pinset.mantar/', error: '',
          external_id: 'ig_demo_1002', published_at: iso,
          metrics: makeMockMetrics(2640, 238, 24, 16, fetchedAt),
        },
        tiktok: {
          ok: true, status: 'published', url: 'https://www.tiktok.com/@pinset.mantar', error: '',
          external_id: 'tt_demo_1002', published_at: iso,
          metrics: makeMockMetrics(6320, 511, 41, 31, fetchedAt),
        },
        youtube_shorts: {
          ok: true, status: 'published', url: 'https://youtube.com/shorts/demo1002', error: '',
          external_id: 'yt_demo_1002', published_at: iso,
          metrics: makeMockMetrics(1980, 144, 12, 0, fetchedAt),
        },
      },
    };
  }
  if (index === 2) {
    return {
      target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
      status: 'yayimlandi',
      live_url: 'https://youtube.com/shorts/demo1003',
      publish_results: {
        instagram_reels: {
          ok: true, status: 'published', url: 'https://www.instagram.com/pinset.mantar/', error: '',
          external_id: 'ig_demo_1003', published_at: iso,
          metrics: makeMockMetrics(7150, 690, 82, 48, fetchedAt),
        },
        tiktok: {
          ok: true, status: 'published', url: 'https://www.tiktok.com/@pinset.mantar', error: '',
          external_id: 'tt_demo_1003', published_at: iso,
          metrics: makeMockMetrics(12450, 1180, 104, 76, fetchedAt),
        },
        youtube_shorts: {
          ok: true, status: 'published', url: 'https://youtube.com/shorts/demo1003', error: '',
          external_id: 'yt_demo_1003', published_at: iso,
          metrics: makeMockMetrics(4410, 318, 27, 0, fetchedAt),
        },
      },
    };
  }
  // Next 3 posts: partially published
  if (index === 3) {
    return {
      target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
      status: 'yayimlandi',
      live_url: 'https://www.instagram.com/pinset.mantar/',
      publish_results: {
        instagram_reels: {
          ok: true, status: 'published', url: 'https://www.instagram.com/pinset.mantar/', error: '',
          external_id: 'ig_demo_1004', published_at: iso,
          metrics: makeMockMetrics(1820, 149, 14, 7, fetchedAt),
        },
        tiktok: {
          ok: true, status: 'inbox_draft', url: '', error: '',
          external_id: 'tt_draft_1004', published_at: iso,
        },
      },
    };
  }
  if (index === 4) {
    return {
      target_platforms: ['instagram_reels', 'tiktok', 'youtube_shorts'],
      status: 'yayimlandi',
      live_url: 'https://youtube.com/shorts/demo1005',
      publish_results: {
        youtube_shorts: {
          ok: true, status: 'published', url: 'https://youtube.com/shorts/demo1005', error: '',
          external_id: 'yt_demo_1005', published_at: iso,
          metrics: makeMockMetrics(1240, 88, 9, 0, fetchedAt),
        },
        instagram_reels: {
          ok: false, status: 'error', url: '', error: 'Geçici bağlantı zaman aşımı',
          external_id: '', published_at: null,
        },
      },
    };
  }
  if (index === 5) {
    return {
      target_platforms: ['instagram_reels', 'tiktok'],
      status: 'yayimlandi',
      live_url: 'https://www.tiktok.com/@pinset.mantar',
      publish_results: {
        tiktok: {
          ok: true, status: 'published', url: 'https://www.tiktok.com/@pinset.mantar', error: '',
          external_id: 'tt_demo_1006', published_at: iso,
          metrics: makeMockMetrics(3890, 312, 22, 19, fetchedAt),
        },
      },
    };
  }
  return null;
}

// -------- In-memory Local Preview State --------
function loadInitialSocialPosts() {
  const fromInventory = buildPostsFromLiveInventory();
  if (fromInventory && fromInventory.length) return fromInventory;
  const list = [];
  const seen = new Set();
  const fetchedAt = new Date(Date.now() - 18 * 60000).toISOString();
  for (const name of ['mini_dizi_seed.json', 'social_content_seed.json']) {
    const fp = path.join(ROOT, 'data', name);
    if (!fs.existsSync(fp)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
      for (const p of parsed.posts || []) {
        const slug = String(p.id || p.slug || '').trim();
        if (slug && seen.has(slug)) continue;
        if (slug) seen.add(slug);
        const hashtags = Array.isArray(p.hashtags) ? p.hashtags.join(' ') : String(p.hashtags || '');
        const primaryPlatform = p.platform || 'instagram_reels';
        const seeded = seedPublishResultsForPreview(list.length, fetchedAt);
        list.push({
          id: randomUUID(),
          slug,
          week: p.week ?? null,
          day: p.day ?? null,
          platform: primaryPlatform,
          target_platforms: seeded?.target_platforms || sanitizeTargetPlatforms(p.target_platforms, primaryPlatform),
          pillar: p.pillar || 'Gerçek Tesis',
          title: p.title || '',
          hook: p.hook || '',
          visual_brief: p.visual_brief || '',
          script: p.script || '',
          caption: p.caption || '',
          hashtags,
          campaign_slug: p.campaign_slug || p.utm_campaign || '',
          utm_url: p.utm_url || buildUtm(primaryPlatform, p.campaign_slug || ''),
          scheduled_date: p.scheduled_date || istanbulDateOffset(-(list.length % 14)),
          status: seeded?.status || (p.status || (list.length % 3 === 0 ? 'hazir' : (list.length % 2 === 0 ? 'cekilecek' : 'taslak'))),
          live_url: seeded?.live_url || '',
          media_url: String(p.media_url || ''),
          media_type: ['video', 'image'].includes(p.media_type) ? p.media_type : '',
          cover_url: String(p.cover_url || ''),
          platform_overrides: sanitizeOverrides(p.platform_overrides),
          publish_results: seeded?.publish_results || (p.publish_results && typeof p.publish_results === 'object' ? p.publish_results : {}),
          featured_on_site: Boolean(p.featured_on_site),
          webhook_last_sent_at: null,
          revision: 1,
          edited: new Date().toISOString(),
        });
      }
    } catch {
      // Ignore malformed preview seed
    }
  }
  return list;
}

const persistedState = siteOnly ? null : loadLocalSocialState();
const previewState = {
  admins: ['pinsetmantar@gmail.com'],
  editors: [],
  marketing: persistedState?.marketing || {
    ga4_measurement_id: 'G-0SJPHFD1Z8',
    meta_pixel_id: '',
    tiktok_pixel_id: '',
  },
  profiles: Array.isArray(persistedState?.profiles) && persistedState.profiles.length ? persistedState.profiles : [
    {
      platform: 'instagram',
      handle: '@pinset.mantar',
      profile_url: 'https://www.instagram.com/pinset.mantar/',
      bio_link: 'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=bio&utm_campaign=profil',
      tagline: '3 arkadaş sıfırdan başlıyoruz: atölye günlüğü, Reels ve notlar',
      webhook_url: '',
      webhook_configured: false,
      api_env_configured: Boolean(process.env.META_ACCESS_TOKEN && process.env.META_IG_USER_ID),
      is_active: true,
      updated_at: new Date().toISOString(),
    },
    {
      platform: 'tiktok',
      handle: '@pinset.mantar',
      profile_url: 'https://www.tiktok.com/@pinset.mantar',
      bio_link: 'https://pinsetmantar.com/game/?utm_source=tiktok&utm_medium=bio&utm_campaign=profil',
      tagline: 'Filtresiz pinleme anları, hatalar ve oyun vs gerçek videoları',
      webhook_url: '',
      webhook_configured: false,
      api_env_configured: Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET),
      is_active: true,
      updated_at: new Date().toISOString(),
    },
    {
      platform: 'youtube',
      handle: 'Pinset Mantar',
      profile_url: 'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',
      bio_link: 'https://pinsetmantar.com/game/?utm_source=youtube&utm_medium=bio&utm_campaign=profil',
      tagline: 'Shorts, kuruluş vlogları ve 30 saniyede mantar bilimi',
      webhook_url: '',
      webhook_configured: false,
      api_env_configured: Boolean(process.env.YOUTUBE_CLIENT_ID),
      is_active: true,
      updated_at: new Date().toISOString(),
    },
    {
      platform: 'x',
      handle: '',
      profile_url: '',
      bio_link: 'https://pinsetmantar.com/game/?utm_source=x&utm_medium=bio&utm_campaign=profil',
      tagline: 'İsteğe bağlı topluluk güncellemeleri',
      webhook_url: '',
      webhook_configured: false,
      api_env_configured: Boolean(process.env.X_API_KEY || process.env.X_CLIENT_ID),
      is_active: false,
      updated_at: new Date().toISOString(),
    },
  ],
  socialPosts: Array.isArray(persistedState?.socialPosts) ? persistedState.socialPosts : loadInitialSocialPosts(),
  connections: Array.isArray(persistedState?.connections) ? persistedState.connections : [],
  journalPosts: [
    {
      id: '701b4bc3-1003-44db-94bf-636d91162213',
      section: 'gunluk',
      title: 'İlk hasattan önce',
      category: 'Hazırlık',
      body: 'Beşiktaş’ta üç arkadaş sıfırdan bir mantar atölyesi kurmaya karar verdik. İlk sorumuz hâlâ defterin en başında: nereden başlayacağız?\n\nAldığımız kararları, fikrimizi değiştiren denemeleri ve gerçek hazırlıklarımızı burada paylaşacağız. Ayrı oyunumuz PİNSET’te ise her şey bir balkonda, iki rafla başlıyor.',
      photos: [],
      date: istanbulDateOffset(2),
      stamp: istanbulDateOffset(2),
      published: true,
      revision: 1,
    },
    {
      id: '904e6ac1-2004-41db-88af-128d91162299',
      section: 'gunluk',
      title: 'Balkondaki ilk beyazlaşma',
      category: 'Misel',
      body: 'Kavanozları birkaç gün rahat bırakınca beklediğimiz beyaz sarım nihayet kenarlardan yürümeye başladı. Nemle havayı ortada tutmayı öğrendiğimiz ilk deneme buydu.',
      photos: [],
      date: istanbulDateOffset(0),
      stamp: istanbulDateOffset(0),
      published: true,
      revision: 1,
    },
  ],
};

function getApiEnvFlags() {
  return {
    instagram: Boolean(process.env.META_ACCESS_TOKEN && process.env.META_IG_USER_ID),
    tiktok: Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET),
    youtube: Boolean(process.env.YOUTUBE_CLIENT_ID),
    x: Boolean(process.env.X_API_KEY || process.env.X_CLIENT_ID),
  };
}

function buildAdminSnapshot() {
  const series = [6, 5, 4, 3, 2, 1, 0].map((ago, idx) => ({
    date: istanbulDateOffset(ago),
    users: [12, 16, 19, 24, 21, 29, 36][idx],
    opens: [28, 37, 45, 58, 52, 74, 96][idx],
  }));
  return {
    owner: true,
    active: 4,
    day: { 1: 1, 6: 1, 14: 1, 25: 1 },
    level: { 1: 1, 2: 2, 3: 1 },
    version: { '1.5.3': 4 },
    cloud: { 'Buluta kaydedildi': 3, Cihazda: 1 },
    admins: [...previewState.admins],
    opens: { instagram: 39, tiktok: 24, home: 12, site: 16, other: 2, unknown: 3 },
    insights: {
      weekly: 118,
      returning: 21,
      consecutive: 14,
      series,
      providers: { google: 14, guest: 22, other: 0 },
      platforms: { Web: 19, Android: 10, iOS: 6, Windows: 1 },
      slots: { present: 27, missing: 7, unknown: 2 },
      levels: { 1: 13, 2: 14, 3: 6, 4: 3 },
      synced: 28,
      tracked: 31,
      steps: [25, 18, 9, 4],
    },
    campaigns: [
      { source: 'instagram', campaign: 'mini_dizi_b1', medium: 'reels', launches: 24 },
      { source: 'tiktok', campaign: 'ad02_can_gece03', medium: 'short_video', launches: 18 },
      { source: 'site', campaign: 'website', medium: 'website', launches: 16 },
      { source: 'instagram', campaign: 'org03_pwa_ana_ekrana_ekle', medium: 'reels', launches: 11 },
      { source: 'youtube', campaign: 'birlikte_gelistirme', medium: 'shorts', launches: 7 },
    ],
    downloadsToday: { starts: 34, complete: 29, played: 27, cached: 12 },
    marketing: { ...previewState.marketing },
  };
}

function buildDownloadReport() {
  return [2, 1, 0].map((ago, idx) => ({
    date: istanbulDateOffset(ago),
    release: '38bea5e3ab3b93fcc154916f92d8d37ab9a85be60a5c51612f0405f149153ef5',
    starts: [18, 26, 34][idx],
    complete: [15, 22, 29][idx],
    played: [14, 21, 27][idx],
    cached: [5, 9, 12][idx],
    updates: [2, 3, 4][idx],
    resumed: [1, 2, 2][idx],
    interrupted: [3, 4, 5][idx],
    engine: 32012415,
    pack: 54859324,
  }));
}

function publicSocialPayload() {
  const profiles = previewState.profiles
    .filter(p => p.is_active)
    .map(({ platform, handle, profile_url, bio_link, tagline }) => ({
      platform, handle, profile_url, bio_link, tagline,
    }));
  const socialPosts = previewState.socialPosts
    .filter(p => p.featured_on_site && p.status === 'yayimlandi')
    .slice(0, 6)
    .map(p => ({
      id: p.id,
      platform: p.platform,
      pillar: p.pillar,
      title: p.title,
      hook: p.hook,
      caption: p.caption.slice(0, 260),
      utm_url: p.utm_url || buildUtm(p.platform, p.campaign_slug),
      date: p.scheduled_date || '',
      live_url: p.live_url || '',
    }));
  return { profiles, socialPosts };
}

const LOCAL_PREVIEW_SCRIPT = `(() => {
  const DEMO_USER = {
    email: 'pinsetmantar@gmail.com',
    displayName: 'Pinset Yerel Önizleme',
    getIdToken: async () => 'local-preview-token'
  };
  let demoAuth = null;
  function makeStubAuth() {
    if (demoAuth) return demoAuth;
    demoAuth = {
      currentUser: null,
      setPersistence: async () => {},
      signInWithPopup: async () => { demoAuth.currentUser = DEMO_USER; return { user: DEMO_USER }; },
      signOut: async () => { demoAuth.currentUser = null; }
    };
    return demoAuth;
  }
  if (!window.firebase) {
    window.firebase = {
      initializeApp: () => ({ auth: makeStubAuth }),
      auth: {
        Auth: { Persistence: { NONE: 'NONE' } },
        GoogleAuthProvider: function () { this.setCustomParameters = () => this; }
      }
    };
  } else if (!window.firebase.__pinsetPreviewPatched) {
    const origInit = window.firebase.initializeApp.bind(window.firebase);
    window.firebase.__pinsetPreviewPatched = true;
    window.firebase.initializeApp = (...args) => {
      const app = origInit(...args);
      const origAuth = app.auth.bind(app);
      app.auth = () => {
        const real = origAuth();
        return window.__pinsetUseDemoAuth ? makeStubAuth() : real;
      };
      return app;
    };
  }

  function enterDemo() {
    window.__pinsetUseDemoAuth = true;
    if (typeof auth !== 'undefined' && auth !== makeStubAuth()) {
      auth = makeStubAuth();
    }
    const loginBtn = document.getElementById('login');
    const notice = document.getElementById('notice');
    if (notice) notice.textContent = 'Yerel Önizleme Modu · Mock veriler bellekte saklanır';
    if (loginBtn) {
      loginBtn.disabled = false;
      loginBtn.click();
    }
  }

  function mountDemoButton() {
    const card = document.getElementById('login-screen');
    if (!card || document.getElementById('local-demo-btn')) return;
    const btn = document.createElement('button');
    btn.id = 'local-demo-btn';
    btn.type = 'button';
    btn.className = 'btn secondary';
    btn.style.marginLeft = '8px';
    btn.textContent = 'Yerel Önizleme ile Aç (Demo)';
    btn.onclick = enterDemo;
    const loginBtn = document.getElementById('login');
    if (loginBtn && loginBtn.parentNode === card) {
      loginBtn.insertAdjacentElement('afterend', btn);
    } else {
      card.append(btn);
    }
    const note = document.createElement('small');
    note.style.color = '#f3bc74';
    note.textContent = 'Yerel önizleme sunucusu aktif: gerçek Google girişi olmadan 9 sekmenin tamamını mock verilerle inceleyebilirsiniz.';
    card.append(note);
    if (new URLSearchParams(location.search).get('preview') === '1') {
      setTimeout(enterDemo, 80);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDemoButton);
  } else {
    mountDemoButton();
  }
})();`;

// Local ballots stay under the ignored .godot folder and never use production services.
const pollFile=path.join(ROOT,'.godot','local-poll-'+PORT+'.json')
function localPoll(data) {
  const state=fs.existsSync(pollFile)?JSON.parse(fs.readFileSync(pollFile,'utf8')):{secret:randomUUID(),entries:{}}
  const input=ballot(data,state.secret)
  if(!input)return {status:400}
  const {id,owner,votes}=input
  const saved=state.entries[id]
  let mine=saved?.owner===owner?saved.votes:null
  if(votes.some(v=>v!==null)){
    if(saved&&!mine)return {status:409}
    mine=votes.map((v,i)=>v??mine?.[i]??null)
    state.entries[id]={owner,votes:mine}
    fs.mkdirSync(path.dirname(pollFile),{recursive:true})
    fs.writeFileSync(pollFile+'.tmp',JSON.stringify(state),{mode:0o600})
    fs.renameSync(pollFile+'.tmp',pollFile)
  }
  const counts=[[0,0],[0,0],[0,0]]
  for(const row of Object.values(state.entries)){
    row.votes.forEach((v,i)=>{if(v!==null)counts[i][v]++})
  }
  return {status:200,result:report(mine,counts)}
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const p = u.pathname;

  if (p==='/.netlify/functions/pinset-poll') {
    if(req.method!=='POST'||!['http://127.0.0.1:'+PORT,'http://localhost:'+PORT].includes(req.headers.origin)
      ||!req.headers['content-type']?.startsWith('application/json')||Number(req.headers['content-length'])>1024) {
      res.writeHead(403).end();return
    }
    try {
      const {status,result}=localPoll(JSON.parse((await readRawBody(req,1024)).toString('utf8')))
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(result))
    } catch {res.writeHead(400).end()}
    return
  }

  if (siteOnly && (!['GET','HEAD'].includes(req.method) || p.startsWith('/admin') ||
      (p.startsWith('/.netlify/') && p !== '/.netlify/functions/pinset-feed'))) {
    res.writeHead(404).end();
    return;
  }
  if (['/favicon.ico','/favicon.svg','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/manifest.json'].includes(p)) {
    sendFile(res, path.join(ROOT, 'site', p.slice(1)), 'no-cache', req);
    return;
  }

  // 1. Trailing-slash 302 redirects preserving query parameters
  if (['/admin','/game','/intro','/icerikler','/links','/gunluk','/gizlilik'].includes(p)) {
    sendRedirect(res, `${p}/${u.search}`);
    return;
  }

  // 2. Local Preview Mock Netlify Functions
  if (p === '/.netlify/functions/pinset-open' || p === '/.netlify/functions/pinset-download') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (p === '/.netlify/functions/pinset-feed') {
    const mode = u.searchParams.get('bundle') === '1'
      ? 'bundle'
      : (u.searchParams.get('social') === '1' ? 'social' : null);
    const published = (siteOnly ? previewState.journalPosts.slice(0, 1) : previewState.journalPosts)
      .filter(post => post.published)
      .map(({ id, title, category, section, body, date, photos }) => ({ id, title, category, section, body, date, photos }));
    if (mode === 'social') return sendJson(res, 200, publicSocialPayload());
    if (mode === 'bundle') return sendJson(res, 200, { posts: published, ...publicSocialPayload() });
    return sendJson(res, 200, published);
  }

  if (p === '/.netlify/functions/pinset-admin') {
    if (req.method === 'POST' || req.method === 'DELETE') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (email && req.method === 'POST' && !previewState.admins.includes(email)) {
        previewState.admins.push(email);
      }
      if (email && req.method === 'DELETE') {
        previewState.admins = previewState.admins.filter(a => a !== email);
      }
    }
    return sendJson(res, 200, buildAdminSnapshot());
  }

  if (p === '/.netlify/functions/pinset-report') {
    return sendJson(res, 200, buildDownloadReport());
  }

  if (p === '/.netlify/functions/pinset-editor') {
    if (req.method === 'GET') {
      return sendJson(res, 200, {
        posts: previewState.journalPosts,
        editors: previewState.editors.map(email => ({ email })),
        owner: true,
      });
    }
    const body = await readBody(req);
    if (body.action === 'invite') {
      const email = String(body.email || '').trim().toLowerCase();
      if (email && !previewState.editors.includes(email)) previewState.editors.push(email);
      res.writeHead(204).end();
      return;
    }
    if (body.action === 'remove') {
      const email = String(body.email || '').trim().toLowerCase();
      previewState.editors = previewState.editors.filter(e => e !== email);
      res.writeHead(204).end();
      return;
    }
    if (body.action === 'upload') {
      return sendJson(res, 201, { id: randomUUID() });
    }
    if (body.action === 'photo') {
      res.writeHead(404).end();
      return;
    }
    if (body.action === 'save') {
      const id = body.id || randomUUID();
      const idx = previewState.journalPosts.findIndex(x => x.id === id);
      const saved = {
        id,
        section: body.section || 'gunluk',
        title: String(body.title || '').trim(),
        category: String(body.category || 'Hazırlık').trim(),
        body: String(body.body || ''),
        photos: Array.isArray(body.photos) ? body.photos : [],
        date: body.date || istanbulDateOffset(0),
        stamp: body.date || istanbulDateOffset(0),
        published: Boolean(body.published),
        revision: idx >= 0 ? (previewState.journalPosts[idx].revision || 1) + 1 : 1,
      };
      if (idx >= 0) previewState.journalPosts[idx] = saved;
      else previewState.journalPosts.unshift(saved);
      return sendJson(res, 200, { id: saved.id, revision: saved.revision });
    }
    return sendJson(res, 400, { error: 'Bilinmeyen işlem' });
  }

  if (p.startsWith('/__mock_r2__/')) {
    const key = p.slice('/__mock_r2__/'.length);
    if (!key || key.includes('..')) {
      res.writeHead(400).end('Invalid key');
      return;
    }
    if (req.method === 'PUT') {
      try {
        const buf = await readRawBody(req, MOCK_R2_MAX_VIDEO);
        const contentType = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0].trim();
        mockR2Store.set(key, { buffer: buf, contentType });
        res.writeHead(200, {
          ETag: `"mock-${buf.byteLength}"`,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
        });
        res.end();
      } catch {
        res.writeHead(413).end('Payload Too Large');
      }
      return;
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, PUT, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Content-Length, Cache-Control',
      });
      res.end();
      return;
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      const entry = mockR2Store.get(key);
      if (!entry) {
        res.writeHead(404).end('Not Found');
        return;
      }
      const total = entry.buffer.byteLength;
      const range = req.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (match) {
          const start = match[1] ? Number(match[1]) : 0;
          const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
          if (start <= end && start < total) {
            res.writeHead(206, {
              'Content-Type': entry.contentType,
              'Content-Range': `bytes ${start}-${end}/${total}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': end - start + 1,
              'Cache-Control': 'no-store',
            });
            res.end(req.method === 'HEAD' ? undefined : entry.buffer.subarray(start, end + 1));
            return;
          }
        }
      }
      res.writeHead(200, {
        'Content-Type': entry.contentType,
        'Accept-Ranges': 'bytes',
        'Content-Length': total,
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : entry.buffer);
      return;
    }
    res.writeHead(405).end('Method Not Allowed');
    return;
  }

  if (p === '/.netlify/functions/pinset-social-oauth') {
    if (req.method === 'POST') {
      const body = await readBody(req);
      const provider = String(body.provider || '').trim().toLowerCase();
      if (body.action !== 'start_oauth' || !MOCK_OAUTH_ACCOUNTS[provider]) {
        return sendJson(res, 400, { error: 'Geçersiz OAuth sağlayıcısı' });
      }
      const acct = MOCK_OAUTH_ACCOUNTS[provider];
      const conn = {
        provider,
        mode: 'oauth',
        base_url: '',
        account_id: acct.account_id,
        account_name: acct.account_name,
        connected: true,
        integrations: [],
        token_expires_at: new Date(Date.now() + 60 * 86400000).toISOString(),
        updated_at: new Date().toISOString(),
      };
      previewState.connections = previewState.connections.filter(c => c.provider !== provider);
      previewState.connections.push(conn);
      return sendJson(res, 200, {
        auth_url: `http://${HOST}:${PORT}/admin/?social_connected=${encodeURIComponent(provider)}#social`,
      });
    }
    if (req.method === 'GET') {
      const provider = String(u.searchParams.get('provider') || 'instagram').trim().toLowerCase();
      sendRedirect(res, `/admin/?social_connected=${encodeURIComponent(provider)}#social`);
      return;
    }
    res.writeHead(405).end();
    return;
  }

  if (p === '/.netlify/functions/pinset-social') {
    if (req.method === 'GET') {
      return sendJson(res, 200, {
        owner: true,
        profiles: previewState.profiles,
        posts: previewState.socialPosts,
        marketing: { ...previewState.marketing },
        api_env: getApiEnvFlags(),
        connections: previewState.connections,
        r2_upload_ready: true,
        r2_mode: getRealR2Config() ? 'r2' : 'local_mock',
        oauth_env: getOAuthEnvFlags(),
      });
    }
    const body = await readBody(req);
    if (body.action === 'presign_media') {
      const contentType = String(body.content_type || '').trim().toLowerCase();
      const ext = MOCK_R2_MIME_EXT[contentType];
      if (!ext) {
        return sendJson(res, 400, { error: 'Desteklenmeyen dosya türü. İzin verilenler: MP4, MOV, JPEG, PNG, WEBP.' });
      }
      const size = Number(body.size);
      const maxBytes = contentType.startsWith('video/') ? MOCK_R2_MAX_VIDEO : MOCK_R2_MAX_IMAGE;
      if (!Number.isFinite(size) || size <= 0 || size > maxBytes) {
        return sendJson(res, 400, { error: 'Geçersiz dosya boyutu.' });
      }
      const realR2 = getRealR2Config();
      if (realR2) {
        try {
          const key = buildSocialMediaKey(contentType);
          const presigned = presignR2Put({
            accountId: realR2.accountId,
            accessKeyId: realR2.accessKeyId,
            secretAccessKey: realR2.secretAccessKey,
            bucket: realR2.bucket,
            key,
            contentType,
            expiresSec: 300,
            publicBaseUrl: realR2.publicBaseUrl,
          });
          return sendJson(res, 200, presigned);
        } catch {
          // Fall back to local mock R2 store
        }
      }
      const key = `social/${randomUUID()}.${ext}`;
      const localUrl = `http://${HOST}:${PORT}/__mock_r2__/${key}`;
      return sendJson(res, 200, {
        upload_url: localUrl,
        public_url: localUrl,
        key,
        expires_in: 300,
      });
    }
    if (body.action === 'import_live_posts') {
      const fresh = buildPostsFromLiveInventory() || [];
      let imported = 0;
      let updated = 0;
      for (const item of fresh) {
        const igExt = item.publish_results?.instagram_reels?.external_id;
        if (!igExt) continue;
        const match = previewState.socialPosts.find(
          p => p.slug === item.slug || p.publish_results?.instagram_reels?.external_id === igExt
        );
        if (match) {
          match.publish_results = { ...(match.publish_results || {}), instagram_reels: item.publish_results.instagram_reels };
          match.status = 'yayimlandi';
          match.live_url = match.live_url || item.live_url;
          match.edited = new Date().toISOString();
          updated++;
        } else {
          previewState.socialPosts.unshift(item);
          imported++;
        }
      }
      saveLocalSocialState();
      return sendJson(res, 200, {
        ok: true,
        imported,
        updated,
        warnings: [
          'Kaynak: data/social_live_inventory.json (IG: 4 Reels, YT: 0 video, TikTok: 0 video).',
        ],
        posts: previewState.socialPosts,
      });
    }
    if (body.action === 'save_postiz_config') {
      const baseUrl = String(body.base_url || '').trim().replace(/\/+$/, '');
      if (!baseUrl.startsWith('https://')) {
        return sendJson(res, 400, { error: 'Geçerli, herkese açık bir https:// adresi girin.' });
      }
      const conn = {
        provider: 'postiz',
        mode: 'postiz',
        base_url: baseUrl,
        account_id: '',
        account_name: 'Postiz',
        connected: true,
        integrations: DEFAULT_POSTIZ_INTEGRATIONS.map(i => ({ ...i })),
        token_expires_at: null,
        updated_at: new Date().toISOString(),
      };
      previewState.connections = previewState.connections.filter(c => c.provider !== 'postiz');
      previewState.connections.unshift(conn);
      saveLocalSocialState();
      return sendJson(res, 200, conn);
    }
    if (body.action === 'sync_postiz') {
      const existing = previewState.connections.find(c => c.provider === 'postiz');
      if (!existing) return sendJson(res, 404, { error: 'Önce Postiz bağlantısını kaydedin.' });
      existing.integrations = DEFAULT_POSTIZ_INTEGRATIONS.map(i => ({ ...i }));
      existing.updated_at = new Date().toISOString();
      saveLocalSocialState();
      return sendJson(res, 200, existing);
    }
    if (body.action === 'disconnect_connection') {
      const provider = String(body.provider || '').trim().toLowerCase();
      const prevLen = previewState.connections.length;
      previewState.connections = previewState.connections.filter(c => c.provider !== provider);
      if (previewState.connections.length < prevLen) saveLocalSocialState();
      res.writeHead(previewState.connections.length < prevLen ? 204 : 404).end();
      return;
    }
    if (body.action === 'sync_metrics') {
      const targetId = body.id ? String(body.id).trim() : null;
      const list = targetId
        ? previewState.socialPosts.filter(x => x.id === targetId)
        : previewState.socialPosts.filter(x =>
            Object.values(x.publish_results || {}).some(r => Boolean(String(r?.external_id || '').trim()))
          );
      if (targetId && !list.length) return sendJson(res, 404, { error: 'Gönderi bulunamadı.' });
      const fetchedAt = new Date().toISOString();
      let updatedCount = 0;
      const warnings = [];
      for (const post of list) {
        let touched = false;
        const nextResults = { ...(post.publish_results || {}) };
        for (const [platform, info] of Object.entries(nextResults)) {
          if (!info || !String(info.external_id || '').trim() || info.status === 'inbox_draft') continue;
          const prevM = info.metrics || { views: 250, likes: 18, comments: 2, shares: 1 };
          const isYt = platform === 'youtube_shorts';
          nextResults[platform] = {
            ...info,
            metrics: {
              views: Number(prevM.views || 0) + 18 + Math.floor(Math.random() * 45),
              likes: Number(prevM.likes || 0) + 2 + Math.floor(Math.random() * 9),
              comments: Number(prevM.comments || 0) + Math.floor(Math.random() * 3),
              shares: isYt ? 0 : Number(prevM.shares || 0) + Math.floor(Math.random() * 3),
              fetched_at: fetchedAt,
            },
          };
          touched = true;
        }
        if (touched) {
          post.publish_results = nextResults;
          post.edited = fetchedAt;
          updatedCount++;
        }
      }
      if (updatedCount > 0) saveLocalSocialState();
      warnings.push('Önizleme modu: metrikler simüle edilerek güncellendi (gerçek TikTok istatistikleri için video.list scope gerekir).');
      return sendJson(res, 200, { updated_count: updatedCount, posts: list, warnings });
    }
    if (body.action === 'update_shared_caption') {
      const id = String(body.id || '').trim();
      const idx = previewState.socialPosts.findIndex(x => x.id === id);
      if (idx < 0) return sendJson(res, 404, { error: 'Gönderi bulunamadı.' });
      const prev = previewState.socialPosts[idx];
      const nextCaption = body.caption !== undefined ? String(body.caption || '').trim().slice(0, 2200) : prev.caption;
      const nextHashtags = body.hashtags !== undefined
        ? (Array.isArray(body.hashtags) ? body.hashtags.join(' ') : String(body.hashtags || '').trim()).slice(0, 600)
        : prev.hashtags;
      const nextOverrides = { ...(prev.platform_overrides || {}) };
      if (body.platform_captions && typeof body.platform_captions === 'object' && !Array.isArray(body.platform_captions)) {
        const cleaned = {};
        for (const [k, v] of Object.entries(body.platform_captions)) {
          if (typeof v === 'string' && v.trim()) cleaned[String(k).trim().toLowerCase()] = v.trim().slice(0, 5000);
        }
        if (Object.keys(cleaned).length) nextOverrides.captions = cleaned;
        else delete nextOverrides.captions;
      } else if (body.platform_captions === null) {
        delete nextOverrides.captions;
      }
      const saved = {
        ...prev,
        caption: nextCaption,
        hashtags: nextHashtags,
        platform_overrides: nextOverrides,
        revision: (prev.revision || 1) + 1,
        edited: new Date().toISOString(),
      };
      previewState.socialPosts[idx] = saved;
      saveLocalSocialState();
      const sync_notes = [];
      if (body.sync_live === true) {
        const r = prev.publish_results || {};
        if (r.youtube_shorts?.external_id) {
          sync_notes.push(`YouTube Shorts (${r.youtube_shorts.external_id}) açıklaması simüle edilerek canlı güncellendi.`);
        }
        if (r.instagram_reels?.external_id || r.instagram_carousel?.external_id || r.instagram_story?.external_id) {
          sync_notes.push('Instagram Graph API yayınlanmış gönderilerde açıklama düzenlemeyi desteklemiyor; değişiklik PİNSET panelinde kaydedildi.');
        }
        if (r.tiktok?.external_id) {
          sync_notes.push('TikTok Content Posting API yayın sonrası açıklama düzenlemeyi desteklemiyor; değişiklik PİNSET panelinde kaydedildi.');
        }
        if (!sync_notes.length) {
          sync_notes.push('Henüz canlıya alınmış video yok; açıklama yalnızca panelde kaydedildi.');
        }
      }
      return sendJson(res, 200, { post: saved, sync_notes });
    }
    if (body.action === 'publish_multi') {
      const idx = previewState.socialPosts.findIndex(x => x.id === body.id);
      if (idx < 0) return sendJson(res, 404, { error: 'Gönderi bulunamadı.' });
      const targets = sanitizeTargetPlatforms(body.targets, previewState.socialPosts[idx].platform);
      const hasPostiz = previewState.connections.some(c => c.provider === 'postiz' && c.connected);
      const modeUsed = body.mode === 'postiz' || (body.mode !== 'direct' && hasPostiz) ? 'postiz' : 'direct';
      const isScheduled = Boolean(body.schedule_at);
      const whenIso = isScheduled ? new Date(body.schedule_at).toISOString() : new Date().toISOString();
      const mockUrls = {
        instagram_reels: 'https://www.instagram.com/pinset.mantar/',
        instagram_carousel: 'https://www.instagram.com/pinset.mantar/',
        instagram_story: 'https://www.instagram.com/pinset.mantar/',
        tiktok: 'https://www.tiktok.com/@pinset.mantar',
        youtube_shorts: 'https://youtube.com/shorts/mockDemo123',
        x_post: '',
      };
      const results = {};
      for (const target of targets) {
        if (target === 'x_post' && modeUsed === 'direct') {
          results[target] = {
            ok: false,
            status: 'unsupported',
            url: '',
            error: 'Doğrudan X yayını henüz aktif değil; Postiz köprüsünü kullanın.',
            external_id: '',
            published_at: null,
          };
          continue;
        }
        results[target] = {
          ok: true,
          status: isScheduled ? 'scheduled' : (target === 'tiktok' && modeUsed === 'direct' ? 'inbox_draft' : 'published'),
          url: mockUrls[target] || '',
          error: '',
          external_id: `mock-${target}-${Date.now()}`,
          published_at: whenIso,
        };
      }
      const prev = previewState.socialPosts[idx];
      const merged = { ...(prev.publish_results || {}), ...results };
      const anyOk = Object.values(results).some(r => r.ok);
      const updated = {
        ...prev,
        publish_results: merged,
        status: anyOk ? (isScheduled ? 'planlandi' : 'yayimlandi') : prev.status,
        live_url: prev.live_url || Object.values(results).find(r => r.ok && r.url)?.url || '',
        edited: new Date().toISOString(),
      };
      previewState.socialPosts[idx] = updated;
      saveLocalSocialState();
      return sendJson(res, 200, { ok: anyOk, mode_used: modeUsed, results, post: updated });
    }
    if (body.action === 'save_marketing') {
      previewState.marketing = {
        ga4_measurement_id: String(body.ga4_measurement_id || '').trim().toUpperCase(),
        meta_pixel_id: String(body.meta_pixel_id || '').trim(),
        tiktok_pixel_id: String(body.tiktok_pixel_id || '').trim().toUpperCase(),
      };
      saveLocalSocialState();
      return sendJson(res, 200, previewState.marketing);
    }
    if (body.action === 'save_profile') {
      const idx = previewState.profiles.findIndex(x => x.platform === body.platform);
      if (idx < 0) return sendJson(res, 400, { error: 'Geçersiz platform' });
      const prev = previewState.profiles[idx];
      const nextHook = body.webhook_url !== undefined ? String(body.webhook_url || '').trim() : prev.webhook_url;
      const updated = {
        ...prev,
        handle: String(body.handle ?? prev.handle).trim(),
        profile_url: String(body.profile_url ?? prev.profile_url).trim(),
        bio_link: String(body.bio_link ?? prev.bio_link).trim(),
        tagline: String(body.tagline ?? prev.tagline).trim(),
        webhook_url: nextHook,
        webhook_configured: Boolean(nextHook),
        is_active: body.is_active !== false,
        updated_at: new Date().toISOString(),
      };
      previewState.profiles[idx] = updated;
      saveLocalSocialState();
      return sendJson(res, 200, updated);
    }
    if (body.action === 'save_post') {
      const hashtags = Array.isArray(body.hashtags) ? body.hashtags.join(' ') : String(body.hashtags || '').trim();
      if (body.id) {
        const idx = previewState.socialPosts.findIndex(x => x.id === body.id);
        if (idx < 0) return sendJson(res, 404, { error: 'Bulunamadı' });
        const prev = previewState.socialPosts[idx];
        const nextPlatform = body.platform || prev.platform;
        const saved = {
          ...prev,
          ...body,
          platform: nextPlatform,
          target_platforms: body.target_platforms !== undefined
            ? sanitizeTargetPlatforms(body.target_platforms, nextPlatform)
            : sanitizeTargetPlatforms(prev.target_platforms, nextPlatform),
          media_url: body.media_url !== undefined ? String(body.media_url || '').trim() : (prev.media_url || ''),
          media_type: body.media_type !== undefined ? String(body.media_type || '').trim() : (prev.media_type || ''),
          cover_url: body.cover_url !== undefined ? String(body.cover_url || '').trim() : (prev.cover_url || ''),
          platform_overrides: body.platform_overrides !== undefined
            ? sanitizeOverrides(body.platform_overrides)
            : sanitizeOverrides(prev.platform_overrides),
          publish_results: prev.publish_results || {},
          hashtags,
          utm_url: buildUtm(nextPlatform, body.campaign_slug || prev.campaign_slug),
          revision: (prev.revision || 1) + 1,
          edited: new Date().toISOString(),
        };
        previewState.socialPosts[idx] = saved;
        saveLocalSocialState();
        return sendJson(res, 200, saved);
      }
      const primaryPlatform = body.platform || 'instagram_reels';
      const created = {
        id: randomUUID(),
        slug: body.slug || '',
        week: body.week ?? null,
        day: body.day ?? null,
        platform: primaryPlatform,
        target_platforms: sanitizeTargetPlatforms(body.target_platforms, primaryPlatform),
        pillar: body.pillar || 'Gerçek Tesis',
        title: String(body.title || '').trim(),
        hook: String(body.hook || '').trim(),
        visual_brief: String(body.visual_brief || '').trim(),
        script: String(body.script || '').trim(),
        caption: String(body.caption || '').trim(),
        hashtags,
        campaign_slug: String(body.campaign_slug || '').trim(),
        utm_url: buildUtm(primaryPlatform, body.campaign_slug || ''),
        scheduled_date: body.scheduled_date || istanbulDateOffset(0),
        status: body.status || 'taslak',
        live_url: String(body.live_url || '').trim(),
        media_url: String(body.media_url || '').trim(),
        media_type: ['video', 'image'].includes(body.media_type) ? body.media_type : '',
        cover_url: String(body.cover_url || '').trim(),
        platform_overrides: sanitizeOverrides(body.platform_overrides),
        publish_results: {},
        featured_on_site: Boolean(body.featured_on_site),
        webhook_last_sent_at: null,
        revision: 1,
        edited: new Date().toISOString(),
      };
      previewState.socialPosts.unshift(created);
      saveLocalSocialState();
      return sendJson(res, 201, created);
    }
    if (body.action === 'delete_post') {
      const len = previewState.socialPosts.length;
      previewState.socialPosts = previewState.socialPosts.filter(x => x.id !== body.id);
      if (previewState.socialPosts.length < len) saveLocalSocialState();
      res.writeHead(previewState.socialPosts.length < len ? 204 : 404).end();
      return;
    }
    if (body.action === 'bulk_import') {
      let inserted = 0;
      let skipped = 0;
      const existingSlugs = new Set(previewState.socialPosts.map(x => x.slug).filter(Boolean));
      for (const item of Array.isArray(body.items) ? body.items : []) {
        const slug = String(item.slug || item.id || '').trim();
        if (slug && existingSlugs.has(slug)) { skipped++; continue; }
        if (slug) existingSlugs.add(slug);
        const primaryPlatform = item.platform || 'instagram_reels';
        previewState.socialPosts.push({
          id: randomUUID(),
          slug,
          week: item.week ?? null,
          day: item.day ?? null,
          platform: primaryPlatform,
          target_platforms: sanitizeTargetPlatforms(item.target_platforms, primaryPlatform),
          pillar: item.pillar || 'Gerçek Tesis',
          title: item.title || '',
          hook: item.hook || '',
          visual_brief: item.visual_brief || '',
          script: item.script || '',
          caption: item.caption || '',
          hashtags: Array.isArray(item.hashtags) ? item.hashtags.join(' ') : String(item.hashtags || ''),
          campaign_slug: item.campaign_slug || '',
          utm_url: item.utm_url || buildUtm(primaryPlatform, item.campaign_slug || ''),
          scheduled_date: item.scheduled_date || istanbulDateOffset(0),
          status: item.status || 'taslak',
          live_url: item.live_url || '',
          media_url: String(item.media_url || ''),
          media_type: ['video', 'image'].includes(item.media_type) ? item.media_type : '',
          cover_url: String(item.cover_url || ''),
          platform_overrides: sanitizeOverrides(item.platform_overrides),
          publish_results: {},
          featured_on_site: Boolean(item.featured_on_site),
          webhook_last_sent_at: null,
          revision: 1,
          edited: new Date().toISOString(),
        });
        inserted++;
      }
      return sendJson(res, 200, { inserted, skipped, errors: [] });
    }
    if (body.action === 'trigger_webhook') {
      return sendJson(res, 200, { ok: true, status: 200, sent_at: new Date().toISOString(), simulated: true });
    }
    return sendJson(res, 400, { error: 'Bilinmeyen işlem' });
  }

  // 3. Admin config & local preview injection
  if (p === '/admin/config.json') {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'firebase_config.json'), 'utf8'));
      return sendJson(res, 200, {
        apiKey: raw.api_key,
        authDomain: raw.auth_domain,
        projectId: raw.project_id,
        appId: raw.app_id,
      });
    } catch {
      res.writeHead(404).end('Missing firebase_config.json');
      return;
    }
  }

  if (p === '/admin/__local_preview.js') {
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(LOCAL_PREVIEW_SCRIPT);
    return;
  }

  if (p === '/admin/') {
    const html = fs.readFileSync(path.join(ROOT, 'web', 'admin', 'index.html'), 'utf8')
      .replace('</body>', '<script defer src="/admin/__local_preview.js"></script>\n</body>');
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(html);
    return;
  }

  if (p.startsWith('/admin/')) {
    sendFile(res, safeJoin(path.join(ROOT, 'web', 'admin'), p.slice('/admin/'.length)), 'no-store', req);
    return;
  }

  // 4. Root icons & published top-level media/assets
  const rootAssetNames = [
    '/favicon.png', '/icon-192.png', '/apple-touch-icon.png', '/index.icon.png',
    '/index.apple-touch-icon.png', '/og-image.png', '/pinset-button.png',
    '/pinset-font.ttf', '/pinset-splash.png', '/manifest.webmanifest', '/sw.js',
    '/Pinset-v1.5-intro.mp4', '/Pinset-v1.5-Story.mp4', '/Pinset-acilis.mp3', '/Rifki.mp3',
  ];
  if (rootAssetNames.includes(p)) {
    const name = p.slice(1);
    const candidates = [
      path.join(PUBLISH, name),
      path.join(PUBLISH, 'game', name),
      name === 'pinset-splash.png' ? path.join(ROOT, 'assets', 'ui', 'pinset_boot_splash.png') : null,
      name === 'pinset-font.ttf' ? path.join(ROOT, 'assets', 'fonts', 'Jersey20-Regular.ttf') : null,
      ['favicon.png', 'icon-192.png', 'apple-touch-icon.png'].includes(name) ? path.join(ROOT, 'icon.png') : null,
    ].filter(Boolean);
    const found = candidates.find(fp => fs.existsSync(fp) && fs.statSync(fp).isFile());
    sendFile(res, found || null, 'no-cache', req);
    return;
  }

  // 5. Public website routes
  if (p === '/' || p === '/index.html') {
    sendFile(res, path.join(ROOT, 'site', 'index.html'), 'no-cache', req);
    return;
  }
  if (['/icerikler/','/icerikler.html','/gunluk','/gunluk/','/uretim','/uretim/','/urunler','/urunler/','/tesisimiz','/tesisimiz/'].includes(p)) {
    sendFile(res, path.join(ROOT, 'site', 'icerikler.html'), 'no-cache', req);
    return;
  }

  if (p === '/gizlilik' || p === '/gizlilik/') {
    sendFile(res, path.join(ROOT, 'site', 'gizlilik.html'), 'no-cache', req);
    return;
  }

  if (p === '/links' || p === '/links/') {
    sendFile(res, path.join(ROOT, 'site', 'links', 'index.html'), 'no-cache', req);
    return;
  }

  if (p.startsWith('/links/')) {
    sendFile(res, safeJoin(path.join(ROOT, 'site', 'links'), p.slice('/links/'.length)), 'no-cache', req);
    return;
  }

  if (p === '/robots.txt' || p === '/sitemap.xml') {
    sendFile(res, path.join(ROOT, 'site', p.slice(1)), 'no-cache', req);
    return;
  }

  if (p.startsWith('/site/')) {
    sendFile(res, safeJoin(path.join(ROOT, 'site'), p.slice('/site/'.length)), 'no-cache', req);
    return;
  }

  // 6. Intro film route
  if (p === '/intro/') {
    sendFile(res, path.join(PUBLISH, 'intro', 'index.html'), 'no-cache', req);
    return;
  }

  if (p.startsWith('/intro/')) {
    sendFile(res, safeJoin(path.join(PUBLISH, 'intro'), p.slice('/intro/'.length)), 'no-cache', req);
    return;
  }

  // 7. Playable game route (local published build)
  if (p === '/game/') {
    const built = path.join(PUBLISH, 'game', 'index.html');
    if (fs.existsSync(built)) {
      sendFile(res, built, 'no-cache', req);
    } else {
      const shell = fs.readFileSync(path.join(ROOT, 'web', 'pinset_shell.html'), 'utf8')
        .replace('$GODOT_HEAD_INCLUDE', '')
        .replace('$GODOT_CONFIG', '{}')
        .replace('/* PINSET_BOOT */', '// Local preview shell (no WASM binary)');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(shell);
    }
    return;
  }

  if (p.startsWith('/game/')) {
    const pubGame = path.join(PUBLISH, 'game');
    const rel = p.slice('/game/'.length);
    const hit = fs.existsSync(pubGame) ? safeJoin(pubGame, rel) : null;
    if (hit && fs.existsSync(hit) && fs.statSync(hit).isFile()) {
      sendFile(res, hit, 'no-cache', req);
      return;
    }
    if (rel === 'aktar' || rel === 'aktar/') {
      const transferHtml = fs.existsSync(path.join(pubGame, 'aktar', 'index.html'))
        ? path.join(pubGame, 'aktar', 'index.html')
        : path.join(ROOT, 'web', 'aktar', 'index.html');
      sendFile(res, transferHtml, 'no-cache', req);
      return;
    }
    if (rel === 'pinset-splash.png') {
      sendFile(res, path.join(ROOT, 'assets', 'ui', 'pinset_boot_splash.png'), 'no-cache', req);
      return;
    }
    if (rel === 'pinset-font.ttf') {
      sendFile(res, path.join(ROOT, 'assets', 'fonts', 'Jersey20-Regular.ttf'), 'no-cache', req);
      return;
    }
    if (rel === 'favicon.png' || rel === 'apple-touch-icon.png' || rel === 'icon-192.png') {
      sendFile(res, path.join(ROOT, 'icon.png'), 'no-cache', req);
      return;
    }
    sendFile(res, safeJoin(path.join(ROOT, 'web'), rel), 'no-cache', req);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

server.listen(PORT, HOST, () => {
  console.log(`PINSET_LOCAL_PREVIEW http://${HOST}:${PORT}/`);
});
