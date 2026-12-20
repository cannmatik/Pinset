# GitHub Trend, Kütüphane ve 2026 Reklam/Sosyal API Araştırması

> **Doğrulama Tarihi:** 20 Aralık 2026
> **Kaynaklar:** GitHub REST API (`api.github.com`, canlı sorgu), npm Registry (`registry.npmjs.org/*/latest`, canlı sorgu), `coreyhaines31/marketingskills` ham `SKILL.md` karşılaştırması ve resmi/sektörel 2026 web kaynakları (`search_web`). Tüm yıldız sayıları, tarihler ve paket sürümleri doğrudan API çıktısından alınmıştır; hiçbir veri tahmin edilmemiştir.
> **Kapsam:** Bu belge **salt okunur teknik araştırma ve şartname** belgesidir. Depoya paket kurulmamış, kod veya skill dosyası değiştirilmemiştir.

---

## 1. Yönetici Özeti (Executive Summary)

Pinset'in güncel web/yönetim yığını **Node `>=22.12`**, **Netlify Functions** (`@netlify/blobs ^11.1.15`, `@netlify/database ^2.0.4`, `@netlify/identity ^2.0.1`, `jose ^6.1.0`) ve **Social Studio MUI v9** (**React `^19.3.1`**, **Vite `^8.4.4`**, **`@mui/material ^9.6.0`**, **`@mui/x-data-grid ^9.20.0`**) üzerindedir. Yapılan canlı taramada üç kritik bulgu öne çıkmaktadır:

1. **Acil API Takvimi (32 Gün Kaldı):** Pinset'in `netlify/functions/lib/ads.mjs` (`DEFAULT_GRAPH_BASE`), `social-publishers.mjs` ve `pinset-social-oauth.mjs` dosyaları halen **Meta Graph API `v21.0`** sürümüne sabitlidir. Meta'nın resmi sürüm takvimine göre **`v21.0` kullanım ömrü 21 Ocak 2027'de sona ermektedir**. `v22.0`+ sürümlerinde `plays`, `clips_replays_count` ve medya düzeyindeki `impressions` yerini birleşik **`views`** metriğine bırakmıştır; `v26.0` (2026 ortası) ise `?ids=` toplu kök sorguları ile `pretty`/`debug`/`date_format` parametrelerini kaldırmaktadır.
2. **En Yüksek Etkili 3 Kütüphane (`Şimdi Kullan`):**
   - **`zod` (`4.6.7`, MIT):** Hem Social Studio JSON içe aktarımlarında hem Netlify Functions (`pinset-social`, `ads`) istek/yanıt doğrulamasında sıfır bağımlılıklı, React'tan bağımsız runtime şema güvenliği sağlar.
   - **`@tanstack/react-query` (`5.108.9`, MIT):** `App.jsx` içindeki elle yazılmış `autoPolling` / `refreshSocial` / `loading` / `syncingMetrics` durumlarını sadeleştirerek önbellek, otomatik yeniden deneme ve odak dönüşü senkronizasyonu sunar (React 19 peer desteği tamdır).
   - **`recharts` (`3.11.3`, MIT):** MUI v9 Social Studio içinde gönderi görüntülenme hızı, IG/YT kanal karşılaştırması ve Meta Ads harcama/CTR trend grafiklerini düşük kodla üretir (React 19 uyumlu, tree-shake edilebilir).
3. **2025–2026 AI Pazarlama & MCP Patlaması:** **`coreyhaines31/marketingskills`** (67.346 yıldız, 2026-01 kurulumlu), **`AgriciDaniel/claude-ads`** (11.917 yıldız), **`Ryze-AI-Adgent/marketing-engineering-skills`** (10.056 yıldız) ve **`irinabuht12-oss/google-ads-meta-ads-mcp`** (9.771 yıldız) gibi projeler, çok platformlu reklam operasyonlarında **salt-okunur varsayılan (read-only default)** ve **yazma öncesi insan onayı (human-in-the-loop gate)** standardını benimsemiştir. Yerel skill paketimiz `coreyhaines31/marketingskills` referans dosyalarıyla (17/11/11/7 adet) eşleşmekte, yalnızca küçük yama sürümleri geride kalmaktadır (`ads` `2.8.1 -> 2.8.3`, `ad-creative` `2.13.6 -> 2.13.7`, `social` `2.7.0 -> 2.7.1`, `marketing-loops` `1.9.1 = 1.9.1`).

---

## 2. Doğrulanmış GitHub Repo Tablosu (20 Aralık 2026)

### A. Ana Akım (15k–20k+ Yıldızlı)

