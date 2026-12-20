# PİNSET — Uçtan Uca Oyun Testi, Görsel Denetim ve UI/UX İyileştirme Raporu

**Tarih:** 20 Aralık 2026  
**Sürüm:** Godot 4.8 · `v1.5.3`  
**Kapsam:** PC (`1280×720`) ve Mobil (`390×844`, `360×740`) canlı GPU oynanış testleri, 5 uzman denetimi, çekirdek hata/UI/UX düzeltmeleri, ses varlıkları denetimi ve otomatik doğrulama matrisi.  
**Yayın Notu:** Bu çalışmada `git push` veya `netlify deploy` **çalıştırılmamıştır**; yalnızca yerel kod, sahne, veri, ses ve ikon dosyaları güncellenmiştir.

> **Gerçek Dünya Doğruluğu Notu:** Can Matik, Doğaç Berk Erenoğlu ve Sude Erenoğlu, Yüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık mantar yetiştiriciliği eğitimini tamamlamıştır ve Beşiktaş çevresinde kendi tesisleri için yer aramaktadır. Oyun içi ve oyun videolarında **4 arkadaş** (Can, Doğa, Doğaç, Sude) + mentor **Raisa Hoca** yer alır; gerçek tarafa dair doğrulanmamış üretim/hasat iddiaları metinlerden temizlenmiştir.

---

## 1. Yönetici Özeti

- **Toplam GPU Ekran Görüntüsü:** **201 Önce** (`115` PC + `86` Mobil) + **204 Sonra** (`116` PC + `88` Mobil) = **405 GPU-rendered PNG** (`OpenGL 3.3 Compatibility`, gerçek zamanlı + `--isolated-test` izole profiller).
- **Uzman Denetimleri (Salt Okunur):** 5 ayrı inceleme alanı tamamlandı — Kök Neden Tespiti, Ekonomi/Anlatı/Marka Uyumu, Performans/Sinyal/Export/Ses, Yumuşak Kilit (Soft-Lock)/Durum Makinesi, Görsel/Piksel Estetik ve UI/UX Duyarlı Düzen.
- **Kritik Sorunlar Kapatıldı:** Kullanıcı tarafından bildirilen 3 hatanın tamamı (7. gün boş kriz soft-lock, WorldTour 2. durak siyah çerçeve + koyu arduvaz kenarlık + krem kutular, PWA çift başlık uyuşmazlığı + eski ASCII masaüstü kayıt dizininin korunması) kök nedenleriyle giderildi.
- **Ses & Görsel Varlıklar:** `assets/audio/voice/*.mp3` altındaki **106/106** ses dosyasının tamamı `ffprobe` ve telaffuz kontrolünden geçirildi; **11/11** problemli klip `gemini-3.8-flash-tts` ile yeniden üretilip `24 kHz / mono / 64 kbps` olarak doğrulandı. `assets/ui/icons/icon_map_besiktas.png` (`24×24`) üç katlı harita ikonu olarak baştan çizildi.
- **Otomatik Testler:** `TestRunner` (`303/0`), `guide_paths` (`254/0`), `flow_paths` (`0`), `campaign_paths` (`CAMPAIGN_OK`, 1457 tıklama, 24. gün, %100), pencereli `intro_paths` (`38/38`), `interaction_paths` (`34`), `local_save_paths` (`--write`/`--read`), `production_loop`, `dispatch_paths` (`463/23`), `expansion_paths` (`302/28`), `restart_paths` (`0`), `Run-UXAudit` (`12/12`, `faults=0`), Node testleri (`panel.mjs`, `social.mjs`) ve `13/13` JSON doğrulaması yeşil.

---

## 2. Bildirilen 3 Ana Hatanın Kök Neden ve Çözüm Tablosu

