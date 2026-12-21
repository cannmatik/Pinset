# PİNSET: Mushroom Empire — Mimari, Piksel Tema & Tasarım Sistemi Kılavuzu

[Devir dizini](README.md) · [Oyun rehberi](PINSET_V1_5.md) · [Test ve yayın](TEST_VE_YAYIN.md) · [Web+Mobil UX Standardı](PINSET_WEB_MOBIL_UX_STANDARDI.md) · [Hosting & Benchmark](SWARM_ARASTIRMA_VE_HOSTING.md)

Bu kılavuz v1.5 çalışma kopyasında doğrulanan davranışlarla tasarım hedeflerini ayırır. Eski kural metinlerindeki “Ekip” oyuncuya “Karakterler” olarak görünür. Kodda kimliği `team` olarak kalır. Raflara ana erişim sahnedeki tek Raflar düğmesidir. Yeni bir bileşen yazmadan önce tema ve mevcut çekmeceleri kontrol et.

---

## 1. Marka & Varlık Haritası

| Öğe | Gerçek Yol / Değer | Açıklama |
| :--- | :--- | :--- |
| **Oyun Adı & Alt Başlık** | `PINSET — Mushroom Empire` | Başlık ekranı (`scenes/TitleScreen.tscn`) ve Web `<title>` |
| **İmza / Sürüm** | `Pinset by Can Matik v1.5.3` | `project.godot`, `TitleScreen`, `SettingsModal` ve `web/pinset_shell.html` alt bilgisi |
| **Uygulama İkonu** | `icon.png` (512×512 RGBA) | Saf mantar temalı şeffaf köşeli piksel ikon (`project.godot` -> `config/icon`) |
| **Açılış Splash Görseli** | `assets/ui/pinset_boot_splash.png` (800×600) | `#24170E` zeminli (`Color(0.141176, 0.090196, 0.054902, 1)`) piksel açılış ekranı |
| **Sosyal Medya / OG Kapak** | `assets/ui/pinset_thumbnail_og.png` (1200×630) | Web export sırasında `og-image.png` olarak kopyalanır |
| **Özel Fare İmleci** | `assets/ui/cursor_pinset_pixel.png` | `project.godot` -> `display/mouse_cursor/custom_image` |
| **Atölye Arka Planı** | `assets/nano_banana_3/workshop_scenery_backdrop.jpg` | Kenarsız Beşiktaş avlu / Boğaz manzarası (düz mavi boşluk yasak) |
| **İzometrik Kesimler** | `assets/nano_banana_3/ev_ve_balkon_cutout.png`, `tesis_izometrik_cutout.png` | Şeffaf arka planlı balkon ve tesis binaları |
| **Karakter & Portreler** | `assets/nano_banana_3/*_chibi_sprite_hd.png`, `*_portre.png`, `3d-profiller/` | Can, Doğa, Doğaç, Sude, Raisa Hoca + `assets/ui/kral_rifki_truck_pixel.png` |
| **Piksel İkonlar** | `assets/ui/icons/*.png` (41 adet) | Sistem emojisi yerine `TEXTURE_FILTER_NEAREST` piksel ikonlar |
| **Müzikler (BGM) & Seslendirme** | `assets/audio/bgm/*.mp3`, `assets/audio/voice/*.mp3` | `AudioManager` çapraz geçişli (`crossfade`) müzik ve Türkçe karakter seslendirmeleri (`play_voice`) |
| **v1.5.0 sistemleri** | [Kurallar ve kontroller](PINSET_V1_5.md) | Raflar ve Depo, oda yerleşimi, mahalle hikâyeleri ve sesli açılış |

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
   - **Kademeli açılan `BottomDock`:** `Atölye → Karakterler → Pazar → Defter`.
   - **Sahne erişimi.** Raflar düğmesi toplam stoku gösterir. Tesisler ve Harita ilerlemeye göre açılır. Haritanın kısayolu dar ekranda başparmak alanına taşınır.
3. **Parmakla Kaydırma (`scripts/ui/components/TouchScrollHelper.gd`):**
   - Uzun listelerde `TouchScrollHelper.attach(sc)` kullanılır. `DRAG_THRESHOLD` değeri 10 mantıksal birimdir. Düğme alanını ekran ölçeğiyle birlikte [ölç](QA_DEVIR.md).
