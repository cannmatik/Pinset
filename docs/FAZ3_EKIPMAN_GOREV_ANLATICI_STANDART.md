# PİNSET — Faz 3 Ekipman, Görevler/Hikâyeler ve Anlatıcı/Açılış Standardı

**Sürüm:** 1.0 (Faz 3 Uygulama Kontrol Listesi)  
**Tarih:** 2026-12-19  
**Hazırlayan:** `researcher`  
**Kapsam:** Ekipman alım/kurulum akışı, Görevler Panosu & Hikâyeler yeniden tasarımı, Açılış sahnesi (`IntroCutscene`) iyileştirmesi ve kırılmaması gereken tüm otomatik test sözleşmeleri.  
**Kaynaklar (Salt-Okunur):** `scripts/ui/drawers/WorkshopDrawer.gd`, `scripts/world/MachinePlacement.gd`, `scripts/EquipmentLayout.gd`, `scripts/ui/StationCard.gd`, `scripts/ui/drawers/CodexDrawer.gd`, `scripts/ui/drawers/StoryBook.gd`, `scripts/ui/drawers/MarketStory.gd`, `scripts/IntroCutscene.gd`, `tests/station_paths.gd`, `tests/dispatch_paths.gd`, `tests/intro_paths.gd`, `tests/campaign_paths.gd` ve klonlanmış referans repolar (`cylinderclicker`, `godot-farming`, `sunset-valley`) + Stardew Valley / Disney Dreamlight Valley / Factorio desenleri.

> **Kısıt Hatırlatması (`AGENTS.md`):** `%100` piksel sanat (`TEXTURE_FILTER_NEAREST`), `ui/themes/pinset_pixel_theme.tres`, sıfır işletim sistemi emojisi, sıfır yuvarlatılmış `StyleBoxFlat` / blur shader, sıfır ham teknik terim, **yeni karakter yok** (yalnızca mevcut kadro ve mevcut NPC portreleri).

---

## 1. Eşyalar / Ekipman Akışı ("eşyalar çok saçma çalışıyordu" — Kök Neden ve Çözüm)

### 1.1. Canlı Kodda Tespit Edilen Somut Sürtünmeler

| Sorun | Dosya & Satır | Ne Oluyor? | Referans Kıyaslama |
| --- | --- | --- | --- |
| **Kör `slot = -1` başlangıcı** | `MachinePlacement.gd` L122–131, L161–167 | `begin(id)` açıldığında `slot = -1` atanıyor; oyuncu önce `"Parlayan bir yer seç"` yazısını görüp küçük bir `+` düğmesine tıklamadıkça önizleme ve yeşil **`Kur`** düğmesi **hiç görünmüyor**. | **Factorio / Stardew:** Hayalet önizleme (ghost preview) anında zeminde görünür; tek tık/onayla yerleşir, alternatif yer seçmek isteğe bağlıdır. |
| **Kurulu vs Depoda ayrımı zayıf** | `WorkshopDrawer.gd` L498–518 | Kurulu makine `"Kurulu • Yönet"` (`WoodButton`), depodaki makine `"Depodan kur • <Oda>"` (`GreenButton`) — kart üstünde göze çarpan durum rozeti (`KURULU • AKTİF` vs `DEPODA • ÇALIŞMIYOR`) yok! Oyuncu *"Satın aldım ama neden etki etmiyor?"* diyor. | **`cylinderclicker/scripts/ui/shop_panel.gd`:** Her satırda durum (`MAX` / `Lv X` / `SLOWEST` / kilitli) anında renk + etiketle ayrışır. |
| **4 adımlı karmaşa: Al → Ekip Gönder → Depo → `+` → Kur** | `StationCard.gd` L536–574 | `Alım seçenekleri` açıldığında `_buyer()` içinde `"Şimdi al ve yerleştir"` ile `"Ekibi gönderirsen..."` arasında net **hız / etki / sonuç** farkı görünmüyor; ekip gönderilince neden anında kurulmadığı karışık. | **Stardew (Robin / Clint):** Anında alım vs teslimat/bekleme farkı ilk bakışta ayrılır, satın alınan eşyanın nerede çalıştığı gösterilir. |
| **Satın alma & etki / mantar kilidi bağı kopuk** | `WorkshopDrawer.gd` L483–497 | Kart üzerinde tek satır `equipment_help(id)` var ama **hangi mantar türünü açtığı** (`unlock_mushroom`) gösterilmiyor; oysa `Mantarlar` sekmesi `Makineye Git` ile buraya atıyor! | **`godot-farming`:** Araç ve ürün bağı doğrudan görünür (`select_frame` + ikon). |
| **Taşıma modunda kendi slotunun kaybolması** | `MachinePlacement.gd` L129–130, L174–179 | `_move()` çağrıldığında `picking = true` oluyor ancak `slot` eski `-1` değerinde kaldığı için **`Kur` düğmesi kayboluyor**; oyuncu tekrar `+` noktası arıyor. | Mevcut oda içinde **ilk boş uygun slot** otomatik seçilirse (`slot != previous.slot`) `Kur` anında hazır olur. |
| **`PASSIVE` ürünlerde kafa karışıklığı** | `WorkshopDrawer.gd` L500–502, `EquipmentLayout.gd` L10 | `hand_sprayer` ve `agricultural_tariff_permit` satın alınınca doğrudan `"Etkin"` oluyor ama `"Yer kaplamaz"` notu yok. | Rozette `PASİF • ETKİN` yazmalı. |

