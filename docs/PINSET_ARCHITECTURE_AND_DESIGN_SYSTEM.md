# PİNSET: Mushroom Empire — Mimari, Piksel Tema & Tasarım Sistemi Kılavuzu

> **"Tekerleği baştan keşfetmeyelim"** — Bu doküman, PİNSET projesinin tüm görsel kimliğini, piksel UI tema sistemini, responsive mobil/web ölçekleme sözleşmesini, Godot 4.8 autoload mimarisini, mikoloji/Beşiktaş simülasyonunu ve yayın hattını tek bir kalıcı kaynakta toplar.

---

## 1. Marka & Varlık Haritası

| Öğe | Gerçek Yol / Değer | Açıklama |
| :--- | :--- | :--- |
| **Oyun Adı & Alt Başlık** | `PINSET — Mushroom Empire` | Başlık ekranı (`scenes/TitleScreen.tscn`) ve Web `<title>` |
| **İmza / Sürüm** | `Pinset by Can Matik v1.2.0` | `TitleScreen`, `SettingsModal` ve `web/pinset_shell.html` alt bilgisi |
| **Uygulama İkonu** | `icon.png` (512×512 RGBA) | Saf mantar temalı şeffaf köşeli piksel ikon (`project.godot` -> `config/icon`) |
| **Açılış Splash Görseli** | `assets/ui/pinset_boot_splash.png` (800×600) | `#24170E` zeminli (`Color(0.141176, 0.090196, 0.054902, 1)`) piksel açılış ekranı |
| **Sosyal Medya / OG Kapak** | `assets/ui/pinset_thumbnail_og.png` (1200×630) | Web export sırasında `og-image.png` olarak kopyalanır |
| **Özel Fare İmleci** | `assets/ui/cursor_pinset_pixel.png` | `project.godot` -> `display/mouse_cursor/custom_image` |
| **Atölye Arka Planı** | `assets/nano_banana_3/workshop_scenery_backdrop.jpg` | Kenarsız Beşiktaş avlu / Boğaz manzarası (düz mavi boşluk yasak) |
| **İzometrik Kesimler** | `assets/nano_banana_3/ev_ve_balkon_cutout.png`, `tesis_izometrik_cutout.png` | Şeffaf arka planlı balkon ve tesis binaları |
| **Karakter & Portreler** | `assets/nano_banana_3/*_chibi_sprite_hd.png`, `*_portre.png`, `3d-profiller/` | Can, Doğa, Doğaç, Sude, Raisa Hoca + `assets/ui/kral_rifki_truck_pixel.png` |
| **Piksel İkonlar** | `assets/ui/icons/*.png` (41 adet) | Sistem emojisi yerine `TEXTURE_FILTER_NEAREST` piksel ikonlar |
| **Müzikler (BGM)** | `assets/audio/bgm/` (`bgm_title_theme.mp3`, `bgm_workshop_cozy.mp3`, `bgm_lab_chill.mp3`, `bgm_besiktas_map.mp3`, `bgm_rifki_rival.mp3`) | `AudioManager` çapraz geçişli (`crossfade`) müzik parçaları |

---

## 2. Piksel Tema & Tipografi Kuralları (`ui/themes/pinset_pixel_theme.tres`)

1. **Fontlar ve Piksel Keskinliği (`assets/fonts/`):**
   - Ana fontlar: `Jersey15-Regular.ttf` (normal metin) ve `Jersey20-Regular.ttf` (kalın / başlık); ek olarak `PinsetPixel-Regular.ttf` ve `PinsetPixel-Bold.ttf` Türkçe karakter (`ğ, Ğ, ü, Ü, ş, Ş, ı, İ, ö, Ö, ç, Ç, ₺`) tam desteklidir.
   - `FontFile` import ayarları: `antialiasing = 0` (`FONT_ANTIALIASING_NONE`), `subpixel_positioning = 0` (`SUBPIXEL_POSITIONING_DISABLED`), `hinting = 0` (`HINTING_NONE`), `msdf = false`.
   - **Kelime Boşluğu (`FontVariation`):** `Jersey15`/`Jersey20` boşluk karakterinin dar görünmesini önlemek için `pinset_pixel_theme.tres` içinde `FontVariation` (`base_font = ExtResource(...)`, `spacing_space = 4`, `spacing_bottom = 1`) kullanılır.
   - Tüm UI düğümlerinde `texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST` zorunludur.