4. **UI Katman & Çakışma Disiplini:**
   - **Tek Pencere Kuralı:** `ActiveDrawerSlot` içinde aynı anda en fazla 1 çekmece/modal açık olabilir.
   - Modal/çekmece, `RadialRackMenu` veya `SeedWheelPopup` açıkken `OnboardingGuide` (kart + ok) ve `PartnerBubble` otomatik gizlenir; `RadialRackMenu` açılışta `MainVBox` yüksekliğine göre üst/alt güvenli marjlara (`top_margin`, `bottom_margin`) sıkıştırılır.

---

## 4. Oyun Sistemleri & Autoload Mimarisi

`project.godot` ilk sekiz uygulama servisini aşağıdaki sırayla yükler. ControllerIcons, Pandora, PhantomCameraManager ve Godot AI yardımcı düğümü ayrıca kayıtlıdır.

1. **`autoload/EventBus.gd`:** Tüm sahne, UI, iklim, kurye, rehber (`guide_step_changed`), bulut auth (`cloud_auth_changed`, `cloud_save_loaded`, `cloud_backup_nudge_requested`) ve dünya geçiş (`world_view_toggled`) sinyallerinin merkezi veri yolu.
2. **`autoload/GameData.gd`:** `data/` altındaki JSON veritabanlarını yükler:
   - `mushrooms_and_substrates.json` (10 mantar türü, 7 substrat/harç formülü)
   - `equipment_catalog.json` (5 oda / 32 ekipman & makine)
   - `crises_pests_and_economy.json` (12 olay kaydı ve ayrı makroekonomi alanları)
   - `besiktas_characters_and_quests.json` (6 Beşiktaş bölgesi, 70 yol noktası, 35 esnaf, kontratlar)
3. **`autoload/SimTranslator.gd`:** Teknik sıcaklık/nem/hava değerlerini 3 bölgeli Goldilocks (`Az / İdeal / Fazla`) durumlarına ve oyuncu dostu Türkçe ipuçlarına çevirir.
4. **`autoload/PlatformService.gd`:** Steamworks, mobil titreşim (`trigger_light_haptic`), güvenli çentik marjları ve responsive `content_scale_size` yönetimi.
5. **`autoload/InputHelper.gd`:** Masaüstü/Web klavye + özel imleç, Mobil dokunmatik ve Gamepad (`tab_prev`/`tab_next`, `focus_neighbor` zincirleri) soyutlaması.
6. **`autoload/GameState.gd`:**
   - **Zaman & Üretim:** Sakin `SECONDS_PER_GAME_DAY = 120.0` gün saati; `empty -> compost -> incubation -> ready_to_fruit -> fruiting -> harvest_ready` mikoloji yaşam döngüsü.
   - **İlk hasat.** İlk tesisin ilk rafı açılmış ve `guide_step < 5` ise başlangıç desteği uygulanır. Kesin bekleme süresini oyun hızına ve duraklatılan derslere göre ölç.
   - **Mantar Ustalığı (Sv.1–5), Riskli Otomasyon & İklim Zorluk Eğrisi:** `get_mushroom_mastery_info(mid)` ile tür bazlı ustalık XP/seviyeleri (`oyster` Kolay -> `truffle` Usta); işçi alındıktan sonra görünen `auto_settings` (`Oto Aşıla / Şokla / Hasat / İklim` — düşük ustalıkta hata/küf riski, güvenli ustalıkta %0 hata); `Sv.1–2` & İstiridye için geniş tolerans, `Sv.3+` & ileri türlerde dar hassas iklim bandı.
   - **Tesis ve şirket** • Beş oda, 30 yerleştirilebilir ekipman, iki yer gerektirmeyen ürün. Şirket için üçüncü tesis ve 6.500 TL gerekir. Etkiler `GameState.is_equipment_active` ile hesaplanır.
   - **8 Adımlı Rehber, Hedef Takipçisi & Ayarlar Anahtarı (`OnboardingGuide` + `SettingsModal`):** `guide_step` `0..7` (`8` tamamlandı) ödüllü başlangıç rehberi, rehber sonrası dinamik `Sıradaki Hedef` çubuğu ve Ayarlar'da `Rehber & Görevler: Açık / Kapalı` + `Sıfırla` kontrolü.
   - **Pazar ve Sude** • `MarketDrawer` satış, günün siparişleri ve şirket kontratlarını ayırır. `BesiktasMapLayer` rotayı, `NeighborhoodView` mahalle görünümünü yönetir. Oyuncu sahaya göndermedikçe diğer ortaklar atölyede kalır.
   - **Taşınabilir Kayıt (`export_save_dict` / `apply_save_dict`):** `updated_at` (`last_saved_at`) zaman damgalı yerel JSON + bulut senkronizasyon sözleşmesi.
