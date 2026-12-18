# PİNSET — Antigravity Ajan Kuralları (Workspace Constitution)

Bu proje **Godot 4.8 (GDScript)** üzerinde geliştirilen, **Mobil (iOS/Android) + Web (HTML5/WASM) + Steam (Windows/macOS/Linux & Steam Deck)** platformlarında tek kod tabanıyla çalışan 2.5D izometrik piksel sanatlı bir mantar atölyesi ve Beşiktaş ticaret (cozy tycoon) oyunudur.

Her kod, sahne ve arayüz değişikliğinde aşağıdaki **4 Temel Yasaya** istisnasız uyulmalıdır:

## YASA 1: %100 PİKSEL SANAT ESTETİĞİ VE TÜRKÇE PİKSEL TİPOGRAFİ (Modern Web Görünümü Yasağı)
1. **Modern Vektör Font ve Bulanık Yazı Kesinlikle Yasaktır:**
   - Eski web demosundaki `Inter`, `Roboto`, `OpenSans`, `system-ui` veya Godot varsayılan modern vektör fontu **hiçbir ekranda kullanılamaz**.
   - Tüm metinlerde `res://assets/fonts/` altındaki Türkçe karakter (`ğ, Ğ, ü, Ü, ş, Ş, ı, İ, ö, Ö, ç, Ç, ₺`) tam destekli piksel fontlar (**PinsetPixel (Pixelify Sans TR)**, **Pixeloid Bold**, küçük sayaç/etiketlerde **Dogica Pixel**) kullanılır.
   - Her `FontFile` kaynağında `antialiasing = TextServer.FONT_ANTIALIASING_NONE`, `subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED`, `hinting = TextServer.HINTING_NONE` ve `multichannel_signed_distance_field = false` ayarlanmalıdır.
   - Font boyutları yalnızca fontun doğal piksel tabanının tam sayı katları olarak verilir (Pixeloid için `9, 18, 27, 36`; Dogica için `8, 16, 24`) — ara değerler (`13px`, `15px`, `21px`) pikselleri yamultacağı için **yasaktır**.
2. **Modern Uygulama Kutuları ve İşletim Sistemi Emojileri Yasaktır:**
   - Bulanık cam efektleri (`blur` shader), yumuşak vektör gölgeleri, modern oval CSS tarzı `StyleBoxFlat` kutular ve işletim sistemi emojileri (`🍄`, `⚡`, `📊`, `👥`, `♥`, `⚙`) arayüzde **kesinlikle kullanılamaz**.
   - Tüm paneller, kartlar, butonlar ve konuşma balonları `texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST` ayarlı gerçek piksel sanat dokularından (`NinePatchRect` / `StyleBoxTexture` 9-slice ahşap tabela, krem parşömen kağıdı, pirinç köşebent) oluşmalıdır.
   - Tüm ikonlar (mantar, para sikkesi, su fısfısı, mevsimler, yaprak barometre, Beşiktaş vapuru, yıldız, kalkan, ayar dişlisi) `16x16` veya `24x24` piksel sanat sprite'ları (`AtlasTexture`) olarak çizilir; özel piksel fare imleci (`custom_cursor`) kullanılır.
   - `project.godot` içinde `rendering/2d/snap/snap_2d_transforms_to_pixel = true` ve `snap_2d_vertices_to_pixel = true` daima açık tutulur.

## YASA 2: "SİMÜLASYON DERİN, ARAYÜZ SADE VE OYUNSU" (Teknik Boğuculuk Yasağı)
1. **Ana HUD'da Ham Mühendislik Terimi Yasaktır:**
   - Ana oyun ekranında, butonlarda ve birinci seviye kartlarda `WASM`, `60 FPS`, `%BE (Biyolojik Verim)`, `CO2 ppm`, `%RH`, `VPD`, `kWh`, `15 PSI`, `SAP S/4HANA`, `Cisco VLAN` gibi teknik kısaltmalar ve çıplak telemetri rakamları **gösterilemez**.
   - Tüm teknik hesaplamalar arka planda `SimManager` içinde çalışır ve `SimTranslator.gd` aracılığıyla oyuncu dostu piksel durumlara çevrilir (`Üşüyor`, `Keyifler Yerinde`, `Oda Bunaldı`, `Nem İstiyor`, `Taze Hava Lazım`).
