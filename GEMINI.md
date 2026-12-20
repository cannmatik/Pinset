# GEMINI.md — PİNSET Oturum Başlangıç Kılavuzu

Bu dosya Gemini / Antigravity oturumları için hızlı yönlendirme ve tekrarlanabilir mühendislik rehberidir. Tüm temel kurallar için birincil anayasa **[AGENTS.md](AGENTS.md)** dosyasıdır.

## 1. 4 Aşamalı Tekrarlanabilir Çalışma Döngüsü
1. **Araştırma:** Resmi dokümanlar (`context7` MCP bağlıysa `resolve-library-id` + `query-docs`, değilse `docs.godotengine.org` / `developer.mozilla.org` / `firebase.google.com` + `modern-web-guidance` + referans repolar).
2. **Uygulama:** Yalnızca sahip olunan/istenen dosyalarda minimal, temiz değişiklik. Kirli çalışma ağacında asla `git checkout` / `git reset` / `git clean` / izinsiz `git push` / `netlify deploy` çalıştırma.
3. **İzole Tam Test:** Her Godot test koşusunda geçici izole `$env:APPDATA` kullan (`finally` içinde geri yükle); web ve backend değişikliklerinde `node --check` + Node testleri + `Run-UXAudit.ps1`.
4. **Dokümantasyon:** Mimari veya kural değiştiğinde `AGENTS.md`, `GEMINI.md` ve `docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md` dosyalarını senkronize tut.