7. **`autoload/CloudSaveService.gd` + `web/pinset_shell.html`:**
   - Firebase projesi: `pinset-mushroom-empire` (`data/firebase_config.json` — HTML içine gizli/hardcode anahtar gömülmez, `window.pinsetAuth.init(configJson)` ile verilir).
   - Web'de `window.pinsetAuth` üzerinden Google Popup/Redirect giriş + Anonim misafir hesabını `linkWithPopup` ile bağlama (`auth/credential-already-in-use` ve `auth/popup-blocked` fallback'leri dahil).
   - Firestore yolu `users/{uid}/saves/main`. Eşitleme kuralı aşağıda açıklanır.
   - `CloudBackupNudgeModal` (`scenes/ui/CloudBackupNudgeModal.tscn`): İlerleyen misafir oyuncuya 1 kez Raisa Hoca'nın bulut yedekleme önerisi.
8. **`autoload/AudioManager.gd`:** BGM çapraz geçişi, 8 prosedürel 16-bit PCM `AudioStreamWAV` SFX (`click`, `open`, `close`, `coin`, `harvest`, `action`, `upgrade`, `alert`) + global `BaseButton` bağlantısı, ve `_notification(what)` ile sekme/pencere odak kaybında sessize alma (`AudioServer.set_bus_mute(0, true)` + `stream_paused = true`). Web'de `web/pinset_shell.html` içindeki `AudioContext` / `webkitAudioContext` izleyicisi `visibilitychange` ve `pagehide` olaylarında sesi otomatik duraklatır.

---

## 5. Başlangıç ve bağımlılıklar

`TitleScreen` kayıt ve giriş durumunu değerlendirir. Gerekliyse `IntroCutscene` üzerinden `Main` sahnesine geçer. Tekrar izleme ve yeni oyun farklı işlemlerdir. `Main` atölyeyi, haritayı ve kamerayı bağlar. `MainHUD` pencereleri ve odak zincirlerini yönetir. UI değişikliğinin ekonomik sonucu `GameState` veya ilgili hizmette doğrulanır. Bildirimler `EventBus` üzerinden dağılır.

| Bileşen | Girdi ve sorumluluk | Çıkış ve sınır |
|---|---|---|
| `ProgressionService` | İlk hasat, satış, esnaf, işçi, kurulum ve şirket | `allows` ile erişim. Ders atlamak kazanım yaratmaz. |
| `TutorialDirector` | Görünen pencerenin konusu ve başarılı eylemler | İlk gösterimde zamanı durdurur. Pencere kapanınca dinleyicileri ve duraklamayı bırakır. |
| `Storehouse` | Hasat günü, tür, kg ve yaş | Tür toplamı ile parti listesini eşit tutar. En eski partiyi önce tüketir. |
| `WorkshopLedger` | Günlük gider, satış ve oyuncunun onayladığı teklif | Net tutar, gecikme, kapanma ve yeniden açılma |
| `EquipmentLayout` ve `MachinePlacement` | Oda kilidi, uygun nokta, sahiplik | `machine_placements` ve kurulu makine etkisi |
| `WorkshopFloor` ve `PartnerActor` | Oda zeminleri, devriye ve ayak temas noktaları | Hareketi zemine sınırlar. Ekran yakınlaşması dünya koordinatını değiştirmez. |
| `BesiktasStory` ve `StoryBook` | Bölüm verisi, sipariş, teslimat ve dostluk | Koşul hesabı, ödül, rozet ve konuşma görünümü |
| `BesiktasMapLayer` ve `NeighborhoodView` | Sokak ağı ile `data/neighborhoods.json` | Rota ve mahalle dokusu. Bir yerden geçmek oraya satış izni vermez. |

