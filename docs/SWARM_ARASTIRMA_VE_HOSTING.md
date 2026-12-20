# PİNSET — Referans Repo Benchmark, UX/PWA İncelemesi ve Godot 4 Web Hosting Raporu

**Tarih:** 2026-12-19  
**Hazırlayan:** `researcher`  
**Kapsam:** Açık kaynak Godot 4 ve PWA referans repolarının doğrudan kod incelemesi, Pinset kod/dosya karşılaştırması, gerçek `builds/web/` boyut ve sıkıştırma ölçümleri, viral trafik (10k / 50k / 200k) maliyet analizi ve Pinset’e özel hibrit barındırma yol haritası.  
**Güvenlik Notu:** Tüm harici repolar yalnızca scratch alanına (`...\scratch\ref-repos\`) `git clone --depth 1` ile indirildi; hiçbir üçüncü parti betik çalıştırılmadı ve hiçbir Pinset kod/veri/web dosyası değiştirilmedi.

---

## 1. İncelenen Referans Repolar ve Yöntem

| Repo / Kaynak | Durum | Motor / Teknoloji | İncelenen Kilit Dosyalar | Öne Çıkan Karşılaştırma Odağı |
| --- | --- | --- | --- | --- |
| [`dongyu-games/godot-farming`](https://github.com/dongyu-games/godot-farming) | Klonlandı (215 dosya) | Godot 4.7, GDScript | `README.md`, `prefabs/tool_selection/tool_selection.gd`, `main_scene.tscn` | Resource tabanlı ürün verisi, sol/sağ kolonlu minimalist araç seçici, hover/seçili çerçeve geri bildirimi |
| [`Daniel-Geo/sunset-valley`](https://github.com/Daniel-Geo/sunset-valley) | Klonlandı (495 dosya) | Godot 4.6, Dialogue Manager | `README.md`, `dialogue/game_dialogue_balloon.gd` | Karakter diyalog balonu, emote + yazım sırasında `bleep` ses efekti (pitch randomize), erken rehber NPC’si |
| [`fruutek/cylinderclicker`](https://github.com/fruutek/cylinderclicker) | Klonlandı (248 dosya) | Godot 4.7, Android + Windows | `scripts/main.gd`, `scripts/ui/tutorial.gd`, `modal_dialog.gd`, `hud.gd`, `shop_panel.gd`, `dialogs.gd`, `ui_theme.gd` | Tek satır kendi kendine ilerleyen tutorial, dokunmatik/masaüstü tek kod tabanı, safe-area ve klavye/geri tuşu yönetimi, modal & `44px` liste standartları |
| [`rapidvectors/tutorial-components-and-scripts`](https://github.com/rapidvectors/tutorial-components-and-scripts) | Klonlandı (`croptails-scripts`) | Godot 4 GDScript | `tutorials/croptails/scripts/` (dialogue & guide bileşenleri) | Modüler diyalog/rehber bileşen ayrımı |
| [`jpDxsolo/cozyfarm`](https://github.com/jpDxsolo/cozyfarm) | Klonlandı (58 dosya) | Godot 4 | `README.md`, sahne ağacı | Başlangıç seviyesi sade çiftlik şablonu (UI/tutorial katmanı minimal) |
| [`elliotfontaine/untitled-farming-sim`](https://github.com/elliotfontaine/untitled-farming-sim) | Klonlandı (boş çalışma ağacı: 0 dosya) | Godot 4 | — | Yedek olarak `rapidvectors/tutorial-components-and-scripts` eklendi |
| [`khmyznikov/pwa-install`](https://github.com/khmyznikov/pwa-install) | Klonlandı (178 dosya) | Web Component (~39 kB Brotli), TS | `README.md`, `src/logic.ts`, `src/utils.ts`, `src/localization/locales/tr.ts` | Web Install API (`navigator.install()`) + `beforeinstallprompt` fallback, `inapp-spy` ile uygulama içi tarayıcı tespiti, iOS/iPadOS/macOS 26/27 görsel kurulum rehberi, Türkçe yerelleştirme |
| [`philfung/add-to-homescreen`](https://github.com/philfung/add-to-homescreen) | Klonlandı (210 dosya) | Sıfır bağımlılık ES6 + SVG | `README.md`, `src/index.ts`, `src/locales/tr.json` | Zıplayan yön oku (`showArrow`), iOS Safari/Chrome/iOS 26-27 + Android Chrome/Edge/Firefox + IG/FB/X/LinkedIn uygulama içi tarayıcı SVG rehberleri |
| [Stardew Valley](https://www.stardewvalley.net/) / [Haunted Chocolatier](https://www.hauntedchocolatier.net/) | Çevrimiçi incelendi | Indie marka sitesi | Landing, Devlog, Wiki/Characters, Topluluk kanalları | Sıcak marka dünyası, şeffaf geliştirici günlüğü, karakter vitrini ve topluluk merkezi hiyerarşisi |

### İncelenen Pinset Dosyaları
- Oyun içi UI/UX & Rehber: `scripts/ui/MainHUD.gd`, `scripts/ui/OnboardingGuide.gd`, `scripts/ui/TutorialDirector.gd`, `scripts/ProgressionService.gd`
- Web & PWA Kabuğu: `web/pinset_shell.html`, `web/loader.js`, `web/sw.js`, `web/manifest.webmanifest`
- Site, Admin & Yayın: `site/index.html`, `site/field.js`, `web/admin/index.html`, `netlify.toml`, `scripts/pack_web.cjs`, `package.json`, `netlify/functions/*`

---

## 2. Tutorial & Akış Benchmarkı (Tekrarlayan Yönlendirmeyi Kırma)

### Pinset’te Tespit Edilen Somut Sorunlar
1. **Aynı düğmeye art arda 4–5 adım işaretçi:** `OnboardingGuide.gd` L5-10 (`STEP_TEXTS`) ve L432-447 (`_resolve_step_target_rect`) içinde `step 0, 1, 2, 3, 4` adımlarının **tamamı** `_get_rack_screen_rect()` ile `RacksFloatBtn` düğmesini işaret ediyor. Adım 4 metni `"Raf #%d hazır"` veya `"Raf #%d sorunlu"` derken ok ve vurgu raftaki nesne yerine yine alt köşedeki `RacksFloatBtn` düğmesini gösteriyor.
2. **İki katmanlı ve birbirini tekrar eden rehber mimarisi:**
   - `OnboardingGuide.gd`: global 8 adımlı `card` + `goal_pill` + `GuideFocus` katmanı.
   - `TutorialDirector.gd`: pencere içi `HINTS` + `ACTIONS` + `rack_action` vurgusu + `help_0..7` seslendirmeleri + `navigation` hatırlatıcısı (`fmod(hint_time, 10.0) > 4.5` ile 30 sn boyunca yanıp sönen ok).
   - `ProgressionService.gd` L10-12: `needs_practice(id)` aynı navigasyon ipucunu **3 kez** (`int(practice.get(id, 0)) < 3`) tekrarlıyor. Bu eşik oyuncuda "aynı düğmeye tekrar tekrar gönderiliyorum" hissi yaratıyor.
3. **Oyunu duraklatan ders kartı ve tek tip çıkış:** `TutorialDirector.gd` L237 `label.text = ("Duraklatıldı  •  " if GameState.lesson_paused else "") + HINTS[id]` ile pencere açıldığında simülasyonu durduruyor; ancak kapatma/devam düğmesi sadece `"Geç"` (64px) veya `"Anladım"` (92px). Ayrıca `OnboardingGuide.gd` L143 `goal_hide_btn.hide()` nedeniyle oyuncu üstteki hedef şeridini geçici olarak küçültemiyor.
4. **Sözlükte geçen `İklim` / `Kasa` terim yoğunluğu:** `STEP_TEXTS[3]` ve L111 doğrudan "Isı, nem ve havaya birlikte bakalım" diyor (Yasa 2’ye yakın ama iyi sınırda); `RacksFloatBtn` etiketinin dinamik uzaması (`"Raflar  •  Hasat (2)"`) erken safhada okunabilirliği zorlaştırabiliyor.

### Referans Repolardan Çıkarılan En İyi Uygulamalar
- **`cylinderclicker/scripts/ui/tutorial.gd` (6 adımlı kendi kendine ilerleyen bant):**
  - Oyunu **asla durdurmaz** (`mouse_filter = MOUSE_FILTER_IGNORE`), alt kısımda ince tek satırlık krem parşömen şerit gösterir.
  - Adımlar düğmeye tıklamaya zorlamak yerine **gerçek oyun olaylarıyla otomatik ilerler** (`cylinders_made >= 1`, `can_afford("hand_tools")`, `automated_count() > 0`, `all_automated()`).
  - Masaüstü (`HINTS`) ve dokunmatik (`TOUCH_HINTS`) metinlerini ayırır (`CLICK` / `SPACE` yerine `TAP`).
  - Tek bir rehber sahibi vardır; ikinci bir pencere içi navigasyon sayacı çalıştırmaz.
- **`sunset-valley/dialogue/game_dialogue_balloon.gd`:**
  - Rehber NPC konuşmalarında her harfte rastgele pitch’li hafif `bleep` (`0.9–1.1`) + emote animasyonu kullanır; oyuncuyu duraksatıp metin duvarı okumaya zorlamak yerine ritmik karakter hissi verir.
- **`godot-farming/prefabs/tool_selection/tool_selection.gd`:**
  - Seçili ve hover çerçevesi (`select_frame` / `hover_frame`) net görsel kontrastla doğrudan aracın üzerinde görünür; ayrı bir ok/metin tekrarına ihtiyaç bırakmaz.

### Pinset İçin Öneriler (`@game-ux`)
- **`needs_practice` tekrarını `3`’ten `1`’e indir** (`ProgressionService.gd` L11) ve bir aksiyon ilk kez başarıyla tamamlandığında ilgili navigasyon okunu kalıcı kapat.
- **Step 0–4’te aynı `RacksFloatBtn` metin kalıbını kır:** Her adımda tek net fiil + bağlam (ör. `"İlk poşeti aç"` → `"İkinci rafı kur"` → `"Hasat hazır"`) ve `OnboardingGuide` kartı ile `TutorialDirector` pencere içi şeridinin aynı anda görünmesini kesinlikle engelle (mevcut `modal_open` kontrolünü koru, `help_*` ses tekrarını bastır).
- **`goal_pill` için gerçek küçültme/gizleme (collapse) desteği** aç (`goal_hide_btn.hide()` yerine küçük ikon+etiket ile daraltma) — özellikle `540x960` dikey mobilde sahneyi (%85 kuralı) açık tutar.

---

## 3. UI/UX Yerleşimi, Kapatma/Geri Düğmeleri ve İkonografi

### Pinset vs Referans Karşılaştırması

| Boyut | Pinset (Mevcut) | `cylinderclicker` | `godot-farming` / `sunset-valley` | Önerilen Standart |
| --- | --- | --- | --- | --- |
| **Mobil dikey / Masaüstü yatay yerleşim** | `MainHUD.gd`: `TopResourceBar` + alt 4’lü `BottomDock` + köşe `ThumbZoneBar` (`Rooms`, `Racks`, `Depot`, `Map`). Responsive ölçekleme iyi. | Yatay odaklı `640x360` temel düzen; mobilde sağdaki `ShopPanel` genişler (`clampf(..., 196, 340)`), `safe_area` dinamik 1 sn’de bir yeniden kontrol edilir. | Masaüstü sabit kenar kolonları (`tool_selection` sol, `stock_label` sağ). | Dikeyde (`< 720px`) tek ana alt eylem kümesi, çekmece alt kenara oturur; yatayda ortalanmış modal. `ThumbZoneBar` buton genişliği sabit üst sınırla metin taşmasını engellemeli. |
| **Kapatma / Geri düğmesi tutarlılığı** | `_rooms_modal` `CloseBtn` sadece `TEX_CLOSE` ikonu (48x48, metin yok, `MainHUD.gd` L423). Debug paneli `"X"` (40x36, L1129). `_back()` çok katmanlı çalışıyor ama "Geri" ile "Kapat" ayrımı görsel olarak yok. | `ModalDialog`: Ortada başlık + yatay ayraç + alt kısımda **net metinli düğme** (`Done`, `Close`, `Cancel`). Klavye `Esc` ve Android geri tuşu (`back_pressed`) tek LIFO yığından kapatır. | Basit sahne içi çıkış. | Tüm modallarda sağ üstte **min `48x48` (veya `96x48`) yüksek kontrastlı ikon + kısa etiket** (`[×] Kapat`; alt sayfadaysa `[←] Geri`). Arka plan dokunarak kapatma (`backdrop_dim`, kriz hariç) korunmalı. |
| **Liste satır yüksekliği & yanlış dokunma koruması** | `TouchScrollHelper.attach(sc)` zorunluluğu mevcut (iyi). | `ShopPanel`: Dokunmatikte `row_h = 44px`, kaydırma toleransı `DRAG_SLOP = 8.0`, detay tooltip için `0.45s` basılı tutma. | Fare tıklaması odaklı. | Çekmece listelerinde yanlış satın alma/seçim önlemek için `DRAG_SLOP` + `48px` minimum dokunma yüksekliğini standartlaştır. |
| **Metin + ikon hiyerarşisi** | `RacksFloatBtn` dinamik `"Raflar  •  Hasat (2)"` ve `MapFloatBtn` `"Sude’yi izle"` / `"Atölyeye Dön"`. | Üst barda ikon + sayı (`coin.png`, `cyl_icon.png`), sağ üstte `FACTORIES` (inşa edilebilince altın yanıp söner) + `gear.png`. | Saf piksel ikonlar + belirgin seçim çerçevesi. | `RacksFloatBtn` üzerinde uzun `•` eki yerine küçük piksel bildirim rozeti (sayı balonu) kullan; metin sabit `"Raflar"` kalsın. |
| **Klavye/Gamepad + Mobil Klavye** | `_unhandled_input` (`ui_close_modal`, `ui_tab_1..4`, `tab_prev/next`, `KEY_D`, `toggle_pause`) güçlü. | `align_top()` ile ekran klavyesi açılınca modal üstte hizalanır (Android yatay). | `WASD`, `E`, `1-5`, `Esc`. | Metin girişi olan modallarda (`aktar` veya isimlendirme) ekran klavyesi çakışmasını önlemek için üst hizalama kuralını koru. |

---

## 4. PWA "Ana Ekrana Ekle" ve Uygulama İçi Tarayıcı İlk Ekranı

### Pinset Mevcut Durumu (`web/pinset_shell.html`, `web/loader.js`, `web/manifest.webmanifest`, `web/sw.js`)
**Güçlü yanlar:**
- Instagram, TikTok (`musical_ly|trill|BytedanceWebview|aweme`) ve FB/Messenger UA + referrer + `utm_source` tespiti hazır (`loader.js` L14-26).
- Android’de `intent://...#Intent;scheme=https;package=com.android.chrome` ile doğrudan Chrome’a geçme düğmesi var (`loader.js` L51-55).
- `beforeinstallprompt` yakalama, `pinset-assets-v1` CacheStorage, SHA-256 doğrulama ve atomik `pinset-offline` sürüm geçişi sağlam kurulmuş (`loader.js` L103-163).
- `apple-touch-icon.png` gerçekten `512x512` piksel (doğrulandı).

**Kritik eksikler (referans repolarla karşılaştırmalı):**
1. **Instagram/TikTok duvarı ilk oynanışı bloke ediyor (`loader.js` L44-70):** `embedded` algılandığında `await new Promise(resolve => { get('stay').onclick = resolve; })` çalışıyor; oyuncu `"Burada devam et"`e basmadan indirme kartını ve oyun boyutunu göremiyor.
2. **UTM kaybı hatası (`loader.js` L50):** `const link = location.origin + '/game/';` satırı `location.search` parametrelerini **siliyor**. Kullanıcı TikTok/Instagram’dan gelip `"Bağlantıyı kopyala"` veya `"Chrome’da aç"`a bastığında `utm_source` ve `utm_campaign` bilgisi kayboluyor!
3. **Görselsiz düz metin kurulum yönergesi (`pinset_shell.html` L207):** `"Paylaş → Ana Ekrana Ekle. Ardından PİNSET simgesinden indir."` — `pwa-install` ve `add-to-homescreen` repolarının aksine **Paylaş ikonu, `+ Ana Ekrana Ekle` ikonu, Chrome `⋮` menü ikonu ve yön oku (SVG)** yok. Ayrıca **iOS 26/27 Safari**’de adres çubuğu/menü yerleşimi değiştiği için hem `pwa-install` (`isApple26Plus()`, `isApple27Plus()`) hem `add-to-homescreen` (`ios-safari-ios26-share-button.svg`, `ios-safari-ios26-more-white-button.svg`) ayrı görsel rehber gösteriyor.
4. **Eksik uygulama içi tarayıcı desenleri:** `loader.js` L14-16 listesinde **X/Twitter, Telegram, LinkedIn, WhatsApp, Snapchat** yok. `pwa-install`, bunu elle regex yerine `inapp-spy` kütüphanesiyle çözüyor.
5. **Kapatma/erteleme hafızası (`cooldown`) yok:** Kullanıcı rehberi bir kez geçse de `localStorage` tabanlı 14–30 günlük sessiz dönem uygulanmıyor; her açılışta aynı yönerge çıkıyor.
6. **`manifest.webmanifest` eksik PWA alanları:** `screenshots` (Android Chrome’da zengin kurulum penceresi / Rich Install UI için gerekli), `categories: ["games", "simulation"]`, ve `icons` içinde `"purpose": "any"` ile `"purpose": "maskable"` ayrımı tanımlı değil.
7. **İlk indirme boyutu gösterimi ve şok etkisi:** `loader.js` ham (açılmamış) boyutu gösteriyor (`~102,5 MB` — ağda sıkışmış gerçek transfer ~61–78 MB olsa bile ekrandaki sayı kullanıcıyı korkutuyor). Ayrıca `pinset-open` ve `pinset-download` olaylarına `utm_campaign` bilgisi eklenmeden hangi Reels videosunun indirmeye dönüştüğü görülemez (yalnızca `source` tutuluyor — gizlilik dostu agregasyonla izinli kısa slug kampanya sayacı eklenebilir).

### Pinset İçin Önerilen "Ana Ekrana Ekle" Akışı (`@web-pwa`)
- **Görsel piksel-sanat uyumlu SVG adım kartları** (`add-to-homescreen` ve `pwa-install` deseninden ilham alarak, Pinset ahşap/parşömen estetiğinde):
  - **iOS Safari (<26 ve 26+):** 1) Alt/menü çubuğundaki `[Paylaş ↑]` (veya `[⋯] → Paylaş`) simgesi → 2) `[+]` `Ana Ekrana Ekle` → 3) `Ekle` (3 ikonlu mini şerit + hafif zıplayan ok).
  - **Android Chrome (`beforeinstallprompt` varsa):** Tek büyük `Ana Ekrana Ekle` düğmesi (sistem istemini tetikler). Yoksa: `[⋮]` → `Uygulamayı yükle / Ana ekrana ekle` görsel adımı.
  - **Instagram / TikTok / X / Telegram / FB / LinkedIn uygulama içi tarayıcı:** Oyunu **bloklamayan** ince üst/orta yönlendirme şeridi + `Tarayıcıda aç` + `Bağlantıyı kopyala` (`location.origin + '/game/' + location.search` ile **UTM korunarak**!) + belirgin `Şimdi burada oyna` ikincil butonu.
  - **14 gün erteleme:** Kullanıcı `"Sonra"` / `"Burada devam et"` derse `localStorage`’a tarih yaz, açılış duvarını bir daha dayatma (ancak küçük `"Ana ekrana ekle"` rozeti erişilebilir kalsın).
  - **Web Install API (`navigator.install()`):** `pwa-install/src/logic.ts` gibi `id: "/game/"` zaten manifestte tanımlı olduğu için ileriye dönük progressive enhancement olarak desteklenebilir.

---

## 5. Bağımsız Oyun + Gerçek Marka Web Sitesi & Sosyal Merkez

### Mevcut `site/index.html` & `site/field.js` İncelemesi
**Güçlü yanlar:**
- Editoryal, hızlı ve hafif (`Newsreader` + `Manrope` woff2 yerel fontlar, SVG logolar, `mantar.webp` / `oyun.webp`, canvas miselyum büyüme animasyonu ve `prefers-reduced-motion` desteği).
- `field.js`, admin panelinden yayınlanan `gunluk`, `uretim`, `urunler`, `tesisimiz` bölümlerine göre menüyü dinamik açıyor (boş sekme gizli — temiz).

**Eksikler (Stardew Valley / ConcernedApe ve modern cozy indie marka siteleriyle karşılaştırma):**
1. **Sosyal medya bağlantıları yok:** `header` veya `footer` içinde Instagram, TikTok, YouTube, Discord veya e-posta/iletişim bağlantısı **hiç yok**.
2. **Ekip ve oyun karakterleri vitrini yok:** Dört kurucunun gerçek yolculuğu ile oyundaki mevcut karakterlerin (Can, Doğa, Doğaç, Sude, Raisa Hoca) kısa kartları / portreleri gösterilmiyor.
3. **Sosyal içerik / Reels vitrini yok:** Kısa video ve "Oyun vs Gerçek" kareleri ana sayfaya gömülmüyor veya öne çıkanlar listesi olarak sergilenmiyor.
4. **Harekete geçirici ikincil kanallar eksik:** `itch.io` / Steam istek listesi / bülten aboneliği / basın kiti (`press kit`) bağlantısı yok.
5. **SEO / Paylaşım:** İçerik listesi tamamen istemci tarafı `fetch('/.netlify/functions/pinset-feed')` ile yükleniyor; `noscript` durumunda arama motorları günlük yazı başlıklarını göremez (yapılandırılmış veri + en son 3 yazının build/edge aşamasında HTML’e enjekte edilmesi faydalı olur).

### Önerilen Site Hiyerarşisi (`@site-admin` + `@content`)
1. **Hero:** Gerçek çiftlik + Pinset oyunu tek cümlelik köprü, birincil `Oyunu Oyna` + ikincil `Kuruluş Günlüğü` + sosyal simge şeridi.
2. **Bu Hafta / Öne Çıkan Sosyal İçerikler:** `data/social_content_seed.json`’dan admin paneli ile içe aktarılan `featured_on_site: true` (4–6 öğe) kartları.
3. **Kuruluş Günlüğü (Gerçek Tesis):** İlk hazırlıklar, hatalar, pinset anları, maliyet şeffaflığı (fotoğraflı).
4. **Ekip & Mahalle Karakterleri:** Gerçek 4 arkadaş + oyundaki karakter portreleri (tıklayınca tek cümlelik samimi alıntı).
5. **Oyunu Oyna / İndir & Topluluk Footer’ı:** `/game/`, `/intro/`, `/game/aktar/`, **itch.io**, Instagram, TikTok, YouTube, Discord/iletişim, `/gizlilik/`.

---

## 6. Godot 4 Web Hosting Derin Analizi

### 6.1. Pinset Gerçek Build ve Sıkıştırma Ölçümleri (`builds/web/`)

Doğrudan Node.js `zlib` (`gzipSync` seviye 6, `brotliCompressSync` seviye 5 ve 9) ile ölçülen gerçek boyutlar:

| Dosya | Ham Boyut | Gzip (lvl 6) | Brotli (lvl 5) | Brotli (lvl 9) | Tasarruf (Br-9) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `builds/web/index.pck` | **70.202.984 B** (70,20 MB) | 53.157.217 B (53,16 MB) | 52.943.892 B (52,94 MB) | **52.803.843 B (52,80 MB)** | -24,8% |
| `builds/web/index.wasm` | **32.012.415 B** (32,01 MB) | 9.644.701 B (9,64 MB) | 8.016.348 B (8,02 MB) | **7.702.450 B (7,70 MB)** | -75,9% |
| `builds/web/index.js` | **282.807 B** (0,28 MB) | 70.575 B (0,07 MB) | 67.305 B (0,07 MB) | **65.804 B (0,07 MB)** | -76,7% |
| **Çekirdek Toplam** | **102,50 MB (97,75 MiB)** | **62,87 MB (59,96 MiB)** | **61,03 MB (58,20 MiB)** | **60,57 MB (57,76 MiB)** | **-40,9%** |

*Not:* Kabuk görselleri (`pinset-splash.png` 157 KB, `og-image.png` 455 KB, `apple-touch-icon.png` 51 KB, `pinset-font.ttf` 129 KB, `favicon.png` 51 KB) ile tekil soğuk açılış kabaca:
- **Senaryo A (Brotli-9 tam aktif, `.bin` dahil):** **~61 MB (0,061 GB)** / açılış.
- **Senaryo B (CDN `application/octet-stream` `.bin` parçalarını sıkıştırmıyorsa — yaygın varsayılan!):** `70,20 + 7,70 + 0,07 + 0,85` ≈ **~79 MB (0,079 GB)** / açılış.
- **Senaryo C (Optimize edilmiş PCK hedefi — aşağıya bakınız):** `~25 MB (PCK Br) + 7,7 MB (WASM Br) + 0,5 MB` ≈ **~33 MB (0,033 GB)** / açılış.

### 6.2. Kritik Bulgu: `index.pck` İçerik Dağılımı (En Büyük Hızlı Kazanç!)

`builds/web/index.pck` (PCK v4, 2.648 girdi) salt-okunur incelendiğinde:
- `.ctex` (dokular): **53,92 MB (%76,8!)**
- `.mp3str` (5 BGM dosyası): **10,54 MB (%15,0)**
- `.gdc` (derlenmiş GDScript): **3,02 MB (%4,3)**
- `.fontdata`: **1,16 MB (%1,7)**
- Diğer (`.scn`, `.png`, `.json`, `.remap` vb.): **~1,56 MB (%2,2)**

**En büyük tekil şişkinlikler:**
1. **`target.png` çift VRAM sıkıştırmasıyla pakete İKİ KEZ girmiş:** `target.png-...etc2.ctex` (**7,33 MB**) + `target.png-...s3tc.ctex` (**7,33 MB**) = **tek görselden 14,66 MB!** (Web export’ta muhtemelen gereksiz/referans görsel veya çift VRAM import ayarı açık!)
2. **2K kaynak dokular:** `besiktas_harita_izometrik_2k.jpg` (3,96 MB), `tesis_izometrik_cutout.png` (3,81 MB), `tesis_izometrik_2k.jpg` (3,78 MB), `raisa_hoca_3d_turnaround_4_aci_2k.png` (2,93 MB), `raisa_hoca_stardew_portre_2k.jpg` (2,70 MB), `raisa_hoca_buyuk_model_2k.png` (1,80 MB), `sude/dogac/can/doga_3d_turnaround_4_aci_2k.png` (~4,35 MB), `workshop_scenery_backdrop.jpg` (1,31 MB) — **sadece üstteki ~15 dosya tek başına ~39 MB tutuyor!**
3. **5 BGM parçası:** `bgm_*.mp3` (1,87–2,15 MB × 5 = **10,06 MB**). Web’de `.mp3` bitrate’ini 64–96 kbps mono/stereo veya streamable lazy-load CDN’e almak **5–8 MB** daha kazandırır.

> **Sonuç:** Hosting taşımadan bile `target.png` temizliği + 2K turnaround/portre görsellerinin web için boyutlandırılması + ses optimizasyonu, `index.pck` boyutunu **70 MB → ~28–35 MB** düzeyine indirebilir. Bu hem mobil kullanıcı indirme süresini yarıya düşürür hem bant genişliği maliyetini %45–50 azaltır.

### 6.3. Viral TikTok / Instagram Trafiği Maliyet Simülasyonu (10k / 50k / 200k Tekil Soğuk Açılış)

| Platform | Fiyat Modeli ve Kritik Limit | 10.000 Açılış | 50.000 Açılış | 200.000 Açılış | Pinset Uyumu & Risk |
| --- | --- | ---: | ---: | ---: | --- |
| **Trafik (Senaryo A: 61 MB Br-9)** | — | **610 GB** | **3.050 GB (3,05 TB)** | **12.200 GB (12,2 TB)** | — |
| **Trafik (Senaryo B: 79 MB `.bin` ham)** | — | **790 GB** | **3.950 GB (3,95 TB)** | **15.800 GB (15,8 TB)** | — |
| **Netlify (Mevcut)** | Birleşik kredi sistemi: **Free 300 kredi/ay** (sert limit → **site durur!**), Personal $9 (1.000 kr), Pro $20 (3.000 kr). Bant genişliği: **20 kredi/GB** (~**$0,13/GB** ek paket). Free 300 kredi = **yalnızca 15 GB ≈ ~245 soğuk açılış!** (Her production deploy da 15 kredi düşer.) | A: **~$79** (12.200 kr)<br>B: **~$103** (15.800 kr) | A: **~$397** (61.000 kr)<br>B: **~$514** (79.000 kr) | A: **~$1.586** (244.000 kr)<br>B: **~$2.054** (316.000 kr) | **YÜKSEK RİSK:** Tek bir viral Reels Free planı dakikalar içinde kapatır; Pro planda beklenmedik $400–$2.000 fatura çıkar. |
| **Cloudflare Pages + R2** | **Pages:** ücretsiz sınırsız statik trafik, ancak **tek dosya sınırı 25 MiB** (`index.wasm` 30,53 MiB → doğrudan sığmaz, R2 veya parçalama gerekir).<br>**R2 Standard:** 10 GB depolama + 1M Class A + **10M Class B ücretsiz/ay**, **egress $0!** (Ek Class B: $0,36/M; depolama: $0,0185/GB-ay.) | ~540K R2 Class B*<br>**$0** | ~2,7M R2 Class B*<br>**$0** | ~10,8M R2 Class B*<br>**$0 – $0,29** (CDN önbelleğiyle pratikte **$0**) | **EN İYİ SEÇENEK:** Viral piklerde egress faturası $0. (`pack_web.cjs` chunk boyutu 1,4 MB → 4–5 MB yapılırsa Class B istekleri 3x daha düşer.) |
| **Vercel** | Hobby ($0, **ticari olmayan**): 100 GB Fast Data Transfer (~1.640 açılış).<br>Pro ($20/kişi/ay): **1 TB** dahil (~16.400 açılış), sonrası on-demand ek ücret. | Pro dahilinde **~$20** | Aşım riski (2+ TB ek transfer) | Çok yüksek aşım faturası | Ticari marka için Hobby uygun değil; Godot büyük binary için pahalı. |
| **Firebase Hosting** | Spark ($0): **10 GiB/ay** (~165 açılış).<br>Blaze: **~$0,15/GiB** (cached) / **~$0,20/GiB** (uncached). | A: **~$85–$92**<br>B: **~$110–$118** | A: **~$425–$460**<br>B: **~$550–$595** | A: **~$1.700–$1.840**<br>B: **~$2.200–$2.380** | Firestore/Auth için harika; büyük oyun dosyası CDN’i için pahalı. |
| **itch.io** | Varsayılan Web ZIP sınırı **200 MB** (Pinset ~61 MB zip rahatça sığar). **Ücretsiz sınırsız bant genişliği.** | **$0** | **$0** | **$0** | Özel domain, PWA A2HS, Firebase Auth popup ve admin analitiği kısıtlı; **ikincil keşif kanalı** olarak mükemmel. |

*\*R2 Class B hesabı: Mevcut `pack_web.cjs` `1,4 MB` sınırıyla `index.pck` (~70,2 MB) ≈ ~50 `.bin` chunk + 4 engine dosyası = ~54 dosya/soğuk açılış. `Cache-Control: public, max-age=31536000, immutable` ile özel domain (`cdn.pinsetmantar.com`) üzerinden Cloudflare Edge önbelleğe aldığında R2 okumaları %95+ azalır. (Not: Hesaplamalarda 1 GB = 1000 MB ondalık ve Firebase 1 GiB = 1024 MiB esas alınmıştır; Netlify kredi/GB rakamı güncel $0,13/GB ek paket oranına göredir.)*

### 6.4. Türkiye / İstanbul CDN Gecikmesi, Brotli/WASM ve COOP/COEP

- **İstanbul (IST) CDN Gecikmesi:** Cloudflare’in İstanbul’da fiziksel PoP’u (`IST`) bulunuyor. Türkiye ISS’lerinin (Türk Telekom, Turkcell, Vodafone) peering tercihine bağlı olarak bazı trafik Frankfurt’a (40–60 ms RTT) yönelebilir; `IST` isabet ettiğinde RTT 10–20 ms’ye düşer. Netlify’ın çoklu CDN (Fastly/AWS/Cloudflare Enterprise) yapısı Türkiye’de garanti yerel bare-metal PoP sunmaz; dinamik fonksiyonlar ve önbelleksiz istekler genelde Avrupa merkezlerinden (~40–60 ms) döner. Büyük statik oyun dosyalarında `immutable` önbellekleme + Cloudflare R2/Edge birleşimi en düşük TTFB’yi verir.
- **Brotli ve `application/octet-stream` Tuzağı:** `netlify.toml` içinde `/*.wasm` için `Content-Type: application/wasm` var ama **`Cache-Control: no-cache, must-revalidate`** yazılmış (`netlify.toml` L16-20); versiyonlanmış `/game/<hash>/index.*` yolu ise `immutable` (`netlify.toml` L26-29 — iyi!). Öte yandan `pack_web.cjs` `.pck` parçalarını `.bin` (`application/octet-stream`) olarak çıkarıyor. Birçok CDN bu MIME tipini **otomatik sıkıştırmaz** → 52,8 MB yerine 70,2 MB transfer (açılış başına +17,4 MB!). Ayrıca `loader.js` şu an `arrayBuffer()` + SHA-256 doğrulama yaptığından `WebAssembly.instantiateStreaming()` avantajını doğrudan kullanmıyor (önce indirip CacheStorage’a yazıyor — çevrimdışı mod için bilinçli bir takas). Pre-compressed `.wasm.br` servis edilecekse `Content-Encoding: br` + `Content-Type: application/wasm` şarttır; aksi halde tarayıcı ayrıştırma hatası verir.
- **COOP / COEP ve Threaded WASM (`SharedArrayBuffer`):**
  - Çok iş parçacıklı (threaded) Godot 4 web export’u `Cross-Origin-Opener-Policy: same-origin` ve `Cross-Origin-Embedder-Policy: require-corp` başlıklarını **zorunlu kılar**.
  - **Uyarı:** Bu başlıklar **Firebase Auth `signInWithPopup`**, Google Analytics ve çapraz kaynak (R2/CDN) varlıklarını (`Cross-Origin-Resource-Policy: cross-origin` + CORS yoksa) bozar; ayrıca iOS Safari’de tarihsel bellek/WebKit kararlılık sorunları yaratır.
  - **Karar:** Pinset **tek iş parçacıklı (`threads: false`)** modda kalmalıdır. İleride threaded WASM denenirse ayrı bir alt alan adı (`play-mt.pinsetmantar.com`) ve `CORP: cross-origin` başlıklarıyla test edilmelidir.
- **Service Worker & Chunk Caching:** Mevcut `web/sw.js` `Range` isteklerini dışlıyor, `/game/` altındaki hash’li `.bin` ve runtime dosyalarını `pinset-assets-v1` önbelleğinden sunuyor ve atomik `pinset-offline` sürümüyle güvenli güncelleme yapıyor. Chunk boyutu `1,4 MB` → **`4 MB`** çıkarılırsa (yaklaşık 50 dosya yerine 17 dosya — PCK optimize edilirse ~8 dosya!) HTTP istek sayısı, SHA-256 kontrol ek yükü ve R2 Class B okumaları 3–6 kat düşer; bağlantı kopunca kaldığı yerden devam (resume) özelliği ise korunur.

### 6.5. Pinset’e Özel Adım Adım Göç ve Hibrit Mimari Önerisi

Pinset hâlihazırda **Netlify Functions + `@netlify/database` + `@netlify/blobs` + Firebase Auth/Firestore** kullandığı için tüm backend’i bir günde yeniden yazmak yüksek risklidir. Önerilen 3 fazlı plan:

#### Faz 0 — Acil Küçültme ve Ölçüm (1–2 gün, $0 ek maliyet, en yüksek getiri)
1. **PCK diyeti:** `target.png` çift VRAM import’unu (`etc2` + `s3tc` = **14,66 MB**) kaldır/düzelt; 2K turnaround/portre dokularını web export presetinde yeniden boyutlandır/sıkıştır; 5 BGM dosyasını optimize et. Hedef: `index.pck` **70 MB → ~28–35 MB**.
2. **`pack_web.cjs` chunk boyutu:** `1400000` (1,4 MB) eşiğini **`4000000` (4 MB)** yap.
3. **UTM koruma:** `web/loader.js` L50’de `location.origin + '/game/' + location.search` kullanarak Instagram/TikTok → Safari/Chrome geçişinde UTM kaybını durdur.
4. **Netlify başlık kontrolü:** Canlıda bir `.bin` dosyasının `Content-Encoding` başlığını `curl -I -H "Accept-Encoding: br, gzip"` ile doğrula (sıkışmıyorsa pre-compressed `.br` veya R2’ye geçiş aciliyetini teyit eder).

#### Faz 1 — Hibrit Mimari: Netlify (Hafif API + DB) + Cloudflare R2 (Ağır Statik Oyun Dosyaları) (3–7 gün, $0/ay egress!)
- **Netlify’da kalacaklar (sıfır backend yeniden yazımı):**
  - `site/` ve `/`, `/gunluk/`, `/admin/`, `/game/index.html`, `/game/sw.js`, `/game/manifest.webmanifest`
  - `netlify/functions/*` (`pinset-open`, `pinset-download`, `pinset-feed`, `pinset-editor`, `pinset-admin`, `pinset-live`, `pinset-report`, `pinset-transfer`, `pinset-clean`)
  - `@netlify/database` (PostgreSQL tabloları) ve `@netlify/blobs` (`pinset-photos` editör fotoğrafları)
- **Cloudflare R2’ye (`cdn.pinsetmantar.com`) taşınacaklar:**
  - `/game/<hash>/index.wasm`, `index.js`, worklet JS dosyaları
  - `/game/<sha256>.bin` PCK parçaları
  - Ağır videolar/sesler (`Pinset-v1.5-intro.mp4`, `Pinset-v1.5-Story.mp4`, `Pinset-acilis.mp3`, `Rifki.mp3`)
- **Gerekli R2 + `loader.js` + `sw.js` ayarları:**
  1. R2 bucket’ta `pinsetmantar.com` için özel alan adı (`cdn.pinsetmantar.com`) bağla ve **CORS (`GET, HEAD`, `Access-Control-Allow-Origin: https://pinsetmantar.com`)** + **`Cross-Origin-Resource-Policy: cross-origin`** + **`Cache-Control: public, max-age=31536000, immutable`** tanımla.
  2. `scripts/pack_web.cjs` içinde `release.engine` ve `release.chunks` URL’lerini `https://cdn.pinsetmantar.com/game/...` olarak üret (veya `ASSET_BASE_URL` env değişkeniyle kontrol et); `builds/web/publish` içinde yalnızca HTML/manifest/SW/site/admin kalsın.
  3. **Kritik `sw.js` detayı:** `web/sw.js` L7 şu an `url.origin !== location.origin` diyerek çapraz kaynak isteklerini yoksayıyor! `cdn.pinsetmantar.com` eklendiğinde `sw.js` allowlist’ine `url.origin === 'https://cdn.pinsetmantar.com'` eklenmeli (ve `loader.js` `fetch(file.url, {mode: 'cors'})` ile önbelleğe yazmalı).
  4. `pack_web.cjs` yayın aşamasında R2’ye `wrangler r2 object put` (veya S3 API) ile hash’li dosyaları yükle; eski hash’ler aktif kullanıcıların kopmaması için en az 7–14 gün saklansın.
- **Sonuç:** 200.000 viral açılışta Netlify bant genişliği **12,2 TB → ~15–20 GB (%99,8 azalma!)**, toplam CDN egress maliyeti **$1.586 → $0!**

#### Faz 2 — İsteğe Bağlı Tam Cloudflare Göçü (yalnızca Netlify Functions/DB maliyeti büyürse)
- **Statik Site & Shell:** Cloudflare Pages (`pinsetmantar.com`, 25 MiB sınırı sorun olmaz çünkü ağır dosyalar R2’de).
- **API:** `netlify/functions/*` → Cloudflare Workers (günlük 100K ücretsiz; $5/ay Paid planda 10M/ay istek).
- **Blob Fotoğraflar:** `@netlify/blobs` (`pinset-photos`) → R2.
- **Veritabanı:** `@netlify/database` (PostgreSQL) → Cloudflare D1 (SQLite şema uyarlaması) veya Neon Postgres (sıfır SQL değişikliği).

#### Paralel Dağıtım Kanalı — `itch.io`
- `pinset.itch.io` üzerinde **tek iş parçacıklı** Godot 4 Web ZIP (~60 MB; optimize sonrası ~30 MB) yayınla (`SharedArrayBuffer` kapalı).
- Amaç: Ücretsiz sınırsız bant genişliği ile indie oyun keşfi, yorum/topluluk geri bildirimi ve sayfa açıklamasından `https://pinsetmantar.com/` + sosyal hesaplara yönlendirme. (itch.io iframe ortamında Firebase popup/admin analitiği kısıtlanacağı için itch.io build’inde misafir/yerel kayıt modu temiz çalışmalı.)

---

## 7. Takım Bazlı Eylem Listesi

### `@game-ux` için Öneriler
1. `ProgressionService.gd` L11: `needs_practice` tekrar limitini `3`’ten `1`’e çek; tamamlanan ilk navigasyon eyleminden sonra yanıp sönen ok tekrar dönmesin.
2. `OnboardingGuide.gd` L5-10 & L432-447: Step 0–4’te arka arkaya aynı `RacksFloatBtn` uyarısı yerine aşamaya özel kısa eylem metni (`İlk poşeti aç` / `İkinci rafı kur` / `Hasat hazır`) ve `goal_hide_btn` ile gerçek daraltma/gizleme ekle.
3. Tüm modallarda (`MainHUD.gd` `_rooms_modal` dahil) kapatma/geri düğmesini **min `48x48` yüksek kontrastlı ikon + kısa etiket** (`[×] Kapat`, alt sayfada `[←] Geri`) standardına getir; `backdrop_dim` dış tıklamayla kapatmayı koru.
4. `RacksFloatBtn` dinamik uzun etiketini (`Raflar  •  Hasat (2)`) sabit `"Raflar"` + küçük piksel bildirim sayısına sadeleştir; `cylinderclicker`’daki `DRAG_SLOP` dokunma/kaydırma ayrımını sürdür.

### `@web-pwa` için Öneriler
1. **Acil hata düzeltme:** `web/loader.js` L50’deki kopyalanan bağlantıya `location.search` ekle (`utm_source` ve `utm_campaign` Safari/Chrome’a geçişte kaybolmasın).
2. **Bloke etmeyen uygulama içi tarayıcı rehberi:** Instagram/TikTok/X/Telegram/FB/LinkedIn UA’larını kapsa (`inapp-spy` desenini uyarla); kullanıcı `"Şimdi burada oyna"`ya zorunlu tutulmadan indirme bilgisini görebilsin, 14 günlük `localStorage` erteleme ekle.
3. **Görsel A2HS rehberi:** `pwa-install` ve `add-to-homescreen` repolarındaki gibi iOS Safari (<26 ve 26+), Android Chrome ve uygulama içi tarayıcılar için **SVG ikonlu 3 adımlı görsel kart + yön oku** ekle.
4. **Manifest zenginleştirme:** `web/manifest.webmanifest` içine `categories`, `screenshots` (Rich Install UI) ve `purpose: "any"` / `"maskable"` ikon tanımlarını ekle.
5. **PCK diyeti koordinasyonu:** `target.png` (`etc2` + `s3tc` = 14,66 MB) ve 2K dokuları ana proje sahibiyle/build hattında incele; `pack_web.cjs` chunk eşiğini `4 MB`’a çıkarıp R2 hibrit (`cdn.pinsetmantar.com`) ve `sw.js` cross-origin önbellekleme planını hazırla.

### `@site-admin` için Öneriler
1. `site/index.html` header/footer’a **Instagram, TikTok, YouTube, itch.io / Discord** ve iletişim bağlantılarını ekle.
2. Ana sayfada **Kuruluş Günlüğü + Öne Çıkan Sosyal İçerikler** (`featured_on_site: true` kartları) + **Ekip & Karakterler** bölümlerini oluştur (Stardew Valley sıcak marka hiyerarşisi).
3. Admin paneline (`web/admin/`) `social_content_seed.json` tek tıkla içe aktarım + Netlify kredi/bant genişliği izleme notu ve `cdn.pinsetmantar.com` (R2) geçiş durum göstergesini planla.
4. SEO ve paylaşım için en son günlük başlıklarının build veya edge tarafında HTML’e yansıtılmasını (yalnızca istemci `fetch`’ine bağımlı kalınmamasını) değerlendir.

### `@content` için Öneriler
1. `data/social_content_seed.json` içinde **Oyun vs Gerçek**, **Gerçek Tesis** ve **Topluluk** sütunlarına ağırlık ver; özellikle `"Telefonuna uygulama gibi ekle"` Reels rehberinde **iOS Paylaş → Ana Ekrana Ekle** ve **Android Chrome ⋮ → Yükle** adımlarını görsel olarak göster.
2. Bio ve tüm UTM linklerinde (`utm_source`, `utm_campaign`) tutarlı isimlendirme kullan; `loader.js` düzeltmesiyle Safari/Chrome geçişlerinde atıf tam ölçülebilir olacak.
3. Mevcut kadronun (Can, Doğa, Doğaç, Sude, Raisa Hoca) kısa, sıcak alıntılarını hem oyun içi JSON’a hem `site/` karakter vitrinine uyumlu (Yasa 2’ye uygun, teknik terimsiz) tut. Oyuna veya siteye yeni karakter eklenmeyecek.

---

## Kaynaklar & Referans Bağlantıları
- Klonlanan repolar (scratch): `dongyu-games/godot-farming`, `Daniel-Geo/sunset-valley`, `fruutek/cylinderclicker`, `rapidvectors/tutorial-components-and-scripts`, `jpDxsolo/cozyfarm`, `khmyznikov/pwa-install`, `philfung/add-to-homescreen`
- Hosting & Fiyatlandırma (web araştırması, 2026):
  - Netlify birleşik kredi sistemi (300 Free / 1.000 Personal / 3.000 Pro; 20 kredi/GB; ~$0,13/GB ek paket) — `netlify.com`, `netli.fyi`
  - Cloudflare Pages (25 MiB tek dosya sınırı) & R2 (10 GB / 1M Class A / 10M Class B ücretsiz, $0 egress) & Workers (100K/gün ücretsiz, $5/ay Paid) — `cloudflare.com`
  - Firebase Hosting (Spark 10 GiB/ay; Blaze ~$0,15/GiB cached, ~$0,20/GiB uncached) — `google.com`
  - Vercel (Hobby 100 GB ticari olmayan; Pro $20/ay 1 TB dahil) — `vercel.com`
  - itch.io (200 MB varsayılan Web ZIP sınırı, sınırsız bant genişliği, single-threaded Godot 4 uyumu) — `itch.io`, `godotengine.org`
- Indie marka siteleri: [stardewvalley.net](https://www.stardewvalley.net/), [hauntedchocolatier.net](https://www.hauntedchocolatier.net/)

---

## 8. Canlı Geçiş Doğrulaması (2026-12-19) — ÜRETİMDE AKTİF

**Durum: CANLI ÜRETİMDE (LIVE IN PRODUCTION)**

- **DNS Cloudflare'e taşındı:** `pinsetmantar.com` yetkili nameserver'ları `sneh.ns.cloudflare.com` ve `jeff.ns.cloudflare.com` olarak güncellendi.
- **DNS Kayıtları (`DNS only` / Gri Bulut):**
  - `A @` → `75.2.60.5` (Netlify)
  - `CNAME www` → `pinset.netlify.app`
  - `CNAME send` → `send.forge.rmta.net` (Resend e-posta)
- **R2 Custom Domain (`https://cdn.pinsetmantar.com`, EEUR):** **`pinset-game-assets`** kovasına özel alan adı olarak bağlandı (İzmir `ADB` Cloudflare Edge, `Access-Control-Allow-Origin: https://pinsetmantar.com`, CORS aktif, `Cache-Control: public, max-age=31536000, immutable`). Hem oyun parçaları (`.js`, `.wasm`, `4 MB` `.bin` chunk'lar, `extraMedia` MP4/MP3) hem de `social/*` video ve marka PNG varlıkları (`scripts/upload_social_r2.mjs` ile `social/branding/*`, `social/*.mp4`) bu üretim CDN'inden sunulur. **`*.r2.dev` Türkiye ISP engeline takıldığı için canlıda yasaktır ve devre dışı bırakılmıştır.**
- **Hibrit Paketleme & Netlify Yayın:** `scripts/pack_web.cjs` ağır oyun parçalarının (`.wasm`, `.bin`) yanında `extraMedia` (MP4/MP3) dosyalarını da R2'ye yönlendirecek şekilde güncellendi (`ASSET_BASE_URL=https://cdn.pinsetmantar.com`, `EXCLUDE_HEAVY_FROM_PUBLISH=1`, `intro/index.html` URL yeniden yazımı dahil). Canlı Netlify paketi **`7,27 MB`** (`HEAVY_COUNT=0`), `tests/web_handoff.cjs` **7/7 PASS**, `https://pinsetmantar.com` (`/`, `/game/`, `/intro/`, `/admin/`, `/.netlify/functions/pinset-feed`) canlı smoke testlerinin tamamı **`HTTP 200`** geçti.
- **Açık Kaynak Sosyal Merkez Entegrasyonu (`gitroomhq/postiz-app`):** `docker/postiz/` altında self-hosted **`ghcr.io/gitroomhq/postiz-app:latest`** köprü yığını (`docker-compose.yml` + `.env.example`, PostgreSQL 17 Alpine + Redis 7.2 Alpine, `POSTIZ_PORT` varsayılan `5000`) tanımlıdır. Bu köprü, doğrudan Netlify OAuth işlevleri (`netlify/functions/`) ve `web/admin/social-studio/` altındaki React + **MUI v9** Sosyal Stüdyosu (`/admin/#social`) ile yan yana opsiyonel kanal/OAuth katmanı olarak konumlandırılmıştır. Gerçek API anahtarları veya token'lar repoya yazılmaz; yalnızca ortam değişkenleriyle verilir.