2. **Hazır Tema Varyasyonları (`theme_type_variation`):**
   - **Butonlar:** varsayılan pirinç (`Button`), `GreenButton`, `WoodButton`, `ActiveTabButton`.
   - **Paneller:** varsayılan ahşap (`PanelContainer`), `ParchmentCard`, `BrassPill`.
   - **Etiketler:** `InkLabel`, `InkMutedLabel`, `InkBoldLabel`, `InkTitleLabel`, `WoodTitleLabel`, `BigStatLabel`, `SuccessLabel`, `WoodSuccessLabel`, `DangerLabel`.
   - **İlerleme Çubukları:** `RedProgressBar`, `GreenProgressBar`.
3. **Kesin Yasaklar (`AGENTS.md` Yasa 1 & Yasa 2):**
   - Modern vektör fontlar (`Inter`, `Roboto`), `StyleBoxFlat` oval kutular, `blur` shader'ları ve işletim sistemi emojileri (`🍄`, `⚡`, `📊`) **yasaktır**.
   - Ana HUD ve Katman 2 kartlarda ham mühendislik terimleri (`WASM`, `%BE`, `CO2 ppm`, `%RH`, `VPD`, `15 PSI`, `kWh`, `SAP`) **yasaktır** — `SimTranslator` üzerinden oyuncu dostu Türkçe durumlara çevrilir.
   - Oyuncu metinlerinde gereksiz `"pinset"` / `"PİNSET"` tekrarı, `"tohum"` / `"fısfıs"` / `"Meyveye Aç"` ve ticari marka adları kullanılmaz; doğal Türk mantarcılık terimleri (`misel`, `misel aşılama`, `harç/kompost`, `kuluçka`, `şoklama / Şokla!`, `pinleme`, `flaş`, `hasat`) kullanılır.

---

## 3. Responsive & Mobil UX Sözleşmesi

1. **Çözünürlük ve Ölçekleme (`PlatformService.sync_responsive_viewport_scale`):**
   - **Mobil Dikey (`y > x`):** `540×960` (48×48px+ dokunmatik hedef konforu).
   - **Orta Yatay (`x < 1440`):** `1280×720`.
   - **Geniş Web / Masaüstü (`x >= 1440`, örn. `1920×1080`):** `1600×900` (oda ve arayüz %25 daha ferah görünür).
   - Çentik/güvenli alanlar `PlatformService.apply_safe_area_margins()` üzerinden okunur.
2. **Ekran Yerleşimi (`MainHUD.tscn` / `TopResourceBar.tscn` / `BottomDock.tscn`):**
   - **Tek Satır `TopResourceBar`:** `<820px` dar mobilde bile tek satır (`vertical = false`, `44px` yükseklik) kalır (`SceneSwitchBtn` gizlenir, `ComfortPill` ikon moduna geçer, `DayPill` kısa `G3 09:00` olur).
   - **4 Butonlu `BottomDock`:** `Atölye | Ekip | Pazar | Defter`.
   - **Başparmak Köşeleri (`ThumbZoneBar`):** Sol altta `Tesisler` (`RoomsModal` veya `<- Üretime Dön`), sağ altta (dar mobilde) `Harita` (`<- Atölye`). Üstteki eski `RoomBarCenter` kalıcı olarak gizlidir.
3. **Parmakla Kaydırma (`scripts/ui/components/TouchScrollHelper.gd`):**
   - Tüm uzun çekmece ve modal `ScrollContainer` düğümlerine `TouchScrollHelper.attach(sc)` bağlanır (`8px` sürükleme eşiği ile kaydırma ve buton tıklaması birbirini ezmez).