### İlerleme ve öğretici

Sekiz ana adımın yanında `TutorialDirector.HINTS` içinde 34 ayrı konu vardır. Eylem dersinin **Geç** düğmesi konuyu erteler. Bilgi dersinde **Anladım** konuyu tamamlar. Pencereyi kapatmak eylemi tamamlamaz. `seen` ikinci karşılaşmada duraklamayı önler. `lessons` tamamlananları, `deferred_lessons` ertelenenleri saklar. `lesson_version = 2` dışındaki eski ders işaretleri geri yüklenmez. Kazanımlar ve keşifler korunur.

| Erişim | Koşul |
|---|---|
| Raflar, Kasa, Ayarlar | Başlangıç |
| Depo ve Pazar | İlk hasat veya tesis 2+ |
| Harita | Satış veya Sude’nin dışarıda olması. Gelişmiş tesislerde de açık. |
| Atölye ve Defter | Satış veya tesis 2+ |
| Karakterler ve siparişler | Esnaf kazanımı, kayıtlı esnaf satışı veya tesis 2+ |
| Odalar, ekipman, toplu işlemler, işçiler | Tesis 2+ |
| Makine yönetimi, otomasyon | Sırasıyla ilk kurulum ve en az bir işçi |
| Kontrat ve tedarik | Şirketin kurulmuş olması |

Ders türleri kaynak kodundaki adlarıyla aşağıdadır. `HINTS` ve `ACTIONS` değiştiğinde [kapsam tablosunu](DURUM.md) da güncelle.

- Raf ve depo — `racks`, `seed`, `sow`, `harvest`, `batch`, `quarantine`, `depot`, `climate`.
- Ticaret — `market`, `orders`, `trust`, `contracts`, `district`.
- Kişiler ve hikâye — `team`, `npcs`, `workers`, `codex`, `chapter`, `raisa`, `supply`, `phone`.
- Tesis — `facility`, `equipment`, `install`, `manage`, `move`, `automation`, `mushrooms`, `rooms`.
- Bütçe ve olay — `expenses`, `arrears`, `bankruptcy`, `credit`, `crisis`.

### Mekân, rakam ve görsel ilişki

Beş iş alanı üretim, kompost, kuluçka, paketleme ve laboratuvardır. `EquipmentLayout.POINTS` bu sırayla 7, 10, 4, 6 ve 9 nokta tanımlar. `hand_sprayer` ile `agricultural_tariff_permit` yer istemez. Taşınırken mevcut makine kendi noktasını kilitlemez. Sökülen makine satın alınmış kalır. Oda etkisini sahiplikten türetme.

Raf ömrü temel tür süresidir. Etkin soğuk oda varsa 3,5 katının tabanı kullanılır, paketleme bonusu varsa iki gün eklenir. `Storehouse.protection` doluyken günlük yaşlandırma atlanır. Doğa 3+ veya etkin sıcak hava kurutucusu ya da liyofilizatör bu korumayı sağlayabilir. Bu davranış ayrı bir kuru ürün envanteri oluşturmaz.

## 6. Kayıt ve uyumluluk

Yerel dosya `user://pinset_save.json`. `GameState.export_save_dict` ile `apply_save_dict` simetrik tutulur. Kaydı elle değiştirerek kampanya doğrulaması yapma.

| Kayıt alanı | Yükleme ve geçiş kuralı |
|---|---|
| `progression`, `guide_step`, `first_harvest_done` | Önceki ilerlemenin açtığı özellikleri koru. Eski dersleri tekrar kazanım sayma. |
| `inventory_lots`, `inventory_kg`, `inventory_age_days` | Eski kayıtta veya tutarsız toplamda tür miktarı ve yaşıyla bir parti oluştur. Yeni hasat eski partinin yaşını sıfırlamaz. |
| `machine_placements` | Alan yoksa eski sahiplikten uygun yerlere geçiş yapılır. Boş sözlük bilinçli olarak depoya kaldırılmış makineleri gösterir. |
| `ledger` | Gecikme, gün sayısı, kredi ve ilk görüşme. Negatif değerler temizlenir. |
| `besiktas_v1` | Hikâye, ziyaretler, fişler, günlük sipariş, rekabet ve kapanış. Adım sayıları 0–5 aralığına çekilir. |
| `sude_tour`, `tour_cargo`, `dispatch_period` | Durak, ödeme, tamamlanan durak, yük ve ışık dönemi. Yükleme sonrasında aynı teslimat yeniden ödenmemeli. |