### 1.2. Uygulanabilir Eşyalar Kontrol Listesi (`game-ux` için)
- [ ] **`MachinePlacement.gd` — Otomatik İlk Slot Seçimi (`begin()` & `_move()`):**
  - `picking == true` olduğunda `var opts := Layout.available(machine, GameState.machine_placements)` içinden mevcut `previous.get("slot", -1)` **dışındaki** ilk slotu otomatik seç (`slot = candidates[0]`).
  - Böylece hayalet önizleme (`preview = true`), `•` işareti ve yeşil **`Kur`** düğmesi **anında görünür** olur; oyuncu isterse diğer `+` noktalarına tıklayıp önizlemeyi taşır ve `Kur`'a basar.
  - **`Tray` başlığı:** `"%s • Hazır (başka + seçebilirsin)"` (eğer yalnızca 1 boş nokta varsa `"%s • Tek boş nokta seçili"`, hiç boş nokta yoksa `"%s • Bu odada boş yer yok"`).
- [ ] **`WorkshopDrawer.gd` — Net Durum Rozeti & Etkisi:**
  - Her ekipman kartı başlığında/altında net piksel durum etiketi (`BrassPill` veya renkli etiket varyasyonu):
    - Aktif pasif: `ETKİN • YER KAPLAMAZ` (`SuccessLabel`)
    - Kurulu: `KURULU • AKTİF` (`SuccessLabel`)
    - Satın alınmış ama kurulmamış: `DEPODA • ÇALIŞMIYOR` (`DangerLabel`) + belirgin yeşil **`Hemen Kur`** düğmesi (mevcut `"Depodan kur"` yerine/yanında net eylem!)
    - Ekip yolda: `YOLDA • <İsim> GETİRİYOR` (`InkMutedLabel`)
    - Kilitli: `TESİS SV.%d GEREKLİ` (`InkMutedLabel`)
  - Kart içinde 1 kısa satır **Mantar Kilidi Bağı** (eğer ilgili ekipman bir mantar türünün `equipment_ids` listesinde varsa): `"Açar: Aslan Yelesi"` vb. (tek satır, sıfır teknik jargon!).
- [ ] **`StationCard.gd` — Net 2 Seçenek (`_buyer()` & `_list()`):**
  - `Şimdi al ve yerleştir  •  X TL` (`GreenButton`) altına 1 kısa açıklama: `"Hemen odaya geçer, önizleme hazır açılır."`
  - Ekip bölümüne net başlık: `"Veya ekibe getirt (ücretsiz kurye):"` + `"Bedel şimdi ödenir; ekip dönünce Depodakiler → Hemen Kur."`
- [ ] **Körleştirici Hata Koruması:** `EquipmentLayout.available()` boş döndüğünde oyuncu boş ekranda kilitlenmesin; `tray` üzerinde net uyarı + `Kapat` çıksın.

