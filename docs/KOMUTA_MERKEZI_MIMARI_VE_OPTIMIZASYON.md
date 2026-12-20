# Pinset Komuta Merkezi (Wave 4) — Mimari, API Sözleşmeleri ve Kanal/Video Optimizasyon Şartnamesi

> **Doğrulama Tarihi:** 20 Aralık 2026
> **Durum:** Kilitli Araştırma-Öncelikli Şartname (Uygulama Referansı — kod, `package.json` veya `pinset-video-factory/` üzerinde değişiklik yapılmamıştır)
> **Kapsam:** `/admin/#social` panelinin 6 sekmeli birleşik **Pinset Komuta Merkezi v2** (`Raporlar`, `Diziler & Videolar`, `Gönderiler & Takvim`, `Yorumlar`, `Reklamlar`, `Kanallar & Araçlar`) mimarisine taşınması için açık kaynak benchmarkı, kilitli Netlify Functions JSON sözleşmeleri, 18 videoluk katalog haritası ve Sezon 1 kanal/video optimizasyon metinleri.
> **İlgili Belgeler:** [GITHUB_TREND_VE_KUTUPHANE_ARASTIRMASI.md](GITHUB_TREND_VE_KUTUPHANE_ARASTIRMASI.md) · [DURUM.md](DURUM.md) · [KARAKTER_PROFIL_VE_SES_REHBERI.md](KARAKTER_PROFIL_VE_SES_REHBERI.md) · [SOSYAL_MEDYA_BAGLANTI_REHBERI.md](SOSYAL_MEDYA_BAGLANTI_REHBERI.md)

---

## 1. Benzer Açık Kaynak Creator / Inbox / Video / Ads Hub Benchmarkı

Aşağıdaki tüm yıldız sayıları, `pushed_at` tarihleri ve lisans bilgileri **20 Aralık 2026** tarihinde doğrudan GitHub REST API (`https://api.github.com/repos/*`) sorgusundan alınmıştır; hiçbir veri tahmin edilmemiştir.