2. **3 Katmanlı Kademeli Bilgi Sunumu:**
   - **Katman 1 (Sahne Üstü):** Sayı yerine piksel görsel ve işitsel tepki göster (piksel fısfıs damlacıkları, mantarların büyürken yaylanması, susayınca matlaşması, yeşil spor pikselleri, uçan altın sikkeler).
   - **Katman 2 (Parşömen & Ahşap Kartlar):** En fazla 1 kısa cümlelik net oyun faydası + piksel yıldız/kalkan ikonları + ortakların (Can, Doğa, Doğaç, Sude) samimi tek cümlelik esprisi.
   - **Katman 3 (Raisa Hoca'nın Mikoloji Defteri):** Gerçek mikoloji bilimi yalnızca oyuncu piksel kapaklı `Mikoloji Defteri` sekmesini açtığında isteğe bağlı koleksiyon sayfası olarak sunulur.
3. **Kademeli Açılış (Onboarding):**
   - Oyun yalnızca balkon, 2 raf ve Raisa Hoca'nın Stardew tarzı piksel portreli 3 adımlık mini etkileşimiyle (`Ek -> Fısfısla -> Hasat Et`) başlar. Alt dock sekmeleri ilk hasatla birlikte sırayla açılır.

## YASA 3: MENÜ VE ARAYÜZ DİSİPLİNİ ("Sahne %85, Arayüz %15")
1. **Tek Üst Piksel Tabela Şeridi + Tek Alt 4'lü Piksel Dock:**
   - Ekranda en fazla **1 ince üst kaynak şeridi** ve **1 alt ahşap dock** (`Atölye`, `Ekip`, `Pazar`, `Defter`) bulunur. İkinci bir telemetri barı veya kalıcı sağ komuta sütunu **yasaktır**.
2. **Sahne İçi Doğrudan Etkileşim (Diegetic UI):**
   - Menü panellerinin içinde tekrar eden "Raf #1, Raf #2..." buton ızgaraları oluşturulmaz. Ekim, fısfıs, hasat ve karantina doğrudan 2.5D sahnedeki rafın üzerinde açılan piksel çerçeveli **Dairesel Bağlam Menüsü (Radial Popup)** ile yapılır.
3. **Tekil Pencere Kuralı & Sıfır Geliştirici Kalıntısı:**
   - Aynı anda en fazla **1 ahşap/parşömen çekmece veya olay kartı** açık olabilir.
   - Sıkışık HTML tarzı tablolar yerine piksel kasa/parşömen kartları kullanılır; `JSON Kayıt` ve `Kriz Test` araçları yalnızca `OS.is_debug_build()` altında `F12` ile açılır.

## YASA 4: CROSS-PLATFORM SÖZLEŞMESİ (MOBİL + WEB + STEAM)
1. **Platform Soyutlaması (`PlatformService.gd`):** Tüm Steamworks, mobil titreşim, bulut kayıt ve çentik (`safe_area`) işlemleri `PlatformService` üzerinden geçer.
2. **Üçlü Girdi Uyumu (`InputHelper.gd`):** Mobilde `48x48+` dokunmatik alanlar ve dikey/yatay esnek yerleşim; PC/Web'de piksel özel imleç + klavye kısayolları; Steam Deck/Gamepad'de piksel seçici çerçeveli tam `focus_neighbor` zinciri ve `LB/RB` sekme geçişi zorunludur.

## YASA 5: SİSTEM VE TEMA REFERANSI (Güncel Standartlar)
1. **Marka & Tema Kaynağı:** Oyun `PINSET — Mushroom Empire` (`Pinset by Can Matik v1.0.0`) kimliğini taşır. Tüm UI `ui/themes/pinset_pixel_theme.tres` (`Jersey15` / `Jersey20` + `FontVariation spacing_space`, `WoodButton`, `GreenButton`, `ParchmentCard`, `BrassPill`) üzerinden çalışır; `web/pinset_shell.html` görünür `"Godot"` metni içermez.
2. **Mobil & Web UX Standartları:** `PlatformService.sync_responsive_viewport_scale` (`540x960` / `1280x720` / `1600x900`), tek satır `TopResourceBar`, 4 butonlu `BottomDock` + başparmak köşeleri (`Tesisler` / `Harita`), tüm kaydırılabilir listelerde `TouchScrollHelper.attach(sc)` ve modal açıkken `OnboardingGuide` gizleme kuralı zorunludur.
3. **Bulut Kayıt & Ses:** Firebase projesi `pinset-mushroom-empire` (`data/firebase_config.json` + `window.pinsetAuth` + `CloudSaveService.gd` çift yönlü Firestore senkronizasyonu) kullanılır; API anahtarları HTML'e gömülmez. Sekme/pencere odak kaybında `AudioManager` ve Web `AudioContext` izleyicisi sesi duraklatır.
4. **Detaylı Referans:** Tüm varlık yolları, autoload sözleşmeleri, test ve yayın komutları için [docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md](docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md) dosyasına uyulur.