### 1.3. Korunması ZORUNLU Ekipman Test Kontratları (`station_paths.gd`, `dispatch_paths.gd`, `campaign_paths.gd`)
1. `campaign_paths.gd` L246–254: `Alım seçenekleri` → `Şimdi al ve yerleştir` → **`current_scene.machines.choices.values()` içindeki görünür `+` düğmesine tıklayıp `await click("Kur")` yapar!**
   - **KRİTİK:** Otomatik ilk slot seçimi yapıldığında dahi **en az 1 diğer `+` noktası görünür kalmalı** (veya seçili nokta dahil tüm `choices` `visible && !disabled` olmalı; `Kur` düğmesinin tam adı **`"Kur"`** kalmalı!).
2. `station_paths.gd` L191–205: `Alım seçenekleri` → `Can gitsin` → `errands.size() == 3` → dönüşte `owned_equipment[item] == true` ve `is_equipment_active(item) == false`.
3. `dispatch_paths.gd` L242–245: `Tümü` → `İklim ve enerji` → `evaporative_pet_panel` kartı → `Şimdi al ve yerleştir` → `active_room == "fruiting_room"` ve `machines.machine == "evaporative_pet_panel"`.
4. `station_paths.gd` L84–95: `Makineye Git` → `ws._main_tab == "equipment"`, `ws._required_for == mid`, `items_grid.get_child_count() == required.size()`.

---

## 2. Görevler Panosu & Hikâyeler Yeniden Tasarımı (`CodexDrawer`, `StoryBook`, `MarketStory`)

### 2.1. Canlı Kodda Tespit Edilen Görsel & Akış Sorunları

| Sorun | Dosya & Satır | Somut Problem | Hedef (Stardew / Dreamlight Kalitesi) |
| --- | --- | --- | --- |
| **Düz buton yığını (`_home`)** | `StoryBook.gd` L129–180 | Ana sayfa üst üste metin butonları (`İşletme • ...`, `Sude arıyor...`, `+ Beşiktaş %X`, `+ Dostlar ve esnaf`) halinde; görsel odak ve kart hiyerarşisi zayıf. | **Aktif Görev Hero Kartı** en üstte tek görsel merkez: konuşmacı portresi + semt `BrassPill` + alıntı kutusu + **kalın 1 satır "Ne Yapmalısın?"** + `GreenProgressBar (X/Y)` + ödül rozeti (`+5 Ar-Ge • +1 İtibar`) + belirgin yeşil CTA. |
| **Aktif görevde konuşmacı portresi yok** | `StoryBook.gd` L224–278 (`_chapter`) | `q[1]` konuşmacı adı yazıyor ama **portre yok** (yalnızca `independent` adımında Muhittin portresi var!). | `q[1]` metninden mevcut portrelere eşleme (`Can`, `Doğa`, `Doğaç`, `Sude`, `Raisa Hoca`, `Kral Rıfkı`, `Muhittin`, `Selçuk`, `Nihat` — **yeni karakter yok!**). |
| **Semt ilerleme çubuğu eksik** | `StoryBook.gd` L159–166 | 6 semt yalnızca düz buton (`Köyiçi • 3/5`); ilerleme çubuğu, kilit/tamamlandı piksel ikonu ve 2 sütunlu masaüstü ızgarası yok. | Responsive `GridContainer` (**masaüstü 2 sütun, mobil 1 sütun**): her kartta `GreenProgressBar (X/5)`, `icon_lock_pixel.png` / `icon_check_installed.png` rozeti ve kısa durum. |
| **`_business` düz satır yığını** | `StoryBook.gd` L114–127 | Tesis görevleri düz `Label` + `Button` satırları; üstte toplam özet yok (`X/Y tamamlandı`), `icon_check_installed.png` rozeti yok. | En üstte özet ilerleme çubuğu; her tesis seviyesi için kart + `GreenProgressBar` + `icon_check_installed.png` tamamlanan rozetleri. |
| **`_history` görsel sahne eksik** | `StoryBook.gd` L465–518 | Seçilen semtin hikâyesi düz metin kartı; **arka plan semt görseli ve konuşmacı portresi yok!** | Sol/üstte küçük **semt arka plan görseli** (`assets/map/*.webp/.png` — doğrulandı!), yanında **konuşmacı portresi**, sıcak parşömen replik kutusu, `1..5` bölüm rozetleri (`ActiveTabButton` aktif). Özel bölümler (`Mührün Sırrı`, `On Üçüncü Kasa`, `Evdeki Buluşma`) vurgulu kartta! |
| **Sihirli `-1..-10` sayısal görünümler** | `StoryBook.gd` L46–82 | Kullanıcı doğrudan sayıyı görmüyor ama `-4` / `-6` / `-1` arası geçişte `"< Deftere dön"` vs `"< Görevlere dön"` vs `"Hikâyelere dön"` etiketleri tutarsız. | Üstte sabit 4 sekme (`Görevler`, `Hikâyeler`, `Tedarik`, `Arşiv`); alt görünümden dönüş etiketi her yerde net `[←] Görevlere Dön` veya `[←] Hikâyelere Dön`. |