### Bulut kararı

`window.pinsetAuth` web kimliğini sağlar. `CloudSaveService` sunucudan gelen kaydı bir bütün olarak seçer. `force_apply`, daha yeni zaman damgası veya ilk gün ve ilk tesisteki yerel kayda kıyasla daha ileri gün ya da tesis bulut kaydını öne alır. Aksi durumda yerel veri korunup yüklenmek üzere hazırlanır. İki envanter toplanmaz. 404 durumunda yerel kayıt gönderilir, 401 kimlik yenileme akışına girer. Hesap değiştirme testinde kişisel kayıt kullanma. Firebase erişim kuralları için `firestore.rules` dosyasını ayrı değerlendir. Web paketi yayımlamak bu kuralları değiştirmez.

## 7. İşletim

[Test ve yayın adımları](TEST_VE_YAYIN.md) · [Medya](MEDYA.md) · [Bilinen açıklar](DURUM.md)

Web sürümü doğrulandı. Windows, macOS, Linux/SteamOS, Android ve iOS için dışa aktarma önayarları var. Her biri ayrı çalıştırma, giriş, kayıt ve cihaz testi ister. Steam başarım çağrısı için çalışma anında Steam desteği gerekir. Geliştirici araçları yalnızca hata ayıklama sürümünde F12 ile erişilebilir olmalı.

---

## 8. Güncel UX, Analitik, Sosyal Medya & Referans Dokümanları

Bu bölüm, 2026-12-19 itibarıyla doğrulanan Faz 2 genişletmelerini ve çapraz doküman bağlantılarını özetler.

