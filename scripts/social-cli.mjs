#!/usr/bin/env node
/**
 * Pinset Sosyal Medya CLI — Yerel gönderi, yayın boşlukları ve metrik denetimi.
 * Kullanım:
 *   node scripts/social-cli.mjs list
 *   node scripts/social-cli.mjs unpublished
 *   node scripts/social-cli.mjs stats
 *
 * Veri kaynağı: .secrets/local-social-state.json (yoksa data/social_live_inventory.json)
 * Güvenlik: Hiçbir .env dosyası, jeton veya gizli anahtar okunmaz/yazdırılmaz.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE_PATH = path.join(ROOT, '.secrets', 'local-social-state.json');
const INVENTORY_PATH = path.join(ROOT, 'data', 'social_live_inventory.json');

const CORE_PLATFORMS = ['instagram_reels', 'tiktok', 'youtube_shorts'];
const cmd = String(process.argv[2] || 'stats').trim().toLowerCase();

function loadNormalizedPosts() {
  if (fs.existsSync(STATE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
      if (Array.isArray(parsed?.socialPosts)) {
        return { source: '.secrets/local-social-state.json', posts: parsed.socialPosts };
      }
    } catch {
      // Fall back to inventory snapshot
    }
  }
  if (!fs.existsSync(INVENTORY_PATH)) {
    console.error('Veri dosyası bulunamadı: data/social_live_inventory.json');
    process.exit(1);
  }
  const inv = JSON.parse(fs.readFileSync(INVENTORY_PATH, 'utf8'));
  const igById = new Map();
  for (const lp of inv.accounts?.instagram?.live_posts || []) {
    if (lp?.external_id) igById.set(String(lp.external_id), lp);
  }
  const posts = (inv.rendered_videos_matrix || []).map(item => {
    const publish_results = {};
    for (const plat of CORE_PLATFORMS) {
      const info = item.platforms?.[plat];
      if (info?.status === 'published' && info?.external_id) {
        const lp = plat === 'instagram_reels' ? igById.get(String(info.external_id)) : null;
        publish_results[plat] = {
          ok: true,
          status: 'published',
          url: info.url || lp?.url || '',
          external_id: String(info.external_id),
          metrics: info.metrics || lp?.metrics || null,
        };
      }
    }
    return {
      slug: item.id,
      title: item.title,
      pillar: item.category,
      status: Object.keys(publish_results).length ? 'yayimlandi' : 'hazir',
      virality_score: item.virality_score ?? null,
      publish_results,
    };
  });
  return { source: 'data/social_live_inventory.json', posts };
}

function summarizeMetrics(post) {
  let views = 0;
  let likes = 0;
  let comments = 0;
  let shares = 0;
  for (const info of Object.values(post.publish_results || {})) {
    const m = info?.metrics;
    if (!m) continue;
    views += Number(m.views || 0);
    likes += Number(m.likes || 0);
    comments += Number(m.comments || 0);
    shares += Number(m.shares || 0);
  }
  return { views, likes, comments, shares };
}

function isLive(post, platform) {
  const info = post.publish_results?.[platform];
  return Boolean(info?.ok && (info.status === 'published' || info.status === 'inbox_draft'));
}

const { source, posts } = loadNormalizedPosts();

if (cmd === 'list') {
  console.log(`KAYNAK: ${source} (${posts.length} gönderi)\n`);
  const rows = posts.map(p => {
    const m = summarizeMetrics(p);
    return {
      slug: String(p.slug || '').slice(0, 32),
      durum: p.status || '',
      IG: isLive(p, 'instagram_reels') ? 'YAYINDA' : '-',
      TT: isLive(p, 'tiktok') ? 'YAYINDA' : '-',
      YT: isLive(p, 'youtube_shorts') ? 'YAYINDA' : '-',
      skor: p.virality_score ?? '-',
      begeni: m.likes || '-',
      yorum: m.comments || '-',
      izlenme: m.views || '-',
    };
  });
  console.table(rows);
  process.exit(0);
}

if (cmd === 'unpublished') {
  console.log(`KAYNAK: ${source} — Yayınlanmamış Platform Boşlukları\n`);
  const gaps = [];
  for (const p of posts) {
    const missing = CORE_PLATFORMS.filter(plat => !isLive(p, plat));
    if (!missing.length) continue;
    gaps.push({
      slug: String(p.slug || '').slice(0, 34),
      title: String(p.title || '').slice(0, 42),
      skor: p.virality_score ?? '-',
      eksik_platformlar: missing.join(', '),
    });
  }
  console.table(gaps);
  console.log(`\nToplam eksik platformlu gönderi: ${gaps.length} / ${posts.length}`);
  process.exit(0);
}

if (cmd === 'stats') {
  let fullyPublished = 0;
  let partiallyPublished = 0;
  let unpublished = 0;
  const byPlatform = { instagram_reels: 0, tiktok: 0, youtube_shorts: 0 };
  let totalViews = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalShares = 0;

  for (const p of posts) {
    const liveCount = CORE_PLATFORMS.filter(plat => {
      const ok = isLive(p, plat);
      if (ok) byPlatform[plat]++;
      return ok;
    }).length;
    if (liveCount === CORE_PLATFORMS.length) fullyPublished++;
    else if (liveCount > 0) partiallyPublished++;
    else unpublished++;

    const m = summarizeMetrics(p);
    totalViews += m.views;
    totalLikes += m.likes;
    totalComments += m.comments;
    totalShares += m.shares;
  }

  console.log(JSON.stringify({
    source,
    total_posts: posts.length,
    fully_published: fullyPublished,
    partially_published: partiallyPublished,
    unpublished,
    live_by_platform: byPlatform,
    totals: {
      views: totalViews,
      likes: totalLikes,
      comments: totalComments,
      shares: totalShares,
    },
  }, null, 2));
  process.exit(0);
}

console.error('Kullanım: node scripts/social-cli.mjs <list|unpublished|stats>');
process.exit(1);