| Repo | Yıldız | Son Güncelleme (`pushed_at`) | Lisans | Kategori | Pinset'e Katkısı |
|---|---:|---|---|---|---|
| [obra/superpowers](https://github.com/obra/superpowers) | 341.108 | 2026-12-18 | MIT | AI Ajan Metodolojisi | Ajan beceri çerçevesi ve doğrulama odaklı geliştirme kalıpları |
| [n8n-io/n8n](https://github.com/n8n-io/n8n) | 214.744 | 2026-12-20 | NOASSERTION (Fair-code) | Otomasyon | Zamanlanmış sosyal raporlama, token süresi uyarısı, Postiz/Webhook akışları |
| [anthropics/skills](https://github.com/anthropics/skills) | 210.065 | 2026-12-17 | None/Custom | AI Ajan Becerileri | Resmi Agent Skills yapısı ve frontmatter/referans standartları |
| [ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills) | 81.954 | 2026-09-18 | None/Custom | Beceri Dizini | Pazarlama ve sosyal entegrasyon becerilerinin keşif kaynağı |
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | 80.493 | 2026-12-19 | NOASSERTION (Kaynak-açık/Ticari) | Programatik Video | `pinset-video-factory` HyperFrames hattına alternatif React video motoru (bizde zaten skill'leri mevcut) |
| [apache/echarts](https://github.com/apache/echarts) | 67.993 | 2026-12-15 | Apache-2.0 | Grafik / Veri Görselleştirme | Yüksek yoğunluklu analitik için güçlü; Pinset admin için ağır (58,9 MB unpacked) |
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | 67.346 | 2026-12-17 | MIT | AI Pazarlama Becerileri | Yerel `ads`, `ad-creative`, `social`, `marketing-loops` becerilerimizin birincil kaynağı |
| [nocodb/nocodb](https://github.com/nocodb/nocodb) | 65.767 | 2026-12-19 | NOASSERTION | Veri Tablosu / Airtable Alt. | Gerekirse içerik takvimi veya sponsor/mekan arayışı CRM tablosu |
| [pmndrs/zustand](https://github.com/pmndrs/zustand) | 59.137 | 2026-12-14 | MIT | State Yönetimi | Minimal global UI durumu (şu an Social Studio ölçeğinde zorunlu değil) |
| [calcom/cal.diy](https://github.com/calcom/cal.diy) *(eski: `calcom/cal.com`)* | 50.970 | 2026-11-13 | MIT | Takvim Altyapısı | Randevu/tesis keşif planlama altyapısı (sosyal yayın takvimi değil) |
| [TanStack/query](https://github.com/TanStack/query) | 50.764 | 2026-12-18 | MIT | Server-State / Cache | Social Studio API çağrıları, otomatik yenileme ve odak senkronizasyonu |
| [colinhacks/zod](https://github.com/colinhacks/zod) | 44.628 | 2026-12-19 | MIT | Şema Doğrulama | Netlify Functions ve `ToolsTab` JSON içe aktarımında çalışma zamanı doğrulaması |
| [gitroomhq/postiz-app](https://github.com/gitroomhq/postiz-app) | 44.200 | 2026-12-18 | AGPL-3.0 | Sosyal Medya Zamanlayıcı | Bizde `docker/postiz/` köprüsü var; evergreen recycling, kuyruk ve ajan CLI/MCP için ana referans |
| [PostHog/posthog](https://github.com/PostHog/posthog) | 41.659 | 2026-12-19 | NOASSERTION | Ürün Analitiği | Oyun + web hunisi, feature flag ve oturum kaydı alternatifi (GA4 yanında opsiyonel) |
| [umami-software/umami](https://github.com/umami-software/umami) | 40.907 | 2026-12-19 | MIT | Web Analitiği | Çerezsiz, hafif UTM/kampanya/dönüşüm paneli referansı (Social Studio KPI modeli) |
| [date-fns/date-fns](https://github.com/date-fns/date-fns) | 36.674 | 2026-10-26 | None/Custom *(npm: MIT)* | Tarih Araçları | `constants.js` TRT tarih/saat ve takvim hesaplarını sadeleştirir |
| [lovell/sharp](https://github.com/lovell/sharp) | 32.938 | 2026-12-18 | Apache-2.0 | Görsel İşleme (Node) | Yerel build/OG/logo WebP-PNG optimizasyonu için ideal (Netlify Function değil, CLI) |
| [alirezarezvani/claude-skills](https://github.com/alirezarezvani/claude-skills) | 31.455 | 2026-12-05 | MIT | AI Ajan Becerileri | 410+ modüler skill ve plugin örneği |
| [plausible/analytics](https://github.com/plausible/analytics) | 30.176 | 2026-12-18 | AGPL-3.0 | Web Analitiği | Sade kampanya/referrer raporlama UX referansı |
| [TanStack/table](https://github.com/TanStack/table) | 28.736 | 2026-12-18 | MIT | Headless Tablo | `@mui/x-data-grid` zaten kurulu olduğundan şu an gerek yok |
| [recharts/recharts](https://github.com/recharts/recharts) | 27.946 | 2026-12-20 | MIT | React Grafikleri | Social Studio trend, görüntülenme hızı ve reklam KPI grafikleri |
| [lucide-icons/lucide](https://github.com/lucide-icons/lucide) | 26.625 | 2026-12-17 | NOASSERTION | İkon Seti | `@mui/icons-material` zaten kurulu olduğundan çift ikon setine gerek yok |
| [svg/svgo](https://github.com/svg/svgo) | 22.879 | 2026-12-06 | MIT | SVG Optimizasyonu | `site/` ve `brand/` vektör SVG'lerini yerel scriptlerde küçültmek için |
| [apify/apify-mcp-server](https://github.com/apify/apify-mcp-server) | 21.694 | 2026-12-18 | MIT | Sosyal Veri MCP | Rakip sosyal gönderi/yorum/harita kazıma için MCP sunucusu |
| [fullcalendar/fullcalendar](https://github.com/fullcalendar/fullcalendar) | 20.846 | 2026-12-17 | MIT | Sürükle-Bırak Takvim | Kurumsal yayın takvimi alternatifi; `schedule-x` daha hafif ve modern |

### B. Hızla Yükselen Trend (2025–2026) ve Uzmanlaşmış Araçlar

| Repo | Yıldız | Oluşturma / Son Güncelleme | Lisans | Kategori | Pinset'e Katkısı |
|---|---:|---|---|---|---|
| [AgriciDaniel/claude-ads](https://github.com/AgriciDaniel/claude-ads) | 11.917 | 2026-02 / 2026-12-13 | MIT | Paid Media Skill | 12 reklam platformu (Google, Meta, YouTube, TikTok dahil) için `GEMINI.md`/`CODEX.md`/eval uyumlu paid-media denetim mimarisi |
| [Ryze-AI-Adgent/marketing-engineering-skills](https://github.com/Ryze-AI-Adgent/marketing-engineering-skills) | 10.056 | 2026-01 / 2026-12-03 | None | Pazarlama Becerileri | 49 reklam ve pazarlama mühendisliği becerisi (Google/Meta Ads odaklı) |
| [irinabuht12-oss/google-ads-meta-ads-mcp](https://github.com/irinabuht12-oss/google-ads-meta-ads-mcp) | 9.771 | 2026-04 / 2026-10-27 | MIT | Uzak Ads+GA4 MCP | Google Ads + Meta Ads + GA4 + Search Console birleşik MCP (OAuth, approval-gated writes; ticari/deneme sürümü) |
| [ZJU-REAL/Easel](https://github.com/ZJU-REAL/Easel) | 5.481 | 2026-08 / 2026-12-07 | Apache-2.0 | AI Sosyal Ajan | Trend keşfi -> içerik üretimi -> çoklu yayın uçtan uca referansı |
| [nowork-studio/notfair-plugin](https://github.com/nowork-studio/notfair-plugin) | 4.427 | 2026-03 / 2026-12-14 | MIT | SEO/GEO Skill | AI arama (GEO) ve organik keşif becerileri |
| [inovector/mixpost](https://github.com/inovector/mixpost) | 4.043 | 2022-07 / 2026-12-18 | AGPL-3.0 *(Pro ücretli)* | Sosyal Zamanlayıcı | Görsel kuyruk, platform koşullu sürümleme ve ekip onay akışı referansı (PHP/Laravel yığını) |
| [langchain-ai/social-media-agent](https://github.com/langchain-ai/social-media-agent) | 3.099 | 2024-11 / 2026-12-15 | MIT | AI Sosyal Ajan | Human-in-the-loop kaynak toplama, kürasyon ve zamanlama kalıbı |
| [brightbeanxyz/brightbean-studio](https://github.com/brightbeanxyz/brightbean-studio) | 2.741 | 2026-03 / 2026-12-17 | AGPL-3.0 | Sosyal Yönetim | Self-host çok kanallı stüdyo UX karşılaştırma örneği |
| [schedule-x/schedule-x](https://github.com/schedule-x/schedule-x) | 2.624 | 2023-07 / 2026-12-20 | MIT | Modern Takvim UI | Social Studio takvim görünümüne sürükle-bırak ve hafta/ay geçişi katabilir |
| [trypostit/trypost](https://github.com/trypostit/trypost) | 1.710 | 2026-01 / 2026-12-19 | AGPL-3.0 | Ajan Odaklı Zamanlayıcı | AI ajanları için tasarlanmış zamanlayıcı mimarisi |
| [pipeboard-co/meta-ads-mcp](https://github.com/pipeboard-co/meta-ads-mcp) | 1.417 | 2025-04 / 2026-12-01 | NOASSERTION | Meta Ads MCP | Meta Business Partner rozetli uzak Meta Ads MCP (5 platform ailesinin Meta düğümü) |
| [googleads/google-ads-mcp](https://github.com/googleads/google-ads-mcp) | 1.330 | 2025-10 / 2026-12-18 | Apache-2.0 | Resmi Google Ads MCP | Google'ın resmi Apache-2.0 MCP sunucusu |
| [blacktwist/social-media-skills](https://github.com/blacktwist/social-media-skills) | 716 | 2026-03 / 2026-11-05 | MIT | Sosyal Strateji Skill | Metin ağırlıklı platformlarda içerik stratejisi/analiz becerileri |
| [meta/facebook-nodejs-business-sdk](https://github.com/meta/facebook-nodejs-business-sdk) *(eski: `facebook/...`)* | 629 | 2017-08 / 2026-12-18 | NOASSERTION | Resmi Meta Ads SDK | Bizim doğrudan `fetch` çağrılarımıza kıyasla ağır; Netlify Function için gereksiz, referans amaçlı |
| [gitroomhq/postiz-agent](https://github.com/gitroomhq/postiz-agent) | 625 | 2026-02 / 2026-12-19 | NOASSERTION | Postiz Ajan CLI | Claude/ajanlardan Postiz zamanlama komutları çalıştırma köprüsü |
| [mathiaschu/meta-ads-analyzer](https://github.com/mathiaschu/meta-ads-analyzer) | 484 | 2026-02 / 2026-02-26 | MIT | Meta Ads Analiz MCP | Breakdown Effect ve Learning Phase teşhis skill+MCP örneği |
| [amekala/ads-mcp](https://github.com/amekala/ads-mcp) | 112 | 2025-10 / 2026-12-19 | MIT | Çoklu Ads MCP | Google/Meta/LinkedIn/TikTok 100+ araçlı uzak MCP (Adspirer) |
| [markifact/markifact-mcp](https://github.com/markifact/markifact-mcp) | 63 | 2026-05 / 2026-12-18 | MIT | Çoklu Ads MCP | Her yazma işleminde human-in-the-loop kapısı kullanan 1000+ operasyonlu MCP |
| [AdsMCP/tiktok-ads-mcp-server](https://github.com/AdsMCP/tiktok-ads-mcp-server) | 57 | 2025-09 / 2026-12-06 | MIT | Yerel TikTok Ads MCP | Yerel `stdio` (token diskte kalır), 20 adet salt-okunur denetim aracı |

> **Önemli Not (MCP Güvenlik Deseni):** Yerel ve uzak reklam MCP sunucularında 2026 standardı **salt-okunur varsayılan (`read-only default`)** + **açık kullanıcı onayı olmadan bütçe/durum değişikliği yapmama** kuralıdır. Pinset `act_1505473848188480` hesabı için de doğrudan kendi `netlify/functions/lib/ads.mjs` köprümüz ve salt-okunur denetimler birincil güvenli yol olarak korunmalıdır.

---

## 3. Social Studio MUI v9 (`/admin/#social`) vs Postiz / Mixpost / Umami Eksik Analizi

Social Studio'nun mevcut kaynak koduna göre (`App.jsx`, `PostsMetricsTab.jsx`, `AdsTab.jsx`, `ChannelsTab.jsx`, `ComposerDrawer.jsx`, `ToolsTab.jsx`, `constants.js`, `netlify/functions/lib/ads.mjs`, `social-publishers.mjs`):

| Özellik Alanı | Pinset Social Studio (Mevcut) | Postiz (44.2k) / Mixpost (4k) / Umami (40.9k) | Somut Eksik & Öncelik |
|---|---|---|---|
| **Tablo ve Filtreleme** | `@mui/x-data-grid ^9.20.0`, TRT tarih, 5 durum filtresi (`Tümü`, `Paylaşılanlar`, `Paylaşılmayanlar`, `Kısmen`, `Taslak`) | Çoklu kanal filtreleme, kayıtlı görünümler, toplu işlem | **Düşük:** Veri tablosu zaten güçlü; eksik olan toplu zamanlama/durum aksiyonları |
| **Takvim ve Kuyruk (Queue)** | `PostsMetricsTab.jsx` içinde özel yapım statik takvim görünümü + `scheduled_at` ISO alanı | **Postiz/Mixpost:** Sürükle-bırak hafta/ay takvimi, otomatik saat yuvalı (slot) kuyruk karıştırma | **Yüksek:** Sürükle-bırak takvim (`@schedule-x/react`) ve sabit "Salı/Perşembe 19:00 TRT" yayın yuvaları |
| **Evergreen / İçerik Geri Dönüşümü** | Tekil gönderi ve çift yayın koruması (`skipped_all` / `force_republish`) | **Postiz:** Başarılı içerikleri belirli aralıkla yeniden kuyruğa alma (Mixpost'ta da yok) | **Orta:** Eski popüler Shorts/Reels'ler için "yeniden paylaşım önerisi" bayrağı |
| **Zaman Serisi Grafikler ve Hız (Velocity)** | Sadece tekil sayı/toplam görünümü (`views`, `likes`, `comments`), tarihsel anlık görüntü grafiği yok | **Umami / Postiz:** 7g/30g zaman serisi eğrileri, kanal karşılaştırma grafiği, kampanya/UTM dönüşüm hunisi | **Yüksek:** `recharts` ile `views` artışı, IG vs YT eşitlik grafiği ve Meta Ads `spend/CTR/LPV` trendi |
| **Server-State / Önbellek / Şema** | `App.jsx` içinde manuel `useState`/`useRef` `autoPoll` döngüsü; `ToolsTab.jsx` `JSON.parse` sonrası gevşek kontrol | Modern React 19 yığınlarında TanStack Query + Zod şema kapısı | **Yüksek:** `@tanstack/react-query` + `zod` geçişi hata ve yarış durumlarını azaltır |
| **Meta Graph API Sürümü & Metrik Uyum** | `v21.0` sabit (`ads.mjs`, `social-publishers.mjs`, `pinset-social-oauth.mjs`). `social-publishers.mjs` IG Reels için `['views,likes,comments,shares', 'views', 'plays,reach']`, Stories için `['impressions,reach,replies,shares', 'reach']` fallback kullanıyor | Güncel API'ler `v22+`/`v24+` ve birleşik `views` standardına geçti (`plays` / medya `impressions` kalktı) | **Kritik (32 Gün):** `v21.0` **21 Ocak 2027'de** kapanıyor; `v23.0` (2027-10) veya `v24.0` (2028-02) geçişi ve Stories 24 saatlik anlık kayıt (snapshot) zorunlu |
| **Token Sağlık İzleme & Ajan API** | `AdsTab.jsx` `tokenSource` gösteriyor; otomatik süre sonu uyarısı veya CLI/MCP endpointi yok | **Postiz:** `postiz-agent` CLI + MCP + webhook otomasyonu | **Orta:** Salt-okunur `token_health` kontrolü (`debug_token` / son geçerlilik uyarısı) |
| **Site UTM -> Oyun Açılış Bağı** | `ToolsTab.jsx` UTM üretici var; oyun açılış (`pinset-open`) ve GA4 verisi stüdyo içinde görünmüyor | **Umami / PostHog:** Kampanya/referrer -> dönüşüm tek ekranda | **Orta:** `pinset-open` özet sayacının (`source`/`campaign`) Social Studio özet kartına eklenmesi |
| **Ekip Onay Akışı / Çoklu Marka** | Tek sahip (`owner`) odaklı, Firebase `Persistence.LOCAL` | **Mixpost Pro:** Çoklu workspace + onay zinciri | **Gerek Yok:** Pinset tek marka ve küçük kurucu ekiple çalıştığı için aşırı mühendislik |

---

## 4. Kütüphane Geçiş Matrisi

Hedef ortam: **Node `>=22.12`** · **React `^19.3.1`** · **Vite `^8.4.4`** · **`@mui/material ^9.6.0`** · **`@mui/x-data-grid ^9.20.0`** · **Netlify Functions**. Tüm sürüm/peer/boyut verileri 20 Aralık 2026 npm registry canlı çıktısıdır.

| Kütüphane | npm Son Sürüm | React 19 Peer / Modül Tipi | Unpacked Boyut (Tahmini Etki) | Karar | Hedef Yer & Pinset Gerekçesi |
|---|---|---|---|---|---|
| **`zod`** | `4.6.7` | UI bağımsız / `module` (ESM) | ~6 MB unpacked *(bundle'da ağaç budamayla ~15–25 KB gzip)* | **Şimdi Kullan** | **Web (`ToolsTab`) + Netlify Functions.** JSON içe aktarım, API gövdeleri ve `social-publishers` yanıtlarını çalışma zamanında doğrular; Node 22 ESM tam uyumlu. |
| **`@tanstack/react-query`** | `5.108.9` | `^18 \|\| ^19` / `module` | ~1,8 MB unpacked *(~13 KB gzip)* | **Şimdi Kullan** | **Social Studio.** `App.jsx`'teki manuel `autoPolling`, `loading`, `syncingMetrics` yarışlarını kaldırır; stale-while-revalidate ve focus refetch sağlar. |
| **`recharts`** | `3.11.3` | `^16.8..19` / `cjs/dual` | ~8,7 MB unpacked *(kullanılan grafikler ~90–140 KB gzip)* | **Şimdi Kullan** | **Social Studio (`PostsMetricsTab`, `AdsTab`).** React 19 uyumlu, hafif; IG/YT `views` karşılaştırması, günlük hız ve Ads spend/CTR grafikleri için ideal. *(Netlify Functions'a eklenmez.)* |
| **`@schedule-x/react`** | `4.1.0` | `^16.7..19` / `module` | ~16 KB wrapper *(çekirdek+tema eklentileriyle ~45–80 KB gzip)* | **Sonra Değerlendir** | **Social Studio Takvim.** Özel statik takvimi sürükle-bırak hafta/ay takvimine taşımak için FullCalendar'a göre çok daha hafif. |
| **`date-fns`** | `4.4.0` | UI bağımsız / `module` | ~10,6 MB unpacked *(tree-shake ile ~5–15 KB gzip)* | **Sonra Değerlendir** | **Social Studio.** `constants.js` TRT tarih yardımcıları büyüdüğünde eklenir; şu an `Intl.DateTimeFormat` yeterli. |
| **`sharp`** | `0.35.6` | Node `>=20.9` / `commonjs` (native libvips) | ~0,95 MB wrapper *(platform binary büyük)* | **Sonra Değerlendir (Yalnızca CLI)** | **Yerel Build / `scripts/` (ASLA Netlify Functions değil!).** Logo/OG/WebP üretimini hızlandırır; Netlify Function paketini native binary ile şişirir. |
| **`svgo`** | `4.1.0` | Node `>=16` / `module` | ~1,46 MB unpacked *(yalnızca CLI devDep)* | **Sonra Değerlendir (Yalnızca CLI)** | **`brand/` ve `site/` SVG optimizasyonu.** Runtime'a girmez, `devDependencies` olarak güvenle kullanılabilir. |
| **`zustand`** | `5.1.0` | `>=18.0.0` / `commonjs` | ~109 KB unpacked *(~1 KB gzip)* | **Gerek Yok / Zaten Var** | `@tanstack/react-query` sunucu durumunu çözdüğünde Social Studio'da geriye yalnızca basit UI state kalır; React Context/state yeterli. |
| **`@tanstack/react-table`** | `9.3.1` | `>=18` / `module` | ~120 KB unpacked | **Gerek Yok / Zaten Var** | `@mui/x-data-grid ^9.20.0` zaten kurulu ve Türkçe yerelleştirmeyle çalışıyor. |
| **`lucide-react`** | `1.94.0` | `^16.5..19` / `cjs/dual` | ~36,5 MB unpacked *(tree-shake)* | **Gerek Yok / Zaten Var** | `@mui/icons-material ^9.6.0` tüm UI ikonlarını karşılıyor; ikinci ikon kütüphanesi tutarsızlık yaratır. |
| **`apache/echarts` (`echarts`)** | `6.1.0` | UI bağımsız / `module` | ~58,9 MB unpacked *(~300+ KB gzip)* | **Gerek Yok** | Social Studio'daki 3–4 basit zaman serisi/çubuk grafik için aşırı ağır; `recharts` yeterli. |
| **`@fullcalendar/react`** | `7.2.0` | `^17..19` / `module` | ~1,9 MB unpacked *(eklentilerle büyür)* | **Gerek Yok** | Daha hafif ve modern `@schedule-x/react` tercih edilmeli. |
| **`remotion`** | `4.0.550` | `>=16.8.0` / `cjs/dual` | ~2,18 MB *(+Chromium/FFmpeg render)* | **Gerek Yok (Pinset Web'de)** | Video üretimi zaten ayrı `pinset-video-factory` HyperFrames reposunda yürüyor; web admin veya Netlify Functions içine alınmamalı. |

> **Paketleme Güvenlik Notu:** `zod` hariç hiçbir ön-yüz / medya kütüphanesi kök `Pinset/package.json` (`dependencies`) içine eklenmemelidir; React UI paketleri yalnızca `web/admin/social-studio/package.json` altına, görsel CLI araçları (`sharp`, `svgo`) yalnızca yerel geliştirici/build ortamına kurulmalıdır.

---

## 5. `@skills-upgrader` İçin Kesin Skill Güncelleme Şartnamesi

### Upstream Sürüm Karşılaştırması (`coreyhaines31/marketingskills`)

| Skill | Yerel Sürüm | Upstream Sürüm | Referans Dosya Sayısı (Yerel / Upstream) | Önerilen Sürüm Artışı (Özel 2026 Yükseltmesi) |
|---|---:|---:|---|---|
| `ads` | `2.8.1` | `2.8.3` | 17 / 17 | `2.9.0` |
| `ad-creative` | `2.13.6` | `2.13.7` | 11 / 11 | `2.14.0` |
| `social` | `2.7.0` | `2.7.1` | 11 / 11 | `2.8.0` |
| `marketing-loops` | `1.9.1` | `1.9.1` | 7 / 7 | `1.10.0` |

> **Önemli Tekrar Koruması:** `C:\Users\Matik\.agents\skills\ads\references\meta-andromeda-playbook.md` dosyası **zaten mevcuttur** (77 satır; kreatif hacim, broad targeting, one-keyword hack, zombie campaigns, Wispr Flow ve GEM ad sequencing içeriyor). Yeni oluşturulacak `meta-andromeda-api-2026.md` bunu tekrarlamamalı, **teknik API / sürüm takvimi / CAPI EMQ / MCP güvenlik / birleşik `views`** katmanını eklemelidir.

### Dosya Bazlı Somut Güncelleme Listesi

#### 1. `C:\Users\Matik\.agents\skills\ads\references\meta-andromeda-api-2026.md` *(Yeni Dosya)*
Aşağıdaki doğrulanmış 2026 bölümlerini ekle:
- **Meta Graph API Sürüm Takvimi & Kritik Göç:**
  - `v21.0`: Çıkış 2 Ekim 2024 -> **Kapanış 21 Ocak 2027 (acil göç!)**
  - `v22.0`: Çıkış 21 Ocak 2025 -> Kapanış 20 Mayıs 2027 (`views` metriğinin gelişi)
  - `v23.0`: Çıkış 29 Mayıs 2025 -> Kapanış 8 Ekim 2027
  - `v24.0`: Çıkış 8 Ekim 2025 -> Kapanış 18 Şubat 2028
  - **`v26.0`+ protokol kırılmaları:** `pretty=true`, `debug=all` yok sayılıyor; `date_format` ve kök `/?ids=ID1,ID2` toplu istekleri hata veriyor (explicit per-object veya standart batch endpoint kullanılmalı).
- **Instagram Insights Birleşik `views` Göçü:**
  - **21 Nisan 2025** itibarıyla tüm aktif sürümlerde `plays`, `total_plays`, `clips_replays_count` ve 2 Temmuz 2024 sonrası üretilen medyada `impressions` sorguları hata döndürür -> **`views`** kullanılmalı.
  - **Tarihsel kırılma (seam):** `views`, tekrar izlemeleri/auto-play'i daha geniş saydığı için eski `impressions` ile doğrudan karşılaştırılmamalı (%25+ fark oluşturabilir).
  - **Stories Insights:** 24 saatlik pencereyle sınırlıdır (`impressions`, `reach`, `replies`, `shares` / `v26+` medya `views` & `viewers`); süre dolmadan anlık görüntü (snapshot) alınmalıdır.
- **Andromeda Retrieval & Entity-ID Kümeleme Özeti (API/Operasyon Perspektifi):**
  - *Entity ID*, resmi Meta terimi değil uygulayıcı adlandırmasıdır; ancak Meta benzer kreatiflerin birlikte kümelenip teslimatı paylaştığını doğrulamaktadır. Kozmetik varyantlar (renk/metin ufak farkı) aynı kümeye düşer; **yapısal farklılık** (farklı kanca, ortam, format, persona, mesaj açısı) gerekir.
  - **Advantage+ Konsolidasyonu:** Parçalı bütçeler AI öğrenmesini aç bırakır; geniş hedefleme + tekilleştirilmiş kampanya içinde **15–25 gerçek anlamda farklı konsept** önerilir.
- **System User Token & `/me/adaccounts` Keşif Protokolü:**
  - Süresiz (never-expiring) System User Token ile `https://graph.facebook.com/v23.0+` (veya `v24.0`) kullanımı; izinler: `ads_read`, `ads_management`, `instagram_manage_insights`. Token/gizli anahtar asla HTML/Git/sohbete yazılmaz.
  - Otomatik hesap keşfi: `GET /me/adaccounts?fields=id,name,account_status,currency,timezone_name` ile `act_*` kimlik doğrulaması.
- **CAPI & Event Match Quality (EMQ >= 7.0) Kontrol Listesi:**
  - Birincil: SHA-256 hash'li `em` (lowercase + trim + Gmail nokta normalizasyonu) ve `ph` (E.164 `+90...`).
  - İkincil: Hash'li `fn`, `ln`, `ct`, `st`, `zp`, `country`, `db`, `ge`; düz metin `client_ip_address` + `client_user_agent`.
  - **Deduplication:** Tarayıcı Pixel ve sunucu CAPI olaylarında birebir aynı `event_id` ve `event_name` zorunlu.
- **2026 Doğrulanmış Ads MCP Araçları & Güvenlik:**
  - `irinabuht12-oss/google-ads-meta-ads-mcp` (9.7k), `pipeboard-co/meta-ads-mcp` (1.4k), `googleads/google-ads-mcp` (1.3k), `AgriciDaniel/claude-ads` (11.9k), `AdsMCP/tiktok-ads-mcp-server` (57, yerel `stdio` read-only), `markifact/markifact-mcp` (63, human-in-the-loop).
  - Zorunlu kural: Varsayılan **read-only audit**; bütçe/durum/yayın mutasyonu için açık kullanıcı onayı.

#### 2. `C:\Users\Matik\.agents\skills\ads\SKILL.md` & `references/meta-decision-system.md`
- `ads/SKILL.md` **Reference Routing** tablosuna `meta-andromeda-api-2026.md` satırını ekle (API sürüm göçü, `views` metriği, CAPI EMQ, System User Token, Ads MCP güvenliği).
- `ads/references/meta-decision-system.md` içine 1 kısa 2026 notu ekle: Entity-ID kümelemesinden kaçınmak için yeni konsept vs kozmetik varyant ayrımı, unified `views` kırılma uyarısı ve `v21.0` (21 Ocak 2027) öncesi API sürüm doğrulaması.
- `metadata.version`: `2.8.1` -> `2.9.0`.

#### 3. `C:\Users\Matik\.agents\skills\ad-creative\SKILL.md`
- `## Platform Specs` veya `## Iterating from Performance Data` altına **`### 2026 Andromeda Creative Diversity & Short-Form Retention`** alt bölümü ekle:
  - **Çeşitlilik Matrisi:** Konsept x Açı x Format x Ortam (kozmetik başlık/renk değişimi = tek Entity ID; yeni görsel dünya/kanca/persona = yeni erişim havuzu).
  - **NetShort / Micro-Drama 3 Saniyelik Kilit:** İlk karede logo/giriş yok, eylem ortasından veya dönüşüm sonucundan açılış, ses-kapalı izleyiciler için ilk karede net metin katmanı.
  - **2026 Reels & Shorts Tutma Kalıpları:** **25–45 sn** ideal yoğunluk, **7–10 sn**'de bir görsel/işitsel desen kırıcı (pattern interrupt), son cümleyi ilk cümleye bağlayan **dikişsiz döngü (loop)** ile >%100 APV hedefi.
  - **IG Reels + YT Shorts Eşitlik Testi:** Aynı ana konsepti iki platformda güvenli metin alanları (sağ ikon sütunu & alt başlık alanı hariç) ve platforma özgü anahtar kelimeli başlıklarla paralel test et.
- `metadata.version`: `2.13.6` -> `2.14.0`.

#### 4. `C:\Users\Matik\.agents\skills\social\SKILL.md`
- `## Short-Form Video (TikTok, Reels, Shorts)` / `## Scheduling Best Practices` altına **`### 2026 IG Graph API v22+ Publishing & Queue Workflows`** bölümü ekle:
  - **Stories API Sınırları:** `media_type=STORIES` konteynerleri `caption`, `share_to_feed` ve `cover_url` kabul **etmez** (metin/etiket görsel/videoya önceden gömülmeli). Yayın akışı: container -> `status_code=FINISHED` poll -> `media_publish`. Kurtarma için `/{ig-user-id}/stories` okunur.
  - **Reels API:** `cover_url` (genel HTTPS) veya `thumb_offset` + `share_to_feed` boolean + 2.200 karakter `caption` (max 30 hashtag, 20 mention).
  - **İçgörü (Insights) Tuzakları:** Birleşik `views` vs legacy `plays`/`impressions` kırılması; Stories için **24 saatlik** çekim penceresi; `v21.0` son günü **21 Ocak 2027**.
  - **Postiz / Mixpost Tarzı Kuyruk ve Eşitlik İş Akışı:** Sabit saat yuvaları (slot-based queue), platform bazlı ayrı caption override, evergreen yeniden paylaşım adayları ve çapraz platform (IG Reels <-> YT Shorts) parite kontrolü.
- `metadata.version`: `2.7.0` -> `2.8.0`.

#### 5. `C:\Users\Matik\.agents\skills\marketing-loops\SKILL.md`
- `## The Catalog` veya yeni `### 2026 Social & Paid Ops Monitoring Loops` altına 3 somut döngü şablonu ekle (her biri 9 zorunlu anatomi parçasını barındıran):
  1. **`views-velocity-watch` (Günlük / İlk 72 saat):** Yeni Reels/Shorts gönderilerinde birleşik `views`, beğeni, yorum ve Story 24 saatlik snapshot'ını çeker; IG vs YT parite boşluklarını ve 24–72 saatlik erken ivme sapmalarını işaretler.
  2. **`creative-fatigue-and-diversity-check` (2–3 Günde Bir):** Aktif Meta reklamlarında frekans artışı, CTR düşüşü, benzer kreatif kümelenme riski ve `views`/LPV sapmasını raporlar; yalnızca *yeni konsept taslağı* önerir (**canlı bütçe/durum mutasyonu kesinlikle insan onayına tabidir**).
  3. **`api-token-and-version-health` (Haftalık):** Graph API sürüm kapanış tarihini (`v21.0 -> 2027-01-21`), token geçerlilik süresini, eksik izinleri (`ads_read`, `ads_management`, `instagram_manage_insights`) ve OAuth bağlantı sağlığını **salt-okunur** denetler.
- `metadata.version`: `1.9.1` -> `1.10.0`.

---

## 6. Doğrulanmış Kaynaklar ve URL'ler

- **Canlı API Anlık Görüntüleri (20 Aralık 2026):**
  - GitHub REST API (`https://api.github.com/repos/*`, `https://api.github.com/search/repositories`, `https://api.github.com/repos/coreyhaines31/marketingskills/contents/*`)
  - npm Registry (`https://registry.npmjs.org/*/latest`)
  - Upstream Skills RAW (`https://raw.githubusercontent.com/coreyhaines31/marketingskills/main/skills/*/SKILL.md`)
- **Yerel Pinset Referans Dosyaları (Salt Okunur İnceleme):**
  - `package.json`, `web/admin/social-studio/package.json`, `web/admin/social-studio/src/{App.jsx,constants.js,components/PostsMetricsTab.jsx,AdsTab.jsx,ChannelsTab.jsx,ComposerDrawer.jsx,ToolsTab.jsx}`
  - `netlify/functions/lib/{ads.mjs,social-publishers.mjs}`, `netlify/functions/pinset-social-oauth.mjs`
  - `docs/DURUM.md`, `C:\Users\Matik\.agents\skills\ads\references\meta-andromeda-playbook.md`
- **Web Araştırma Kaynakları (`search_web`, 20 Aralık 2026):**
  - Meta Graph API v21–v24 sürüm/kapanış takvimi & v22/v25/v26 değişiklikleri (`developers.facebook.com`, `frameos.studio`, `buildincairo.com`, `zoomph.com`, `social9.com`, `mynameiskalam.com`, `bundle.social`, `preflight.social`, `octospark.ai`, `outstand.so`)
  - Meta Andromeda, Entity-ID kümeleme, GEM & Advantage+ konsolidasyonu (`engineering.fb.com` / `fb.com`, `adsuploader.com`, `withblip.com`, `confect.io`, `webtopia.co`, `skaleit.agency`, `pulpdigital.com.au`)
  - Meta CAPI & EMQ (`trackbee.ai`, `adsuploader.com`, `webdatasolve.com`, `nadeern.com`)
  - YouTube Shorts & Instagram Reels 2026 retention (`miraflow.ai`, `slushybros.com`, `socialync.io`, `go-viral.app`, `taja.ai`, `support.google.com`)
  - Postiz vs Mixpost 2026 karşılaştırması (`github.com/gitroomhq/postiz-app`, `github.com/inovector/mixpost`, `post2all.com`, `openquok.com`, `bestsocialmediascheduler.com`, `selfhostedworld.com`)
  - Ads MCP ekosistemi (`github.com/irinabuht12-oss/google-ads-meta-ads-mcp`, `github.com/pipeboard-co/meta-ads-mcp`, `github.com/googleads/google-ads-mcp`, `github.com/amekala/ads-mcp`, `github.com/markifact/markifact-mcp`, `github.com/AdsMCP/tiktok-ads-mcp-server`)