| Alan | Dosya / Yol | Sözleşme & Özet |
| :--- | :--- | :--- |
| **Oyun İçi Analitik Köprüsü** | `scripts/AnalyticsBridge.gd` | `MainHUD` altında node olarak çalışır (`project.godot` değişmez); yalnızca `OS.has_feature("web")` altında `window.pinsetAnalytics.track(name, params)` çağırır (`game_session_start`, `tutorial_step`, `first_shock`, `first_harvest`, `first_sale`, `map_toggle`, `drawer_open`, `facility_upgrade`, `district_unlock`, `company_founded`, `google_signin`). |
| **Ekran & Oda Geçişleri** | `scripts/Main.gd`, `scripts/world/NeighborhoodView.gd`, `scripts/ui/MainHUD.gd` | Atölye↔Harita (`0.28s` sıcak koyu-ahşap perde + zoom devri), Oda↔Oda (`0.24s`), modal/çekmece (`0.16s`, sıfır blur). `headless` veya `--isolated-test` altında **`0.0s`**. `_refresh_world_visuals()` önce, `atlas.apply_map_view(is_map)` sonra çalışır (`_pending_area` + `play_pixel_transition` kamera takip koruması). |
| **Sude Harita Dönüş & Sv.2 Oda Öğretimi** | `OnboardingGuide.gd`, `TutorialDirector.gd`, `MainHUD.gd`, `Main.gd` | `EventBus.sude_tour_finished` ve `sude_tour_active` kapanışı (`sude_research` dahil) haritada kalıcı `GoalPill` dönüş şeridi + `MapFloatBtn` (`Atölyeye Dön`, `GreenButton`) vurgusu yakar (`_pending_map_return`). `sude_active` koruması, karanlık katmansız (`alpha = 0.0`) tek seferlik (`4.5s`) dönüş vurgusu, ilk satış tebriği/Sv.1 tekrar döngüsü ve Sv.2 6 adımlık oda öğretimi (`sv2_rooms`, `"Odalar • Tanı"`). `PRACTICE_LIMITS = 1`. |
| **Kapatma, Fiyat & Dar Mobil** | `Cashbook.gd`, `MarketDrawer.gd`, `SeedWheelPopup.gd`, `WorkshopDrawer.gd`, `BottomDock.gd` | 14 modal/çekmecede tek `>= 48x48` `[×] Kapat` (`tooltip_text = "Kapat (Esc)"`); `MarketDrawer` Sude net TL tahmini; `SeedWheelPopup` buton içi maliyet; `WorkshopDrawer` 3 maddelik taşınma özeti; `BottomDock` `360x740` taşmasız genişlik. |
| **Web/PWA Kabuğu & UTM** | `web/pinset_shell.html`, `web/loader.js`, `web/sw.js`, `web/manifest.webmanifest`, `scripts/render_site_og.cjs` | `pinset.attribution.v1`, UTM koruyucu kopyalama/`intent://`, 14 gün ertelemeli bloke etmeyen in-app şeridi, SVG görsel A2HS rehberi (iOS `<26`/`26+`, Android `⋮`), `window.pinsetAnalytics` (`G-0SJPHFD1Z8`), `sw.js` `cdn.pinsetmantar.com` allowlist'i (`*.r2.dev` yasak), kurumsal vs `/game/` OG ve mobil paylaşım ikonları `v4` (`6b270d1699d64a2bd085b9da`), sıfır görünür `"Godot"`. |
| **Site, Social Studio MUI v9 & Backend** | `site/`, `web/admin/`, `web/admin/social-studio/`, `docker/postiz/`, `scripts/social-cli.mjs`, `scripts/upload_social_r2.mjs`, `netlify/functions/` (`pinset-social`, `pinset-social-oauth`, `pinset-open`, `pinset-feed`), `_lib/social.mjs`, `netlify/database/migrations/202612190005_social/migration.sql` | React 19 + Vite 8 + MUI v9 (`@mui/material` `^9.6.0`, `@mui/x-data-grid` `^9.20.0`) tabanlı **Social Studio** (`web/admin/studio-app.js`/`studio-app.css` ve `builds/web/publish/admin/`), `web/admin/panel.js` (`Persistence.LOCAL`), doğrudan OAuth (IG/YT/TikTok), Postiz köprüsü (`docker/postiz/`), akıllı dedupe/merge + çift yayın koruması (`skipped_all` / `force_republish`), IG insights (`instagram_manage_insights`), API öncelikli YouTube markalama (`setup_youtube_branding`) ve R2 katalog eşitlemesi. `pinset-open` `<= 512B`, `'site'` + opsiyonel `campaign`/`medium`. |
| **Site ve sosyal profil** | [Marka rehberi](SOSYAL_LOGO_REHBERI.md), [Katalog](../brand/index.html) | Üst menüde `site/logo-compact-{acik,koyu}.webp` ile ince PİNSET kullanılır. Tabela ve ambalajda tam ad PİNSET MANTAR yer alır. Sosyal profil dosyası `brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png` olarak saklanır. [Instagram](https://www.instagram.com/pinset.mantar/), [TikTok](https://www.tiktok.com/@pinset.mantar), [YouTube](https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg). 20 Aralık 2026 itibarıyla **7/7 Instagram Reels ↔ YouTube Shorts** canlı eşitliği aktif (`ns06-viral-pov-besiktas` hazır/yayımlanmadı). TikTok Sandbox (`non_sandbox_target` + alan adı doğrulama) bekliyor; Meta Ads durumu [DURUM.md](DURUM.md) içinde. |

### Gerçek Hayat Durumu ve Oyun Videosu Kadro Kuralı

- **Gerçek durum:** Can Matik, Doğaç Berk Erenoğlu ve Sude Erenoğlu, **Raisa Kalkay** (Yüksek Ziraat Mühendisi, [eğitmen profili](https://www.anadoluegitimakademisi.com/egitmen/raisa-kalkay)) ile 1 yıllık mantar yetiştiriciliği eğitimini tamamladı ve Beşiktaş çevresinde tesis için yer bakıyor. Doğa Arda, tesis hazırlıklarına genel destek veren ekip üyesidir. Site ve marka tanıtımlarında dört arkadaş birlikte gösterilir. Henüz misel denemesi, raf veya hasat yoktur; site, sosyal içerik ve video metinlerinde kendi üretimi varmış gibi iddia kurulmaz.
- **Oyun videosu kuralı:** Oyunla ilgili tüm videolarda (`AD01`, `NS01–NS06`, `REK01`, `REK02`) daima "4 arkadaş" (Can, Doğa, Doğaç, Sude) + Raisa Hoca denir; Doğa Arda mevcut piksel varyantlarıyla doğal ekip üyesidir. Gerçek dünya kesitleri yalnızca eğitim, tesis arayışı ve Beşiktaş sokaklarıdır.
- **Tek kaynak rehberler:** [Karakter Profil & Ses Rehberi](KARAKTER_PROFIL_VE_SES_REHBERI.md), [Instagram Mini Dizi Senaryoları](INSTAGRAM_MINI_DIZI_SENARYOLARI.md), [YouTube Birlikte Geliştirme Formatı](YOUTUBE_BIRLIKTE_GELISTIRME_FORMATI.md), [Video Tutma Analizi](VIDEO_TUTMA_ANALIZI_VE_NETSHORT_REHBERI.md).

### Resmi Pinset Renk Temaları (`Brand Kit v3.4` — Kurumsal Web & Ambalaj)

| Tema Adı | Zemin Hex | Vurgu / Şapka | Gövde / Metin | Kullanım |
| :--- | :---: | :---: | :---: | :--- |
| **Pinset Forest** | `#0E2922` | `#F5BF7B` | `#FFF5DF` | Ana kurumsal koyu tema (web dark mode, lightbox, şef kutusu) |
| **Pinset Cream** | `#F3EEDF` | `#A44A28` / `#8A4B08` | `#0E2922` | Ana kurumsal açık tema (web light mode, lightbox, etiket) |
| **Pinset Dark** | `#1A1816` | `#C8A97E` | `#F2ECE1` | Faz 2 tıbbi/fonksiyonel koyu tema (amber cam serisi) |
| **Pinset Linen** | `#F2ECE1` | `#C8A97E` | `#1A1816` | Faz 2 tıbbi/fonksiyonel açık tema |
| **Pinset Gold** | `#0B1A15` | `#F3BC74` | `#F3BC74` | Özel mühür ve altın varak varyantı |
| **Pinset Terra** | `#A44A28` | `#F5BF7B` | `#FFF5DF` | Tıbbi vurgu ve amblem geçiş varyantı |
| **Pinset Game** | `#24170E` | `#F5BF7B` | `#FFF5DF` | PİNSET — Mantar İmparatorluğu (%20 piksel oyun alt markası) |

### Referans Raporları (`docs/`)
- [Güncel Sürüm Durumu, Canlı Yayınlar & 7/7 Kanal Eşitliği](DURUM.md) · [Belge Dizini](README.md)
- [Web + Mobil Oynanış, Fiyatlandırma & Menü Standardı](PINSET_WEB_MOBIL_UX_STANDARDI.md)
- [Sosyal Medya Bağlantı Rehberi (OAuth, Postiz, R2)](SOSYAL_MEDYA_BAGLANTI_REHBERI.md)
- [Referans Repo Benchmark & Godot 4 Web Hosting (R2 Hibrit Plan)](SWARM_ARASTIRMA_VE_HOSTING.md)
- [Video Fabrikası Mimarisi & Kısa Video Trendleri](PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md)
- [Samimi Sosyal Medya Logo & Avatar Rehberi](SOSYAL_LOGO_REHBERI.md)
- [Sosyal Medya İçerik Paketi (4 Hafta / 28 Gönderi)](SOSYAL_MEDYA_ICERIK_PAKETI.md) · `data/social_content_seed.json`
- [NetShort Tarzı Viral Hook & Reklam Bankası (52 Kanca / 12 Senaryo)](NETSHORT_TARZI_VIRAL_HOOK_VE_REKLAM_BANKASI.md) · `data/netshort_hooks_seed.json`
- [UI Testi v1.5.3](UI_TESTI_1_5_3.md) · [Pinset Mantar Web](PINSET_MANTAR_WEB.md)