4. **UI Katman & Çakışma Disiplini:**
   - **Tek Pencere Kuralı:** `ActiveDrawerSlot` içinde aynı anda en fazla 1 çekmece/modal açık olabilir.
   - Modal/çekmece, `RadialRackMenu` veya `SeedWheelPopup` açıkken `OnboardingGuide` (kart + ok) ve `PartnerBubble` otomatik gizlenir; `RadialRackMenu` açılışta `MainVBox` yüksekliğine göre üst/alt güvenli marjlara (`top_margin`, `bottom_margin`) sıkıştırılır.

---

## 4. Oyun Sistemleri & Autoload Mimarisi

`project.godot` yükleme sırasına göre 8 çekirdek autoload:

1. **`autoload/EventBus.gd`:** Tüm sahne, UI, iklim, kurye, rehber (`guide_step_changed`), bulut auth (`cloud_auth_changed`, `cloud_save_loaded`, `cloud_backup_nudge_requested`) ve dünya geçiş (`world_view_toggled`) sinyallerinin merkezi veri yolu.
2. **`autoload/GameData.gd`:** `data/` altındaki JSON veritabanlarını yükler:
   - `mushrooms_and_substrates.json` (10 mantar türü, 7 substrat/harç formülü)
   - `equipment_catalog.json` (5 oda / 32 ekipman & makine)
   - `crises_pests_and_economy.json` (14 küf/zararlı/yanlış alarm/makro olay)
   - `besiktas_characters_and_quests.json` (6 Beşiktaş bölgesi, 20 sokak kavşağı & 28 bağlantı, 5 karakter, kontratlar)
3. **`autoload/SimTranslator.gd`:** Teknik sıcaklık/nem/hava değerlerini 3 bölgeli Goldilocks (`Az / İdeal / Fazla`) durumlarına ve oyuncu dostu Türkçe ipuçlarına çevirir.
4. **`autoload/PlatformService.gd`:** Steamworks, mobil titreşim (`trigger_light_haptic`), güvenli çentik marjları ve responsive `content_scale_size` yönetimi.
5. **`autoload/InputHelper.gd`:** Masaüstü/Web klavye + özel imleç, Mobil dokunmatik ve Gamepad (`tab_prev`/`tab_next`, `focus_neighbor` zincirleri) soyutlaması.
6. **`autoload/GameState.gd`:**
   - **Zaman & Üretim:** Sakin `SECONDS_PER_GAME_DAY = 120.0` gün saati; `empty -> compost -> incubation -> ready_to_fruit -> fruiting -> harvest_ready` mikoloji yaşam döngüsü.
   - **FTUE & Mikoloji Hızı:** `guide_step < 4` ve `facility_level == 1` iken ilk şoklanan rafta `3.0x` rehber desteği (1x hızda ~8–10 sn ilk hasat); ardından gerçek `incubation_days` / `fruiting_days` oranları.
   - **Tesis, Otomasyon & Şirket:** 5 oda, 32 makine yerleşimi, 5 kiralanabilir işçi, `get_facility_upgrade_requirements(target_lv)` ile net `[✓]`/`[ ]` geçiş koşulları (nakit, itibar, bölge, şirket), `Sv.3 + 25.000 TL` şirket kurulum kapısı (`company_founded`), B2B kontratlar ve Kral Rıfkı rekabeti.
   - **8 Adımlı Rehber & Hedef Takipçisi (`OnboardingGuide`):** `guide_step` `0..7` (`8` tamamlandı) ödüllü başlangıç rehberi + rehber sonrası dinamik `Sıradaki Hedef` çubuğu.
   - **Pazar & Sude 3 Dükkan Satış Turu (`MarketDrawer` + `BesiktasMapLayer.gd`):** `Hızlı Satış` (`sell_all_direct_besiktas`) ve ayrı `Sude'yi Tura Gönder (+%25)` (`start_sude_sales_tour` -> `complete_sude_tour_stop`) mekaniği; 6 bölge çatlaksız `ShaderMaterial` sis + 20 kavşaklı görünmez `AStar2D` sokak ağı üzerinde yüzü kapatmayan kompakt 1.0x piksel parşömen balon.
   - **Taşınabilir Kayıt (`export_save_dict` / `apply_save_dict`):** `updated_at` (`last_saved_at`) zaman damgalı yerel JSON + bulut senkronizasyon sözleşmesi.
