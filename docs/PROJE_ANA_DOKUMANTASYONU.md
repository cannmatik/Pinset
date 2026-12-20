# PİNSET — Proje Ana Dokümantasyonu (Master Handbook)

**Son güncelleme:** 20 Aralık 2026 · **Sürüm:** `v1.5.3+` (Godot 4.8) · **Komuta Merkezi:** v2 (6 Sekme + Günlük Gerçek İnsan Videosu Koçu) · **Canlı Deploy ID:** `6b27ee3aa5d4d37a95e3a0f0` (`Wave 12`: `78` dosya, `15/15` fonksiyon, Anti-Ban `MAX 1/gün` takvim + Gerçek İnsan Koçu canlı) · **Meta Ads:** `PAUSED` (`ACTIVE=0`, `$3.75` harcama / `$0.34` bakiye)

Canlı bağlantılar: [Ana Site](https://pinsetmantar.com/) · [Tarayıcı Oyunu](https://pinsetmantar.com/game/) · [Kuruluş Günlüğü](https://pinsetmantar.com/gunluk/) · [Komuta Merkezi v2](https://pinsetmantar.com/admin/#social) · [CDN](https://cdn.pinsetmantar.com)

Bu el kitabı **Pinset Mantar** gerçek dünya projesi ile **PİNSET — Mushroom Empire** oyunu, web/CDN altyapısı, Komuta Merkezi v2, `15` Netlify Function, marka paketleri, harici HyperFrames video fabrikası ve pazarlama otomasyonu için tek çatı teknik referanstır. Çalışma kuralları için [AGENTS.md](../AGENTS.md), oturum rehberi için [GEMINI.md](../GEMINI.md), anlık yayın kaydı için [DURUM.md](DURUM.md) ve öncelik sırası için [SONRAKI_ADIMLAR_YOL_HARITASI.md](SONRAKI_ADIMLAR_YOL_HARITASI.md) esas alınır.

---

## 1. Gerçeklik ve Kimlik Sözleşmesi (Zorunlu)

> **Ton:** *"3 arkadaş sıfırdan başlıyoruz — kurumsal bir işletme değil, gerçek yolculuğumuz."*

| Katman | Doğru Bilgi | Kesin Yasak |
|---|---|---|
| **Gerçek Kurucular (`Pinset Mantar`)** | **Can Matik**, **Doğaç Berk Erenoğlu**, **Sude Erenoğlu** — Yüksek Ziraat Mühendisi **Raisa Kalkay** ile **1 yıllık mantar yetiştiriciliği eğitimini tamamladı**; şu an Beşiktaş çevresinde **tesis yeri arıyor**. | "Balkonda denedik", "ilk gerçek hasadımız", "misel partimiz", "şu an satış yapıyoruz" gibi gerçek üretim iddiaları **yasaktır**. |
| **Oyun (`PİNSET — Mushroom Empire`)** | Oyunda **4 arkadaş** (**Can**, **Doğa Arda**, **Doğaç**, **Sude**) ve mentor **Raisa Hoca** yer alır. **Doğa Arda** gerçekte mantar işinde değildir, yalnızca oyunda yer alır. | Oyun videolarında (`AD*`, `NS*`, `REK*`, Sezon 1) `"3 arkadaş"` veya `"OYUNDA DOĞA"` ayrım etiketi **kullanılmaz**; daima **"4 arkadaş" + Raisa Hoca** denir. |
| **Resmi Sosyal Hesaplar** | IG [`@pinset.mantar`](https://www.instagram.com/pinset.mantar/) · TikTok [`@pinset.mantar`](https://www.tiktok.com/@pinset.mantar) · YT [`Pinset Mantar`](https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg) | İzinsiz yeni karakter/yüz çizimi eklemek, işletim sistemi emojisi kullanmak veya ana HUD'da teknik mühendislik terimi göstermek **yasaktır**. |

---

## 2. Sistem Mimarisi (Büyük Resim)

```mermaid
flowchart LR
  User["Oyuncu / Ziyaretci"] --> Site["pinsetmantar.com (site/)"]
  User --> Game["pinsetmantar.com/game/ (Godot 4.8 Web)"]
  Admin["Yonetici / Editor"] --> Hub["Komuta Merkezi v2 (/admin/#social)"]
  Site --> Netlify["Netlify Functions (15 fonksiyon)"]
  Game --> R2["Cloudflare R2 CDN (cdn.pinsetmantar.com)"]
  Game --> FB["Firebase (Auth + Firestore + GA4 G-0SJPHFD1Z8)"]
  Hub --> Netlify
  Netlify --> DB["Netlify DB / Blobs"]
  Netlify --> Meta["Meta Graph API v23.0 (IG + Ads)"]
  Netlify --> YT["YouTube Data API v3 + Google Ads v19 (beklemede)"]
  Netlify --> TT["TikTok API (Sandbox incelemede)"]
  VF["pinset-video-factory (HyperFrames)"] --> R2
  VF --> Catalog["data/video_catalog.json (18/18)"]
  Catalog --> Hub
```

---

## 3. Godot 4.8 Oyunu (`scenes/`, `scripts/`, `autoload/`, `ui/`, `assets/`)

- **Motor ve giriş sahnesi:** Godot `4.8` Standard, `TitleScreen.tscn` -> `IntroCutscene.tscn` -> `Main.tscn` ([project.godot](../project.godot)).
- **Autoload katmanı (`autoload/`):**
  - `AudioManager.gd`: Müzik, efekt ve Türkçe seslendirme; odak kaybında Web/mobil sesi duraklatır.
  - `CloudSaveService.gd`: `pinset-mushroom-empire` Firebase Auth + Firestore çift yönlü bulut kayıt.
  - `EventBus.gd`: Sahne/HUD/tur arası sinyaller (`sude_tour_finished`, vb.).
  - `GameData.gd`: `data/*.json` kataloglarının okunması.
  - `GameState.gd`: Tüm simülasyon ve ilerleme durumu.
  - `InputHelper.gd`: Dokunmatik (`>= 48x48`), fare/klavye ve gamepad `focus_neighbor` zinciri.
  - `PlatformService.gd`: `sync_responsive_viewport_scale` (`540x960` / `1280x720` / `1600x900`), güvenli alan, titreşim.
  - `SimTranslator.gd`: Arka plan simülasyon değerlerini sade Türkçe oyun içi durumlara çevirir.
- **Önemli oyun betikleri (`scripts/`):** `Main.gd`, `TitleScreen.gd`, `IntroCutscene.gd`, `ProgressionService.gd`, `BesiktasStory.gd`, `Storehouse.gd`, `WorkshopLedger.gd`, `WorkshopStock.gd`, `EquipmentLayout.gd`, `AnalyticsBridge.gd`, `Adeks.gd`; alt dizinler `scripts/ui/` ve `scripts/world/`.
- **Tema ve piksel kuralları:** Tüm arayüz [pinset_pixel_theme.tres](../ui/themes/pinset_pixel_theme.tres) (`Jersey15` / `Jersey20`, `WoodButton`, `GreenButton`, `ParchmentCard`, `BrassPill`) kullanır; `snap_2d_transforms_to_pixel = true`, `TEXTURE_FILTER_NEAREST` ve `48x48+` dokunma hedefi zorunludur.
- **Zero-Dead-End standardı:** Haritada Sude dönüş vurgusu (`GoalPill` + `MapFloatBtn`, `alpha = 0.0`, `4.5s`), tüm modallarda tek `[×] Kapat` butonu, `PRACTICE_LIMITS` (`1x`) ve `--isolated-test` / headless altında `0.0s` geçişler. Detay: [PINSET_WEB_MOBIL_UX_STANDARDI.md](PINSET_WEB_MOBIL_UX_STANDARDI.md).
- **Varlıklar (`assets/`):** `audio/{bgm,sfx,voice}`, `equipment/`, `fonts/`, `map/tiles/`, `nano_banana_3/` (3D turnaround referansları dahil), `racks/` (dinamik yüklemeli `rack*_%d.png`), `ui/{fx,icons,mushrooms,substrates}`, `workers/`. `brand/` ve `site/` içinde `.gdignore` vardır.
- **Ayrıntılı referans:** [PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md](PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md) · [FAZ3_EKIPMAN_GOREV_ANLATICI_STANDART.md](FAZ3_EKIPMAN_GOREV_ANLATICI_STANDART.md) · [OYUN_TEST_VE_UIUX_RAPORU.md](OYUN_TEST_VE_UIUX_RAPORU.md).

---

## 4. Kurumsal Web Sitesi (`site/`, `/gunluk/`, `/game/`)

- **Canlı adresler:** `https://pinsetmantar.com/`, `/gunluk/`, `/game/`, `/gizlilik/`.
- **Dosya yapısı (`site/`):** `index.html`, `gizlilik.html`, `field.css`, `field.js`, `logo-koyu.svg`, `logo-acik.svg`, `pinset-kurumsal-ikon.png`, `pinset-mantar-paylasim.png`, `pinset-oyun-logo.jpg`, `pinset-salkim-logo.jpg`, `pinset-sosyal-rozet.png`, `256×256` WebP logolar (`Wave 11`, `-910 KB`), `ekip-*.png`, `sahne-*.webp`, `mantar.webp` (LCP preload), `oyun.webp`, `skip-link`, ARIA `role="tab"`, `JSON-LD` (`Organization` + free `VideoGame`), Sezon 1 canlı bölüm vitrini, yerel WOFF2 fontlar (`Manrope`, `Newsreader`), `robots.txt`, `sitemap.xml`, `.gdignore`.
- **Web kabuğu (`web/`):** `pinset_shell.html` görünür `"Godot"` metni içermez; `loader.js` UTM ve harici tarayıcı geçişlerini (`x-safari-https:`, `intent://`) yönetir; `sw.js` `https://cdn.pinsetmantar.com` allowlist kullanır.
- **Analitik ve atıf:** GA4 / Firebase Analytics (`G-0SJPHFD1Z8`), `pinset.attribution.v1` (`utm_*`, `fbclid`, `ttclid`, `gclid`, `referrer_host`, `source`, `browser_mode`), oyun içi köprü `scripts/AnalyticsBridge.gd` ve sunucu sayacı `netlify/functions/pinset-open.mjs`.
- **OG / Paylaşım ayrımı:** Kurumsal (`/`) ve oyun (`/game/`) OG görselleri ve ikonları `scripts/render_site_og.cjs` ile üretilir (`v4`). Ayrıntı: [PINSET_MANTAR_WEB.md](PINSET_MANTAR_WEB.md).

---

## 5. Komuta Merkezi v2 (`/admin/#social`)

- **Kaynak ve yığın (`web/admin/social-studio/`):** React `19.3.1`, Vite `8.4.4`, `@mui/material` & `@mui/icons-material` `v9.6.0`, `@mui/x-data-grid` `v9.20.0`, `@tanstack/react-query` `v5.108.9`, `recharts` `v3.11.3`, `zod` `v4.6.7`.
- **Derleme çıktısı:** `web/admin/studio-app.js` + `studio-app.css` (ve `builds/web/publish/admin/` kopyası).
- **Yönetici girişi:** `web/admin/panel.js` (`Persistence.LOCAL` Google oturum kalıcılığı; rol tabanlı erişim: sahip / `pinset_admins` / `pinset_editors` / `pinset_social_editors`).

| # | Sekme | Bileşen | İşlev |
|---|---|---|---|
| 1 | `Raporlar` | `OverviewReportsTab.jsx` | IG+YT toplam izlenme, 7g oyun indirme/oynama, yanıtlanmamış yorum, Meta Ads harcama/bakiye (`$`), Graph API `v23.0` (`8 Ekim 2027`) rozeti, 3 `recharts` grafik, UTM özet ve `optimization_checks[]` yönlendirmesi |
| 2 | `Diziler & Videolar` | `SeriesCatalogTab.jsx` | `data/video_catalog.json` üzerinden 18/18 video (`diziler`, `tekil-kisalar`, `reklamlar`, `tanitimlar`, `arsiv`), viralite puanı (`0–100`), QA rozeti, R2 önizleme ve 1-tık `Planla / Düzenle` |
| 3 | `Gönderiler & Takvim` | `PostsMetricsTab.jsx` | `@tanstack/react-query` ile otomatik yenileme, `ComposerDrawer`, zamanlama, canlı IG/YT auto-sync (`syncPublishedPostMetrics`), `deferred_quota` `planlandi` koruması ve yayındaki IG'ye dokunmadan hatalı platformu yeniden deneyen tek tık **`Yeniden Dene`** butonu (`Wave 9–10`) |
| 4 | `Yorumlar` | `CommentsInboxTab.jsx` | IG + YT birleşik gelen kutusu, filtreler, hazır Pinset yanıtları (`canned_replies`), satır içi yanıt (<= 1000 krk) ve sahip için IG gizle/göster |
| 5 | `Reklamlar` | `AdsTab.jsx` | İki alt sekme: **Meta Ads (`v23.0`)** (harcama, bakiye, 14g trend, onay kapılı yönetim) ve **YouTube / Google Ads (`v19`, beklemede)** (yapılandırılınca KPI/grafik, değilse 3 adımlı kurulum rehberi) |
| 6 | `Kanallar & Araçlar` | `ChannelsTab.jsx`, `ToolsTab.jsx` | Doğrudan OAuth (IG/YT/TikTok), Postiz köprüsü ve `zod` v4 doğrulamalı JSON içe aktarım |

Ayrıntılı mimari karar: [KOMUTA_MERKEZI_MIMARI_VE_OPTIMIZASYON.md](KOMUTA_MERKEZI_MIMARI_VE_OPTIMIZASYON.md).

---

## 6. Sunucu Katmanı (`15` Netlify Functions)

Paketleyici: `esbuild` ([netlify.toml](../netlify.toml)), paylaşılan kütüphaneler `netlify/functions/_lib/` (`access.mjs`, `ads.mjs`, `analytics.mjs`, `comments.mjs`, `content.mjs`, `google-ads.mjs`, `hub.mjs`, `social.mjs`, `social-crypto.mjs`, `social-publishers.mjs`, `stats.mjs`, `transfer.mjs`), kök doğrulama paketi `zod` `^4.6.7`.

| Fonksiyon | Görev |
|---|---|
| `pinset-hub.mjs` | Komuta Merkezi v2 birleşik `GET` (18/18 katalog, 7g rapor, sosyal toplamlar, sağlık/kontroller) |
| `pinset-comments.mjs` | IG + YT birleşik yorum okuma, yanıtlama ve sahip için IG gizleme/gösterme |
| `pinset-ads.mjs` | Meta Ads (`v23.0`, `daily_series`, bakiye) + salt-okunur Google Ads (`v19`) |
| `pinset-social.mjs` | Sosyal gönderi/taslak CRUD, R2 katalog eşitleme (`sync_r2_catalog`), YouTube markalama |
| `pinset-social-scheduler.mjs` | Zamanlanmış Reels/Shorts/Story yayınlayıcı + `*/15` cron **`syncPublishedPostMetrics`** canlı IG/YT izlenme auto-sync (Meta `v23.0` Story `views`, `(#10)` yanlış alarm koruması, `uploadLimitExceeded` 4 saatlik soğuma ve canlı IG çift yayın koruması) |
| `pinset-social-oauth.mjs` | Instagram, YouTube (opsiyonel `adwords` scope) ve TikTok doğrudan OAuth (`v23.0`) |
| `pinset-admin.mjs` | Yönetici yetki ve rol doğrulama |
| `pinset-editor.mjs` | İçerik/günlük editör işlemleri |
| `pinset-feed.mjs` | Kuruluş günlüğü / canlı içerik akışı |
| `pinset-open.mjs` | Oyun açılış ve UTM kampanya sayacı (`<= 512B`) |
| `pinset-download.mjs` | Web oyun indirme/önbellek telemetrisi |
| `pinset-report.mjs` | Oyuncu hata/geri bildirim bildirimi |
| `pinset-live.mjs` | Canlı sürüm ve sistem durumu |
| `pinset-transfer.mjs` | Kayıt/veri aktarım aracı |
| `pinset-clean.mjs` | Bakım/temizlik işlevi |

---

## 7. Cloudflare R2 CDN (`pinset-game-assets`)

- **Özel alan adı:** `https://cdn.pinsetmantar.com` (`$0` egress, `EEUR`, CORS aktif).
- **Kritik ağ kuralı:** `*.r2.dev` Türkiye ISP'leri tarafından engellendiği için **canlıda asla kullanılmaz.**
- **Oyun paketleme:** `ASSET_BASE_URL=https://cdn.pinsetmantar.com` ve `EXCLUDE_HEAVY_FROM_PUBLISH=1` ile `scripts/pack_web.cjs` (`4 MB` parçalar + `r2-upload-manifest.json`), yükleme `scripts/upload_r2.mjs`.
- **Sosyal medya R2 yükleme:** `scripts/upload_social_r2.mjs` (`--dry-run` doğrulaması destekli). Ayrıntı: [SWARM_ARASTIRMA_VE_HOSTING.md](SWARM_ARASTIRMA_VE_HOSTING.md).

---

## 8. Marka Klasörleri (`brand/`, `.gdignore` aktif)

Dört düzenli Ultra-HD klasör (`brand/README.md` dizini ile):

| Klasör | Dosya Sayısı | İçerik |
|---|---|---|
| `brand/01-kurumsal-logo/` | `21` | `pinset-kurumsal-logo-{koyu,acik,beyaz,siyah}.{svg,png,webp}` ve kurumsal ikonlar (3'lü botanik `İ` noktası) |
| `brand/02-sosyal-medya-logo/` | `17` | Onaylı `@pinset.mantar` logosu **`Aday 02 — Balkon Tabela`**: `pinset-sosyal-rozet.{svg,png,webp}` & `pinset-sosyal-profil-1024.png` |
| `brand/03-oyun-logo/` | `9` | `pinset-oyun-salkim-logo.{svg,png,webp}`, `pinset-oyun-ikon.{svg,png,webp}`, `pinset-oyun-reklam-kapak-9x16.*` |
| `brand/04-karakter-varyantlari/` | `30` | 6 karakter × 4 poz = `24` PNG + `6` karakter paftası (JPG) |

Rehberler: [SOSYAL_LOGO_REHBERI.md](SOSYAL_LOGO_REHBERI.md) · [KARAKTER_PROFIL_VE_SES_REHBERI.md](KARAKTER_PROFIL_VE_SES_REHBERI.md).

---

## 9. Harici Video Fabrikası (`pinset-video-factory/`)

Konum: `C:\Users\Matik\Documents\GitHub\pinset-video-factory\` (HyperFrames + `gemini-3.8-flash-tts` + `lyria-4` / ses araçları; `studio-hub-server.mjs` -> `http://127.0.0.1:4190/`).

| Render Klasörü (`renders/`) | Adet | Kapsam |
|---|---|---|
| `diziler/besiktas-mantar-savaslari/sezon-01/` | `7` | `s01e00-intro-story.mp4` .. `s01e06-imparatorluk-coker.mp4` |
| `tekil-kisalar/` | `3` | `ns03-viral-uyarlama.mp4`, `ns05-viral-efsane.mp4`, `ns06-viral-pov-besiktas.mp4` |
| `reklamlar/` | `2` | `REK01-iki-raf-reklam-9x16.mp4`, `rek02-rifki-gizli-gorev.mp4` |
| `tanitimlar/` | `2` | `AD01-oyun-ici-tanitim-9x16.mp4`, `AD02-besiktas-tanitim-9x16.mp4` |
| `arsiv/eski-pilot-v1/` | `4` | `NS01` .. `NS04` eski pilot renderlar |
| **Toplam** | **`18`** | `scripts/sync_video_catalog.mjs` -> `data/video_catalog.json` (`18/18`) |

Kalite araçları: `scripts/preflight-guard.mjs`, `scripts/validate-episode.mjs`, `scripts/score-virality.mjs`, `scripts/run-qa.mjs`. Bağımsız oturum rehberi: [pinset-video-factory/GEMINI.md](../../pinset-video-factory/GEMINI.md). Rehberler: [PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md](PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md) · [VIDEO_TUTMA_ANALIZI_VE_NETSHORT_REHBERI.md](VIDEO_TUTMA_ANALIZI_VE_NETSHORT_REHBERI.md).

### Canlı Kanal Özeti (Wave 4B Sonrası — `20 Aralık 2026`)
- **Toplam herkese açık izlenme (IG + YT):** **`5.275`** *(temizlik öncesi: `7.438`)*
- **Instagram (`@pinset.mantar`, `32` takipçi):** `6` Reels, **`3.349`** izlenme (`2.883` erişim, `28` beğeni, `1` yorum, `3` kayıt, `5` paylaşım). `DhJFBA2Iztp` ve `DhJFn65ovoY` Graph API `v23.0` ile silindi; `DhJFJt1oju8` (`REK01`, `193` izlenme) manuel 1-tık silme bekliyor.
- **YouTube (`@pinsetmantar`):** `5` herkese açık + `2` planlı Sezon 1, **`1.926`** izlenme (`7` beğeni). `iA6ZHlEEknI` (`REK01`) silindi (`HTTP 204`, `oEmbed 404`); kanal markalama ve `7/7` korunan video yerinde optimize edildi.
- **Meta Ads (`v23.0`, `act_1505473848188480`):** **`PAUSED` (`ACTIVE=0`, `20 Aralık 2026 17:27 TRT`)** — kampanya `120252559679610189`, `3` reklam (`REK02`, `NS05`, `NS03`) ve eski `2` boost duraklatıldı (`$3.75` harcama / `$0.34` bakiye, veri korundu).
- **GCP / Faturalandırma (Seçenek A):** Tek ortak proje **`pinset-mushroom-empire`** + **`My Billing Account 1`** (`01EAE5-0A08CB-6EE077`); kısıtlı `Pinset Gemini API` anahtarı `Pinset/.env`'ye kaydedildi (`HTTP 200`), `4` eski proje `DELETE_REQUESTED`, her iki faturalama hesabı açık.
- **Dalga 12 Temmuz 2026 AI Ban Kalkanı (`w0hwkDhw1lo`) & Sezon 1 Anti-Ban Takvimi:** Kamera karşısında gerçek insan yüzü olmayan dikey içeriklerde platform başına kesin **`MAX 1/gün`** (`<= 18 saat` YT ön zamanlama penceresi; `21 Ara 10:00` `S01E00` YT retry + `22 Ara 10:00` `S01E01` YT retry ile `48 saat` IG soğuma, `23–27 Ara 19:30 TRT` `S01E02–S01E06` Final `1/gün` IG + `1/gün` YT). **4 Ban Kalkanı** (insan yüzü/sesi + *Hakkında* kimliği, gerçek hareket/manuel kurgu, tek dizi devamlılığı, **YouTube AI etiketi AÇIK** + **`yapım kanıt klasörü`**) ve **8 maddelik** yayın/ban kontrol listesi zorunludur ([ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](ICERIK_REKLAM_VE_GELIR_STRATEJISI.md)).
- **Kilitli Gelir Modeli (`20 Aralık 2026`):** Oyun (`pinsetmantar.com/game/`) **`%100` ücretsiz** reklam ağı (sıfır paywall/kupon); **Faz 1** gelir motoru IG & YT mini dizileri (`5–8 sn` doğal sponsorluk @ `20K–100K+` + `8–15 dk` yatay derleme/kamera arkası ile `4.000` saat YPP); **Faz 2** (gerçek Beşiktaş tesisi açılınca) Spunkram 4 katmanlı Meta hunisi + ROAS kalkanı. Raporlar: [KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md](KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md) · [SONRAKI_ADIMLAR_YOL_HARITASI.md](SONRAKI_ADIMLAR_YOL_HARITASI.md).

---

## 10. Pazarlama Yetenekleri ve Bağlam

- **Proje pazarlama bağlamı:** [.agents/product-marketing.md](../.agents/product-marketing.md) (doğrulanmış gerçekler, kitle, marka ayrımı, Meta Ads kuralları).
- **Yükseltilen yerel beceriler (`C:\Users\Matik\.agents\skills\`):**
  - `ads` **`v2.9.0`** (Meta Andromeda 2026 & Graph API unified `views` referansı dahil)
  - `ad-creative` **`v2.14.0`** (kreatif çeşitlilik matrisi, NetShort 3sn lock-in)
  - `social` **`v2.8.0`** (Reels/Stories API notları, kuyruk/takvim ve eşitlik)
  - `marketing-loops` **`v1.10.0`** (izlenme hızı, yorgunluk ve token sağlık döngüleri)
- **3-Plugin Standardı:** **`context7_context7` MCP** (canlı aktif; yinelenen eski `context7` girdisi `Invalid API key` verdiği için Plugins Manager'da kontrol edilmelidir), **`gemini-api`** (2026 modelleri & `@google/genai >= 3.8.0`), **`modern-web-guidance-plugin`**. Doğrulama raporu: [PLUGIN_DOGRULAMA_RAPORU.md](PLUGIN_DOGRULAMA_RAPORU.md).
- **Kanal/video optimizasyon raporu:** [KANAL_VE_VIDEO_OPTIMIZASYON_RAPORU.md](KANAL_VE_VIDEO_OPTIMIZASYON_RAPORU.md), **içerik/reklam/gelir stratejisi:** [ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](ICERIK_REKLAM_VE_GELIR_STRATEJISI.md), **uygulama yol haritası:** [SONRAKI_ADIMLAR_YOL_HARITASI.md](SONRAKI_ADIMLAR_YOL_HARITASI.md) ve araştırma [GITHUB_TREND_VE_KUTUPHANE_ARASTIRMASI.md](GITHUB_TREND_VE_KUTUPHANE_ARASTIRMASI.md).

---

## 11. Ortam Değişkeni Anahtar Adları (Değerler ASLA Repoya Girmez)

| Grup | Anahtar Adları |
|---|---|
| **Yetki ve Şifreleme** | `PINSET_OWNER_EMAIL`, `SOCIAL_TOKEN_SECRET`, `OAUTH_REDIRECT_BASE` |
| **Meta / Instagram / Ads** | `META_APP_ID`, `META_APP_SECRET`, `META_LOGIN_CONFIG_ID`, `META_ACCESS_TOKEN`, `META_SYSTEM_USER_TOKEN`, `META_ADS_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`, `META_PAGE_ID`, `META_IG_USER_ID`, `META_PORTFOLIO_ID`, `PINSET_META_ADMIN_API_ID`, `PINSET_META_ADMIN_API_KEY` *(ve küçük harf yedekleri `pinset_meta_admin_api_id`, `pinset_meta_admin_api_key`)* |
| **YouTube ve Google Ads (`v19`, beklemede)** | `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_ACCESS_TOKEN`, `YOUTUBE_REFRESH_TOKEN`, `YOUTUBE_CHANNEL_ID`, `GOOGLE_ADS_CUSTOMER_ID`, `GOOGLE_ADS_LOGIN_CUSTOMER_ID`, `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_REFRESH_TOKEN`, `GOOGLE_ADS_USE_YT_OAUTH`, `GOOGLE_ADS_ENABLE_SCOPE` |
| **TikTok** | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_CLIENT_KEY_SB`, `TIKTOK_CLIENT_SECRET_SB`, `TIKTOK_ACCESS_TOKEN`, `TIKTOK_OAUTH_SCOPES`, `TIKTOK_USE_SANDBOX` |
| **Cloudflare R2** | `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL` |
| **Yerel Video Üretim** | `GEMINI_API_KEY` *(yalnızca yerel `.env` / üretim betikleri)* |

*Genel Firebase web yapılandırması `data/firebase_config.json` içindedir; gizli anahtarlar HTML'e, Git'e veya dokümanlara yazılmaz.*

---

## 12. Test, Doğrulama ve Yayın Çalıştırma Kitabı (PowerShell 5.1)

```powershell
# 1. İzole Godot testleri (APPDATA korunur)
$godot = "$HOME\Desktop\Godot_v4.8-stable_win64.exe"
$old = $env:APPDATA
$tmp = Join-Path $env:TEMP ("pinset-test-" + [guid]::NewGuid())
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
  $env:APPDATA = $tmp
  & $godot --headless --path . --quit-after 300 res://scenes/TestRunner.tscn
  & $godot --headless --path . -s tests/guide_paths.gd -- --isolated-test
  & $godot --headless --path . -s tests/flow_paths.gd -- --isolated-test
  & $godot --headless --path . -s tests/campaign_paths.gd -- --isolated-test
} finally {
  $env:APPDATA = $old
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tmp
}

# 2. UX düzen ve dokunmatik hedef denetimi
.\tests\Run-UXAudit.ps1 -Sizes 360x740,390x844,1280x720 -Phases layout

# 3. Node / Backend / Komuta Merkezi testleri
node tests/panel.mjs
node tests/social.mjs
node tests/ads.mjs
node tests/hub.mjs
node tests/comments.mjs
node tests/web_handoff.cjs
node scripts/upload_social_r2.mjs --dry-run

# 4. Social Studio derleme
Push-Location web/admin/social-studio; npm run build; Pop-Location

# 5. Üretim paketleme (yalnızca onaylı yayında)
# ASSET_BASE_URL=https://cdn.pinsetmantar.com EXCLUDE_HEAVY_FROM_PUBLISH=1 node scripts/pack_web.cjs
# node scripts/upload_r2.mjs
```

Ayrıntılı yayın ve geri alma adımları: [TEST_VE_YAYIN.md](TEST_VE_YAYIN.md).
