# 3-Plugin Canlı Doğrulama Raporu

**Tarih:** 20 Aralık 2026
**Kapsam:** `context7` / `context7_context7` MCP, `gemini-api` eklentisi ve `modern-web-guidance-plugin` — `Pinset` (`site/` + `web/admin/social-studio/`) ve `pinset-video-factory` üzerinde salt-okunur canlı doğrulama.
**İlgili Canlı Yayın:** `6b27d6534249cf6df18ae8f2` (15/15 Netlify fonksiyonu, Meta `v23.0` denetimi PASS).
**Bağlı Rehber:** [pinset-video-factory/GEMINI.md](file:///C:/Users/Matik/Documents/GitHub/pinset-video-factory/GEMINI.md).

## Özet Durum Tablosu

| Eklenti / MCP | Durum | Öne Çıkan Bulgu | Aksiyon |
| --- | --- | --- | --- |
| `context7` (yinelenen MCP kaydı) | UYARI | `Invalid API key` (`ctx7sk` ön eki bekleniyor) | Plugins Manager'dan yinelenen bozuk kaydı kaldır veya anahtarı yenile |
| `context7_context7` (birincil MCP) | PASS (Canlı) | `@tanstack/react-query` v5, `zod` v4.6.7 ve `recharts` v3 (5/5) birebir uyumlu | Yeni `ToolsTab` şemalarında `.passthrough()` yerine `z.looseObject(...)` tercih et |
| `gemini-api` (`gemini-api-dev` skill) | PASS (Notlu) | Sezon 1 `gemini-3.8-flash-tts` + `lyria-4` ile üretildi; 0 `gemini-2.0`/`1.5`/`lyria-realtime-exp`/eski SDK | 2 dosyadaki kullanılmayan `gemini-2.5-flash-preview-tts` kota yedeğini ileride `gemini-3.8-flash-lite-tts` yap |
| `modern-web-guidance-plugin` CLI | PASS (Notlu) | `dialog`, `responsive-table`, `optimize-image-priority`, `coordinate-global-events` temel kontrolleri yeşil | Aşağıdaki engelleyici olmayan iyileştirmeleri (safe `autoFocus`, galeri `loading="lazy"`) değerlendir |

---

## 1. `context7` MCP Canlı Doğrulaması

Koordinatör tarafından doğrudan canlı MCP çağrılarıyla doğrulanmıştır:

| Kütüphane / Kayıt | Resmi Kaynak | Kod Referansı | Sonuç | Not |
| --- | --- | --- | --- | --- |
| `context7` (yinelenen kayıt) | Plugins Manager MCP | — | `Invalid API key` | `ctx7sk` ön ekli anahtar bekleniyor; bozuk yinelenen kayıt Plugins Manager'dan temizlenmeli. |
| `@tanstack/query` v5 | `/tanstack/query` | `web/admin/social-studio/src/App.jsx:159` | **EXACT MATCH** | `refetchInterval: (query) => ... query.state.data?.posts` imzası v5 ile birebir uyumlu. |
| `zod` v4.6.7 | `/colinhacks/zod` | `web/admin/social-studio/src/components/ToolsTab.jsx:70` | **EXACT MATCH** | `result.error.issues` kullanılıyor (eski `z.formatError` yok). Küçük not: `ToolsTab.jsx:48,56,61,66` satırlarında `.passthrough()` var; Zod v4 yeni kod için `z.looseObject({...})` önerir. |
| `recharts` v3 | `/recharts/recharts` | `OverviewReportsTab.jsx:403,435,492` & `AdsTab.jsx:684,997` (sarmalayıcı: `:402,434,491` & `:683,996`) | **5/5 EXACT MATCH** | `ResponsiveContainer` açık ebeveyn yüksekliği (`ResizeObserver`) gerektirir: `OverviewReportsTab` (`260/260/240px`) ve `AdsTab` (`260/260px`) 5/5 uyumlu. |

---

## 2. `gemini-api` Eklenti Uyumluluk Denetimi (`pinset-video-factory/scripts/`)

Referans: `C:\Users\Matik\.gemini\config\plugins\gemini-api\skills\gemini-api-dev\SKILL.md` (satır 13–81).
`pinset-video-factory/scripts/` altı özyinelemeli olarak tarandı (`.js`, `.mjs`, `.cjs`, `.py`, `.json`, `.ps1`).

### 2.1 Kullanımdaki Aktif Modeller ve API Çağrıları

| Dosya | Satır | Model / Yüzey | Durum |
| --- | --- | --- | --- |
| `scripts/lib/md-voice-cast.mjs` | `17, 177` | `gemini-3.8-flash-tts` (`v1beta/interactions`) | PASS |
| `scripts/gen-md-s01-audio.mjs` | `18-25` | `md-voice-cast.mjs` üzerinden `gemini-3.8-flash-tts` | PASS |
| `scripts/gen-ad02-v3-voices.mjs` | `49, 53` | `gemini-3.8-flash-tts` (`v1beta/interactions`) | PASS |
| `scripts/gen-ns03-voices.mjs` | `168, 182` | `gemini-3.8-flash-tts` (`v1beta/interactions`) | PASS |
| `scripts/gen-ns05-voices.mjs` | `203, 217` | `gemini-3.8-flash-tts` (`v1beta/interactions`) | PASS |
| `scripts/gen-ns06-voices.mjs` | `160, 174` | `gemini-3.8-flash-tts` (`v1beta/interactions`) | PASS |
| `scripts/generate-ad02-audio.mjs` | `44, 91, 116` | `gemini-3.8-flash-tts` + `lyria-4` (`v1beta/interactions`) | PASS |
| `scripts/generate-missing-voices.mjs` | `109, 117` | `gemini-3.8-flash-tts` (`v1beta/interactions`) | PASS |
| `assets/audio/md-s01/voice-manifest.json` | `4-5` | `"model": "gemini-3.8-flash-tts"`, `"voiceFallbackUsed": false` | PASS (Sezon 1 kilitli çıktı) |

### 2.2 Eski / Emekli Model ve SDK Taraması

| Desen | Eşleşme Sayısı | Detay / Öneri |
| --- | --- | --- |
| `gemini-2.0-*` | **0** | Temiz |
| `gemini-1.5-*` | **0** | Temiz |
| `lyria-realtime-exp` | **0** | Temiz (15 Aralık 2026'da kapatıldı; yerini `lyria-4` aldı) |
| `@google/generative-ai` / `google-generativeai` | **0** | Temiz (betikler doğrudan `v1beta/interactions` REST kullanır) |
| `gemini-2.5-*` | **2 dosyada pasif yedek** | `scripts/gen-ns05-voices.mjs:142,226` ve `scripts/lib/md-voice-cast.mjs:8,18,237` (`gemini-2.5-flash-preview-tts`, yalnızca günlük kota biterse devreye giren yedek; **Sezon 1'de kullanılmadı**). Gelecek güncellemede `gemini-3.8-flash-lite-tts` (`v1beta/interactions`) ile değiştirilmesi önerilir. |

### 2.3 Gelecek Video Factory İşleri İçin Aktif 2026 Gemini Medya Standardı

| Kullanım Alanı | Onaylı Model | Kritik API / SDK Kuralı |
| --- | --- | --- |
| Seslendirme (TTS) | `gemini-3.8-flash-tts` | Kilitli 9 ses kadrosu (`voiceFallbackUsed: false`). Kota yedeği: `gemini-3.8-flash-lite-tts`. |
| Görsel Üretim / Düzenleme | `gemini-nano-banana-3` | `1K`/`2K`/`4K`/`8K`, doğal alfa şeffaflık, `svg_layering`, `upscale`, `v1beta` seçenekleri (`>= 300_000 ms` zaman aşımı). |
| Müzik Üretimi | `lyria-4` | `v1beta`, 48 kHz stereo, `$0.10/şarkı`, yalnızca enstrümantal ses referansı (emekli `lyria-realtime-exp` yerine). |
| Video Üretimi / Geçiş | `gemini-omni-1.2-flash` | `3s–15s` klip (`3s–10s` iki kare geçiş ve tur başı uzatma, toplam `30s`'e kadar). |
| Transkripsiyon / Altyazı | `gemini-transcribe-1` | `v1beta`, kelime zaman damgaları (`word_info`), `93` dil. |
| QA Karar / Rubrik | `gemini-decision-2` | `v1beta` (`client.decisions.create` / `ai.decisions.create`), kalibre edilmiş evet/hayır, seçim ve puanlama. |
| Resmi SDK | `google-genai >= 3.8.0` / `@google/genai >= 3.8.0` | `v1beta` yüzeylerinde istemci sürümünü açıkça `api_version="v1beta"` / `apiVersion: "v1beta"` seç. |

---

## 3. `modern-web-guidance-plugin` CLI Doğrulaması

Çalıştırılan sorgular (`npx.cmd -y modern-web-guidance@latest`):
- `search "confirmation modal dialog"` -> `retrieve "dialog"`
- `search "responsive data table"` -> `retrieve "responsive-table"`
- `search "date time picker input"` -> `retrieve "coordinate-global-events"`
- `search "image optimization"` -> `retrieve "optimize-image-priority,deliver-optimized-decorative-images"`

### Karşılaştırmalı Denetim (`site/index.html` & `web/admin/social-studio/src/`)

| Rehber | Durum | Doğrulanan Somut Kanıtlar (PASS) | Engelleyici Olmayan İyileştirme Notları |
| --- | --- | --- | --- |
| `dialog` (Onay Modalları) | **PASS** | `App.jsx:862-888` (`window.confirm` yok, MUI `<Dialog>`), `AdsTab.jsx:1270,1330` ve `SeriesCatalogTab.jsx:393` erişilebilir `<DialogTitle>`/`<DialogContent>`/`<DialogActions>` kullanıyor. `ComposerDrawer.jsx:443,759` etiketli kapatma/temizleme `aria-label` butonları içeriyor. | Yıkıcı onay diyaloglarında güvenli `Vazgeç` butonuna `autoFocus` eklenmesi kullanıcı odağı güvenliğini güçlendirir. Çerçevesiz `site/` sayfalarında gelecekte modal gerekirse yerel `<dialog>` + `showModal()` tercih edilmeli. |
| `responsive-table` (Duyarlı Veri Tabloları) | **PASS** | `PostsMetricsTab.jsx:894` MUI X `<DataGrid>`, `:774` yatay kaydırma sarmalayıcısı (`overflowX: 'auto'`), `:823` tablo / sıra-takvim görünüm geçişi (`ToggleButton`) ve `:614,626,1102` satır başına `aria-label` içeriyor. | İleride `DataGrid` dışı sade `<table>` eklenirse `container-type: inline-size` + `@container` kart görünümü ve `position: sticky` başlık uygulanmalı. |
| `optimize-image-priority` & `deliver-optimized-decorative-images` | **PASS** | `site/index.html:94` hero LCP görseli (`/site/mantar.webp`) `fetchpriority="high"` + `width="900" height="900"` ve `loading="lazy"` **olmadan** tanımlı. Katlama altı tüm avatar/logo/rozet/oyun kapağı görselleri (`:166-239,294,303`) açık `width`/`height` + `loading="lazy"` içeriyor. `SeriesCatalogTab.jsx:407` önizleme videosunda `preload="metadata"` kullanıyor. | `site/index.html:360,364,368` oyun içi sahne galerisi (`sahne-*.webp`) görsellerine `loading="lazy"` eklenebilir (ilk açılış bant genişliğini hafifletir). İleride dekoratif CSS arka plan görseli eklenirse `image-set()` (AVIF/WebP + yedek bildirim) kullanılabilir. |
| `coordinate-global-events` (Tarih / Saat / Saat Dilimi) | **PASS** | `ComposerDrawer.jsx:991-1032` yerel `type="datetime-local"` ve `type="date"` alanları, `Europe/Istanbul` (TRT) yardımcı metni ve temizleme butonu sunuyor. `App.jsx:489` `toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })` kullanıyor. `constants.js:366-413` sabit UTC+3 (`TRT_OFFSET_MS`) ofsetiyle TR yaz saati sapmasını önlüyor. | Çok bölgeli / DST'ye duyarlı planlama gerekirse gelecekte manuel ofset yerine `Temporal.ZonedDateTime` (Safari için `temporal-polyfill` yedekli) kullanılabilir. |

---

## 4. Özet Aksiyon Listesi (Engelleyici Olmayan)
1. **Plugins Manager:** Yinelenen `context7` MCP kaydını kontrol edip kaldır veya geçerli `ctx7sk` anahtarıyla güncelle; canlı işlerde `context7_context7` kullan.
2. **Video Factory Temizlik:** `scripts/lib/md-voice-cast.mjs` ve `scripts/gen-ns05-voices.mjs` içindeki pasif `gemini-2.5-flash-preview-tts` kota yedeklerini gelecek ses güncellemesinde `gemini-3.8-flash-lite-tts` (`v1beta/interactions`) olarak yenile.
3. **Web UI İnce Ayar:** `site/index.html` galeri görsellerine `loading="lazy"`, `App.jsx` yıkıcı onay diyaloglarında `Vazgeç` butonuna `autoFocus` ve yeni `ToolsTab` Zod şemalarında `z.looseObject(...)` tercih et.