7. **`autoload/CloudSaveService.gd` + `web/pinset_shell.html`:**
   - Firebase projesi: `pinset-mushroom-empire` (`data/firebase_config.json` — HTML içine gizli/hardcode anahtar gömülmez, `window.pinsetAuth.init(configJson)` ile verilir).
   - Web'de `window.pinsetAuth` üzerinden Google Popup/Redirect giriş + Anonim misafir hesabını `linkWithPopup` ile bağlama (`auth/credential-already-in-use` ve `auth/popup-blocked` fallback'leri dahil).
   - Firestore (`users/{uid}/saves/main`) üzerinde çift yönlü akıllı birleştirme (`404` -> yereli yükle; `200` -> `force_apply` veya daha yeni/ileride olanı uygula; `401` -> token yenile).
   - `CloudBackupNudgeModal` (`scenes/ui/CloudBackupNudgeModal.tscn`): İlerleyen misafir oyuncuya 1 kez Raisa Hoca'nın bulut yedekleme önerisi.
8. **`autoload/AudioManager.gd`:** BGM çapraz geçişi, UI/iklim/hasat SFX'leri ve `_notification(what)` ile sekme/pencere odak kaybında sessize alma (`AudioServer.set_bus_mute(0, true)` + `stream_paused = true`). Web'de `web/pinset_shell.html` içindeki `AudioContext` / `webkitAudioContext` izleyicisi `visibilitychange` ve `pagehide` olaylarında sesi otomatik duraklatır.

---

## 5. Geliştirme, Test & Yayın Hattı

- **Godot 4.8 Başsız İçe Aktarım & Testler (Windows PowerShell 5.1 — `&&` kullanma):**
  ```powershell
  C:\Users\Matik\Desktop\Godot_v4.8-stable_win64.exe --headless --path c:\Users\Matik\Documents\GitHub\Pinset --import --quit
  C:\Users\Matik\Desktop\Godot_v4.8-stable_win64.exe --headless --path c:\Users\Matik\Documents\GitHub\Pinset res://tests/TestRunner.tscn
  ```
  - Beklenen sonuç: `PASSED=213 FAILED=0` (`EXIT=0`).
  - Geliştirici araçları: Debug modunda `F12` veya Web'de `?test=1` ile Evre & Senaryo Gezgini açılır.
- **Godot-Free Web Export (`scripts/export_web.ps1`):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File c:\Users\Matik\Documents\GitHub\Pinset\scripts\export_web.ps1
  ```
  - `builds/web/` çıktısını üretir, `og-image.png`, `pinset-splash.png`, `favicon.png`, `apple-touch-icon.png` ve `pinset-font.ttf` dosyalarını kopyalar, görünür `"Godot"` metni ve hardcode anahtar olmadığını `GODOT_FREE_OK` ile doğrular.
- **Canlı Netlify Yayını (`https://pinset.netlify.app/`):**
  ```powershell
  Set-Location 'c:\Users\Matik\Documents\GitHub\Pinset'; netlify deploy --prod --dir=builds/web
  ```
- **Firebase Firestore Kuralları:**
  - `firestore.rules` ve `.firebaserc` üzerinden yalnızca kullanıcının kendi `users/{uid}/saves/main` belgesine erişebildiği kurallar yayınlanır (`firebase deploy --only firestore:rules`).
- **Git Hijyen Kuralları:**
  - `.godot/`, `.netlify/`, `.env` ve kişisel/gizli API anahtarları (`AQ.*`) asla commit edilmez.
