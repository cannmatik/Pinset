# İş Akışı 01: %100 Piksel Sanat Menü, Tipografi ve UI/UX Spesifikasyonu

Bu rehber, eski web demosundaki modern web/uygulama görünümünü (`Inter` font, CSS kutuları, sistem emojileri) tamamen kaldırıp **Stardew Valley / Dave the Diver / Potion Craft** kalitesinde sıcak bir piksel sanat arayüzü kurmak için gerekli teknik standartları tanımlar.

## 1. Piksel Renk Paleti ve `NinePatchRect` (`StyleBoxTexture`) Malzemeleri
Modern koyu gri (`slate-950`) veya neon renkler yerine sıcak **Beşiktaş Ahşap & Pirinç Atölye Paleti** kullanılır:
- **Koyu Ceviz Çerçeve Dış Kontur:** `#241208` (`1px` veya `2px` net piksel dış çizgi, yumuşak gölge yok!)
- **Ahşap Panel Gövdesi:** `#5c2e14` -> iç ışık kenarı `#8a4b24`, alt gölge kenarı `#3b1b0a`
- **Parşömen Kart Yüzeyi (Okuma Alanları):** `#f5e2b8` (iç kenar `#e2c48a`, metin rengi koyu mürekkep `#241208` — yüksek kontrast, göz yormaz)
- **Pirinç / Altın Vurgu (Aktif Sekme & Para):** `#f2b632` (parlak piksel köşe `#ffe07d`, gölge `#b57814`)
- **Mantar Yeşili (Onay / Hasat / Keyifler Yerinde):** `#3e8914` (parlak kenar `#68b82e`, kontur `#1c4207`)
- **Kiremit Kırmızısı (Kriz / Kral Rıfkı / Uyarı):** `#b83227` (kontur `#52100b`)

### `NinePatchRect` (`StyleBoxTexture`) Kuralları:
- Tüm UI kutuları `res://assets/ui/pixel_ui_atlas.png` üzerinden `region_rect` ve `texture_margin_* = 6` (veya `8`) piksel olarak dilimlenir.
- `Axis Stretch Mode` hem yatay hem dikeyde `TILE` (veya temiz düz piksel gövdede `STRETCH`) olarak ayarlanır, `CanvasItem.texture_filter = TEXTURE_FILTER_NEAREST` zorunludur.
- **3 Kareli Piksel Buton Hissi:**
  - `normal`: Üstü aydınlık, altında `2px` koyu `#241208` piksel taban yüksekliği olan buton.
  - `hover / focus`: Kenarında parlak altın `#ffe07d` `1px` piksel çerçeve (Gamepad/Steam Deck seçimi için çok net görünür!).
  - `pressed`: Alt `2px` taban kaybolur ve `content_margin_top += 2` kayarak buton gerçekten fiziksel olarak içeri çöker!

## 2. Türkçe Piksel Tipografi Kuralları (`pinset_pixel_theme.tres`)
- **Ana Gövde ve Kart Başlıkları:** `res://assets/fonts/PinsetPixel-Regular.ttf` ve `res://assets/fonts/PinsetPixel-Bold.ttf` (Türkçe `ğ, ü, ş, ı, İ, ö, ç, ₺` tam piksel uyumlu).
- **Mini Rakam / Rozet Fontu:** `res://assets/fonts/PinsetPixel-Regular.ttf`
- **Zorunlu Font Import / Resource Ayarları:**
  - `antialiasing = FONT_ANTIALIASING_NONE` (0)
  - `generate_mipmaps = false`
  - `subpixel_positioning = SUBPIXEL_POSITIONING_DISABLED` (0)
  - `multichannel_signed_distance_field = false`
  - **İzin Verilen Font Boyutları:** Yalnızca `18px` (standart gövde), `27px` (pencere/kart başlığı), `36px` (büyük vurgu) ve Dogica için `16px` (küçük etiket/fiyat). Asla `14px`, `15px`, `20px` gibi buçuklu ölçek üreten boyutlar kullanma!
  - Koyu ahşap üstündeki açık renkli piksel yazılarda okunurluğu artırmak için yumuşak gölge yerine `shadow_offset = Vector2(1, 1)` veya `Vector2(2, 2)` tam piksel sert gölge (`#241208`, blur = 0) kullan.

## 3. Sistem Emojileri Yerine Çizilecek `16x16` & `24x24` Piksel İkon Atlası
Hiçbir `Label` veya `Button` metninin içine Unicode emoji (`🍄`, `💧`, `⚡`, `📊`, `🛵`, `⚙`) yazılmaz. Bunun yerine `TextureRect` veya `Button.icon` içinde piksel ikonlar kullanılır:
- Kaynaklar: `icon_lira_coin` (altın sikke), `icon_season_spring/summer/autumn/winter`, `icon_comfort_happy/hot/cold/dry`, `icon_star_rep`.
- Alt 4'lü Dock: `icon_dock_workshop` (örs/düdüklü ve mantar), `icon_dock_team` (piksel grup portresi), `icon_dock_market` (ahşap mantar kasası & tente), `icon_dock_codex` (yeşil ciltli mikoloji defteri).
- Raf Dairesel Menüsü: `icon_seed_bag`, `icon_spray_bottle`, `icon_harvest_basket`, `icon_pinset_shield`.

## 4. Godot Sahne Ağacı (`MainHUD.tscn`) ve Responsive Yerleşim
- **Üst Piksel Şerit (`TopBar`):** Ekranın üstünde yüzen ahşap/pirinç kapsüller (`Para`, `Gün & Mevsim`, `Konfor Barometresi`, `İtibar` | Sağda: `Tesis <-> Beşiktaş Harita Tabelası`, `Hız`, `Ayarlar`).
- **Sahne Üstü Dairesel Raf Menüsü (`RadialRackMenu`):** Rafa tıklandığında tam rafın üstünde piksel çerçeveli 3-4 yuvarlak/kare piksel ikon butonuyla açılır; yan panelde asla raf listesi tutulmaz.
- **Orta/Alt Tekil Çekmece (`ActiveDrawerSlot`):**
  - Yatay ekranda (`Web / Steam / Steam Deck / Yatay Mobil`): Ortada `860x500` parşömen kaplı ahşap pencere.
  - Dikey ekranda (`Mobil Dikey`): Alttan yukarı kayan `%65` yükseklikli piksel ahşap çekmece.
- **Alt 4'lü Ahşap Dock (`BottomDock`):** `Atölye`, `Ekip`, `Pazar`, `Defter` (`LB / RB` veya `1-4` kısayol destekli).
