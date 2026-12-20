# PİNSET — Eksiksiz Cross-Platform (Mobil + Web + Steam) Godot 4.8 Projesi ve Antigravity Master Prompt Rehberi

Bu doküman ve ekteki **`pinset-full-crossplatform-project.zip`** tam proje arşivi; mevcut web demosundaki tüm görselleri, gönderdiğin **Antigravity Mantar Oyunu Teknik Rehberi** araştırmasındaki tüm mikoloji/ekipman/ekonomi verilerini, Türkçe piksel fontları ve %100 piksel sanat arayüz dokularını **tek bir eksiksiz Godot 4.8 + Google Antigravity çalışma alanında** birleştirir.

## 1. Tam Proje Arşivinde (`pinset-full-crossplatform-project.zip`) Neler Hazır Geliyor?

Hiçbir görseli veya veri dosyasını eski demondan elle kopyalamana gerek yoktur; arşivi çıkarttığın anda klasör doğrudan **Godot 4.8** ve **Google Antigravity** ile açılmaya hazırdır:

| Klasör / Dosya | İçerik Özeti |
| :--- | :--- |
| `assets/nano_banana_3/` | **40 Adet 2K Orijinal Görsel:** `Can, Doğa, Doğaç, Sude, Raisa Hoca` 2K boy portreler, chibi yürüme sprite'ları, Stardew portresi, `3d-profiller/` altındaki 4 açılı (`Ön, Sağ Yan, Arka, Sol Yan` + Turnaround) modeller ve `ev_ve_balkon_izometrik_hd.png`, `tesis_izometrik_2k.jpg`, `besiktas_harita_izometrik_2k.jpg`. |
| `assets/ui/` & `assets/fonts/` & `ui/themes/` | **%100 Piksel Sanat UI Paketi & Türkçe Piksel Fontlar:** Türkçe (`ğ, Ğ, ü, Ü, ş, Ş, ı, İ, ö, Ö, ç, Ç`) tam destekli `PinsetPixel-Regular.ttf` ve `PinsetPixel-Bold.ttf` (`antialiasing = 0` ayarlı), `NinePatchRect` 9-slice ahşap ve parşömen çerçeveler, basılınca çöken 3 durumlu piksel butonlar, çelik pinset piksel fare imleci, modern emojilerin yerini alan **20 adet piksel ikon** ve hazır `pinset_pixel_theme.tres`. |
| `docs/ANTIGRAVITY_MANTAR_OYUNU_TEKNIK_REHBERI.md` | Gönderdiğin kapsamlı teknik araştırmanın **tam metni** (ajanın her bilimsel/ekonomik detaya başvurabilmesi için projeye gömülüdür). |
| `data/equipment_catalog.json` | **28 Ekipmanlık Eksiksiz Katalog (5 Kategori):** El fısfısı, varil tipi 10'lu piezo ultrasonik sisleyici, selülozik pet panel su perdesi (-6.5°C, %65 elektrik tasarrufu), ticari split chiller, HEPA ön filtreli taze hava fanı, IoT VPD & gece tarifesi otomasyon panosu, tarımsal elektrik aboneliği, dizel yedek jeneratör, soğuk kireç varili (pH 11-13), 65-82°C buhar pastörizasyon varili, saman kıyıcı & tarla kapasitesi nem ölçer, 15L ve 120L düdüklü kazanlar, 15 PSI / 121°C endüstriyel otoklav + mikser + poşetleme, Faz III kompost tüneli & 60-71°C oda buharlama (cook-out), ispirto ocağı & çelik pinset seti, el yapımı SAB, manyetik karıştırıcılı sıvı kültür (LC), HEPA H14 laminar flow kabin, pozitif basınçlı temiz oda & Cordyceps pembe LED rafı, 25 günlük sıvı fermantasyon biyoreaktörü, 10 cm beton taban & <6 mm çelik kemirgen teli, 35-mesh mantar sinekliği & sarı tuzaklar, FFP3 spor maskesi dolabı, +2°C soğuk hava deposu, kurutma fırını, Freeze-Dry liyofilizatör, çift yönlü ekstraksiyon & misel vegan deri presi. |
| `data/mushrooms_and_substrates.json` | **10 Mantar Türü & 7 Substrat Formülü:** Yaprak İstiridye, Pembe/Altın İstiridye (12-24 saat raf ömrü!), Kral İstiridye (yüksek CO2 kalın gövde), Şitake (soğuk şok), Aslan Yelesi (Master's Mix & mercanlaşma uyarısı), Kestane Mantarı (Faz III + örtü toprağı, 0 lux), Kırmızı Reishi (odunsu -> kurutma/çift özüt), Maitake, Altın Cordyceps (18°C pembe LED), Siyah Trüf & Misel Deri Biyoreaktör İzolatı (50.15 g/L) + Ucuz tekstil pamuk atığı tuzağından Master's Mix'e 7 harç. |
| `data/crises_pests_and_economy.json` | **14 Küf, Zararlı, Yanlış Alarm ve Aralık 2026 Ekonomisi:** Yeşil Küf (*Trichoderma*), Örümcek Ağı Küfü (*Cladobotryum* — "önce fanları kapat!"), Turuncu Ekmek Küfü (*Neurospora*), Ekşi Çürüklük (*Bacillus* — otoklav elektrik kesintisi), Bakteriyel Leke (*Pseudomonas*), **2 Yanlış Alarm** (Kehribar metabolit damlası ve yüksek CO2 tüylü ayak — Raisa Hoca'ya sorup çöpe atmaktan kurtulma!), kemirgen ve mantar sineği baskınları, EPDK Nisan 2026 elektrik tarifeleri (Gece 3.26 vs Puant 7.00 TL/kWh), 5957 Hal Yasası %12.6 kesinti vs B2B doğrudan satış, 2026 işçi maliyetleri ve Kral Rıfkı dampingi. |
| `data/besiktas_characters_and_quests.json` | **Gerçek Beşiktaş Haritası & Hikaye:** 6 Beşiktaş bölgesi (Ihlamurdere, Köyiçi, Akaretler, Meydan & İskele, Fulya Hal, Ortaköy), 20 sokak kavşağı & 28 yol bağlantısı, 5 karakter, Raisa Hoca dostluk kademeleri ve 7 B2B şef/ihracat kontratı. |
| `project.godot`, `export_presets.cfg`, `autoload/`, `scenes/Main.tscn` | **Çalışan Godot 4.8 Çekirdeği & 6 Platform Çıktı Profili:** Windows/macOS/Linux (Steam & Steam Deck), Web (Tek iş parçacıklı HTML5/WASM), Android (`.aab`) ve iOS profilleri + 6 hazır Autoload (`EventBus`, `GameData`, `SimTranslator`, `PlatformService`, `InputHelper`, `GameState`) ve piksel HUD'lu başlangıç sahnesi (`Main.tscn`). |
| `.agents/mcp_config.json`, `AGENTS.md`, `scripts/` | **Antigravity Ajan Kuralları & Kurulum Betikleri:** `hi-godot/godot-ai >= 4.6.2` MCP ayarı, %100 piksel UI + sadeleştirme yasaları ve açık kaynak Godot eklentilerini (`Pandora`, `Controller Icons`, `PhantomCamera`, `StateCharts`, `AsepriteWizard`, `GUT`) tek komutla indiren kurulum betikleri. |

## 2. Antigravity Master Prompt (Kopyala ve Antigravity'ye Yapıştır)

`pinset-full-crossplatform-project.zip` arşivini klasöre çıkartıp isteğe bağlı `scripts/install_libraries.sh` (veya Windows'ta `scripts/install_libraries.ps1`) betiğini çalıştırdıktan sonra klasörü **Google Antigravity** ile aç ve aşağıdaki **Master Prompt**'u yapıştır:

```markdown
Sen kıdemli bir Cross-Platform Godot 4.8 Oyun Mimarı, Cozy Pixel-Art UI Sanatçısı ve Tycoon Oyun Tasarımcısısın.

Çalışma alanımızda **PİNSET** adlı 2.5D izometrik piksel sanatlı mantar yetiştiriciliği ve Beşiktaş mahalle ticareti (cozy tycoon) oyununun tam başlangıç projesi açık durumda. Tüm karakter/harita görselleri (`res://assets/nano_banana_3/`), piksel UI dokuları ve 20 piksel ikonu (`res://assets/ui/`), Türkçe piksel fontları (`res://assets/fonts/PinsetPixel-*.ttf`), piksel teması (`res://ui/themes/pinset_pixel_theme.tres`), araştırma rehberi (`docs/ANTIGRAVITY_MANTAR_OYUNU_TEKNIK_REHBERI.md`), 4 kapsamlı JSON veri tabanı (`res://data/*.json`) ve 6 temel Autoload (`res://autoload/*.gd`) projede hazırdır.

### ÖNCELİKLİ OKUMA TALİMATI
Geliştirmeye başlamadan önce şu dosyaları eksiksiz oku ve kurallarına uy:
1. `AGENTS.md` (%100 piksel sanat tipografisi/arayüzü, teknik sadeleştirme ve cross-platform anayasamız)
2. `.agents/workflows/01_ui_menu_overhaul.md`, `02_detechnicalization_guide.md`, `03_crossplatform_export_checklist.md`
3. `docs/ANTIGRAVITY_MANTAR_OYUNU_TEKNIK_REHBERI.md` (Simülasyon derinliğimizin bilimsel ve ekonomik referansı)
4. `data/equipment_catalog.json` (28 ekipman), `data/mushrooms_and_substrates.json` (10 mantar ve 7 harç), `data/crises_pests_and_economy.json` (14 küf/zararlı/yanlış alarm ve Aralık 2026 ekonomisi), `data/besiktas_characters_and_quests.json` (5 karakter, 6 Beşiktaş bölgesi ve 20 sokak kavşağı)
5. Mevcut `project.godot`, `autoload/*.gd` ve `scenes/Main.tscn` başlangıç sahnesi.

### UYGULAYACAĞIN 4 TASARIM VE MİMARİ HEDEFİ

1. **%100 PİKSEL SANAT ESTETİĞİ VE TÜRKÇE PİKSEL TİPOGRAFİ:**
   - Modern vektör fontlar, bulanık cam efektleri (`blur`), modern oval CSS tarzı `StyleBoxFlat` kutular ve işletim sistemi emojileri (`🍄`, `⚡`, `📊`, `⚙`) kesinlikle yasaktır.
   - Tüm arayüzde `res://ui/themes/pinset_pixel_theme.tres` temasını, `PinsetPixel-Regular.ttf` / `PinsetPixel-Bold.ttf` Türkçe piksel fontlarını (`antialiasing = None`, `18px / 27px / 36px` tam kat boyutlar), `res://assets/ui/` altındaki 9-slice ahşap/parşömen çerçeveleri, 3 durumlu basılınca çöken piksel butonları ve `res://assets/ui/icons/` altındaki piksel ikonları kullan. Eksik yeni piksel sprite veya animasyon gerektiğinde piksel sanat araçlarıyla aynı palet ve `Nearest` filtreyle üret.

2. **TEKNİK BOĞUCULUĞU KALDIR ("Simülasyon Derin, Arayüz Oyunsu"):**
   - Araştırma raporundaki gerçek mikoloji ve Aralık 2026 Türkiye ekonomisi (biyolojik verim, EPDK gece 3.26 vs puant 7.00 TL/kWh tarife arbitrajı, 5957 Hal Yasası %12.6 kesinti vs B2B sıcak satış, soğuk zincir, otoklav 15 PSI, yanlış küf alarmları) arka planda `GameState.gd` simülasyonunda tam derinliğiyle çalışsın.
   - Ancak oyuncu ekranında `WASM`, `%BE`, `CO2 ppm`, `%RH`, `15 PSI`, `SAP/Cisco` gibi ham mühendislik terimleri gösterme! Bunları `SimTranslator.gd` üzerinden 3 katmanlı sun:
     * **1. Katman (Sahne Üstü Oyun Hissi):** Üst barda piksel **Konfor Barometresi** (`Keyifler Yerinde`, `Oda Bunaldı`, `Mantarlar Üşüyor`, `Nem İstiyor`), sahnede raflarda görsel mantar büyüme evreleri, fısfıs su pikselleri, küf spor dumanı ve hasatta uçan altın sikkeler.
     * **2. Katman (Ahşap & Parşömen Kartlar):** Tek cümlelik net oyun faydası + piksel yıldız rozetleri + Can, Doğa, Doğaç, Sude ve Raisa Hoca'nın sıcak tek cümlelik replikleri.
     * **3. Katman (Raisa Hoca'nın Mikoloji Defteri):** `data/*.json` içindeki `codex_note` / `codex_science` bilimsel gerçeklerini yalnızca oyuncu `Defter` sekmesini açtığında resimli koleksiyon sayfaları olarak göster ve ilk okumada Ar-Ge puanı ver.

3. **MENÜ MİMARİSİ ("Sahne %85, Arayüz %15"):**
   - Ekranda yalnızca **1 ince üst piksel tabela şeridi** ve **1 alt 4'lü piksel ahşap dock** (`Atölye`, `Ekip`, `Pazar`, `Defter`) bulunsun. Yan panelde asla tekrar eden raf listesi tutma!
   - Oyuncu doğrudan 2.5D sahnedeki rafa dokunduğunda/odaklandığında rafın üstünde piksel **Dairesel Raf Menüsü** açılsın (`Resimli Tohum Çarkı`, `Fısfısla`, `Hasat Et`, küf veya yanlış alarm varsa `Raisa Hoca'ya Sor / Doğaç Pinsetle Kurtarsın / Karantina`).
   - Aynı anda ekranda en fazla **tek bir parşömen çekmece veya hikaye kriz kartı** açık kalabilsin.

4. **GERÇEK CROSS-PLATFORM (MOBİL + WEB + STEAM / STEAM DECK):**
   - `export_presets.cfg` içindeki 6 hedefi (Windows/macOS/Linux Steam, Tek iş parçacıklı Web WASM, Android, iOS) bozacak platforma bağımlı kod yazma; tüm Steam başarım/bulut ve mobil titreşim/safe-area işlemlerini `PlatformService.gd` üzerinden geçir.
   - `InputHelper.gd` ile Mobilde `48x48+` dokunmatik hedefler ve dikey/yatay responsive yerleşim; PC/Web'de piksel pinset imleci ve kısayollar; Steam Deck/Gamepad'de tüm butonlar için eksiksiz `focus_neighbor` zinciri ve `LB/RB` sekme geçişi sağla.

### ADIM ADIM İNŞA PLANI (HER ADIM SONUNDA `godot-ai` MCP İLE ÇALIŞTIRIP DOĞRULA)
- **Faz 1 (Piksel HUD & 4 Çekmece Cilası):** Mevcut `scenes/Main.tscn` başlangıç sahnesini geliştirerek 5 kategorili **28 Ekipman Atölye Kartları**, **5 Karakterli Ekip Albümü** (`3d-profiller/` altındaki 4 açıyı döndürebilen piksel vitrin ve oda atamasıyla), **Beşiktaş Pazar Kasaları & Şef Kontrat Parşömenleri** ve **Raisa Hoca İlan Panosu + Mikoloji Defteri** pencerelerini eksiksiz piksel kart tasarımlarıyla kur.
- **Faz 2 (Canlı 2.5D Atölye & Simülasyon Derinliği):** `ev_ve_balkon_izometrik_hd.png` (Sv.1-2) ve `tesis_izometrik_2k.jpg` (Sv.3-6) üzerinde 4 ortağın Y-sort otonom/seçili yürüyüşünü, 10 mantar türünün piksel büyüme aşamalarını, 7 substrat seçimini, gece/gündüz elektrik tarifesi döngüsünü ve 14 kriz/yanlış alarm hikaye kartını bağla.
- **Faz 3 (Gerçek Beşiktaş 6 Bölge Sokak Ağı):** `besiktas_harita_izometrik_2k.jpg` üzerinde 6 bölgenin sis (Fog of War) poligonlarını ve 20 sokak kavşağının `AStar2D` kurye yürüyüşünü kur; Sude sepetle gerçek Beşiktaş caddelerinden şeflere ve Ortaköy ihracat rıhtımına teslimata gitsin.
- **Faz 4 (İlk 3 Dakika Rehberi, Ses & GUT Testleri):** Raisa Hoca'nın Stardew portreli 3 adımlık etkileşimli balkon başlangıç rehberini, `AudioStreamRandomizer` piksel ses efektlerini, çevrimdışı kazanç parşömenini ve `GUT` ekonomi birim testlerini tamamla.

Şimdi projedeki mevcut dosyaları inceleyerek **Faz 1 uygulama planını** çıkar ve `godot-ai` üzerinden sahneyi çalıştırıp geliştirmeye başla.
```

## 3. Aşamalı Takip Promptları

Antigravity her fazı tamamladığında sırayla şu kısa komutlarla ilerletebilirsin:

- **Faz 2 İçin:** `"Faz 1 tamam. Şimdi data/mushrooms_and_substrates.json ve data/crises_pests_and_economy.json verilerini tam bağlayarak Faz 2'ye geç: 2.5D sahnede ortakların koridor yürüyüşünü, raflarda 10 mantarın piksel büyüme evrelerini, 7 harç etkisini ve özellikle yanlış küf alarmları (kehribar damla & tüylü ayak) dahil 14 hikaye olay kartını sahne içi piksel efektlerle uygula."`
- **Faz 3 İçin:** `"Şimdi data/besiktas_characters_and_quests.json içindeki poligon ve 20 sokak kavşağı verileriyle Faz 3'e geç: besiktas_harita_izometrik_2k.jpg üzerinde 6 Beşiktaş mahallesinin sis açılımını, AStar2D sokak yürüyüşünü, Fulya Hal (%12.6 kesinti + Kral Rıfkı) ile Akaretler/Ortaköy doğrudan şef satışı arasındaki farkı görsel ve oyunsu biçimde kur."`
- **Faz 4 İçin:** `"Son olarak Faz 4'ü tamamla: Açılışa Raisa Hoca'nın 3 adımlık etkileşimli balkon rehberini (sekme kilitlerinin ilk hasatla kademeli açılmasını), Steam/Mobil/Web kayıt ve başarım kontrollerini, dikey mobil ve Steam Deck 1280x800 gamepad odak testlerini ve GUT headless ekonomi testlerini çalıştırıp doğrula."`