| # | Bildirilen Hata | Öncelik | Kök Neden (Dosya ve Satır) | Uygulanan Çözüm | Doğrulama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **7. Gün Çadır — Boş Kriz Kartı Soft-Lock** (`Atölye Gündemi` / `KRİZ!` / `Atölye Olayı`, 0 buton, kapatılamaz, hız `0.0`) | P0 | `scripts/ui/MainHUD.gd:669-672` (`flush_pending_workshop_crisis`): `var saved := _pending_workshop_crisis` referans eşlemesi yüzünden `_pending_workshop_crisis.clear()` aynı sözlüğü boşaltıp `open_crisis({})` çağırıyordu. Ayrıca `CrisisCardModal` üzerinde kapatma/yedek buton yoktu, `Esc` ve arka plan engelliydi. | `_pending_workshop_crisis.duplicate(true)` ile derin kopya alındı; `open_crisis()` boş `crisis`/`choices` için erken çıkış guard'ı kazandı; `CrisisCardModal.gd` içine seçeneksiz/tümü kilitli durumlarda `FallbackCloseBtn` (`"Tamam • Kapat"`) eklendi; `ui_close_modal` yalnızca sonuç/yedek buton açıkken kapatmaya izin verdi; `tests/guide_paths.gd:458` güçlendirildi. | PC & Mobil canlı repro: `Yeşil Küf Baskını!`, `choices=3/3`, `resolved_ok=true`, `outcome_ok=true`. |
| 2 | **WorldTour Durak 2/8 ("Balkon") — Web Siyah Çerçeve, Koyu Kenarlık & Krem Kutular** | P1 | `export_presets.cfg:62` (Web `exclude_filter`) `assets/nano_banana_3/ev_ve_balkon_izometrik_hd.png` dosyasını PCK dışında bırakıyordu (`MISSING_FROM_PCK`). Ayrıca `WorldTourOverlay.gd` crossfade sırasında `_bg_prev` katmanını `_bg_curr` üstüne almıyordu ve şeffaf chibi'leri `ParchmentCard` kutuları içine sarıyordu. | `export_presets.cfg:62` içindeki dışlama kaldırıldı; Durak 2 için `ev_ve_balkon_cutout.png`, `workshop_scenery_backdrop.jpg` üzerine tek seferlik kompozit edilip önbelleğe alındı (`_resolve_stop_texture`); crossfade z-sırası (`move_child(_bg_prev, 1 -> 0)`) düzeltildi; şeffaf chibi ve kamyonetten krem kutular kaldırılıp piksel temas gölgesi eklendi. | PC & Mobil: 7/7 ara geçişte `bg_prev_idx=1`, kesintisiz sıcak avlu arka planı, sıfır krem kutu. |
| 3 | **PWA Çift Pencere Başlığı (`PİNSET ... - PINSET ...`) & Masaüstü Kayıt Dizini Korunması** | P2 | `web/manifest.webmanifest:3` Türkçe noktalı `İ` (`U+0130`), `project.godot:13` ve `web/pinset_shell.html:6,19,30` ASCII `I` (`U+0049`) kullanıyordu. İlk birleştirmede `config/name` değerini `U+0130` yapmak masaüstü `user://` klasörünü değiştirdiği için eski kayıtları gizleme riski oluşturdu. | 3 dosyanın tamamı `"PİNSET — Mushroom Empire"` (`U+0130`) ile eşitlendi **ve** `project.godot:14-15` içine `config/use_custom_user_dir=true` + `config/custom_user_dir_name="Godot/app_userdata/PINSET — Mushroom Empire"` (ASCII `I`) eklenerek mevcut masaüstü kayıt yolu korundu. | `node -e` 5/5 `U+0130` eşleşti; `OS.get_user_data_dir()` doğrulaması: `<APPDATA>/Godot/app_userdata/PINSET — Mushroom Empire`. |