| Repo | Yıldız | `pushed_at` (UTC) | Lisans | Bağlantı | Pinset'in Benimsediği Kalıplar | Bilinçli Olarak Atlananlar (Aşırı Mühendislik) |
|---|---:|---|---|---|---|---|
| `payloadcms/payload` | 46.346 | 2026-12-19 | `MIT` | [github.com/payloadcms/payload](https://github.com/payloadcms/payload) | Tiplenmiş içerik koleksiyonu şeması, dizi/bölüm ilişkisel katalog (`video_catalog.json` + DB birleşimi) | Fullstack Next.js CMS çatısı, dinamik admin CRUD motoru |
| `gitroomhq/postiz-app` | 44.201 | 2026-12-18 | `AGPL-3.0` | [github.com/gitroomhq/postiz-app](https://github.com/gitroomhq/postiz-app) | Dizi/platform bazlı zamanlama, TRT saat yuvalı kuyruk, platforma özel başlık/açıklama override'ı, kanal bazlı analitik toplamları (mevcut `docker/postiz/` köprüsüyle uyumlu) | Çoklu kiracı (multi-tenant) faturalandırma, 20+ kullanılmayan ağ adaptörü |
| `chatwoot/chatwoot` | 41.693 | 2026-12-18 | `NOASSERTION` | [github.com/chatwoot/chatwoot](https://github.com/chatwoot/chatwoot) | Tekleşik omnichannel gelen kutusu (IG + YT yorum akışı), **hazır yanıt şablonları (`canned_replies`)**, zincir (thread) görüntüleme, durum filtreleri (`Cevaplanmamış`, platform rozeti) | Canlı sohbet widget'ı, WebSocket/ActionCable sunucusu, müşteri temsilcisi atama kuyrukları |
| `PostHog/posthog` | 41.659 | 2026-12-19 | `NOASSERTION` | [github.com/PostHog/posthog](https://github.com/PostHog/posthog) | Oyun/web olaylarıyla sosyal/reklam hunisini aynı zaman penceresinde (`7g` / `14g`) yan yana gösterme | Kendi ClickHouse kümesi, session replay, feature-flag platformu |
| `umami-software/umami` | 40.907 | 2026-12-19 | `MIT` | [github.com/umami-software/umami](https://github.com/umami-software/umami) | Çerezsiz, hafif **KPI özet kartları + zaman serisi** (`pinset_opens` + `pinset_downloads` + sosyal toplamlar), kaynak/kampanya kırılımı | Ayrı Docker web analitiği servisi (mevcut GA4 + Neon/Postgres `pinset-open`/`pinset-report` yeterli) |
| `directus/directus` | 39.012 | 2026-12-19 | `NOASSERTION` | [github.com/directus/directus](https://github.com/directus/directus) | Medya/asset kataloğunu (`cdn_url`, boyut, süre, QA durumu, virality skoru) yayın durumundan ayırıp tek bir okuma endpointinde (`pinset-hub`) birleştirme | Genel amaçlı SQL/GraphQL CMS katmanı ve rol tabanlı akış motoru |
| `inovector/mixpost` | 4.043 | 2026-12-18 | `AGPL-3.0` | [github.com/inovector/mixpost](https://github.com/inovector/mixpost) | Merkezi medya kütüphanesi + kuyruk + platform koşullu metin/etiket önizleme ve "Planla / Düzenle" tek tık akışı | PHP/Laravel sunucusu ve ücretli Pro ekip onay zinciri |
| `googleads/google-ads-mcp` | 1.330 | 2026-12-18 | `Apache-2.0` | [github.com/googleads/google-ads-mcp](https://github.com/googleads/google-ads-mcp) | **Google / YouTube Ads API `v19` GAQL `SearchStream` / sorgu deseni:** performans metrikleri (`campaign` + `segments.date` + `metrics.cost_micros` + `metrics.video_views`) ve bütçe (`account_budget`) için **iki ayrı GAQL sorgusu** + varsayılan salt-okunur denetim | Ayrı Python gRPC MCP sunucusunu Netlify'a taşımak (hafif REST `fetch` + env tabanlı token kullanılacak) |

> **Temel Mimari Karar:** Pinset'in mevcut **Netlify Functions + Neon/Postgres + Cloudflare R2 (`https://cdn.pinsetmantar.com`) + React 19 / MUI v9** yığınına harici bir ağır CMS veya backend kurulmaz. Yukarıdaki 8 projeden yalnızca en yüksek kaldıraçlı **veri ve UX kalıpları** (`catalog + reports + health` tek özet ucu, `canned_replies` birleşik yorum kutusu, Meta `v23.0` + Google Ads `v19` ayrık sorgulu okuma katmanı, insan onay kapılı reklam mutasyonları) alınır.

---

## 2. Doğrulanmış Mevcut Durum ve Envanter (20 Aralık 2026)

### 2.1 Kritik API ve Kod Bulguları
1. **Acil `v21.0 -> v23.0` Geçişi (Kapanışa 32 Gün):**
   - `netlify/functions/_lib/ads.mjs` (satır 10), `netlify/functions/_lib/social-publishers.mjs` (satır 188, 454, 467, 880, 886, 1243, 1246, 1256, 1257, 1422, 1435, 1697, 1865, 1873, 1956), `netlify/functions/pinset-social-oauth.mjs` (satır 122, 140, 158, 205) ve `scripts/audit-meta-ads.mjs` (satır 29–31) halen **`v21.0`** kullanmaktadır.
   - Meta Graph API `v21.0` kapanış tarihi **21 Ocak 2027**, hedef **`v23.0`** kapanış tarihi **8 Ekim 2027**'dir.
2. **Mevcut Backend Fonksiyonları (`13` adet -> Wave 4 ile `15` adet):**
   - Mevcut: `pinset-admin`, `pinset-ads`, `pinset-clean`, `pinset-download`, `pinset-editor`, `pinset-feed`, `pinset-live`, `pinset-open`, `pinset-report`, `pinset-social-oauth`, `pinset-social-scheduler`, `pinset-social`, `pinset-transfer`.
   - Yeni (Wave 4): **`pinset-hub`**, **`pinset-comments`**.
3. **Mevcut Kimlik Doğrulama Sözleşmesi (`_lib/access.mjs`):**
   - Tüm admin/hub uçları `protect(methods, handler, { limit })` sarmalayıcısını kullanır: `Authorization: Bearer <Firebase ID Token>` (RS256, `pinset-mushroom-empire`), `POST` için `verifyRequestOrigin`, JSON `Content-Type` ve boyut limiti. İçerde `authorizeEditor(sql, user)` çağrılır; mutasyonlarda (veya `hide_ig` / reklam değişikliğinde) `auth.owner === true` kontrolü zorunludur.
4. **R2 Yükleme Kapsamı (`scripts/upload_social_r2.mjs`):**
   - Script **17 varlık** içerir: **3 markalama PNG** (`01-profil-logo-1024x1024.png`, `02-youtube-banner-2048x1152.png`, `03-youtube-watermark-150x150.png`) + **14 MP4 video**.
   - `pinset-video-factory/renders/` altında **18 MP4** vardır; aşağıdaki **4 yerel/arşiv video** R2 yükleme listesinde değildir (`cdn_url: null` olarak ele alınmalıdır): `REK01-iki-raf-reklam-9x16.mp4` (`83 / REVISE`), `AD02-besiktas-tanitim-9x16.mp4` (`77 / REVISE`), `NS03-bolum3-gece-kuf-sabotaji-9x16.mp4`, `NS04-bolum4-rifkinin-imparatorlugu-9x16.mp4`.

### 2.2 Doğrulanmış 18 Videoluk Katalog ve Virality Raporu (`pinset-video-factory/reports/`)

| Grup (`group_label`) | Video ID | Skor | Durum (`tier`) | Süre (sn) | Boyut (MB) | Kesim | Donma (sn) | Ort. Ses (dB) | CPS | CTA/UTM | R2 `cdn_url` Durumu |
|---|---|---:|---|---:|---:|---:|---:|---:|---:|---|---|
| **Beşiktaş Mantar Savaşları · Sezon 1** | `md-s01-intro-story` | **95** | `VIRAL_TIER` | 25.1 | 36.4 | 16 | 0 | -17.0 | — | Var | `cdn.pinsetmantar.com/social/md-s01-intro-story.mp4` |
| **Beşiktaş Mantar Savaşları · Sezon 1** | `md-s01-b1-tesis-acildi` | **100** | `VIRAL_TIER` | 42.4 | 58.7 | 26 | 0 | -17.1 | 10.3 | Var | `cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4` |
| **Beşiktaş Mantar Savaşları · Sezon 1** | `md-s01-b2-yari-fiyatina-sabotaj` | **100** | `VIRAL_TIER` | 38.4 | 48.5 | 22 | 0 | -17.2 | — | Var | `cdn.pinsetmantar.com/social/md-s01-b2-yari-fiyatina-sabotaj.mp4` |
| **Beşiktaş Mantar Savaşları · Sezon 1** | `md-s01-b3-sef-masasi` | **98** | `VIRAL_TIER` | 40.0 | 42.3 | 20 | 0 | -17.2 | — | Var | `cdn.pinsetmantar.com/social/md-s01-b3-sef-masasi.mp4` |
| **Beşiktaş Mantar Savaşları · Sezon 1** | `md-s01-b4-kamyondan-sizan` | **100** | `VIRAL_TIER` | 39.8 | 49.8 | 23 | 0 | -17.1 | — | Var | `cdn.pinsetmantar.com/social/md-s01-b4-kamyondan-sizan.mp4` |
| **Beşiktaş Mantar Savaşları · Sezon 1** | `md-s01-b5-tekel-kiriliyor` | **100** | `VIRAL_TIER` | 38.6 | 51.5 | 24 | 0 | -17.0 | — | Var | `cdn.pinsetmantar.com/social/md-s01-b5-tekel-kiriliyor.mp4` |
| **Beşiktaş Mantar Savaşları · Sezon 1** | `md-s01-b6-imparatorluk-coker` | **100** | `VIRAL_TIER` | 45.1 | 53.8 | 24 | 0 | -17.3 | — | Var | `cdn.pinsetmantar.com/social/md-s01-b6-imparatorluk-coker.mp4` |
| **Tekil Kısalar** | `ns03-viral-uyarlama` | **100** | `VIRAL_TIER` | 44.8 | 57.2 | 22 | 0 | -16.6 | 9.8 | Var | `cdn.pinsetmantar.com/social/ns03-viral-uyarlama.mp4` |
| **Tekil Kısalar** | `ns05-viral-efsane` | **100** | `VIRAL_TIER` | 42.4 | 54.9 | 24 | 0 | -15.2 | 10.7 | Var | `cdn.pinsetmantar.com/social/ns05-viral-efsane.mp4` |
| **Tekil Kısalar** | `ns06-viral-pov-besiktas` | **100** | `VIRAL_TIER` | 38.2 | 49.7 | 21 | 0 | -16.3 | 11.9 | Var | `cdn.pinsetmantar.com/social/ns06-viral-pov-besiktas.mp4` |
| **Reklamlar** | `rek02-rifki-gizli-gorev` | **100** | `VIRAL_TIER` | 52.0 | 64.7 | 27 | 0 | -17.3 | — | Var | `cdn.pinsetmantar.com/social/rek02-rifki-gizli-gorev.mp4` |
| **Reklamlar** | `rek01-iki-raf-reklam` | **83** | `REVISE` | 45.8 | 86.4 | 15 | 0 | -17.4 | — | Var | Yerel (`cdn_url: null`; revize adayı) |
| **Tanıtımlar** | `ad01-oyun-ici-tanitim` | **94** | `VIRAL_TIER` | 46.3 | 59.9 | 18 | 0 | -16.1 | — | Var | `cdn.pinsetmantar.com/social/ad01-oyun-ici-tanitim.mp4` |
| **Tanıtımlar** | `ad02-besiktas-tanitim` | **77** | `REVISE` | 62.0 | 66.8 | 21 | **2.7** | -17.3 | 6.6 | Var | Yerel (`cdn_url: null`; `2.7 sn` donma revize adayı) |
| **Arşiv (Pilot v1)** | `ns01-bolum1-iki-raf` | **96** | `VIRAL_TIER` | 43.0 | 61.0 | 22 | 0 | -16.9 | — | Var | `cdn.pinsetmantar.com/social/ns01-bolum1-iki-raf.mp4` *(kaldırılan eski pilot)* |
| **Arşiv (Pilot v1)** | `ns02-bolum2-yari-fiyat` | **96** | `VIRAL_TIER` | 39.4 | 54.0 | 18 | 0 | -16.1 | — | Var | `cdn.pinsetmantar.com/social/ns02-bolum2-yari-fiyat.mp4` *(kaldırılan eski pilot)* |
| **Arşiv (Pilot v1)** | `ns03-bolum3-gece-kuf-sabotaji` | **94** | `VIRAL_TIER` | 53.3 | 69.3 | 18 | 0 | -16.9 | — | Var | Yerel (`cdn_url: null`) |
| **Arşiv (Pilot v1)** | `ns04-bolum4-rifkinin-imparatorlugu` | **92** | `VIRAL_TIER` | 52.8 | 71.8 | 17 | 0 | -18.1 | — | Var | Yerel (`cdn_url: null`) |

> **Özet:** 18 videonun **16/18**'i `pass: true` (`VIRAL_TIER`, skor `92–100`); yalnızca **`rek01-iki-raf-reklam`** (`83`) ve **`ad02-besiktas-tanitim`** (`77`, `2.7s` donma + `62s` süre) `REVISE` durumundadır.

---

## 3. Kilitli JSON API Sözleşmeleri (Wave 4)

Tüm uçlar `protect(...)` üzerinden **`Cache-Control: private, no-store`** ve **`Content-Type: application/json`** döner. Hiçbir yanıtta erişim token'ı, OAuth sırrı veya `PINSET_OWNER_EMAIL` değeri yer almaz.

### 3.1 `GET /.netlify/functions/pinset-hub`
Yetki: `protect(['GET'], hubHandler)` + `authorizeEditor(sql, user)` (`401` tokensiz, `403` yetkisiz).
Kaynaklar: `data/video_catalog.json` (18 video), `pinset_social_posts`, `pinset_downloads` (`pinset-report.mjs` sorgusu), `pinset_opens` & `pinset_campaign_opens` (`pinset-open.mjs` tabloları), bağlantı/token sağlık durumu.

```json
{
  "ok": true,
  "generated_at": "2026-12-20T13:30:00.000Z",
  "catalog": [
    {
      "id": "md-s01-b1-tesis-acildi",
      "slug": "md-s01-b1-tesis-acildi",
      "title": "Bölüm 1 — Tesis Açıldı",
      "series_group": "season_1",
      "group_label": "Beşiktaş Mantar Savaşları · Sezon 1",
      "episode": 1,
      "category": "diziler",
      "virality_score": 100,
      "virality_tier": "VIRAL_TIER",
      "qa_pass": true,
      "duration_sec": 42.4,
      "file_size_mb": 58.7,
      "scene_cuts": 26,
      "max_freeze_sec": 0,
      "mean_db": -17.1,
      "has_cta": true,
      "has_utm": true,
      "cdn_url": "https://cdn.pinsetmantar.com/social/md-s01-b1-tesis-acildi.mp4",
      "local_path": "renders/diziler/besiktas-mantar-savaslari/sezon-01/s01e01-tesis-acildi.mp4",
      "r2_uploaded": true,
      "post_id": "uuid-or-null",
      "post_status": "planlandi",
      "scheduled_at": "2026-12-20T16:30:00Z",
      "youtube_title": "2 Rafla Başladık, Rıfkı Kapıya Dayandı! Bölüm 1/6 #Shorts",
      "publish_status": {
        "instagram_reels": { "status": "pending", "url": null, "views": 0, "likes": 0, "comments": 0 },
        "youtube_shorts": { "status": "scheduled", "url": null, "views": 0, "likes": 0, "comments": 0 },
        "tiktok": { "status": "not_targeted", "url": null, "views": 0, "likes": 0, "comments": 0 }
      }
    }
  ],
  "reports": {
    "window_days": 7,
    "game_downloads_7d": [
      {
        "date": "2026-12-20",
        "release": "c8d7241b",
        "starts": 0,
        "complete": 0,
        "played": 0,
        "cached": 0,
        "updates": 0,
        "resumed": 0,
        "interrupted": 0,
        "engine_bytes": "0",
        "pack_bytes": "0"
      }
    ],
    "site_opens_7d": {
      "total": 0,
      "by_source": { "instagram": 0, "tiktok": 0, "home": 0, "site": 0, "other": 0, "unknown": 0 },
      "by_date": [{ "date": "2026-12-20", "opens": 0 }],
      "top_campaigns": [{ "source": "instagram", "campaign": "md-s01-b1-tesis-acildi", "medium": "reels", "opens": 0 }]
    },
    "social_totals": {
      "total_posts": 0,
      "published_posts": 0,
      "scheduled_posts": 0,
      "total_views": 0,
      "total_likes": 0,
      "total_comments": 0,
      "total_shares": 0,
      "by_platform": {
        "instagram": { "published": 0, "views": 0, "likes": 0, "comments": 0, "shares": 0 },
        "youtube": { "published": 0, "views": 0, "likes": 0, "comments": 0, "shares": 0 },
        "tiktok": { "published": 0, "views": 0, "likes": 0, "comments": 0, "shares": 0 }
      },
      "parity_gap_count": 0
    }
  },
  "optimization_checks": [
    {
      "id": "meta-graph-v23",
      "severity": "ok",
      "title": "Meta Graph API v23.0 aktif",
      "detail": "Kapanış tarihi 8 Ekim 2027 (eski v21.0 kaldırıldı).",
      "target_tab": "ads"
    },
    {
      "id": "revise-videos",
      "severity": "warning",
      "title": "2 video revizyon bekliyor",
      "detail": "rek01-iki-raf-reklam (83) ve ad02-besiktas-tanitim (77, 2.7s donma).",
      "target_tab": "catalog"
    }
  ],
  "health": {
    "meta_graph_version": "v23.0",
    "meta_graph_sunset": "2027-10-08",
    "google_ads_api_version": "v19",
    "r2_cdn_base": "https://cdn.pinsetmantar.com",
    "r2_expected_assets": 17,
    "catalog_total": 18,
    "catalog_viral_pass": 16,
    "catalog_revise": 2,
    "channels": {
      "instagram": { "connected": true, "mode": "oauth" },
      "youtube": { "connected": true, "mode": "oauth" },
      "tiktok": { "connected": false, "mode": "sandbox_blocked" },
      "meta_ads": { "connected": true, "account_id": "act_1505473848188480" },
      "google_ads": { "connected": false, "mode": "not_configured" }
    }
  },
  "warnings": []
}
```

**Kurallar:**
- `catalog[]` her zaman **18 video** döndürür (`series_group` değerleri: `'season_1' | 'standalone' | 'ads' | 'promos' | 'archive'`). Veritabanında henüz satır olmayan yerel videolar `post_id: null`, `post_status: 'yerel_arsiv'` olarak döner.
- `pinset_campaign_opens` veya `pinset_downloads` tablosu geçici olarak yoksa (`42P01`) endpoint 500 vermez; boş dizi/sıfır toplam döndürür ve `warnings[]` içine Türkçe bilgi yazar.
- `optimization_checks[].severity` değerleri: `'ok' | 'info' | 'warning' | 'error'`. `target_tab`: `'reports' | 'catalog' | 'posts' | 'comments' | 'ads' | 'channels'`.

---

### 3.2 `GET / POST /.netlify/functions/pinset-comments`
Yetki: `protect(['GET', 'POST'], commentsHandler, { limit: 16384 })` + `authorizeEditor(sql, user)`.
- `GET`: Tüm bağlı platformlardan (Instagram `v23.0` + YouTube Data API `v3`) son yorumları birleştirir, eksik izin/kota durumunda diğer platformu bozmadan `warnings[]` ile döner.
- `POST`: `action` değerine göre işlem yapar:
  - `reply` (editör veya sahip): IG `POST /{ig-comment-id}/replies` (`message`) veya YT `POST /youtube/v3/comments?part=snippet` (`snippet.parentId`, `snippet.textOriginal`). **Kısıt:** Gizli IG yorumuna yanıt gönderilmez; 400 ile açıklanır.
  - `hide_ig` (**yalnızca sahip `auth.owner === true`!**): IG `POST /{ig-comment-id}?hide={true|false}`. Kendi hesabın yorumları Meta tarafından gizlenemeyeceğinden UI'da not gösterilir.

**Dış Platform Gereksinimleri (Resmi Dokümantasyonla Doğrulandı):**
- Instagram Graph API `v23.0`: `instagram_basic`, `instagram_manage_comments` (ve Facebook Login kullanılıyorsa `pages_show_list`, `pages_read_engagement`).
- YouTube Data API `v3`: `commentThreads.list` (`part=snippet,replies`, `allThreadsRelatedToChannelId`, `textFormat=plainText`), yanıt için OAuth `https://www.googleapis.com/auth/youtube.force-ssl`.

#### `GET` Yanıt Şeması
```json
{
  "ok": true,
  "fetched_at": "2026-12-20T13:30:00.000Z",
  "comments": [
    {
      "id": "ig:17900000000000001",
      "comment_id": "17900000000000001",
      "platform": "instagram",
      "media_id": "18000000000000001",
      "media_title": "Bölüm 1 — Tesis Açıldı",
      "media_url": "https://www.instagram.com/reel/...",
      "author": "@ornek_oyuncu",
      "author_is_owner": false,
      "text": "Oyunu telefondan açtım, çok keyifli olmuş!",
      "published_at": "2026-12-20T12:10:00Z",
      "like_count": 3,
      "hidden": false,
      "replied_by_owner": false,
      "can_reply": true,
      "can_hide": true,
      "replies": [
        {
          "id": "17900000000000002",
          "author": "@pinset.mantar",
          "author_is_owner": true,
          "text": "Çok sevindik! Bölüm 2'de görüşürüz.",
          "published_at": "2026-12-20T12:25:00Z"
        }
      ]
    }
  ],
  "summary": {
    "total": 1,
    "instagram": 1,
    "youtube": 0,
    "unanswered": 1,
    "hidden": 0
  },
  "warnings": [
    {
      "platform": "instagram",
      "code": "missing_scope",
      "message": "Instagram yorumları için instagram_manage_comments izni gerekli."
    }
  ],
  "canned_replies": [
    {
      "id": "play-link",
      "label": "Oyun Linki",
      "text": "Tarayıcıda ücretsiz oynayabilirsin: https://pinsetmantar.com/game — ilk yorumunu bekliyoruz!"
    },
    {
      "id": "next-episode",
      "label": "Sonraki Bölüm",
      "text": "Beşiktaş Mantar Savaşları'nın yeni bölümü çok yakında yayında! Takipte kal, sence ekip şimdi ne yapmalı?"
    },
    {
      "id": "real-journey",
      "label": "Gerçek Yolculuk",
      "text": "Gerçekte 3 arkadaş (Can, Doğaç, Sude) olarak Raisa Kalkay ile 1 yıllık eğitimimizi bitirdik, Beşiktaş'ta tesis yeri bakıyoruz. Oyunumuz da bu yolculuğun hikâyesi."
    },
    {
      "id": "thanks-feedback",
      "label": "Teşekkür",
      "text": "Çok teşekkür ederiz! Önerini not aldık, güncellemelerde mutlaka değerlendireceğiz."
    }
  ]
}
```

#### `POST` İstek & Yanıt Şemaları
```json
// 1) Yanıt Gönder (reply)
// İstek:
{ "action": "reply", "platform": "instagram", "comment_id": "17900000000000001", "text": "Çok teşekkürler!" }
// Yanıt (200):
{ "ok": true, "action": "reply", "platform": "instagram", "comment_id": "17900000000000001", "reply_id": "17900000000000099" }

// 2) Instagram Yorum Gizle / Göster (hide_ig — yalnız sahip)
// İstek:
{ "action": "hide_ig", "comment_id": "17900000000000001", "hide": true }
// Yanıt (200):
{ "ok": true, "action": "hide_ig", "platform": "instagram", "comment_id": "17900000000000001", "hidden": true }
```

**Doğrulama Kuralları:** `platform`: `'instagram' | 'youtube'`. `text`: trim sonrası `1..1000` karakter (YT limiti) / `<= 2200` (IG), boş olamaz. `hide`: katı boolean (`typeof body.hide === 'boolean'`). `comment_id`: platforma uygun güvenli karakter kontrolü (`^[A-Za-z0-9._-]+$`). Token sızıntısına karşı `sanitizeErrorMessage` zorunlu.

---

### 3.3 Yükseltilmiş `GET /.netlify/functions/pinset-ads` (Meta `v23.0` + Google/YouTube Ads `v19`)
Yetki: Mevcut `adsHandler` korunur (`GET` editör/sahip, `POST` yalnızca sahip + onay kapılı `confirm_budget` / `PAUSED` varsayılanı).
**Kırılma Koruması:** Mevcut `account`, `campaigns`, `adsets`, `ads`, `insights.{today,last_7d,by_ad}`, `permissions`, `missing_permissions`, `setup_steps` alanlarının **tamamı korunur**; aşağıdaki alanlar **eklemeli (additive)** olarak gelir:

1. **Meta Graph API `v23.0`:**
   - `DEFAULT_GRAPH_BASE = 'https://graph.facebook.com/v23.0'`
   - Üst düzey `graph_version: "v23.0"`, `graph_sunset: "2027-10-08"`
   - Üst düzey kolaylık alanları: `amount_spent_usd` ve `account_balance_usd` (`account.amount_spent_usd` ve `account.balance_usd` değerleriyle birebir aynı; Meta hesap düğümü `amount_spent` ve `balance` alanlarını **kuruş/cent cinsinden** string döndürür, `centsToUsd` ile bölünür)
   - Yeni paralel Insights sorgusu (`time_increment=1&date_preset=last_14d&level=account&fields=date_start,spend,impressions,reach,clicks,inline_link_clicks,ctr,cpc,cpm,actions,video_thruplay_watched_actions`): **`daily_series[]`**
2. **Gömülü `google_ads` (Google / YouTube Ads API `v19`):**
   - Ortam değişkenleri: `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID`, `GOOGLE_ADS_REFRESH_TOKEN` (ve `GOOGLE_ADS_CLIENT_ID` / `GOOGLE_ADS_CLIENT_SECRET`, opsiyonel `GOOGLE_ADS_LOGIN_CUSTOMER_ID`).
   - Herhangi biri eksikse **`google_ads.configured: false`** + `setup_steps[]` (UI çökmez, organik Shorts aday tablosunu gösterir).
   - Yapılandırıldığında **2 ayrı GAQL `searchStream` isteği** (Google Ads API kuralı gereği `metrics.*` ile `account_budget.*` aynı sorguda birleştirilemez):
     - **Sorgu 1 (`campaign` + `segments.date`):** `SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, segments.date, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.video_views FROM campaign WHERE segments.date DURING LAST_14_DAYS`
     - **Sorgu 2 (`account_budget`):** `SELECT account_budget.id, account_budget.name, account_budget.status, account_budget.approved_spending_limit_micros, account_budget.adjusted_spending_limit_micros, account_budget.amount_served_micros FROM account_budget`

#### Eklenen / Yükseltilen JSON Alanları (`GET /.netlify/functions/pinset-ads`)
```json
{
  "connected": true,
  "graph_version": "v23.0",
  "graph_sunset": "2027-10-08",
  "account_id": "act_1505473848188480",
  "amount_spent_usd": 12.34,
  "account_balance_usd": 4.56,
  "account": {
    "id": "act_1505473848188480",
    "currency": "USD",
    "amount_spent": "1234",
    "amount_spent_usd": 12.34,
    "balance": "456",
    "balance_usd": 4.56,
    "spend_cap_usd": null
  },
  "daily_series": [
    {
      "date": "2026-12-20",
      "spend": 4.82,
      "impressions": 1950,
      "reach": 1620,
      "clicks": 74,
      "inline_link_clicks": 31,
      "video_views": 412,
      "ctr": 3.79,
      "cpc": 0.065,
      "cpm": 2.47
    }
  ],
  "google_ads": {
    "configured": false,
    "api_version": "v19",
    "customer_id": null,
    "currency": "TRY",
    "account_budget": null,
    "remaining_daily_budget": null,
    "totals_14d": { "spend": 0, "impressions": 0, "clicks": 0, "video_views": 0 },
    "daily_series": [],
    "campaigns": [],
    "setup_steps": [
      "Google Ads Manager/Hesabından API Merkezi üzerinden Developer Token al ve GOOGLE_ADS_DEVELOPER_TOKEN olarak ekle.",
      "Hedef reklam hesabı kimliğini (tiresiz 10 hane) GOOGLE_ADS_CUSTOMER_ID olarak ekle.",
      "OAuth2 offline refresh token oluştur (https://www.googleapis.com/auth/adwords scope) ve GOOGLE_ADS_REFRESH_TOKEN olarak ekle (GOOGLE_ADS_CLIENT_ID & GOOGLE_ADS_CLIENT_SECRET ile birlikte)."
    ],
    "error": null
  }
}
```

> **`video_views` Eşleme Notu (`v23.0`):** Meta `/insights` içinde `video_views` ayrı bir üst düzey alan değildir; `actions[]` içindeki `action_type === 'video_view'` değeri (yoksa `video_thruplay_watched_actions` toplamı) `Number` olarak `daily_series[].video_views` alanına çevrilmelidir. Tüm `cost_micros` değerleri `1_000_000` değerine bölünerek ana para birimine dönüştürülür.

---

## 4. Kanal ve Video Optimizasyon Şartnamesi (`@channel-video-optimizer` İçin)

### 4.1 Zorunlu Gerçeklik ve Kimlik Kuralları
- **Gerçek taraf (kanal bio, kanal açıklaması, kurumsal metin):** **3 arkadaş (Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu)** Yüksek Ziraat Mühendisi **Raisa Kalkay** ile **1 yıllık mantar yetiştiriciliği eğitimini tamamladı**; şu an Beşiktaş çevresinde **kendi tesisleri için yer bakıyor**. Henüz gerçek misel denemesi, balkon rafı veya gerçek hasat **yoktur**; bu tür üretim iddiaları kesinlikle yazılmaz.
- **Oyun içi / mini dizi videoları (Sezon 1 tamamı):** Daima **"4 arkadaş" (Can, Doğa, Doğaç, Sude) + mentor Raisa Hoca** denir. Oyun videolarının başlık, açıklama, etiket veya yorumlarında **`"3 arkadaş"`** veya **`"OYUNDA DOĞA"`** ayrım etiketleri **kullanılmaz**.
- **Sıfır OS emojisi**, sıfır `"X değil, Y"` yapay zekâ kalıbı, tüm Shorts başlıkları **`<= 68` karakter** (mobil ekran kesilmesine karşı), etiketler **`10–14` adet ve toplam `<= 380` karakter**.

### 4.2 YouTube Kanal Açıklaması ve Anahtar Kelimeler (`setup_youtube_branding`)

- **Kanal Açıklaması (`825 / 1000` karakter):**
```text
3 arkadaş (Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu) olarak Yüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık mantar yetiştiriciliği eğitimimizi tamamladık; şimdi Beşiktaş çevresinde kendi tesisimiz için yer bakıyoruz.

Gerçek yolculuğumuz sürerken bu hikâyeyi tarayıcıda açılan ücretsiz piksel oyunumuza dönüştürdük! Oyunda 4 arkadaş (Can, Doğa, Doğaç, Sude) ve mentor Raisa Hoca ile balkondaki iki raftan başlayıp Beşiktaş esnafına ulaşıyor, Kral Rıfkı ve Misel Muhittin'e karşı mücadele ediyorsun.

Bu kanalda neler var?
- Beşiktaş Mantar Savaşları (6 bölümlük mini dizi & Shorts)
- Mantar efsaneleri ve eğitimden öğrendiğimiz bilgiler
- Oyun geliştirme ve birlikte karar alma anketleri

Ücretsiz oyna: https://pinsetmantar.com/game
Yolculuk günlüğü: https://pinsetmantar.com/gunluk
Instagram / TikTok: @pinset.mantar
```

- **Kanal Anahtar Kelimeleri (`194 / 500` karakter):**
```text
"pinset mantar" "beşiktaş mantar savaşları" beşiktaş "istiridye mantarı" "türkçe indie oyun" "piksel oyun" "raisa kalkay" "mantar yetiştiriciliği" "mini dizi" "tarayıcı oyunu" "cozy oyun" shorts
```

### 4.3 Instagram Biyografi ve Öne Çıkanlar (Story Highlights) Kontrol Listesi

- **Instagram Biyografi (`137 / 150` karakter):**
```text
3 arkadaş · Raisa Kalkay ile 1 yıl mantar eğitimi aldık
Beşiktaş'ta tesis yeri ararken hikâyemizi oyun yaptık
Ücretsiz oyna (tarayıcıda):
```
- **Profil Bağlantısı (Link in Bio):** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=bio&utm_campaign=profile_link`
- **Öne Çıkanlar (Story Highlights) — 5 Sabit Kapak (marka paleti `#24170E` zemin + krem/pirinç piksel ikon):**
  1. **`Oyun`** — Tarayıcıda nasıl açılır, 2 raf başlangıcı, mobil ses dokunuşu (`pinsetmantar.com/game` link sticker).
  2. **`Sezon 1`** — `S01E00` tanıtım + `S01E01–E06` bölüm geçiş story'leri ve anketler.
  3. **`Eğitim`** — Raisa Kalkay ile tamamlanan 1 yıllık eğitimden gerçek notlar ve efsane-gerçek özetleri (gerçek hasat/üretim iddiası yok).
  4. **`Yer Arayışı`** — Beşiktaş çevresi tesis yeri arama günlüğü, planlama ve süreç güncellemeleri.
  5. **`Soru-Cevap`** — Takipçilerden gelen oyun, hikâye ve eğitim sorularının yanıtları.

### 4.4 Sezon 1 (7/7) YouTube Shorts + IG Reels + Sabitlenen İlk Yorum Paketi

> Tüm başlık ve etiket uzunlukları PowerShell ile doğrulanmıştır. Her videoda *"4 arkadaş ve mentor Raisa Hoca"* dili korunur.

| Slug | YT Shorts Başlığı (`<= 68` krk) | Uzunluk | YT Etiket Sayısı / Krk (`<= 380`) |
|---|---|---:|---|
| `md-s01-intro-story` | `4 Arkadaş vs Kral Rıfkı: Beşiktaş Mantar Savaşları! #Shorts` | 59 | 11 etiket / 145 krk |
| `md-s01-b1-tesis-acildi` | `2 Rafla Başladık, Rıfkı Kapıya Dayandı! Bölüm 1/6 #Shorts` | 57 | 12 etiket / 133 krk |
| `md-s01-b2-yari-fiyatina-sabotaj` | `Rıfkı Fiyatı Yarıya Kırdı! Kriz Patladı · Bölüm 2/6 #Shorts` | 59 | 12 etiket / 145 krk |
| `md-s01-b3-sef-masasi` | `Kör Tadım Şef Masası: Kim Kazandı? Bölüm 3/6 #Shorts` | 52 | 12 etiket / 151 krk |
| `md-s01-b4-kamyondan-sizan` | `Kamyon Sızdırdı, Selçuk Saf Değiştirdi! Bölüm 4/6 #Shorts` | 57 | 12 etiket / 140 krk |
| `md-s01-b5-tekel-kiriliyor` | `Mavi Kamyon Boş Döndü! Tekel Kırıldı · Bölüm 5/6 #Shorts` | 56 | 12 etiket / 138 krk |
| `md-s01-b6-imparatorluk-coker` | `Final: Rıfkı Düştü, Muhittin Aradı! Bölüm 6/6 #Shorts` | 53 | 12 etiket / 149 krk |

---

#### 1) `md-s01-intro-story` — Sezon 1 Tanıtım
- **`youtube_title` (59 krk):** `4 Arkadaş vs Kral Rıfkı: Beşiktaş Mantar Savaşları! #Shorts`
- **`youtube_tags` (11 adet, 145 krk):** `beşiktaş mantar savaşları`, `pinset mantar`, `kral rıfkı`, `raisa hoca`, `beşiktaş`, `mantar oyunu`, `türkçe indie oyun`, `piksel oyun`, `mini dizi`, `tarayıcı oyunu`, `shorts`
- **IG Reels / Story Caption:**
  ```text
  Kral Rıfkı kapıya dayandı, 4 arkadaş ve mentor Raisa Hoca geri adım atmadı!

  Beşiktaş Mantar Savaşları 6 bölümlük mini diziyle başlıyor. İlk iki raftan Beşiktaş esnafına uzanan bu mücadeleyi tarayıcıda ücretsiz oyna: pinsetmantar.com/game

  #pinsetmantar #besiktasmantarsavaslari #besiktas #minidizi #indieoyun #turkceoyun
  ```
- **Sabitlenen İlk Yorum (YT & IG):**
  ```text
  Takımını şimdiden seç: 4 arkadaş ve Raisa Hoca mı, yoksa Kral Rıfkı'nın mavi kamyonu mu? Bölüm 1 yayına girdiğinde görmek için takip et. Tarayıcıda ücretsiz oyna: https://pinsetmantar.com/game
  ```

#### 2) `md-s01-b1-tesis-acildi` — Bölüm 1/6: Tesis Açıldı
- **`youtube_title` (57 krk):** `2 Rafla Başladık, Rıfkı Kapıya Dayandı! Bölüm 1/6 #Shorts`
- **`youtube_tags` (12 adet, 133 krk):** `beşiktaş mantar savaşları`, `pinset mantar`, `bölüm 1`, `kral rıfkı`, `selçuk`, `nihat`, `raisa hoca`, `köyiçi`, `beşiktaş`, `türkçe indie oyun`, `mini dizi`, `shorts`
- **IG Reels Caption:**
  ```text
  2 rafla açtığımız gün Kral Rıfkı adamlarıyla kapıya dayandı!

  4 arkadaş ve mentor Raisa Hoca ilk hasada hazırlanırken Selçuk sert çıktı, Nihat ise taze mantarın kokusunu övüp pot kırdı. Rıfkı yarın Köyiçi'nde fiyatı yarıya indireceğine yemin etti.

  Sence ekip bu iki rafı koruyabilecek mi? Tarayıcıda ücretsiz oyna: pinsetmantar.com/game

  #pinsetmantar #besiktasmantarsavaslari #minidizi #besiktas #kralrifki #indieoyun
  ```
- **Sabitlenen İlk Yorum (YT & IG):**
  ```text
  Nihat'ın pot kırmasına kaç puan? Sence Bölüm 2'de Köyiçi esnafı kimin tarafında duracak? Oyunda kendi raflarını kur: https://pinsetmantar.com/game
  ```

#### 3) `md-s01-b2-yari-fiyatina-sabotaj` — Bölüm 2/6: Yarı Fiyatına Sabotaj
- **`youtube_title` (59 krk):** `Rıfkı Fiyatı Yarıya Kırdı! Kriz Patladı · Bölüm 2/6 #Shorts`
- **`youtube_tags` (12 adet, 145 krk):** `beşiktaş mantar savaşları`, `pinset mantar`, `bölüm 2`, `köyiçi`, `kral rıfkı`, `raisa hoca`, `akaretler`, `fiyat sabotajı`, `türkçe indie oyun`, `mini dizi`, `beşiktaş`, `shorts`
- **IG Reels Caption:**
  ```text
  Rıfkı fiyatı yarıya kırdı, Sude'nin taze sepeti Köyiçi'nde elinde kaldı!

  Can hesapları kontrol ederken Doğaç zararına satmayı reddetti, Doğa yeni bir kapı aradı. Tam umutlar düşerken mentor Raisa Hoca yönü çevirdi: "Yarın Akaretler'e gidin!"

  Sen olsan fiyatı kırar mıydın, yoksa yeni müşteri mi arardın? Oyna: pinsetmantar.com/game

  #pinsetmantar #besiktasmantarsavaslari #minidizi #koyici #besiktas #indieoyun
  ```
- **Sabitlenen İlk Yorum (YT & IG):**
  ```text
  Senin hamlen hangisi olurdu: (1) Fiyatı yarıya indir (2) Akaretler'de şeflerin kapısını çal? Bölüm 3'te kör tadım var! Ücretsiz oyna: https://pinsetmantar.com/game
  ```

#### 4) `md-s01-b3-sef-masasi` — Bölüm 3/6: Şef Masası
- **`youtube_title` (52 krk):** `Kör Tadım Şef Masası: Kim Kazandı? Bölüm 3/6 #Shorts`
- **`youtube_tags` (12 adet, 151 krk):** `beşiktaş mantar savaşları`, `pinset mantar`, `bölüm 3`, `akaretler`, `kör tadım`, `şef masası`, `raisa hoca`, `istiridye mantarı`, `beşiktaş`, `türkçe indie oyun`, `mini dizi`, `shorts`
- **IG Reels Caption:**
  ```text
  Akaretler'de kör tadım: 3 günlük kamyon mantarı vs 4 arkadaşın taze hasadı!

  Mentor Raisa Hoca sırrı anlattı; Doğaç nefes alan kese kâğıdına paketledi, Can ve Doğa zamanlamayı tutturdu. Selçuk ve Nihat camdan izlerken şef kararını açıkladı.

  Sen olsan hangi tabağı seçerdin? Tarayıcıda ücretsiz oyna: pinsetmantar.com/game

  #pinsetmantar #besiktasmantarsavaslari #minidizi #akaretler #besiktas #indieoyun
  ```
- **Sabitlenen İlk Yorum (YT & IG):**
  ```text
  Kese kâğıdı mı, naylon kasa mı? Şefin kararından önce sen kimi favori gösterdin? Hikâyeyi tarayıcıda oyna: https://pinsetmantar.com/game
  ```

#### 5) `md-s01-b4-kamyondan-sizan` — Bölüm 4/6: Kamyondan Sızan
- **`youtube_title` (57 krk):** `Kamyon Sızdırdı, Selçuk Saf Değiştirdi! Bölüm 4/6 #Shorts`
- **`youtube_tags` (12 adet, 140 krk):** `beşiktaş mantar savaşları`, `pinset mantar`, `bölüm 4`, `fulya hal`, `selçuk`, `nihat`, `kral rıfkı`, `misel muhittin`, `beşiktaş`, `türkçe indie oyun`, `mini dizi`, `shorts`
- **IG Reels Caption:**
  ```text
  Fulya Hal'de iade kasaları yağdı, Selçuk gizli fişi bizim ekibe uzattı!

  Nihat naylon kutunun su saldığını itiraf etti. Sude ve Can yeni siparişleri hazırlarken Rıfkı karanlıkta gizli patronunu aradı.

  Telefonun ucundaki isim sence kim? Ücretsiz oyna: pinsetmantar.com/game

  #pinsetmantar #besiktasmantarsavaslari #minidizi #fulyahal #besiktas #indieoyun
  ```
- **Sabitlenen İlk Yorum (YT & IG):**
  ```text
  Büyük ters köşe: Selçuk'un taraf değiştirmesini bekleyen var mıydı? Telefonun ucundaki ismi tahmin et! Ücretsiz oyna: https://pinsetmantar.com/game
  ```

#### 6) `md-s01-b5-tekel-kiriliyor` — Bölüm 5/6: Tekel Kırılıyor
- **`youtube_title` (56 krk):** `Mavi Kamyon Boş Döndü! Tekel Kırıldı · Bölüm 5/6 #Shorts`
- **`youtube_tags` (12 adet, 138 krk):** `beşiktaş mantar savaşları`, `pinset mantar`, `bölüm 5`, `ortaköy`, `akaretler`, `köyiçi`, `kral rıfkı`, `raisa hoca`, `beşiktaş`, `türkçe indie oyun`, `mini dizi`, `shorts`
- **IG Reels Caption:**
  ```text
  Mavi kamyon Beşiktaş'tan ilk kez bomboş geri döndü!

  Köyiçi, Akaretler ve Ortaköy esnafı tek tek Pinset'e geçti. Raflar taşınca 4 arkadaş ve mentor Raisa Hoca birbirine baktı: Balkon artık yetmiyor, yeni tesise mi geçiyoruz?

  Final bölümü için takip et, tarayıcıda ücretsiz oyna: pinsetmantar.com/game

  #pinsetmantar #besiktasmantarsavaslari #minidizi #ortakoy #besiktas #indieoyun
  ```
- **Sabitlenen İlk Yorum (YT & IG):**
  ```text
  Köyiçi, Akaretler, Ortaköy derken sıra hangi semtte? Bölüm 6 finalinde Rıfkı'yı ne bekliyor? Oyunda kendi tesisini kur: https://pinsetmantar.com/game
  ```

#### 7) `md-s01-b6-imparatorluk-coker` — Bölüm 6/6: İmparatorluk Çöker (Sezon Finali)
- **`youtube_title` (53 krk):** `Final: Rıfkı Düştü, Muhittin Aradı! Bölüm 6/6 #Shorts`
- **`youtube_tags` (12 adet, 149 krk):** `beşiktaş mantar savaşları`, `pinset mantar`, `sezon finali`, `bölüm 6`, `misel muhittin`, `kral rıfkı`, `raisa hoca`, `sezon 2`, `beşiktaş`, `türkçe indie oyun`, `mini dizi`, `shorts`
- **IG Reels Caption:**
  ```text
  Sezon finali: Rıfkı yenildi ama karanlık ofiste telefon yeniden çaldı!

  4 arkadaş ve mentor Raisa Hoca yeni büyük atölyeyi açarken hattın ucundaki ses her şeyi değiştirdi: "Alo… Rıfkı düştü demek. Sıra bende." Misel Muhittin devreye girdi.

  Sezon 2'de ne olmalı? Yoruma yaz ve tarayıcıda ücretsiz oyna: pinsetmantar.com/game

  #pinsetmantar #besiktasmantarsavaslari #sezonfinali #miselmuhittin #minidizi #indieoyun
  ```
- **Sabitlenen İlk Yorum (YT & IG):**
  ```text
  Sezon 2 senaryosunu birlikte yazalım! Misel Muhittin ilk hamlesini nerede yapsın: Gayrettepe mi, Nişantaşı mı, yoksa Kadıköy mü? Tarayıcıda oyna: https://pinsetmantar.com/game
  ```

---

## 5. Uygulama & Doğrulama Matrisi (Sahiplik Özeti)

| Ajan | Sahip Olduğu Çıktı | Doğrulama |
|---|---|---|
| `@admin-api-architect` | `data/video_catalog.json` (18/18), `netlify/functions/pinset-hub.mjs` (+ `_lib`), Meta `v21.0 -> v23.0` göçü (`social-publishers.mjs`, `pinset-social-oauth.mjs`, `audit-meta-ads.mjs`) | `node tests/hub.mjs`, `v21.0` 0 eşleşme |
| `@comments-ads-engineer` | `netlify/functions/pinset-comments.mjs`, yükseltilmiş `netlify/functions/_lib/ads.mjs` (`v23.0` + `daily_series` + `google_ads` `v19`) | `node tests/comments.mjs`, `node tests/ads.mjs` |
| `@channel-video-optimizer` | Bölüm 4'teki kanal açıklaması/anahtar kelimeleri ve Sezon 1 `7/7` başlık/etiket/caption/sabit yorum uygulaması | `node tests/social.mjs` + canlı API doğrulaması |
| `@hub-ui-builder` | 6 sekmeli **Pinset Komuta Merkezi v2** (`@tanstack/react-query`, `recharts`, `zod`, MUI v9) -> `studio-app.{js,css}` | `npm run build`, SHA-256 eşleşmesi, `EMOJI_HITS=0` |
| `@wave4-deployer-auditor` | Tüm test kapıları + tek `netlify deploy --prod` + canlı `200`/`401` + `v23.0` `audit-meta-ads.mjs` | 10/10 kapı + canlı HTTP denetimi |

---

## 6. Doğrulanmış Kaynaklar
- GitHub REST API (`https://api.github.com/repos/*`, canlı sorgu, 20 Aralık 2026): `payloadcms/payload`, `gitroomhq/postiz-app`, `chatwoot/chatwoot`, `PostHog/posthog`, `umami-software/umami`, `directus/directus`, `inovector/mixpost`, `googleads/google-ads-mcp`
- Meta Graph API `v23.0` resmi dokümantasyonu (`developers.facebook.com`): Ad Account (`amount_spent`, `balance`, `spend_cap`), Insights (`time_increment=1`, `video_thru_play_actions`), IG Comments (`POST /{ig-comment-id}?hide=`, `POST /{ig-comment-id}/replies`)
- Google Ads API `v19` (`developers.google.com`): `searchStream`, `campaign` + `metrics.cost_micros`/`metrics.video_views`, ayrı `account_budget` GAQL sorgusu
- YouTube Data API `v3` (`developers.google.com`): `commentThreads.list`, `comments.insert` (`youtube.force-ssl`)
- Yerel salt okunur denetim: `netlify/functions/_lib/{ads.mjs,social.mjs,social-publishers.mjs,access.mjs,analytics.mjs}`, `netlify/functions/{pinset-ads,pinset-report,pinset-open,pinset-social-oauth,pinset-social-scheduler}.mjs`, `scripts/{upload_social_r2,audit-meta-ads}.mjs`, `pinset-video-factory/{renders,reports}/`, `data/mini_dizi_seed.json`, `docs/{GITHUB_TREND_VE_KUTUPHANE_ARASTIRMASI,DURUM}.md`
