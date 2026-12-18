# PİNSET — Eksiksiz Cross-Platform (Mobil + Web + Steam) Godot 4.8 & Antigravity Projesi

Bu arşiv hiçbir ek kopyalama gerektirmeyen **tam donanımlı** Godot 4.8 + Google Antigravity proje klasörüdür.

## İçindekiler (100% Dahil)
1. **Tüm Görseller (`assets/nano_banana_3/` — 40 Adet 2K Dosya):**
   - `Can`, `Doğa`, `Doğaç`, `Sude` ve `Raisa Hoca` 2K büyük modeller, chibi yürüme sprite'ları, Stardew portre ve `3d-profiller/` altındaki 4 açılı (`Ön, Sağ Yan, Arka, Sol Yan` + Turnaround) modeller.
   - `ev_ve_balkon_izometrik_hd.png`, `tesis_izometrik_2k.jpg` ve `besiktas_harita_izometrik_2k.jpg`.
2. **%100 Piksel Sanat UI Paketi & Türkçe Piksel Fontlar (`assets/ui/`, `assets/fonts/`, `ui/themes/`):**
   - Türkçe karakter (`ğ, Ğ, ü, Ü, ş, Ş, ı, İ, ö, Ö, ç, Ç`) tam destekli `PinsetPixel-Regular.ttf` & `PinsetPixel-Bold.ttf` (`antialiasing = 0` piksel keskinliğinde `.import` ayarlarıyla).
   - `NinePatchRect` 9-slice ahşap ve parşömen çerçeveler, 3 durumlu (`normal/hover/pressed`) basılınca çöken piksel butonlar, piksel çelik pinset fare imleci ve modern sistem emojilerinin yerini alan **20 adet piksel ikon** (`assets/ui/icons/`).
   - Hazır bağlanmış `ui/themes/pinset_pixel_theme.tres`.
3. **Araştırma Raporunun Tamamı & 4 Kapsamlı Veri Tabanı (`docs/` & `data/`):**
   - `docs/ANTIGRAVITY_MANTAR_OYUNU_TEKNIK_REHBERI.md` (Araştırma raporunun tam metni).
   - `data/equipment_catalog.json` (**28 Ekipmanlık Tam Katalog**: El fısfısı, varil ultrasonik sisleyici, selülozik pet panel su perdesi, split chiller, HEPA taze hava fanı, IoT gece tarifesi panosu, tarımsal abonelik, dizel jeneratör, soğuk kireç varili, 65-82°C buhar varili, saman kıyıcı/nem ölçer, 15L ve 120L düdüklü, 15 PSI otoklav+poşetleme, Faz III harç tüneli & 60-71°C cook-out, ispirto ocağı & çelik pinset, SAB, manyetik karıştırıcılı sıvı kültür, HEPA H14 laminar flow, pozitif basınçlı temiz oda & Cordyceps pembe LED, 25 günlük biyoreaktör, 10 cm beton+kemirgen teli, 35-mesh sineklik, FFP3 maske dolabı, +2°C soğuk hava deposu, kurutma fırını, Freeze-Dry liyofilizatör, çift yönlü ekstraksiyon & misel deri presi).
   - `data/mushrooms_and_substrates.json` (**10 Mantar Türü** + **7 Substrat Formülü**, Aralık 2026 TL fiyatları ve hem arka plan simülasyon matematiği hem de sade oyuncu metinleri + Mikoloji Defteri notları).
   - `data/crises_pests_and_economy.json` (**14 Küf, Zararlı, Yanlış Alarm [Metabolit & Tüylü Ayak] ve Makroekonomi Olayı**: EPDK Nisan 2026 elektrik tarifeleri, 5957 Hal Yasası %12.6 kesinti vs B2B sıcak satış, 2026 işçi vardiya maliyetleri ve Kral Rıfkı dampingi).
   - `data/besiktas_characters_and_quests.json` (6 gerçek Beşiktaş bölgesi, 20 sokak kavşağı & 28 yol bağlantısı, 5 karakter, Raisa Hoca dostluk kademeleri ve gurme şef/ihracat kontratları).
4. **Çalışan Godot 4.8 Çekirdeği & Cross-Platform Çıktı Profilleri (`project.godot`, `export_presets.cfg`, `autoload/`, `scenes/Main.tscn`):**
   - Windows/macOS/Linux (Steam & Steam Deck), Web (Tek iş parçacıklı WASM) ve Mobil (Android `.aab` & iOS) export profilleri hazır.
5. **Antigravity Ajan Kuralları (`.agents/mcp_config.json`, `AGENTS.md`, `.agents/workflows/`, `ANTIGRAVITY_MASTER_PROMPT.md`).**

## Nasıl Başlanır?
1. Arşivi bir klasöre çıkartın.
2. İsteğe bağlı açık kaynak Godot eklentilerini ve `godot-ai` MCP sunucusunu kurmak için `scripts/install_libraries.sh` (macOS/Linux) veya `scripts/install_libraries.ps1` (Windows) çalıştırın.
3. Klasörü doğrudan **Godot 4.8** ve **Google Antigravity** ile açıp `ANTIGRAVITY_MASTER_PROMPT.md` içindeki Master Prompt'u yapıştırın!