*(Web için not: `custom_user_dir_name` ayarı HTML5 IndexedDB `/userfs` davranışını değiştirmez; gelecekte yerel Linux Steam paketi hazırlanırken Linux'ta varsayılan `godot/app_userdata/...` küçük harf yolu ayrıca kontrol edilmelidir.)*

---

## 3. Uzman Denetim Bulguları Özeti (5 Alan)

### 3.1 Yumuşak Kilit, Durum Makinesi ve Sıfır Çıkmaz (Zero-Dead-End)
- **P0:** Boş kriz kartı soft-lock (yukarıdaki #1) ve `CloudBackupNudgeModal` penceresinin tekil pencere kuralını çiğneyerek aktif Sude turu sırasında Beşiktaş haritasının üzerine açılması (`MainHUD.close_all_modals` ve `has_active_modal` dışında kalıyordu).
- **P1:** `apply_save_dict` / `cloud_save_loaded` sonrasında `active_crisis` ve `_speed_before_crisis` temizlenmiyordu; `sude_research` tamamlandığında `sude_tour_activity` sıfırlanıp `progression_changed` yayınlanmıyordu. *(Mobil ilk koşudaki Sude turu beklemesi oyun hatası değil, test sürücüsünde `simulation_active = false` kalması kaynaklıydı.)*
- **P2:** `PRACTICE_LIMITS` (`map/return/rack/seed/racks/harvest` = `1x`) ve `Esc` LIFO kapatma zinciri temiz bulundu.

### 3.2 Ekonomi, Fiyat Şeffaflığı, Krizler ve Marka Doğruluğu
- **P0:**
  - `web/pinset_shell.html:777,855` ve `data/besiktas_characters_and_quests.json` içinde henüz kurulmamış gerçek tesisten yapılmış gibi yazılmış üretim/deneme iddiaları vardı (`GEMINI.md` §2 ihlali). Eğitim, yer arayışı ve oyun içi çerçeveye çekildi.
  - `GameState.gd:2231-2236` içindeki `dual_extraction_and_mycoleather` çarpanı `1.65x` kaldığı için `freeze_dry_lyophilizer` (`2.5x`) sonrası **`reishi` ve `truffle_isolate` fiyatını %34 düşürüyordu.** Katalogla eşitlendi (`4.2x`, `3.4x / 2.85x`, `1.9x`).
- **P1:**
  - Kilitli kriz seçenekleri yeşil `"success"` ipucu rengini gösteriyordu (`WoodMutedLabel` + `"Açılırsa: "` yapıldı).
  - `hygiene_pass_basic` ipucu pamuk komposttaki `-650 TL` riskini gizliyordu; `patch_bags`, `clean_sweep`, `hal_compromise`, `sude_brand_story`, `ask_raisa`, `ventilate_only`, `sell_discounted`, `open_inside_mistake`, `discard_sour` ve `sealed_quarantine` metinleri gerçek `GameState.gd` etkisiyle hizalandı.
  - `baron_rifki_dumping` (Sude konuşurken Rıfkı portresi ve `rifki_taunt_2` sesi) ile `false_alarm_metabolites` portre eşleşmeleri düzeltildi; `OUTCOME_META` 25 kriz seçeneğinin tamamına genişletildi.
  - Fiyat şeffaflığı (YASA 6): `MarketDrawer` toptan hal butonu sepet toplam net TL + birim fiyatı, `DistrictModal` Sude gönderim butonu tahmini net TL göstermiyordu; her ikisi Türk sayı/virgül formatıyla güncellendi.
- **P2:** `Cisco’da` -> `Küresel bir ağ şirketinde` olarak temizlendi; `%12.6` -> `%12,6` ve `SimTranslator.fmt_num` / `fmt_tl` nokta binlik ayraçları standartlaştırıldı. *(Gözlem notu: `get_mushroom_unit_price` tüm bölge/işleme/Sude çarpanlarını üst üste çarptığında geç oyunda taban B2B fiyatın yüksek katlarına ulaşabiliyor; denge ayarı ileride ayrıca değerlendirilebilir.)*

### 3.3 Performans, Sinyal, Export, Geçiş ve Ses
- **P1:** Atölye ↔ Harita geçişi `Main.gd:249,457` içinde `0.16 + 0.24 = 0.40s` idi (YASA 6 sınırı `<= 0.30s`); `0.12 + 0.16 = 0.28s` olarak kısaltıldı.
- **P1:** `export_presets.cfg:62` Web PCK dışlaması doğrulandı (192 `res://` referans içinde tek kırık varlık).
- **P2:** PC ilk koşudaki `district_selected` 1-vs-2 argüman hatasının üretim kodu değil `qa_full_playthrough.gd:720` sürücü hatası olduğu doğrulandı (`275` lambda bağlantısında 0 uyumsuzluk). `AudioManager.gd:186` sınır kontrolü, `stop_voice()` `_bg_muted` koruması, `IntroCutscene.gd` instant-transition ve null guard, `PartnerActor.gd` tembel `tool` üretimi, `NeighborhoodView.gd` thread'li karo temizliği uygulandı. *(Export notu: `project.godot:37` üzerindeki `_mcp_game_helper` autoload'ı geliştirme/inceleme amaçlıdır; `addons/godot_ai/*` Web dışlama filtresi ayrıca gözden geçirilebilir.)*

### 3.4 UI/UX, Duyarlı Düzen ve Dokunmatik Hedefler
- **P0:** `CrisisCardModal` kapatma eksikliği; `ToastBanner` bileşeninin `360×740` görünümde `ThumbZoneBar` arkasında ve `1280×720` görünümde `GoalPill` arkasında kalması (ve modal açıkken görünmesi); `CloudBackupNudgeModal` harita/tur çakışması.
- **P1:** Dikey mobilde (`390×844` / `360×740`) `OnboardingGuide` `SkipBtn` ile `TopResourceBar` çakışması (10 çakışma); `TitleScreen` `AuthBtn` yüksekliğinin `44px` kalması (`scenes/TitleScreen.tscn` + `scripts/TitleScreen.gd:122,129` ile `48px` yapıldı); `DistrictModal` masaüstü taşması; `RacksManagerModal` dar ekran buton sıklığı; `WorkshopFloor.gd` Sv.2–Sv.5 makine yuvalarındaki `45 px²` kardeş buton çakışması.
- **P2:** `Cashbook` ahşap çerçeve + otomatik yükseklik; `ClimateBalancePopup` tam genişlik `Can halletsin` kartı; `StoryBook.gd` çift `"20/30"` sayacı temizliği; `TopResourceBar` `ComfortPill` sıkılaştırma; `pinset_pixel_theme.tres` `spacing_space` (`4 -> 2`), parlak `WoodDangerLabel` ve `24×24` pirinç `HSlider` tutamaçları; `Raflar` rozet konumu; `GoalPill` boşluk artışı (`+4 -> +8`).

### 3.5 Görsel & YASA 1 Piksel Estetik
- **Uyumlu (PASS):** `default_texture_filter=0`, `snap_2d_transforms_to_pixel=true`, `snap_2d_vertices_to_pixel=true`, sıfır `TEXTURE_FILTER_LINEAR`, sıfır OS emojisi, `Jersey15`/`Jersey20` anti-aliasing kapalı ve tam sayı ızgarada (`20, 30, 40`).
- **Düzeltilenler:** WorldTour Durak 2 sıcak avlu kompoziti + temas gölgeli şeffaf karakterler + crossfade z-sırası + `Jersey` tam sayı font boyutları; `IntroCutscene` dikey esneyen ilerleme noktaları (`size_flags_vertical = 4`, `10×10` / `16×10`); `icon_map_besiktas.png` (`24×24`) üç katlı harita ikonu yeniden çizimi; `MarketDrawer` Rıfkı portre üst hizalama.

---

## 4. Dosya Bazlı Değişiklik Günlüğü

### 4.1 Çekirdek, Hata Düzeltme, Marka ve Veri
- `scripts/ui/CrisisCardModal.gd` — `choices_list` aralığı (`12px`), `FallbackCloseBtn`, kilitli `WoodMutedLabel` + `"Açılırsa: "`, dinamik `hygiene_pass_basic` ipucu, Sude/Doğaç/Rıfkı portre düzeltmeleri, 25/25 `OUTCOME_META`.
- `scripts/Main.gd` — `sude_tour_started` ve `world_view_toggled(true)` anında `cloud_nudge_modal` kapatma, `_maybe_trigger_cloud_backup_nudge()` tur koruması, Atölye ↔ Harita geçiş `0.12 + 0.16 = 0.28s`.
- `scripts/ui/CloudBackupNudgeModal.gd` — `open_nudge()` modal, kriz, Sude turu ve harita görünümü korumaları.
- `autoload/GameState.gd` — işleme çarpanları (`4.2x` / `3.4x` / `2.85x` / `1.9x`), `Fulya Hal (-%12,6)`, `sude_research` tamamlanınca `sude_tour_activity` temizliği + `progression_changed`, `apply_save_dict` içinde `active_crisis.clear()`.
- `autoload/AudioManager.gd` — `GameState.racks` sınır kontrolü (`L186`), `stop_voice()` `_bg_muted` koruması (`L491`).
- `project.godot` — `config/name="PİNSET — Mushroom Empire"` (`U+0130`), `config/use_custom_user_dir=true`, `config/custom_user_dir_name="Godot/app_userdata/PINSET — Mushroom Empire"` (ASCII `I`).
- `web/pinset_shell.html` — `U+0130` başlıklar (`L6,19,30`), gerçekçilik uyumlu alt başlık (`L777`) ve bağlantı (`L855`).
- `data/besiktas_characters_and_quests.json` — `Cisco` temizliği, gerçekçilik uyumlu `facility_journal_lines` / `meta.real_facility_note`, `%12,6`.
- `data/crises_pests_and_economy.json` — kriz metinleri/etkileri hizalaması ve `%12,6`.
- `tests/guide_paths.gd` — `workshop_crisis_flushed_on_return` için `choices_list > 0` ve başlık kontrolü.

### 4.2 UI/UX ve Responsive İyileştirmeler
- `autoload/SimTranslator.gd` — `fmt_num` ve `fmt_tl` Türkçe binlik nokta yardımcıları.
- `scripts/ui/MainHUD.gd` — `.duplicate(true)` kriz düzeltmesi, boş kriz guard'ı, `_close_cloud_nudge()`, `cloud_save_loaded` sıfırlama, kontrollü `Esc`, modal açıkken `ToastCenter` gizleme, dinamik `thumb_zone_bar` / `GoalPill` boşluğu, PC `DistrictModal` yüksekliği, `Raflar` rozet konumu, `RacksManagerModal` yükseklik düzeltmesi.
- `scripts/ui/OnboardingGuide.gd` — dinamik `TopResourceBar` altı `base_y`, `GoalPill` boşluk `+8.0`, `" • "` normalizasyonu.
- `scenes/TitleScreen.tscn` & `scripts/TitleScreen.gd` — `AuthBtn` yüksekliği hem girişsiz (`96×48`) hem girişli (`180×48`) durumda `48px` olarak sabitlendi.
- `scripts/ui/DistrictModal.gd` — `.png`/`.webp` güvenli geri dönüş, `%12,6`, `fmt_num`/`fmt_tl`, `dispatch_btn` tahmini net TL.
- `scripts/ui/drawers/MarketDrawer.gd` — `hal_btn` sepet toplam net TL + birim fiyat (`%12,6`), Rıfkı portre üst hizalama.
- `scripts/ui/drawers/StoryBook.gd` — mükerrer `"20/30"` ve `• X/5` sayaç tekrarı kaldırıldı.
- `scripts/ui/TopResourceBar.gd` — kompakt kare `ComfortPill` (seviye 0), tek kelimelik durum (seviye 1), `20px` gün sayacı.
- `scripts/ui/RacksManagerModal.gd` — dar ekranda kısa toplu işlem etiketleri (`Aşıla`/`Şokla`/`Hasat Et`), `layout_changed` sinyali.
- `scripts/ui/Cashbook.gd` — dış ahşap çerçeve + başlık + tek `[×] Kapat`, içeriğe göre yükseklik, `fmt_tl`, headless `64×64` koruma.
- `scripts/ui/ClimateBalancePopup.gd` — 2 sütunlu masaüstünde tam genişlik `Can halletsin` kartı.
- `scripts/ui/SettingsModal.gd` — `>=48px` kaydırıcı yüksekliği ve `24×24` pirinç tutamaçlar.
- `ui/themes/pinset_pixel_theme.tres` — aydınlatılmış `WoodDangerLabel` (`Color(1, 0.66, 0.56, 1)`), `spacing_space = 2`, varsayılan pirinç `HSlider` ikonları.

### 4.3 Intro, WorldTour, Export ve Dünya Yerleşimi
- `export_presets.cfg` — Preset 3 Web `exclude_filter` listesinden `ev_ve_balkon_izometrik_hd.png` kaldırıldı.
- `scripts/ui/WorldTourOverlay.gd` — Durak 2 sıcak avlu kompoziti + önbellek, `besiktas.png` geri dönüş, crossfade z-sırası (`move_child`), temas gölgeli şeffaf karakterler ve kamyonet, yalnızca `rifki_portrait` için koyu ahşap çerçeve, `remove_child` öncesi `queue_free`, `0.65s` daktilo, `Jersey` tam sayı boyutlar (`20/30/40`), `_exit_tree()` içinde tween ve doku önbelleği temizliği.
- `scenes/IntroCutscene.tscn` & `scripts/IntroCutscene.gd` — `DotsRow` / noktalar `size_flags_vertical = 4`, `_bg_prev` z-sıra sıfırlama, `_instant_transitions()` hareket koruması, `bg_image.texture == null` koruması.
- `scripts/world/WorkshopFloor.gd` — Sv.2–Sv.5 makine yuvaları Doğa Arda devriye alanı dışına çekildi, `45 px²` kardeş buton çakışması giderildi.
- `scripts/world/PartnerActor.gd` — `tool` sprite'ı `setup()` içinde tembel oluşturuldu (yetim düğüm önlemi).
- `scripts/world/NeighborhoodView.gd` — `_drain_finished_tiles()` ve `_exit_tree()` ile thread'li karo temizliği.

### 4.4 Ses Varlıkları Denetimi (`11/11` Yeniden Üretim, `gemini-3.8-flash-tts`)
Tüm `106/106` ses dosyası geçerli MP3 akışı olarak doğrulandı. `kompost` kelimesindeki **m** sesi (`compost_master`, `raisa_king_oyster`, `story_1`, `raisa_oyster`, `stage2_welcome`) doğrulandı; aşağıdaki 11 klip `24000 Hz / mono / 64 kbps` formatında yeniden üretilip sesli metin kontrolünden geçirildi (`rifki_taunt_2` sonundaki kıkırdama senaryo gereği korundu):

| Klip | Ses | Düzeltme | Eski | Yeni | Sonuç |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `stage2_welcome` | `Sulafat` | `"Kanteynıra"` -> `"Konteynere"` + net `"kompost"` | `6.93s / 55.917B` | `6.80s / 54.957B` | OK |
| `raisa_oyster` | `Sulafat` | `"poşedin"` -> `"poşetin"` + net `"Kompost"` | `3.65s / 29.805B` | `3.78s / 30.765B` | OK |
| `raisa_batch_pink_yellow_oyster` | `Sulafat` | Orta kıkırdama kaldırıldı, altyazıyla eşitlendi | `4.89s / 39.597B` | `2.91s / 23.853B` | OK |
| `seal_1` | `Sulafat` | `"misal Muhittin"` -> `"Misel Muhittin"` | `8.48s / 102.549B` | `9.12s / 73.581B` | OK |
| `dogac_mold_save` | `Fenrir` | `"sterilizalasyonla"` -> `"steril izolasyonla"` | `4.68s / 38.061B` | `4.82s / 39.021B` | OK |
| `harvest_worker` | `Orus` | `"El Hüseyin"` -> `"Ben Hüseyin"` | `4.13s / 33.645B` | `3.07s / 25.197B` | OK |
| `kasa_4` | `Charon` | `"Akiz bi sussun"` -> `"Herkes bir sussun"` | `3.22s / 39.542B` | `3.19s / 26.157B` | OK |
| `kasa_7` | `Fenrir` | `"itketleri / imzaya"` -> `"etiketleri / imzayı"` | `4.17s / 50.827B` | `3.42s / 27.885B` | OK |
| `kasa_8` | `Charon` | `"İs-Selçuk"` kekelemesi giderildi | `4.36s / 53.021B` | `3.87s / 31.533B` | OK |
| `tour_3` | `Charon` | `"Yek düzenli"` -> `"ilk düzenli"` | `6.92s / 55.917B` | `7.84s / 63.213B` | OK |
| `tour_6` | `Charon` | `"Fulya Halse"` -> `"Fulya Hal, Kral Rıfkı’nın kalesi."` | `8.19s / 66.093B` | `10.56s / 85.101B` | OK (küçük İstanbul ağzı `"burda"` notu) |

### 4.5 Piksel İkon
- `assets/ui/icons/icon_map_besiktas.png` (`24×24`, `RGBA`, `353B`) — Eski dikey çizgili yer tutucu yerine koyu espresso konturlu, yeşil park yamalı, mavi Boğaz kıvrımlı ve kırmızı Beşiktaş iğneli üç katlı parşömen harita ikonu olarak yeniden çizildi (`6×` önizlemede doğrulandı).

---

## 5. Önce / Sonra Karşılaştırma Tabloları

### 5.1 PC Masaüstü (`1280×720`)
| Ölçüm | Önce (`playthrough_before/pc`) | Sonra (`playthrough_after/pc`) | Durum |
| :--- | :--- | :--- | :--- |
| Ekran görüntüsü sayısı | `115` PNG | `116` PNG | Tamamlandı |
| Siyah/karanlık kare | `0 / 115` | `0 / 116` | PASS |
| Ertelenmiş kriz soft-lock | Boş modal (`choices=0/0`, hız `0.0`) | `Yeşil Küf Baskını!`, `choices=3/3`, çözüldü | DÜZELTİLDİ |
| Tüm krizler doğrudan matris | `12/12` | `12/12` (Sude portresi + soluk kilitli ipucu) | PASS |
| WorldTour Durak 2 ("Balkon") | Arduvaz kenarlık + krem kutular | Kesintisiz sıcak avlu + gölgeli karakterler | DÜZELTİLDİ |
| WorldTour crossfade z-sırası | Görünmez sert kesme | `7/7` geçişte `bg_prev_idx=1` | DÜZELTİLDİ |
| IntroCutscene ilerleme noktaları | Dikey esnemiş çubuklar | `5/5` kare `10×10` / `16×10` | DÜZELTİLDİ |
| `WorldUI` kardeş buton çakışması | `2` ekranda `45 px²` | `0` ekran | DÜZELTİLDİ |
| Pencere başlığı | ASCII `"PINSET — Mushroom Empire"` | `"PİNSET — Mushroom Empire"` (`U+0130`) | DÜZELTİLDİ |
| `TitleScreen` `AuthBtn` yüksekliği | `44px` (`<48px`) | `48px` (`TitleScreen.gd` #41 sonrası) | DÜZELTİLDİ |
| Çalışma zamanı `ERROR:` | `1` (test sürücüsü kaynaklı) | `0` | TEMİZ |
| Yasaklı terim / OS emoji / jargon | `0 / 0 / 0` | `0 / 0 / 0` | PASS |
| 4 mevsim soak (Gün 7 -> 120) | Geçti (`cash=53.704`) | Geçti (`cash=2.656.196`, borç `0`, reload OK) | PASS |

### 5.2 Mobil (`390×844` ve `360×740`, `--touch-ui`)
| Ölçüm | Önce (`playthrough_before/mobile`) | Sonra (`playthrough_after/mobile`) | Durum |
| :--- | :--- | :--- | :--- |
| Ekran görüntüsü sayısı | `86` PNG | `88` PNG | Tamamlandı |
| Siyah/karanlık kare | `0 / 86` | `0 / 88` | PASS |
| `ui_metrics` bulgu içeren anlık görüntü | `7` | `0` | DÜZELTİLDİ |
| Taşma / `<48px` hedef / Kırpma / Emoji | `0 / 0 / 0 / 0` | `0 / 0 / 0 / 0` | PASS |
| `OnboardingGuide` × `TopResourceBar` | `10` çakışma (`5` ekran) | `0` | DÜZELTİLDİ |
| `ToastBanner` × `ThumbZoneBar` (`360×740`) | Butonların arkasında gizli | Üstte açık (`toast_y=[191..233]`, modalda gizli) | DÜZELTİLDİ |
| Haritada Sude turu üstünde `CloudNudge` | Haritayı kesti | Bastırıldı (`vis=false`) | DÜZELTİLDİ |
| Sude turu doğal bitiş ve dönüş | Sürücü duraklamış | PASS (`GoalPill` + `Atölyeye Dön` + ok) | PASS |
| Ertelenmiş kriz -> atölyeye dönüş | Soft-lock | PASS (`choices=3`, `Yeşil Küf Baskını!`) | DÜZELTİLDİ |
| 12 kriz + 20 gün mevsim soak | `12/12`, Gün 7->27 | `12/12`, Gün 7->27 (`cash=174.848`, match OK) | PASS |

---

## 6. Bağımsız Otomatik Doğrulama Matrisi

Tüm Godot testleri benzersiz izole geçici `$env:APPDATA` (+ gerekenlerde `$env:PINSET_QA_PROFILE`) dizinlerinde çalıştırıldı ve `finally` bloğunda temizlendi.

| Test / Kontrol | Durum | Kesin Çıktı |
| :--- | :--- | :--- |
| `res://tests/TestRunner.tscn` | **PASS** | `=== TEST SUMMARY: PASSED=303 FAILED=0 ===` |
| `tests/guide_paths.gd` | **PASS** | `CHECK_END 254 failures 0` |
| `tests/flow_paths.gd` | **PASS** | `CHECK_END 0` |
| `tests/campaign_paths.gd` | **PASS** | `CAMPAIGN_OK 1457 clicks, day 24` (6/6 bölge `5/5`, `%100`, `rep=244`, 19/19 ders) |
| `tests/intro_paths.gd` (`1280×720` pencereli) | **PASS** | `CHECK_END 0` (`38/38`, `layout_0..4=true`). *Not: `--headless` modunda dummy pencere `64×64` olduğu için `layout_0..4` yalnızca headless'ta düşer.* |
| `tests/interaction_paths.gd` | **PASS** | `INTERACTION_OK 34` (kampanya kaydı üzerinde) |
| `tests/local_save_paths.gd` (`--write` / `--read`) | **PASS** | `PASS paused timer` / `PASS restarted cash, rack and inventory` |
| `tests/production_loop.gd` | **PASS** | `PASS saved cycle, stop, stock only, per-rack species and worker handoff` |
| `tests/dispatch_paths.gd` | **PASS** | `STATION_OK 463 checks 23 clicks` |
| `tests/expansion_paths.gd` | **PASS** | `EXPANSION_OK 302 checks 28 clicks` |
| `tests/restart_paths.gd` | **PASS** | `RESTART_END 0` |
| `tests/Run-UXAudit.ps1` (`360×740`, `390×844`, `1280×720` × `layout,first,seed,anchor`) | **PASS** | `12/12` `code=0 faults=0` |
| `node --check` (`loader.js`, `sw.js`, `field.js`, `panel.js`, `editor.js`, `downloads.js`) | **PASS** | `6/6` `EXIT=0` |
| `node tests/panel.mjs` | **PASS** | `EXIT=0` |
| `node tests/social.mjs` | **PASS** | `EXIT=0` |
| `node tests/web_handoff.cjs` | **ORTAM ENGELİ** | `MODULE_NOT_FOUND: 'playwright-core'` (yerel kurulum eksik; kod hatası değil) |
| `JSON.parse data/*.json` | **PASS** | `JSON_SUMMARY ok=13 bad=0` |
| `web/pinset_shell.html` görünür `"Godot"` | **PASS** | `0` (`$GODOT_HEAD_INCLUDE` ve `$GODOT_CONFIG` yer tutucuları hariç) |
| `U+0130` başlık eşleşmesi (`project.godot:13`, `pinset_shell.html:6,19,30`, `manifest.webmanifest:3`) | **PASS** | `5/5 exact_U0130=true` + ASCII `custom_user_dir_name` |
| `export_presets.cfg` `ev_ve_balkon_izometrik_hd` dışlama kontrolü | **PASS** | `0` eşleşme (dışlanmıyor) |
| Çalışma ağacı temizliği (geçici WAV / scratch betik) | **PASS** | Kaynak ve varlık dizinlerinde geçici dosya yok |

### Dalga 5 Mikro-Doğrulama (`#41`, `#43`, `#45` Sonrası)
- **`project.godot` doğrulaması (Node):** `L13=config/name="PİNSET — Mushroom Empire"` (`HAS_U0130=true`), `config/use_custom_user_dir=true`, `config/custom_user_dir_name="Godot/app_userdata/PINSET — Mushroom Empire"` (`CUSTOM_ASCII_I=true`).
- **`tests/local_save_paths.gd`:** `--write` -> `PASS paused timer`; `--read` -> `PASS restarted cash, rack and inventory`; diskte oluşan gerçek klasör **`ACTUAL_USERDATA_DIRS=PINSET — Mushroom Empire`** (`ACTUAL_USERDATA_ASCII_MATCH=True`).
- **`tests/dispatch_paths.gd`:** **`STATION_OK 463 checks 23 clicks`** (çıkışta aralıklı `4 ObjectDB / 2 resource` uyarısı not edildi).
- **`TitleScreen.gd` & `WorldTourOverlay.gd` probe:** `OS.get_user_data_dir()` -> `.../Godot/app_userdata/PINSET — Mushroom Empire`; `WorldTourOverlay` temiz çıkış `PROBE_TOUR_EXIT_OK=true` (`TitleScreen.gd:122,129` `48px` ayarı #41 koşusunda `1280×720` üzerinde `AUTH_BTN_MIN=(180.0, 48.0)` olarak doğrulandı).

---

## 7. Bilinen Test / Çıkış Notları ve Yayın Öncesi Hatırlatma

1. **`tests/CheckNeighborhoods.gd` içindeki 3 mevcut test kurulum uyumsuzluğu:** Bu 3 başarısızlık Dalga 3 değişikliklerinden kaynaklanmamaktadır (`BesiktasStory.gd`, `deliver_contract`, `besiktas_story.json` ve `CheckNeighborhoods.gd` dokunulmadı):
   - `L34` (`"Regular deliveries unlock the palace"`): `deliver_contract("c_saray")` `_can_dispatch_sude()` üzerinden `first_harvest_done = true` ister; test bunu `L53`'te ayarlar.
   - `L77` (`"Raisa uncovers Muhittin"`): `BesiktasStory.claim("fulya_hal")` bölge kilidinin açık olmasını ister; test `fulya_hal` bölgesini açmaz.
   - `L93` (`"Six regions and thirty completed chapters"`): Test `koyici`, `akaretler`, `meydan_iskele` ve `fulya_hal` bölgelerini açmadan 6 bölgeyi döner.
2. **Çıkışta aralıklı kaynak uyarısı (`AudioManager`):** `WorldTourOverlay.gd` `_exit_tree()` içinde tween ve kompozit doku önbelleği temizlendiğinde sahne tek başına `0` sızıntı verir. Bazı uzun koşularda `bgm_title_theme.mp3` için `AudioStreamMP3` / `AudioStreamPlaybackMP3` kaynaklı `2-4 ObjectDB` uyarısı (`AudioManager` kaynaklı, oynanışı etkilemeyen aralıklı çıkış referansı) görülebilir.
3. **Kayıtlı `active_crisis` davranışı:** `active_crisis` tasarım gereği kayıt JSON'unda serileştirilmez; küf durumu `racks[i].mold_id` olarak kalıcıdır ve yüklemeden sonra ilgili rafa tıklandığında kriz penceresi temizce yeniden açılır.
4. **Sonraki canlı yayın öncesi zorunlu adım:** Yapılan `export_presets.cfg`, `web/pinset_shell.html`, `project.godot`, GDScript, 11 yenilenmiş ses klibi ve `icon_map_besiktas.png` değişikliklerinin `https://pinsetmantar.com/game/` üzerinde görünmesi için bir sonraki yayından önce **Web dışa aktarma + `scripts/pack_web.cjs` paketleme (`ASSET_BASE_URL=https://cdn.pinsetmantar.com`, `EXCLUDE_HEAVY_FROM_PUBLISH=1`) + `scripts/upload_r2.mjs`** adımları çalıştırılmalıdır.