### 2.2. Doğrulanan Mevcut Görsel Yolları (Sıfır Yeni Karakter!)
- **Semt Arka Planları (`assets/map/`):** `ihlamurdere.webp`, `koyici.png`, `akaretler.webp`, `meydan_iskele.webp`, `fulya_hal.webp`, `ortakoy.png`, `atolye_yokusu.webp`, `dikilitas.webp`, `ciragan.webp`, `barbaros.png`.
- **Konuşmacı Portreleri (`assets/nano_banana_3/`, `assets/ui/`, `assets/map/`):**
  - `Can` → `res://assets/nano_banana_3/can_buyuk_model_2k.png`
  - `Doğa` → `res://assets/nano_banana_3/doga_buyuk_model_2k.png`
  - `Doğaç` → `res://assets/nano_banana_3/dogac_buyuk_model_2k.png`
  - `Sude` → `res://assets/nano_banana_3/sude_portre.png`
  - `Raisa Hoca` → `res://assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg`
  - `Kral Rıfkı` → `res://assets/ui/kral_rifki_portre_pixel.png`
  - `Misel Muhittin` / `Muhittin` → `res://assets/map/muhittin.png`
  - `Selçuk` → `res://assets/map/selcuk.png`
  - `Nihat` → `res://assets/map/nihat.png`
  *(Eşleşmeyen mahalle esnafı adları için semt thumbnail'i + sıcak `BrassPill` isim etiketi kullanılır; yeni portre/karakter uydurulmaz!)*

### 2.3. Korunması ZORUNLU `CodexDrawer` / `StoryBook` / `MarketStory` Test Kontratları
- **`view(-1..-10)` kimlikleri:** `-1` Görevler, `-2` Tedarik, `-3` Esnaf, `-4` Bölge bölümü (`page_area`), `-5` Telefon, `-6` Hikâyeler, `-7` Arşiv, `-8` Final, `-9` On Üçüncü Kasa (`MarketStory`, `node name = "VoiceStory"`), `-10` İşletme.
- **Metod ve özellikler:** `open_story(id)`, `open_area(area)`, `set_subtab(tab_id)`, `expand(group)`, `history_turn(index)`, `focus_recording(index)`, `Recording0..4` düğme adları (`StoryBook.gd` L552).
- **Tam buton metinleri (`campaign_paths.gd` / `station_paths.gd` / `dispatch_paths.gd`):**
  - `"Görevi tamamla"` (`campaign_paths.gd` L189–190, L349, L363)
  - `"Görevi Teslim Et"` (`campaign_paths.gd` L367, L373, L376)
  - `"+   Dostlar"` ve `"+   " + NAMES[district]` (`campaign_paths.gd` L221–223 — **`story-ui` DİKKAT:** Esnaf ağacı grup butonları `"+   " + ...` metin önekini korumalı!)
  - `"Mahalle esnafı"` (`campaign_paths.gd` L222)
  - `"Açılış şartları"` (`campaign_paths.gd` L260)
  - `"Kontrata git"` (`station_paths.gd` L286)
  - `"Hikâyeler"`, `"Köyiçi   •"`, `"Hikâyelere dön"` (`station_paths.gd` L310–313)
  - `"Sude arıyor   •   On Üçüncü Kasa"`, `"Kasayı tekrar aç"`, `"Masrafı paylaş"`, `"Hesabı kapat"` (`dispatch_paths.gd` L184–207)
  - `"Fulya Hal’i aç"`, `"Rıfkı’nın telefonunu dinle"`, `"Mührü Raisa Hoca’ya göster"`, `"Muhittin’i dinle"`, `"Mühür"`, `"Patron"`, `"Çözüm"` (`dispatch_paths.gd` L165–176)
- **İlerleme matematiği:** `GameState.story.progress()` (`6 bölge × 5 adım = 100`) **asla değişmez**.

---

## 3. Anlatıcı & Açılış Sahnesi (`IntroCutscene.gd`) + Kırılmaz Assertion Listesi

### 3.1. Canlı Kodda Tespit Edilen İyileştirme Noktaları
1. **Sert arka plan kesimi (`IntroCutscene.gd` L173):** `bg_image.texture = load(...)` anında sert değişiyor; 5 sahne arasında sıcak koyu-ahşap / çapraz geçiş (`crossfade`, `0.35s`) yok.
2. **Konuşuyor göstergesi eksik (`IntroCutscene.gd` L168, L114–120):** Ses çalarken (`AudioManager._voice_player.playing`) `SpeakerPill` yanında canlı/nabızlı bir piksel ses/konuşma göstergesi (3 küçük `ColorRect` çubuğu — sıfır emoji!) yok.
3. **Boş `hint_label` (`IntroCutscene.gd` L162):** `hint_label.text = ""` olarak bırakılmış! Daktilo sürerken **`"Hızlandırmak için dokun"`**, yazı bitince **`"Devam etmek için dokun"`** (son sahnede **`"Atölyeye girmek için dokun"`**) yazmalı.
4. **Diyalog kartı girişi & sahne temposu:** Yeni sahneye geçince kart yumuşakça (`8–10 px` yukarı + alpha, `0.22s`) yerleşmeli; **`DisplayServer.get_name() == "headless"` veya `--isolated-test` varsa tüm geçişler `0.0s` (anında)** çalışmalıdır!
5. **`bg_image` motion ve 4 arkadaş sahnesi:** Sahne 1–3 ve 5 için mevcut portre/chibi sahnelemesi korunurken portre kartlarına sıcak ahşap çerçeve kontrastı + sahne 3'te 4 arkadaşın rol etiketleri rahat okunacak aralık verilebilir.

### 3.2. `tests/intro_paths.gd` Kırılmaması ZORUNLU Tüm Sert Assertion'lar (Satır Satır!)

`game-ux` `IntroCutscene.gd` veya `IntroCutscene.tscn` dosyasını düzenledikten sonra şu **16 assertion** %100 geçmek zorundadır:

| # | Assertion Adı (`intro_paths.gd`) | Tam Koşul | Kırılmaması İçin Kural |
| --- | --- | --- | --- |
| **1** | `CHECK_direct_launch` (L25) | `current_scene.scene_file_path == INTRO` | İlk açılışta `IntroCutscene.tscn` yüklenmeye devam etmeli. |
| **2** | `CHECK_mandatory_no_skip` (L28) | `skip_btn.pressed.emit()` → `not intro._transitioning` | Zorunlu ilk koşuda (`not intro_seen`) `skip_btn` geçiş tetiklememeli. |
| **3** | `CHECK_double_press` (L31) | 2 kez hızlı `next_btn.pressed` → `_scene_idx == 0` ve `dialogue_text.visible_ratio == 1.0` | `_last_press < 220 ms` debounce korunmalı; ilk basış yazıyı `1.0` yapmalı. |
| **4** | `CHECK_next` (L35) | `260ms` sonrası `next_btn.pressed` → `_scene_idx == 1` ve `not gs.intro_seen` | Normal ilerleme anında `_scene_idx`'i 1 artırmalı (`_transitioning` bloklamamalı). |
| **5** | `CHECK_continue_interrupted` (L41) | `TITLE` üzerinden devam → `_scene_idx == 1` ve `gs.cash == 3827` | `GameState.intro_checkpoint` kaydetme/yükleme davranışı bozulmamalı. |
| **6** | `CHECK_teacher_handoff` (L54) | Sahne `i == 1`'de `_on_voice_finished("narrator_1")` → **`speaker_label.text == "Raisa Hoca"`** ve `dialogue_text.text.begins_with("“Çocuklar")` | **DİKKAT:** `speaker_label.text` içine ses göstergesi ikonu/karakteri EKLEME! Ayrı bir kardeş `Control` node (`SpeakingBars`) kullan ki tam eşitlik (`== "Raisa Hoca"`) kırılmasın! |
| **7** | `CHECK_lesson_replay` (L56) | `replay.pressed` → `speaker_label.text.begins_with("Anlatıcı")` ve `dialogue_text.text.begins_with("Cevabı")` | `replay` düğme nesnesi ve `_replay_scene()` metodu korunmalı. |
| **8** | `CHECK_late_finish_ignored` (L59) | Sahne `i == 2`'de `_on_voice_finished("narrator_1")` → `speaker_label.text != "Raisa Hoca"` | `voice_id != id` kontrolü korunmalı. |
| **9** | `CHECK_layout_0..4` (L60) | `vp.encloses(next_btn.get_global_rect())` VE `vp.encloses(dialogue_card.get_global_rect())` | `dialogue_card` ve `next_btn` hiçbir sahnede (`i=0..4`) görünür alan dışına taşmamalı; animasyon offset'i testi etkilememeli (`headless`/`--isolated-test` = `0.0s`). |
| **10** | `CHECK_unique_art_and_voice` (L61) | 5 sahnede `bg_image.texture.resource_path` **5 benzersiz yol** VE 5 `voice_id` ses dosyası `> 1.0s` | **DİKKAT:** Crossfade için ikinci bir `BgNext`/`BgFade` katmanı eklense bile `bg_image.texture` her `_show_scene(i, true)` çağrısında **hemen** yeni sahnenin dokusunu tutmalı! |
| **11** | `CHECK_single_finish` (L65) | `_finish_intro()` 2 kez → `MAIN` ve `not gs.needs_intro()` | `_transitioning` kilidi korunmalı. |
| **12** | `CHECK_settings_replay` (L69) | Ayarlar'dan tekrar izle → `_scene_idx == 0` ve `skip_btn.visible` | Tekrar izlemede `skip_btn` görünür. |
| **13** | `CHECK_skip_preserves` (L72) | `skip_btn.pressed` → `gs.cash == 3827` ve `MAIN` | Atlama kaydı ezmemeli. |
| **14** | `CHECK_legacy` / `CHECK_once` (L77, L82) | Eski `intro_version = 0` → `INTRO` (`skip_btn.visible`); sonrası `TITLE` | Sürüm kontrolü korunmalı. |
| **15** | `CHECK_prevent_accidental_reset` / `CHECK_confirmation_stays_visible` (L85, L94) | Çift tıklamada `cash == 3827`, onay 5 sn sonra hâlâ aktif | `TitleScreen` davranışı bozulmamalı. |
| **16** | `CHECK_title_replay` / `CHECK_new_game` (L89, L98) | `TITLE`'dan izleme `skip_btn.visible`; yeni oyun `not skip_btn.visible`, `_scene_idx == 0` | Zorunlu/isteğe bağlı ayrımı korunmalı. |

---

## 4. Önerilen Doğrulama Sırası (Faz 3 Sonu)
1. İzole `APPDATA` ile **`TestRunner.tscn`**, **`guide_paths.gd`**, **`flow_paths.gd`**, **`campaign_paths.gd`**, **`station_paths.gd`**, **`dispatch_paths.gd`** ve **`intro_paths.gd`**.
2. **`Run-UXAudit.ps1 -Sizes 360x740,390x844,1280x720 -Phases layout`** (`faults=0`, `under48=0`, `miss=0`).
3. `AGENTS.md` kontrolü: sıfır işletim sistemi emojisi, sıfır teknik kısaltma, `TEXTURE_FILTER_NEAREST`, sıfır yeni karakter.