## 2. Marka Kimliği, Kadro & Gerçek Hesaplar
- **Ton:** *"3 arkadaş sıfırdan başlıyoruz — kurumsal bir işletme değil, gerçek yolculuğumuz."*
- **Gerçek Durum (Yanlış Bilgi Yasağı):** **Can Matik**, **Doğaç Berk Erenoğlu** ve **Sude Erenoğlu**, Yüksek Ziraat Mühendisi **Raisa Kalkay** ([eğitmen profili](https://www.anadoluegitimakademisi.com/egitmen/raisa-kalkay)) ile **1 yıllık mantar yetiştiriciliği eğitimini tamamladı**; şu an Beşiktaş çevresinde **kendi tesisleri için yer bakıyor**. Henüz kendi misel denemesi, rafı veya hasadı yoktur; içerikte "balkonda denedik / kendi hasadımız / kendi hatalarımız" gibi üretim iddiaları **yazılmaz**. Gerçek tarafta yalnızca eğitim, tesis arayışı ve planlama anlatılır.
- **Gerçek Kurucular vs Oyun:** **Can Matik**, **Doğaç Berk Erenoğlu**, **Sude Erenoğlu** (gerçek kurucu 3 arkadaş); **Doğa Arda** (gerçekte mantar işinde değil, **oyunda** Can'ın yanında özel dost). **Oyun içi ve oyun videolarında daima "4 arkadaş" (Can, Doğa, Doğaç, Sude) + mentor Raisa Hoca** denir; `"3 arkadaş"` / `"OYUNDA DOĞA"` ayrım etiketi oyun videolarında kullanılmaz.
- **Çift Kimlik (`Firma ≠ Oyun`) & Onaylı Logolar:**
  - **Onaylı Sosyal Medya Logosu (`@pinset.mantar` — Instagram, TikTok, YouTube):** **`Aday 02 — Balkon Tabela` (`brand/02-sosyal-medya-logo/pinset-sosyal-rozet.{svg,png,webp}` & `pinset-sosyal-profil-1024.png`)**.
  - **Şeffaf Kurumsal Vektör Wordmark:** `site/logo-koyu.svg` / `site/logo-acik.svg` ve `brand/01-kurumsal-logo/pinset-kurumsal-logo-{koyu,acik,beyaz,siyah}.{svg,png,webp}` (3'lü yan-filizlenen botanik `İ` noktası, çerçevesiz şeffaf).
  - **PİNSET Oyunu:** `brand/03-oyun-logo/pinset-oyun-salkim-logo.{svg,png,webp}`, `brand/03-oyun-logo/pinset-oyun-ikon.{svg,png,webp}`, `icon.png` (`512×512`) ve `assets/ui/pinset_boot_splash.png` (`800×600` çerçevesiz `#24170E`).
- **Kadro Kilidi & Tek Kaynak Rehber:** Oyuna/siteye/içeriğe yeni karakter veya yeni yüz çizimi eklenmez. Tüm karakter kişilikleri, TTS ses profilleri (`gemini-3.8-flash-tts`), telaffuz notları ve 6×4 = 24 poz varyantı (`brand/04-karakter-varyantlari/`) için: **[docs/KARAKTER_PROFIL_VE_SES_REHBERI.md](docs/KARAKTER_PROFIL_VE_SES_REHBERI.md)**.
- **Gerçek Sosyal Hesaplar:**
  - Instagram: `@pinset.mantar` — https://www.instagram.com/pinset.mantar/
  - TikTok: `@pinset.mantar` — https://www.tiktok.com/@pinset.mantar
  - YouTube: `Pinset Mantar` — https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg
- **Bağlı Platform Hesapları (`pinsetmantar@gmail.com`):** Google Drive, **Cloudflare R2 (`pinset-game-assets`, `https://cdn.pinsetmantar.com`, EEUR, CORS aktif — `*.r2.dev` TR ISP engeli nedeniyle canlıda kullanılmaz)**, Firebase (`pinset-mushroom-empire` — Auth/Firestore + GA4 `G-0SJPHFD1Z8`).
- **Gizlilik / Güvenlik:** API anahtarları, OAuth token'ları (`META_ACCESS_TOKEN`, `TIKTOK_CLIENT_SECRET`, `YOUTUBE_CLIENT_ID`), `PINSET_OWNER_EMAIL`, R2 S3 anahtarları veya Webhook URL'leri HTML/Git/sohbete asla gömülmez — yalnızca ortam değişkenleri veya `data/firebase_config.json` (genel web config) kullanılır.

## 3. Doküman ve Klasör Haritası
- **Kurallar, Mimari & Karakter Rehberi:**
  - [AGENTS.md](AGENTS.md) — 6 Temel Yasa (Piksel Estetik, Sade Arayüz, Menü Disiplini, Cross-Platform, Sistem/Tema, Zero-Dead-End & Analitik)
  - [docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md](docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md) — Teknik mimari, autoload'lar, tema ve çapraz bağlantılar
  - [docs/PINSET_WEB_MOBIL_UX_STANDARDI.md](docs/PINSET_WEB_MOBIL_UX_STANDARDI.md) — Zero-Dead-End durum matrisi, fiyatlandırma sunumu, kapatma/viewport/geçiş standardı, QA kontrol listesi
  - [docs/FAZ3_EKIPMAN_GOREV_ANLATICI_STANDART.md](docs/FAZ3_EKIPMAN_GOREV_ANLATICI_STANDART.md) — Ekipman, Görevler/Hikâyeler & Anlatıcı standardı
  - [docs/SWARM_ARASTIRMA_VE_HOSTING.md](docs/SWARM_ARASTIRMA_VE_HOSTING.md) — Açık kaynak repo benchmarkı, `index.pck`/WASM sıkıştırma ölçümleri ve Netlify vs Cloudflare R2 (`$0` egress) hibrit planı
  - [docs/KARAKTER_PROFIL_VE_SES_REHBERI.md](docs/KARAKTER_PROFIL_VE_SES_REHBERI.md) — Master karakter profilleri, ilişki haritaları, `gemini-3.8-flash-tts` ses profilleri, telaffuz sözlüğü & `brand/04-karakter-varyantlari/` (6×4 = 24 poz)
- **İçerik, Mini Dizi, Video & Marka:**
  - [docs/SOSYAL_LOGO_REHBERI.md](docs/SOSYAL_LOGO_REHBERI.md) & `brand/README.md` — 4 düzenli Ultra-HD marka klasörü (`01-kurumsal-logo`, `02-sosyal-medya-logo`, `03-oyun-logo`, `04-karakter-varyantlari`)
  - [docs/PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md](docs/PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md) — Video fabrikası mimarisi, `AD01–AD05` reklam kreatifleri
  - [docs/ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](docs/ICERIK_REKLAM_VE_GELIR_STRATEJISI.md) — Spunkram ROAS/CPC kalkanı, 4 katmanlı Meta hunisi, Temmuz 2026 AI Ban Kalkanı (`w0hwkDhw1lo`, 4 Ban Kalkanı, insan yüzüsüz `MAX 1/gün`, `yapım kanıt klasörü`, 8 maddelik QA), Sezon 1 sonrası 3 sütunlu hibrit strateji ve 2 fazlı gelir planı
  - [docs/SONRAKI_ADIMLAR_YOL_HARITASI.md](docs/SONRAKI_ADIMLAR_YOL_HARITASI.md) — `20 Ara 2026 – Ocak 2027` aşamalı yol haritası (`21–27 Ara` `MAX 1/gün` anti-ban takvimi, *Otomatik / Kurucu / Ajan* matrisi, ücretsiz oyun ağı ve Faz 1–2 gelir planı)
  - [docs/VIDEO_TUTMA_ANALIZI_VE_NETSHORT_REHBERI.md](docs/VIDEO_TUTMA_ANALIZI_VE_NETSHORT_REHBERI.md) — NetShort lock-in kuralları, FFmpeg metrikleri ve `0–100` `score-virality.mjs` formülü
  - [docs/INSTAGRAM_MINI_DIZI_SENARYOLARI.md](docs/INSTAGRAM_MINI_DIZI_SENARYOLARI.md) & `data/mini_dizi_seed.json` — 6 bölümlük *Beşiktaş Mantar Savaşları* mini dizisi
  - [docs/YOUTUBE_BIRLIKTE_GELISTIRME_FORMATI.md](docs/YOUTUBE_BIRLIKTE_GELISTIRME_FORMATI.md) — 12 A/B oylama senaryosu + 6 YouTube topluluk anketi
  - [docs/SOSYAL_MEDYA_ICERIK_PAKETI.md](docs/SOSYAL_MEDYA_ICERIK_PAKETI.md) & `data/social_content_seed.json` — 4 haftalık 28 içerik takvimi
  - [docs/NETSHORT_TARZI_VIRAL_HOOK_VE_REKLAM_BANKASI.md](docs/NETSHORT_TARZI_VIRAL_HOOK_VE_REKLAM_BANKASI.md) & `data/netshort_hooks_seed.json` — 52 viral kanca + 12 NetShort tarzı reklam senaryosu
  - [docs/SOSYAL_MEDYA_BAGLANTI_REHBERI.md](docs/SOSYAL_MEDYA_BAGLANTI_REHBERI.md) — Admin `/admin/#social`, doğrudan OAuth (IG/YT/TikTok), Postiz köprüsü ve güvenlik
  - [docs/PROJE_ANA_DOKUMANTASYONU.md](docs/PROJE_ANA_DOKUMANTASYONU.md) — Tüm sistemlerin tek çatı master el kitabı (oyun, site, Komuta Merkezi v2, 15 fonksiyon, R2, marka, video fabrikası, env adları)
  - [docs/PLUGIN_DOGRULAMA_RAPORU.md](docs/PLUGIN_DOGRULAMA_RAPORU.md) — `context7_context7`, `gemini-api` ve `modern-web-guidance` canlı doğrulama raporu
  - [docs/KANAL_VE_VIDEO_OPTIMIZASYON_RAPORU.md](docs/KANAL_VE_VIDEO_OPTIMIZASYON_RAPORU.md) & [docs/KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md](docs/KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md) — Sezon 1 optimizasyon + Wave 4B canlı YT/IG temizlik ve izlenme raporu
  - [docs/PINSET_MANTAR_WEB.md](docs/PINSET_MANTAR_WEB.md) & [docs/DURUM.md](docs/DURUM.md) — `https://pinsetmantar.com/` canlı yayınlar (`6b27e9ba6c8c0d73a09977b8`), `v1.5.3+`, Dalga 12 anti-ban `21–27 Ara` takvimi, IG/YT canlı durumu, Meta Ads (`PAUSED`) & TikTok
  - [docs/arsiv/UI_TESTI_1_5_3.md](docs/arsiv/UI_TESTI_1_5_3.md) & [docs/README.md](docs/README.md) — Arşivlenmiş eski test kaydı ve tüm aktif/arşiv `docs/` dizini
  - **Harici HyperFrames Video Fabrikası:** `C:\Users\Matik\Documents\GitHub\pinset-video-factory\` ([GEMINI.md](../pinset-video-factory/GEMINI.md), `renders/` 5 kategori / `18` MP4, Studio Hub v2 `http://127.0.0.1:4190/`)
- **Önemli Kod Alanları:**
  - Oyun: `autoload/`, `scripts/Main.gd` (2 aşamalı piksel iris geçiş + Sude takip/sıra düzeltmesi), `scripts/world/NeighborhoodView.gd` (`apply_map_view` / `_pending_area`), `scripts/AnalyticsBridge.gd`, `scripts/ProgressionService.gd`, `scripts/ui/` (`TutorialDirector.gd`, `OnboardingGuide.gd`, `MainHUD.gd`, `WorldTourOverlay.gd`, `CrisisCardModal.gd`)
  - Web/PWA, R2 & Görsel Üretim: `web/pinset_shell.html` (sıfır görünür `"Godot"`), `web/loader.js` (UTM + `x-safari-https:` + `intent://` + `window.pinsetAnalytics`), `web/sw.js` (`cdn.pinsetmantar.com` allowlist), `web/manifest.webmanifest`, `scripts/pack_web.cjs` (`4 MB` chunk + `ASSET_BASE_URL` + `r2-upload-manifest.json`), `scripts/upload_r2.mjs`, `scripts/upload_social_r2.mjs`, `scripts/render_site_og.cjs`, `scripts/social-cli.mjs`, `scripts/preview_local.mjs` (`http://127.0.0.1:4175/`)
  - Site, Social Studio & Backend: `site/` (`Birlikte Geliştiriyoruz` `.collab-box` dahil), `web/admin/` (`panel.js` `Persistence.LOCAL`), `web/admin/social-studio/` (React 19 + Vite 8 + MUI v9 -> `studio-app.js`/`studio-app.css` & `builds/web/publish/admin/`), `docker/postiz/`, `netlify/functions/` (`pinset-open`, `pinset-download`, `pinset-feed`, `pinset-social`, `pinset-social-oauth`), `netlify/database/migrations/202612190005_social/migration.sql`

## 4. 3-Plugin Standardı (Zorunlu Araçlar)
- **`context7` MCP (`context7_context7` canlı aktif):** `@tanstack/react-query` v5, `zod` v4, `recharts` v3, MUI v9 ve modern web API doğrulamalarında kullanılır. *(Not: yinelenen eski `context7` girdisi `Invalid API key` verdiği için Plugins Manager'dan temizlenmelidir.)*
- **`gemini-api`:** Video fabrikası ses (`gemini-3.8-flash-tts`), görsel (`gemini-nano-banana-3`), müzik (`lyria-4`), video (`gemini-omni-1.2-flash`) ve SDK (`@google/genai >= 3.8.0` / `google-genai >= 3.8.0`) standartları için.
- **`modern-web-guidance`:** Web/Komuta Merkezi v2 erişilebilirlik, modal, tablo ve görsel optimizasyon denetimleri için (`npx.cmd -y modern-web-guidance@latest search ...`).
- Ayrıntılı doğrulama tablosu: [docs/PLUGIN_DOGRULAMA_RAPORU.md](docs/PLUGIN_DOGRULAMA_RAPORU.md). Video fabrikası için bağımsız rehber: [../pinset-video-factory/GEMINI.md](../pinset-video-factory/GEMINI.md).

## 5. İzole Test ve Doğrulama Komutları (PowerShell 5.1)

Godot çalıştırılabilir dosyası: `$HOME\Desktop\Godot_v4.8-stable_win64.exe`

```powershell
# İzole APPDATA ile Godot test koşusu şablonu (TestRunner / guide_paths / flow_paths / campaign_paths)
$godot = "$HOME\Desktop\Godot_v4.8-stable_win64.exe"
$old = $env:APPDATA
$tmp = Join-Path $env:TEMP ("pinset-test-" + [guid]::NewGuid())
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
  $env:APPDATA = $tmp
  & $godot --headless --path . --quit-after 300 res://scenes/TestRunner.tscn          # Beklenen: PASSED>0 FAILED=0
  & $godot --headless --path . -s tests/guide_paths.gd -- --isolated-test            # Beklenen: CHECK_END ... failures 0
  & $godot --headless --path . -s tests/flow_paths.gd -- --isolated-test             # Beklenen: CHECK_END 0
  & $godot --headless --path . -s tests/campaign_paths.gd -- --isolated-test         # Beklenen: CAMPAIGN_OK
} finally {
  $env:APPDATA = $old
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tmp
}

# UX Düzen & Dokunmatik Hedef Denetimi (360x740, 390x844, 1280x720)
.\tests\Run-UXAudit.ps1 -Sizes 360x740,390x844,1280x720 -Phases layout

# Web, Admin, Backend & JSON Doğrulaması
node --check web/loader.js; node --check web/sw.js; node --check site/field.js
node --check web/admin/panel.js; node --check web/admin/editor.js; node --check web/admin/downloads.js
node tests/panel.mjs
node tests/social.mjs
node tests/ads.mjs
node tests/hub.mjs
node tests/comments.mjs
node tests/web_handoff.cjs
node scripts/upload_social_r2.mjs --dry-run
node -e "for(const f of ['data/besiktas_characters_and_quests.json','data/besiktas_story.json','data/social_content_seed.json','data/netshort_hooks_seed.json','data/video_catalog.json']) JSON.parse(require('fs').readFileSync(f,'utf8')); console.log('JSON_OK')"
```

## 6. Sürüm & Yayın Öncesi Kısa Kontrol
1. `web/pinset_shell.html` görünür `"Godot"` metni içermiyor (`$GODOT_*` yer tutucuları hariç).
2. Hiçbir oyun UI, JSON veya web dosyasında işletim sistemi emojisi veya ham mühendislik terimi (`WASM`, `%RH`, `CO2 ppm`, `VPD`, `%BE`, `15 PSI`) yok.
3. `TestRunner`, `guide_paths`, `flow_paths`, `campaign_paths`, `Run-UXAudit`, `panel.mjs`, `social.mjs`, `web_handoff.cjs` yeşil.
4. `https://cdn.pinsetmantar.com` R2 hibrit mimarisi canlıda aktif (`ASSET_BASE_URL=https://cdn.pinsetmantar.com`, `EXCLUDE_HEAVY_FROM_PUBLISH=1`; `*.r2.dev` TR ISP engeli nedeniyle kullanılmaz). Canlı URL'ler: `https://pinsetmantar.com/`, `/game/`, `/gunluk/`, `/admin/#social`. Son doğrulanan Netlify üretim yayını: **`6b27ee3aa5d4d37a95e3a0f0`** (**Wave 12**: Temmuz 2026 Anti-Ban `MAX 1/gün` Sezon 1 takvimi `21–27 Ara`, `<= 18 saat` YT ön zamanlama, Admin **Günlük Gerçek İnsan Videosu Koçu + 8 çekim önerisi + Ban Kalkanı anahtarları**, `78` dosya, **`15/15` fonksiyon**, `6/6` test PASS; öncekiler: `6b27e9ba6c8c0d73a09977b8` [Wave 11: WebP `-910 KB`, LCP/ARIA/JSON-LD, Sezon 1 vitrini], `6b27e6b3171f851b1dac5ea6` [Wave 10], `6b27e4f68c97fd2d1ba9795f` [Wave 9], `6b27e1974a1a76619492fc3d` [Wave 7], `6b27dd341c9260f49c8e8ec7` [Wave 6], `6b27d6534249cf6df18ae8f2` [Wave 4]). **Temmuz 2026 AI Ban Kalkanı (`w0hwkDhw1lo`, Dalga 12):** İnsan yüzüsüz dikey içeriklerde platform başına **`MAX 1/gün`** (`21–27 Ara` Sezon 1 takvimi: `21–22 Ara 10:00` yalnızca `S01E00`/`S01E01` YT retry + `48 saat` IG soğuma, `23–27 Ara 19:30` `S01E02–S01E06` `1/gün` IG+YT, `<= 18 saat` YT ön zamanlama), **4 Ban Kalkanı**, **YouTube AI etiketi AÇIK**, **`yapım kanıt klasörü`** ve **8 maddelik QA**. **Meta Ads (`act_1505473848188480`):** **`PAUSED` (`ACTIVE=0`, `20 Ara 17:27 TRT`, `$3.75` harcama / `$0.34` bakiye)**; **GCP:** `pinset-mushroom-empire` (`My Billing Account 1`). **Kilitli Gelir Modeli:** Oyun `%100` ücretsiz reklam ağı (sıfır paywall/kupon); Faz 1 gelir IG & YT mini dizileri (`5–8 sn` doğal sponsorluk + `8–15 dk` yatay derleme/kamera arkası, `4.000` saat YPP); Faz 2 tesis açılınca Spunkram 4 katmanlı Meta hunisi + ROAS kalkanı ([docs/SONRAKI_ADIMLAR_YOL_HARITASI.md](docs/SONRAKI_ADIMLAR_YOL_HARITASI.md), [docs/DURUM.md](docs/DURUM.md)). Wave 4B baz canlı toplam **`5.275` izlenme** (`IG 6 Reels = 3.349`, `YT 5 public + 2 planlı = 1.926`; [docs/KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md](docs/KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md)).
