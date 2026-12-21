> **Arşiv · v2.0** Bu dosya önceki taslakları belgeler. Güncel logo ve uygulamalar için [marka kılavuzunu](SOSYAL_LOGO_REHBERI.md) ve [yerel dosya kataloğunu](../brand/index.html) kullanın.

# Pinset Mantar — 2026 Marka Kimliği, Negatif Alan Logo Bilimi, Çift Paletli Tasarım Sistemi ve Proje Entegrasyon El Kitabı (v2.0 · Full Brand Kit)

**Sürüm ve Tarih:** `v2.0` (Kilitli `v1_final_b` Negatif Alan Amblemi · Çoklu Renk Varyasyonlu Full Brand Kit · Faz 1 Gurme & Faz 2 Tıbbi Mikoloji) · `20 Aralık 2026`  
**Çatı Marka:** **Pinset Mantar — Gurme & Tıbbi Mikoloji** (`https://pinsetmantar.com/` · Instagram `@pinset.mantar` · TikTok `@pinset.mantar` · YouTube `Pinset Mantar` / `@PinsetMantar`)  
**Alt Kampanya (`%20`):** *“Pinset Mantar Sunar: Piksel Hasat Oyunu”* (`PİNSET — Mushroom Empire` · `https://pinsetmantar.com/game/`)  
**Taslak ve Canlı Koruma Kilidi:** Bu el kitabı ve bağlı 6 teslimat klasörü (`dist/pinset_mantar_2026_taslak_v2/01..06`), hiçbir canlı üretim dosyasına (`site/`, `brand/`, `web/`, `builds/`) dokunulmadan hazırlanmış eksiksiz kurumsal marka, animasyon, site önizleme ve proje entegrasyon referansıdır.

---

## Yönetici Özeti

Pinset Mantar’ın canlı dijital varlıkları ve sosyal medya kanalları üzerinde yürütülen kapsamlı denetim, markanın büyümesinin önünde iki temel görsel ve stratejik engel bulunduğunu ortaya koymuştur:

1. **Kanallar Arası Kimlik Bölünmesi (*Cross-Channel Incongruence*):** `pinsetmantar.com` web vitrini editoryal serif tipografisiyle güvenilir bir ticari üretici hissi verirken, sosyal medya kanalları ahşap balkon tabelalı piksel rozet ve dört metin kutulu hareketsiz piksel slaytlar nedeniyle dışarıdan bağımsız bir oyun kanalı veya ev hobisi gibi algılanmaktadır.
2. **Görsel Karmaşıklık ve Ürün Evrimi İhtiyacı:** Çok sayıda iç lamel çizgisi barındıran kalabalık mantar illüstrasyonları küçük boyutlarda görsel gürültü üretmekte; ayrıca markanın **Faz 1 Taze Gurme Mantar** üretiminden **Faz 2 Tıbbi ve Fonksiyonel Mikoloji** (Aslan Yelesi, Reishi, Cordyceps ekstrakt ve kapsül serisi) evresine uzanacak eczacı (*apothecary*) zarafetini taşıyamamaktadır.

**2026 Marka Sistemi v2.0 (Full Brand Kit)** bu iki sorunu tek çatı altında çözer:

- **Kilitli `v1_final_b` Negatif Alan (`"P + Mantar"`) Amblemi:** İç lamel kalabalığı tamamen arındırılmış; yalnızca **3 pürüzsüz geometrik-organik parçadan** (sol üst Reishi kiremidi hilal, sağ alt koyu hilal ve iç badem çekirdeği) oluşan negatif alan amblemi kilitlenmiştir. Gestalt şekil-zemin tamamlamasıyla beyaz/açık negatif alan aynı anda hem **organik mantar şapkası ve sapını**, hem zarif bir **`P`** harfini hem de ilk filizi kavrayan *pinset* hassasiyetini `16 px` sekme ikonundan `4096 px` baskıya kadar lekesiz okutur.
- **Çift Paletli Çoklu Renk Sistemi (`Apothecary Atelier` + `Forest & Amber Heritage`):** Ana amiral gemisi **Apothecary Atelier** paleti (`#1A1816` Espresso, `#F2ECE1` Ham Keten, `#3D5245` Botanik Adaçayı, `#A44A28` Reishi Kiremidi ve `#C8A97E` Şampanya Pirinç) ile mevcut web altyapısıyla tam uyumlu **Forest & Amber Heritage** paleti (`#0E2922`, `#F3EEDF`, `#F5BF7B`, `#8A4B08`, `#42574D`) W3C DTCG `2025.10` token mimarisinde birleştirilmiş; **6 küratörlü logo renk varyasyonu** üretilmiştir.
- **2 Fazlı Ticari Ürün Mimarisi + `%80 / %20` Branded House:** Tüm temas noktalarında ağırlık **`%80` Gurme & Tıbbi Mikoloji Çatı Kimliği** (Faz 1 Taze İstiridye/Şiitake kraft serisi -> Faz 2 UV korumalı amber cam tıbbi/fonksiyonel mikoloji serisi) ve **`%20` Piksel Hasat Oyunu Alt Kampanyası** (`/game/`) olarak sabitlenmiştir.

---

## 1. Proje Mimarisi ile 2026 Marka Sistemi v2.0 Eşleşmesi

```mermaid
flowchart TD
  BrandHouse["Pinset Mantar Cati Kimligi: Gurme ve Tibbi Mikoloji (%80 Ana Marka / %20 Oyun Kampanyasi)"]
  BrandHouse --> PhaseRoad["Faz 1: Taze Gurme Kraft Seri -> Faz 2: UV Amber Cam Tibbi ve Fonksiyonel Mikoloji"]
  BrandHouse --> SiteLayer["site/ (pinsetmantar.com, field.css Cift Palet, /urunler/, /uretim/, /tesisimiz/, /gunluk/)"]
  BrandHouse --> GameLayer["web/ + Godot 4.8 (/game/ Piksel Hasat Oyunu - Piksel Tema Tam Izole)"]
  BrandHouse --> BrandDir["brand/ (.gdignore Korumali 4K SVG+PNG+WebP) + Cloudflare R2 CDN"]
  BrandHouse --> StudioLayer["web/admin/social-studio/ (Komuta Merkezi v2 - 6 Sekme + 15 Netlify Function)"]
  BrandHouse --> VideoLayer["pinset-video-factory/ (Gercek Kamera + Canli Oynanis + Temmuz 2026 Ban Kalkani)"]
```

### 1.1 Dört Katmanlı Tasarım ve Ses Tonu (`Primer` & `Carbon` Modeli)

| Mimari Katman | Kod ve Klasör Karşılığı | Görsel ve Hareket Dili | Marka Sesi (`Voice & Tone`) |
| :--- | :--- | :--- | :--- |
| **`core/`** | `01_Tokens_ve_CSS_Yamasi/tokens.json`, `02_Logo_ve_Favicon_SVG_Paketi/*` | `v1_final_b` 3 parçalı negatif alan amblemi; `Apothecary` + `Forest` çift palet; `Newsreader` + `Manrope` | Net, dürüst, bilimsel, gıda güvenliği ve saflık odaklı |
| **`marketing/`** | `site/index.html`, `/gunluk/`, `03_Nano_Banana_3_Sosyal_Medya_Gorselleri/*` | `Expressive Motion` (`180–240 ms`), gerçek makro mantar, ham keten/taş dokusu ve kurucu portreleri | Zanaatkâr, bilgili, iştah açıcı, abartısız uzman dili |
| **`product/`** | `/urunler/`, `/uretim/`, `/tesisimiz/`, `04_Ambalaj_ve_B2B_Mockuplari/*` | `Productive Motion` (`120–160 ms`), `tabular-nums`, WCAG 2.2 `2.4.13` odak halkası, Faz 1/Faz 2 rozetleri | Ölçülebilir, Türk Gıda Kodeksi uyumlu, güvenilir B2B ve eczacı dili |
| **`campaign/game/`** | `web/pinset_shell.html`, Godot `4.8` (`scenes/`, `scripts/`, `ui/themes/pinset_pixel_theme.tres`) | Piksel sanat estetiği yalnızca `/game/` tuvali ve `%20` oyun duyuru kartları içinde izole | Samimi, keşifçi, ücretsiz topluluk ve hikâye dili |

### 1.2 Kurumsal Web Katmanı (`site/` — `pinsetmantar.com`)

- **Çift Paletli CSS Geçişi (`field.patch.css`):** Mevcut Forest & Amber Heritage açık zemin kontrast hatalarını (`#f3eedf` üzerinde `#f3bc74` `1,477:1` ve `#b8cbbd` `1,470:1`) `#8a4b08` (`5,859:1` AA) ve `#42574d` (`6,701:1` AA) ile düzeltirken; `[data-palette="apothecary"]` tema katmanıyla yeni **Apothecary Atelier** (`#1a1816` / `#f2ece1` / `#3d5245` / `#a44a28` / `#c8a97e`) görünümünü ve Faz 1 Gurme / Faz 2 Tıbbi Mikoloji rozet sınıflarını tek anahtarlamayla hazır tutar.
- **Boş Rotaların Gizlenmesi (`NN/g` Güvenilirlik Kuralı):** `/gunluk/`, `/urunler/`, `/uretim/` ve `/tesisimiz/` rotaları boş durum mesajı göstermemek için içerikleri girilene kadar üst menü ve kartlardan `hidden` ile gizlenir.
- **Eylem Hiyerarşisi (CTA Ayrımı):** Birincil dolu buton **`“Ürünler & Şef Tedariki”`** (`/urunler/`), ikincil çerçeveli buton **`“Hikâyeyi Oyna (/game)”`** (`/game/?from=site`) olarak ayrılır.
- **Ekip görselleri (`#ekip`).** Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu ve Doğa Arda eşit boyutta ekip kartlarında tanıtılır. Doğa’nın rolü tesis hazırlıklarına genel destektir. Yüksek Ziraat Mühendisi Raisa Kalkay eğitmen ve mentor olarak yer alır. Ana sayfanın açılışında dört arkadaşın oyundaki karakterleri Beşiktaş Meydanı önünde birlikte görünür.
- **Kurumsal İletişim ve OG / Favicon Ayrımı (`?v=4 -> ?v=5`):**
  - Görünür e-posta adresleri **`merhaba@pinsetmantar.com`** (genel) ve **`tedarik@pinsetmantar.com`** (şef & B2B tedarik) olarak güncellenir.
  - Kurumsal sayfalar yeni `v1_final_b` amblemli `web_og_image_1200x630.png` (veya `web_og_image_forest_1200x630.png`) paylaşım kartını ve `@media (prefers-color-scheme: dark)` destekli `/favicon.svg` paketini kullanır; logolar inline `<svg>` yerine `<img src="/site/logo-horizontal-dark.svg">` ve `<link rel="icon" href="/favicon.svg">` ile gömülür.
  - `/game/` kabuğu kendi oyun OG ve ikon kimliğini ayrı korur; `pinset.attribution.v1`, GA4 (`G-0SJPHFD1Z8`) ve `pinset-open.mjs` analitik zinciri kesintisiz çalışır.

### 1.3 Oyun Alt Kampanya Katmanı (`web/` & Godot `4.8` `/game/`)

- **Piksel Tema İzolasyonu:** `ui/themes/pinset_pixel_theme.tres` (`Jersey15`, `Jersey20`, `Pixeloid`, `Dogica`, `WoodButton`, `GreenButton`, `ParchmentCard`, `BrassPill`) yalnızca `/game/` içinde ve `%20` oyun kampanyası varlıklarında kullanılır; kurumsal sayfalara, kraft kutulara, UV amber şişelere veya gurme sosyal medya kapaklarına asla taşınmaz.
- **Sade Oyun Dili:** `SimTranslator.gd` arka plan simülasyonunu anlaşılır Türkçe oyun içi durumlara çevirir; `web/pinset_shell.html` görünür `"Godot"` metni içermez.

### 1.4 `brand/` Klasörleri, `.gdignore` Koruması ve Cloudflare R2 CDN Geçiş Haritası

- **Zorunlu `.gdignore` Kuralı:** `brand/.gdignore` ve `site/.gdignore` dosyaları `4096 px` marka dosyalarının Godot `index.pck` paketine girmesini önlediği için **asla silinmez**.
- **Cloudflare R2 CDN Kuralı:** Tüm ağır oyun parçaları ve `social/branding/*` varlıkları **`https://cdn.pinsetmantar.com`** (`pinset-game-assets`, `$0` egress, `EEUR`) üzerinden sunulur; Türkiye ISP engeli nedeniyle **`*.r2.dev` canlıda kesinlikle yasaktır**.
- **Onay Sonrası Marka Geçiş (Cutover) Eşleme Tablosu:**

| Kullanım Yüzeyi | Emekliye Ayrılacak Canlı Varlık | Kilitli `v1_final_b` Full Brand Kit Karşılığı (`02` & `03` Klasörleri) | Hedef Konum / R2 Anahtarı |
| :--- | :--- | :--- | :--- |
| **Birincil Yatay Logo** | `site/logo-koyu.svg`, `site/logo-acik.svg` (kopuk `İ` noktalı) | `logo-horizontal-{dark,light,forest-dark,forest-light,sage,white,black}.{svg,png,webp}` | `site/` ve `brand/01-kurumsal-logo/` |
| **İkonik Dikey Lockup** | Yok | `logo-stacked-{dark,light,forest-dark,forest-light,sage,gold-foil}.{svg,png,webp}` (`4096×4096`) | `brand/01-kurumsal-logo/` |
| **Kapalı Kalite Mühürleri** | `site/pinset-salkim-logo.webp` | `logo-seal-apothecary.*`, `logo-seal.*` (Forest), `logo-seal-circular-medicinal.*` (dışı şeffaf RGBA) | `brand/01-kurumsal-logo/`, kraft & amber cam etiketleri |
| **Yalın Amblem & 24px Glif** | `pinset-kurumsal-ikon-*.png` | `logo-emblem-{apothecary,forest}-{dark,light}.*`, `logo-wordmark.*`, `logo-mono-24.svg` (`24×24`) | `brand/01-kurumsal-logo/`, kaşe, nakış, fatura |
| **Sosyal Medya Avatarı** | `pinset-sosyal-rozet.png` (*Balkon Tabela*) | `logo-avatar-social.{svg,png,webp}` (`#1A1816`) + `-forest-1080.png`, `-sage-1080.png`, `-linen-1080.png` (yazısız, `%18` pay) | `brand/02-sosyal-medya-logo/` & R2 `social/branding/01-profil-logo-1024x1024.png` |
| **YouTube Banner & Filigran** | İnce PİNSET ve dört oyun karakteri. Mevcut filigran korunur. | 2560×1440 ana görsel ve 2048×1152 API sürümü. Merkezdeki 1235×338 alanda logo, slogan ve ekip yer alır. | `brand/02-sosyal-medya-logo/` ve `social/branding/02-youtube-banner-2048x1152-v4.png` |
| **Kurumsal OG & Favicon** | `pinset-mantar-paylasim.png?v=4` | `web_og_image_1200x630.png`, `web_og_image_forest_1200x630.png`, `favicon.svg`, `favicon.ico`, `manifest.json` | `site/` kök & `scripts/pack_web.cjs` (`?v=5`) |
| **Oyun Logosu & Karakterler** | `brand/03-oyun-logo/*`, `brand/04-karakter-varyantlari/*` | **Korunur** (yalnızca `/game/` ve `%20` oyun kampanyasında kullanılır; kadro kilitlidir) | `brand/03-oyun-logo/` & `brand/04-karakter-varyantlari/` |

### 1.5 Komuta Merkezi v2 (`/admin/#social`) ve Video Fabrikası (`pinset-video-factory/`) Standartları

`@PinsetMantar` YouTube kanal denetiminde tespit edilen tüm kalite ve ban riskleri (`%0,41` beğeni oranı, dört metin kutulu statik piksel slaytlar, TTS kekeleme/hece kesilmesi, ölü stüdyo boşluğu, `06:00` vs `08:00` veri çelişkisi ve toplu yükleme) aşağıdaki üretim protokolüyle kapatılmıştır:

1. **Gerçek Kamera + Gerçek Canlı Oynanış (`80 / 20`):** İçeriklerin `%80`’i gerçek kamera (`Blackmagic Camera`: `2K`, `H.265`, `100 Mbps`, saniyede `25` kare, `1/50` enstantane, `5500K`), gerçek kurucu yüzü/sesi, marketten alınan gerçek taze mantar ve Beşiktaş tesis hazırlığından; `%20`’si üstte gerçek çekim, altta canlı `pinsetmantar.com/game/` ekran kaydı akan *split-screen* formatından oluşur.
2. **Ses Miksajı ve `check-tts-qa.mjs` Denetimi:** Gerçek kamera videolarında doğal yaka mikrofonu sesi; hibrit/oyun B-roll sahnelerinde `check-tts-qa.mjs` (`gemini-transcribe-1` kelime kıyası + kulak kontrolü) onaylı `gemini-3.8-flash-tts` kullanılır. Miksaj standardı: **`-14,1 LUFS`** bütünleşik hedef, **`-6 dB`** vokal Hard Limiter + EQ/DeEsser, **`-8 dB`** SFX/Foley/ambiyans Hard Limiter ve **`-16,5` ila `-20 dB`** kurgu içi gömülü müzik.
3. **Tek Satır Altyazı ve `3. Uyarıcı Kuralı`:** Dört metin kutusu yasaktır; konuşmayla senkronize tek satır **`3–4` kelime (`25–30` karakter)** `Manrope ExtraBold` altyazı kullanılır ve ekranda fiziksel etiket/kart belirdiğinde altyazı gizlenir (`[ALTYAZI GİZLE]`).
4. **Temmuz 2026 Anti-Ban Kalkanı (`w0hwkDhw1lo`):** İnsan yüzüsüz dikey içeriklerde platform başına kesin **`MAX 1/gün`** (`≤ 18 saat` YT ön zamanlama), **4 Ban Kalkanı** (gerçek kurucu kimliği, gerçek hareket/manuel kurgu, tek konsept devamlılığı, **YouTube AI etiketi AÇIK** + **`production-proof/` / `yapım kanıt klasörü`**) ve `YT ≠ IG` platforma özgü CTA uygulanır.
5. **Kilitli 2 Fazlı Gelir Modeli:**
   - **Faz 1 (Şimdi):** `/game/` **tamamen ücretsiz (`%100` bedelsiz, sıfır ödeme duvarı, sıfır kupon)** uzun vadeli marka ve topluluk ağıdır. İlk aşama geliri IG/YT mini dizilerindeki doğal sponsorluklar (`5–8 sn`) ile `8–15 dk` yatay derleme/kamera arkası ve `12–20 dk` Beşiktaş tesis hazırlık belgesellerinden (`4.000` saat YPP) sağlanır.
   - **Faz 2 (Beşiktaş Ticari Tesisi Açıldığında):** Spunkram **4 Katmanlı Meta Hunisi + ROAS Kalkanı** (`Başabaş ROAS = 100 / Net Marj %`, `%2,5` POS, `1.000 TL` ücretsiz kargo eşiği, `+40 TL` soğuk zincir / `2.000 TL+` ücretsiz + 2 buz aküsü, Perşembe–Cuma taze kargo çıkarmama kuralı, kalıcı bez çanta/magnet eşantiyon, organikte tutmayana `0 TL`) devreye alınır.

---

## 2. Gerçeklik, Mevzuat ve Dürüstlük Sözleşmesi (Değişmez Kurallar)

1. **Gerçek Kurucu Kadro ve Eğitim Mirası:** Pinset Mantar’ın gerçek dünyadaki kurucu ortakları **Can Matik**, **Doğaç Berk Erenoğlu** ve **Sude Erenoğlu**’dur. Üç kurucu, **Yüksek Ziraat Mühendisi Raisa Kalkay** ([Anadolu Eğitim Akademisi eğitmen profili](https://www.anadoluegitimakademisi.com/egitmen/raisa-kalkay)) ile **1 yıllık mantar yetiştiriciliği eğitimini** tamamlamıştır ve şu an Beşiktaş çevresinde ticari üretim tesisi için mekân hazırlığındadır. **Doğa Arda**, Pinset Mantar ekibinin bir üyesi olarak tesis hazırlıklarına genel destek verir.
2. **Sıfır Sahte Üretim ve Açılış Öncesi Şeffaflık:** Henüz aktif ticari üretimimiz, kendi hasadımız veya satışa açık hazır stokumuz yoktur. Kurumsal metinlerde *“balkonda ürettik”*, *“evde yetiştirdik”* veya *“hemen kargo”* ifadeleri kesinlikle yer almaz (`"balkonda iki raf"` yalnızca `/game/` 1. seviye oyun kurgusudur).
3. **2 Fazlı Ticari Ürün Stratejisi ve Türk Gıda Kodeksi Uyumu:**
   - **Faz 1 (Başlangıç — Taze Gurme Seri):** İstiridye (*Pleurotus ostreatus*), Kral İstiridye (*Pleurotus eryngii*) ve Şiitake (*Lentinula edodes*) çeşitlerinde nefes alan doğal kraft + ham keten kuşaklı taze üretim, Beşiktaş şef/restoran ve seçkin perakende tedariki.
   - **Faz 2 (Genişleme — Tıbbi ve Fonksiyonel Mikoloji Serisi):** Aslan Yelesi (*Hericium erinaceus*), Reishi (*Ganoderma lucidum*) ve Cordyceps (*Cordyceps militaris*) türlerinde yüksek saflıkta kurutulmuş, toz, `60 Kapsül` UV korumalı koyu amber cam eczacı kavanozu ve `50 ml` damlalıklı sıvı ekstrakt (tinktür) serisi.
   - **Yasal ve Bilimsel Dürüstlük Sınırı:** Faz 2 tıbbi/fonksiyonel mantar iletişiminde **Türk Gıda Kodeksi Beslenme ve Sağlık Beyanları Yönetmeliği**’ne tam uyum esastır. Hiçbir hastalık önleme, tedavi etme veya iyileştirme iddiası yapılmaz; iletişim yalnızca botanik tür doğrulaması, `%100` meyve gövdesi (*fruiting body*) saflığı, dolgusuz içerik, UV amber cam koruma ve dengeli fonksiyonel beslenme kültürü üzerine kurulur.
4. **Sıfır İşletim Sistemi Emojisi ve Sıfır Ham Mühendislik Kısaltması:** Hiçbir belgede, arayüzde veya ambalajda işletim sistemi emojisi ve teknik telemetri kısaltmaları kullanılmaz.

---

## 3. Tam Tasarım Sistemi ve Multi-Colorway Full Brand Kit Referansı

### 3.1 Kilitli `v1_final_b` Negatif Alan (`"P + Mantar"`) Amblemi ve Bilimsel Dayanakları

Kullanıcı onayıyla kilitlenen **`v1_final_b`** amblemi, iç lamel çizgilerinin yarattığı görsel gürültüyü tamamen ortadan kaldırarak 7 hakemli logo bilimi ilkesini yalın bir mimari formda birleştirir:

- **3 Parçalı Negatif Alan Mimarisi (Gestalt Şekil-Zemin Tamamlaması):** Dairesel dış kontur içinde (1) sol üst **Reishi Kiremidi (`#A44A28`)** hilal yay, (2) sağ alt **Espresso (`#1A1816`) / Ham Keten (`#F2ECE1`)** hilal yay (`saat 2:30` yönünde temiz nefes açıklığıyla) ve (3) pürüzsüz **badem çekirdeği** iç boşluğu bir araya gelir. Aradaki negatif alan aynı anda hem **doğal mantar şapkası ve kıvrımlı sapını**, hem akıcı bir **`P` harfini** hem de bir filizi nazikçe tutan *pinset* ucunu oluşturur.
- **Akademik Temel:** Kategori tanımlayıcılığı ve tam **`PİNSET MANTAR`** adı (*Luffarelli, Mukesh & Mahmood, 2019, JMR*), algılanan kalite ve istikrar (*Wu, 2025, PLOS ONE*), kesintisiz `Newsreader` harf gövdesi ve **normal dolu yuvarlak `İ` noktası** (*Hagtvedt, 2011, JM*), gıda ve fonksiyonel ürün güveni sağlayan kapalı mühür çerçeveleri (*Fajardo vd., 2016, JCR*), organik kıvrım uyumu (*Henderson & Cote, 1998, JM*) ve iç çizgi kalabalığından arınmış düşük özellik karmaşıklığı (*Pieters, Wedel & Batra, 2010, JM*).
- **Matematiksel Vektör Sadakati:** `aday_02b_v1_final_b.png` ana referansından teğet-sürekli kapalı kübik Bézier eğrileriyle (`≥ %98,0` piksel örtüşme / IoU, sıfır basamaklı poligon, sıfır iç çentik) vektörleştirilmiş; `Newsreader` (`"PİNSET MANTAR"`) ve `Manrope` (`"GURME & TIBBİ MİKOLOJİ"`) yazıları saf `<path>` konturlarına dönüştürülmüştür.

### 3.2 Çift Paletli W3C DTCG `2025.10` Renk Sistemi ve Yuvarlanmamış WCAG 2.2 Matrisi

`01_Tokens_ve_CSS_Yamasi/tokens.json` dosyası marka adından bağımsız anahtarlarla hem yeni amiral gemisi **Apothecary Atelier** paletini hem de canlı web sitesiyle tam uyumlu **Forest & Amber Heritage** paletini barındırır.

#### A. Palet 1 — Apothecary Atelier (Birincil Amiral Gemisi · Gurme & Tıbbi Mikoloji)

| Primitive Anahtarı | HEX | Bağıl Parlaklık (`L`) | Rol ve Kullanım Alanı |
| :--- | :--- | :--- | :--- |
| `espresso-950` | `#1a1816` | `0.009308` | Ana koyu eczacı/stüdyo zemini, açık zemin birincil mürekkep ve rijit şef kutusu |
| `espresso-900` | `#262320` | `0.017184` | Yükseltilmiş koyu kart ve çekmece yüzeyi |
| `linen-100` | `#f2ece1` | `0.843044` | Dokulu ham keten açık yüzey, ambalaj kuşağı ve koyu zemin ana yazı rengi |
| `sage-700` | `#3d5245` | `0.074564` | Botanik adaçayı alt başlık (`GURME & TIBBİ MİKOLOJİ`), etiket cetveli ve form kenarlığı |
| `terracotta-600` | `#a44a28` | `0.129433` | Reishi kiremidi ana amblem hilali ve açık keten zemin vurgu rengi |
| `terracotta-700` | `#8e3d1e` | `0.091820` | Açık keten üzerinde küçük boy yüksek kontrastlı bakır/kiremit metin vurgusu |
| `terracotta-300` | `#e58e69` | `0.370239` | Koyu `#1a1816` espresso zemin üzerinde erişilebilir sıcak kiremit metin vurgusu |
| `brass-400` | `#c8a97e` | `0.421617` | Şampanya pirinç yaldız mühür, koyu zemin odak halkası ve premium dolu CTA |

**Doğrulanmış Yuvarlanmamış WCAG 2.2 Kontrast Oranları (Apothecary Atelier):**
- `#f2ece1` / `#1a1816` (`linen-100` / `espresso-950`): **`15,058:1`** (**AAA**)
- `#f2ece1` / `#262320` (`linen-100` / `espresso-900`): **`13,293:1`** (**AAA**)
- `#3d5245` / `#f2ece1` (`sage-700` / `linen-100`): **`7,169:1`** (**AAA** metin & `1.4.11` kenarlık)
- `#c8a97e` / `#1a1816` (`brass-400` / `espresso-950` ve tersi): **`7,952:1`** (**AAA** buton & `2.4.13` odak)
- `#e58e69` / `#1a1816` (`terracotta-300` / `espresso-950`): **`7,086:1`** (**AAA** koyu zemin vurgu)
- `#8e3d1e` / `#f2ece1` (`terracotta-700` / `linen-100`): **`6,297:1`** (**AA** yüksek marjlı metin)
- `#a44a28` / `#f2ece1` (`terracotta-600` / `linen-100`): **`4,977:1`** (**AA `≥ 4,5:1`** metin ve amblem)
- `#a44a28` / `#1a1816` (`terracotta-600` amblem yayı / `espresso-950`): **`3,025:1`** (**GEÇTİ `1.4.11` `≥ 3,0:1`** grafik öğe kontrastı)

#### B. Palet 2 — Forest & Amber Heritage (`pinsetmantar.com` Yerel Web Uyumu)

- **Ana Sabitler:** `forest-950` `#0e2922` (`oklch(25.73% 0.0358 174.02)`), `forest-900` `#142b22`, `parchment-100` `#f3eedf`, `cream-50` `#fff5df`, `amber-300` `#f5bf7b`, `amber-400` `#f3bc74`, `sage-200` `#b8cbbd`, `sage-600` `#42574d`, `copper-700` `#8a4b08`.
- **Doğrulanmış Yuvarlanmamış WCAG 2.2 Oranları:** `#fff5df`/`#0e2922` **`14,260:1`** (AAA) · `#0e2922`/`#f3eedf` **`13,324:1`** (AAA) · `#142b22`/`#f3eedf` **`12,948:1`** (AAA) · `#f5bf7b`/`#0e2922` **`9,287:1`** (`2.4.13` odak) · `#fff5df`/`scrim-photo-end` **`9,213:1`** (AAA) · `#b8cbbd`/`#0e2922` **`9,062:1`** (AAA) · `#142b22`/`#f5bf7b` **`9,025:1`** (AAA CTA) · `#f3bc74`/`#0e2922` **`9,019:1`** (AAA) · `#42574d`/`#f3eedf` **`6,701:1`** (AA) · `#8a4b08`/`#f3eedf` **`5,859:1`** (AA). *(Açık `#f3eedf` üzerinde `#f3bc74` `1,477:1` ve `#b8cbbd` `1,470:1` kesin yasaktır.)*

### 3.3 Altı Renk Varyasyonlu Full Brand Kit Envanteri (`02_Logo_ve_Favicon_SVG_Paketi/`)

Tüm kilitli `v1_final_b` dosyaları `.svg` + `4096 px` şeffaf `RGBA` `.png` + kayıpsız `.webp` olarak üretilmiştir (eski lamel çizgili hiçbir dosya klasörde bırakılmamıştır):

| Varyasyon / Grup | Dosya Adları | Renk Kodu ve Kullanım Senaryosu |
| :--- | :--- | :--- |
| **1. Apothecary Signature (Amiral)** | `logo-horizontal-{dark,light}`, `logo-stacked-{dark,light}`, `logo-emblem-apothecary-{dark,light}`, `logo-seal-apothecary`, `logo-seal-circular-medicinal` | `#1A1816` / `#F2ECE1` / `#A44A28` / `#3D5245` — Birincil kurumsal vitrin, Faz 1 keten kuşaklı kraft ve Faz 2 UV amber cam eczacı serisi |
| **2. Forest & Amber Heritage** | `logo-horizontal-forest-{dark,light}`, `logo-stacked-forest-{dark,light}`, `logo-emblem-forest-{dark,light}`, `logo-seal` | `#0E2922` / `#F3EEDF` / `#F5BF7B` / `#8A4B08` — Mevcut koyu orman yeşili web bölümleri ve botanik gurme mühür uyumu |
| **3. Botanical Sage** | `logo-horizontal-sage`, `logo-stacked-sage` | `#3D5245` Adaçayı + `#A44A28` Reishi Kiremidi — Editoryal dergi, keten baskı ve menü kartları |
| **4. Champagne Brass Foil** | `logo-stacked-gold-foil` | `#C8A97E` Şampanya Pirinç metalik yaldız — Koyu `#1A1816` şef tadım kutusu ve UV cam sıcak varak baskı |
| **5. Monochrome Light & Dark** | `logo-horizontal-white`, `logo-horizontal-black`, `logo-wordmark`, `logo-mono-24.svg` | `#F2ECE1` (koyu fotoğraf scrim üstü) & `#1A1816` (fatura, koli kaşesi, lazer kazıma, `24×24` tek renk glif) |
| **6. Sosyal Avatar (4 Renk) & PWA** | `logo_avatar_social_rgba.png`, `logo-avatar-social.{svg,png,webp}` (`#1A1816`), `-320x320.png`, `-4096.png`, `-forest-1080.png`, `-sage-1080.png`, `-linen-1080.png`, `youtube-watermark-150x150.png`, `favicon.{svg,ico}`, `apple-touch-icon.png`, `icon-{192,512}.png`, `manifest.json`, `favicon_head_snippet.html` | Tüm sosyal ağlarda **yazısız**, `%18` güvenli kenar boşluklu dairesel profil rozetleri, video köşe filigranı ve adaptif sekme ikonu |
| **7. Oyun & Sosyal Alt Marka Varyantları** | `logo-game-pixel-v1b.{svg,png,webp}` (`32×32` keskin piksel ikiz), `logo-game-icon-512.png`, `logo-game-campaign-badge.{svg,png,webp}` (`PİNSET MANTAR SUNAR · Piksel Hasat Oyunu`) + `03/ig_highlight_kapak_01..05.png` (`5× 1080×1920` Lucide 2px IG Story Highlight kapağı) | `/game/` ve `%20` oyun kampanyasında çatı markayla %100 DNA uyumlu piksel ikiz sembol + Instagram profil highlight bütünlüğü |
| **4K Marka Kit Paftaları (4 Adet)** | `brandkit_paftasi_01_logolar_ve_varyasyonlar_4k.png`, `brandkit_paftasi_02_renk_tipografi_ve_fazlar_4k.png`, `brandkit_paftasi_03_pinset_hikayesi_ve_moodboard_4k.png`, `brandkit_paftasi_04_renk_ve_font_varyasyonlari_4k.png` | `3840×2160` (`4K`) — (01) 6 renk varyasyonu & mühürler, (02) 17 W3C DTCG renk & Faz 1/2, (03) *"Pinset Ne Demek?"* hikâye & doku moodboard, (04) 6 küratörlü Renk × Türkçe SIL-OFL Font eşleşmesi |

### 3.3.1 `P` Harfinden Logoya Dönüşüm Animasyonu ve Zararsız Site Önizleme Paketi (`06_Site_Onizleme_ve_Animasyon_Paketi/`)

- **Figure-Ground (`P → Pinset Logo`) Animasyon Seti:** Editoryal `P` harfinin üç pürüzsüz organik parçanın sarmasıyla pozitif mürekkepten negatif alana geçerek yükselen mantar filizine (*pinset*) dönüştüğü 4,8 saniyelik kurumsal açılış/kapanış paketi:
  - `pinset_p_to_logo_morph.svg` (tarayıcıda ve Drive'da kendi oynayan saf SVG/CSS döngüsü)
  - `pinset_p_to_logo_morph.html` (Apothecary / Forest / Ham Keten canlı tema değiştiricili interaktif oynatıcı)
  - `pinset_p_to_logo_intro_16x9.mp4` (`1920×1080` `30 fps` YouTube intro/outro), `pinset_p_to_logo_intro_9x16.mp4` (`1080×1920` Reels/Shorts outro) ve `pinset_p_to_logo_loop.gif` (`720×720`)
- **Zararsız Web Yenileme Önizlemesi (`site/` dosyalarına dokunulmadan):**
  - `pinsetmantar_com_yeni_tasarim_onizleme.html` (tüm varlıkları gömülü, çevrimdışı çalışan, canlı `Apothecary Atelier` ↔ `Forest Heritage` tema değiştiricili yeni `pinsetmantar.com` prototipi)
  - `site_onizleme_desktop_apothecary.png` (`1440 px`), `site_onizleme_desktop_forest.png` (`1440 px`) ve `site_onizleme_mobil_390px.png` (`390 px`) yüksek çözünürlüklü tam sayfa ekran görüntüleri.

### 3.4 2026 Sosyal Medya Görsel Paketi (`03_Nano_Banana_3_Sosyal_Medya_Gorselleri/`)

Kilitli `v1_final_b` amblemiyle damgalanmış eksiksiz sosyal medya referans seti:
- **IG Çok Katmanlı Gönderi:** `ig_post_3x4_katmanli_layer0_bg.png` + `layer1_urun_rgba.png` (`RGBA`, `min_alpha=0`) + `layer2_tipografi_rgba.png` (`RGBA`, `min_alpha=0`, sağ altta `v1_final_b` mühür + *“Miselden Sofraya Tazelik”*) -> `ig_post_3x4_1080x1440.png` (`3:4`) ve `ig_post_4x5_api_1080x1350.png` (`4:5`, `≥ 60 px` yan pay).
- **IG Reels & YT Shorts Kapağı (`9:16`):** `ig_reels_ve_yt_shorts_9x16.png` (`1080×1920`, birleşik güvenli kutu **`x: 110–940 px`, `y: 290–1240 px`** içinde `v1_final_b` mikro amblem + *“PİNSET MANTAR / MİSELDEN SOFRAYA”*).
- **YouTube `16:9` Thumbnail:** `yt_thumbnail_16x9_4k.png` (`3840×2160`) ve `yt_thumbnail_16x9_1280x720.png` (`< 2 MB`, merkez `1080×540` kutuda *“İLK HASAT”*, sağ alt **`240×120 px` tamamen boş**).
- **YouTube kanal kapağı** için Beşiktaş Meydanı üzerinde Can, Sude, Doğa ve Doğaç ile “Pinset’ten ilk hasada.” sloganını kullanın. Kapağı diğer sosyal görsellerden bağımsız üretmek için `node scripts/render_brand_v3_social.cjs --banner-only` çalıştırın.

### 3.5 Faz 1 Gurme Kraft & Faz 2 Tıbbi Mikoloji `4K` Ambalaj Sistemi (`04_Ambalaj_ve_B2B_Mockuplari/`)

1. **`ambalaj_perakende_ve_sef_kutusu_4k.png` (`5440×3060` 4K Aile Vitrini):** Traverten taş tezgahta Faz 1 nefes alan kraft istiridye kutusu ile Faz 2 UV korumalı koyu amber cam kapsül kavanozu ve `50 ml` damlalıklı ekstrakt şişesinin yan yana sunumu.
2. **`ambalaj_01_faz1_istiridye_perakende_250g_4k.png` (`4K` Faz 1 Perakende):** Nefes alan doğal kraft `250 g` kutu (*Ruan vd., 2026*), plastik filmsiz açık pencere, dokulu `#F2ECE1` ham keten kuşak, `#3D5245` ince adaçayı cetveller, `v1_final_b` amblemi ve `Hasat Tarihi / Parti No` izlenebilirlik damgası (*Schroll vd., 2018*).
3. **`ambalaj_02_faz2_tibbi_aslan_yelesi_reishi_4k.png` (`4K` Faz 2 Tıbbi & Fonksiyonel Mikoloji):** Işık bozunmasını önleyen UV koyu amber cam eczacı kavanozu (`60 Kapsül`) + `50 ml` damlalıklı sıvı ekstrakt şişesi + ince botanik *Hericium erinaceus* ve *Ganoderma lucidum* çizimli mat kraft/keten dış kutu (`"Aslan Yelesi & Reishi"`, `"GURME & TIBBİ MİKOLOJİ"`).
4. **`ambalaj_03_sef_tadim_ve_hediye_kutusu_4k.png` (`4K` Şef Tadım & Hediye Seçkisi):** Mat `#1A1816` rijit karton kutu, `#F2ECE1` ham keten kuşak ve kabartma şampanya pirinç (`#C8A97E`) dairesel `v1_final_b` mührü (*Fajardo vd., 2016; Wang vd., 2025*).

### 3.6 Çift Katmanlı GCP Nano Banana 3 & `gemini-decision-2` QA Hattı (Sıfır Gizli Değer)

- **Anahtar Mimarisi:** Birincil `GEMINI_API_KEY` (`pinset-mushroom-empire` ücretsiz geliştirici kredisi) ilk sırada çağrılır; `GEMINI_API_KEY_PAID` (`pinset-gemini-paid`) yalnızca `403`/`429` kota sınırında yedek olarak devreye girer. `.env` dosyası `encoding="utf-8-sig"` ile okunur ve hiçbir anahtar değeri asla ekrana, loglara veya belgelere yazılmaz.
- **Çok Modlu Görsel Doğrulama (`gemini-decision-2`):** Deterministik Python kontrollerine (yuvarlanmamış WCAG 2.2 kontrastı, XML geçerliliği, `RGBA` şeffaflığı, piksel boyutları) ek olarak `gemini-decision-2` (`v1beta` Decisions API, `resolution="ultra_high"`) ile Türkçe yazım doğruluğu, lamel kalabalığından arınmış `v1_final_b` temizliği ve güvenli alan uyumu programatik olarak puanlanır.

---

## 4. Zararsız Canlıya Geçiş (Non-Destructive Live Cutover) Kontrol Listesi

- [ ] **1. Çift Palet CSS Yaması:** `01_Tokens_ve_CSS_Yamasi/field.patch.css` kurallarını `site/field.css` içine uygula; hem varsayılan Forest hem `[data-palette="apothecary"]` modlarında açık ve koyu kontrastları doğrula.
- [ ] **2. `v1_final_b` Logo ve Adaptif Favicon Geçişi:** `02_Logo_ve_Favicon_SVG_Paketi/` içindeki seçili renk varyasyonunu (`Apothecary` veya `Forest`), `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-{192,512}.png` ve `manifest.json` dosyalarını `site/` dizinine yerleştir (`<img src>` ve `<link rel="icon">` kullan).
- [ ] **3. `brand/` Arşivi ve `.gdignore` Koruması:** 6 renk varyasyonlu Full Brand Kit dosyalarını `brand/01-kurumsal-logo/` ve `brand/02-sosyal-medya-logo/` altına aktar; `brand/.gdignore` ve `site/.gdignore` dosyalarının korunduğunu doğrula.
- [ ] **4. Kurumsal vs. Oyun OG Ayrımı (`?v=5`):** `web_og_image_1200x630.png` kartını kurumsal sayfalara bağla; `/game/og-image.png` oyun kartını ayrı tut.
- [ ] **5. Gerçek Portreler, CTA ve Kurumsal E-posta:** `#ekip` bölümüne gerçek kurucu/danışman portrelerini (`#f2ece1`/`#f3eedf` kart + sağ alt `32×32 px` piksel imza), `"Ürünler & Şef Tedariki"` birincil CTA’sını ve `merhaba@pinsetmantar.com` / `tedarik@pinsetmantar.com` adreslerini uygula.
- [ ] **6. Kademeli Rota ve Faz 1/Faz 2 Katalog Açılışı:** İçerikler girilene kadar boş rotaları `hidden` tut; `/urunler/` açıldığında Faz 1 şef bekleme listesi ve Türk Gıda Kodeksi uyumlu Faz 2 bilgilendirme yapısını yayınla.
- [ ] **7. Cloudflare R2 Sosyal Marka Senkronu:** Yeni yazısız `v1_final_b` avatarı, `2560×1440` kanal banner’ını ve `150×150` şeffaf filigranı `scripts/upload_social_r2.mjs` ile `https://cdn.pinsetmantar.com/social/branding/*` adresine yükle.
- [ ] **8. İzole Tam Test Koşusu:** Godot izole `APPDATA` testleri, `Run-UXAudit.ps1` ve Node test paketinin tamamını çalıştırıp yeşil olduğunu doğrula.

---

## 5. 6 Kapılı Programatik QA ve `gemini-decision-2` Görsel Doğrulama Raporu

**Genel Sonuç:** **`ALL_PASS = True` (6/6 Kapı GEÇTİ, 0 Hata)** · **Doğrulama Tarihi:** `21 Aralık 2026`

| QA Kapısı | Durum | Özet Sonuç |
| :--- | :---: | :--- |
| **1. WCAG 2.2 & W3C DTCG 2025.10 Token Denetimi** | **PASS** | 17 temel renk tokenı (Apothecary + Forest Heritage), 0 `pinset` anahtarı, 37/37 yuvarlanmamış kontrast testi geçti; açık parşömende `#f3bc74` / `#b8cbbd` sıfır. |
| **2. Logo Bütünlüğü ve Sıfır Lamel / Sıfır Balkon** | **PASS** | 92+ logo/ikon/pafta dosyası, sıfır `gill`/`lamellae`, sıfır kopuk `İ` noktası, 4-düğümlü pürüzsüz G1 kübik Bézier iç form, yazısız `%18` güvenli paylı 4 renk avatar. |
| **3. Nano Banana 3, 4K RGBA & `gemini-decision-2`** | **PASS** | Tüm PNG/SVG/WebP/ICO/MP4/GIF dosyaları sağlam, tüm mühürlerde şeffaf dış köşe `[0,0,0,0]`, 12/12 `gemini-decision-2` (`ultra_high`) görsel testi geçti. |
| **4. Adaptif Favicon & Harici SVG Kuralı** | **PASS** | `favicon.svg` içinde `@media (prefers-color-scheme: dark)`, HTML şablonunda `<link rel="icon">` ve `<img src>` doğrulandı. |
| **5. İçerik, Mevzuat & Dürüstlük Denetimi** | **PASS** | 6/6 Markdown taslağında 0 OS emojisi, 0 ham telemetri kısaltması, 0 sahte balkon üretim iddiası, 0 yasa dışı hastalık-tedavi beyanı. |
| **6. Canlı Repo & Google Drive Koruma Kapısı** | **PASS** | Canlı `site/`, `brand/`, `web/`, `builds/`, oyun kodları ve mevcut Google Drive dosyalarına sıfır müdahale (`added = []`). |

### `gemini-decision-2` (`v1beta`, `resolution="ultra_high"`) Görsel Skor Tablosu

| Denetlenen Varlık | Yazım / Hedef `P(yes)` | Güvenli Alan `P(yes)` | Sıfır Piksel/Balkon `P(yes)` | Sıfır Lamel `P(yes)` | Estetik Puan |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `02_Logo_ve_Favicon_SVG_Paketi/brandkit_paftasi_01_logolar_ve_varyasyonlar_4k.png` | `0.696` | `0.795` | `0.989` | `0.990` | `1.85 / 2.00` |
| `02_Logo_ve_Favicon_SVG_Paketi/brandkit_paftasi_02_renk_tipografi_ve_fazlar_4k.png` | `0.719` | `0.931` | `0.985` | `0.927` | `1.86 / 2.00` |
| `02_Logo_ve_Favicon_SVG_Paketi/logo-seal-apothecary.png` | `0.990` | `0.954` | `0.995` | `0.992` | `1.84 / 2.00` |
| `02_Logo_ve_Favicon_SVG_Paketi/logo-seal.png` | `0.990` | `0.964` | `0.995` | `0.989` | `1.79 / 2.00` |
| `02_Logo_ve_Favicon_SVG_Paketi/logo-avatar-social.png` | `0.992` | `0.977` | `0.994` | `0.984` | `1.58 / 2.00` |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri/ig_post_3x4_1080x1440.png` | `0.993` | `0.968` | `0.996` | `-` | `1.85 / 2.00` |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri/ig_reels_ve_yt_shorts_9x16.png` | `0.979` | `0.986` | `0.997` | `-` | `1.87 / 2.00` |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri/yt_thumbnail_16x9_1280x720.png` | `0.993` | `0.992` | `0.994` | `-` | `1.76 / 2.00` |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri/yt_banner_2560x1440.png` | `0.968` | `0.952` | `0.995` | `0.990` | `1.85 / 2.00` |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri/web_og_image_1200x630.png` | `0.987` | `0.966` | `0.996` | `0.989` | `1.88 / 2.00` |
| `04_Ambalaj_ve_B2B_Mockuplari/ambalaj_perakende_ve_sef_kutusu_4k.png` | `0.983` | `0.985` | `0.995` | `0.981` | `1.88 / 2.00` |
| `04_Ambalaj_ve_B2B_Mockuplari/ambalaj_02_faz2_tibbi_aslan_yelesi_reishi_4k.png` | `0.978` | `0.989` | `0.995` | `0.980` | `1.87 / 2.00` |

---

## 6. Google Drive `[TASLAK]` Klasör Hiyerarşisi ve Tüm Canlı Bağlantılar

- **Kök Taslak Klasörü:** [`[TASLAK] Pinset_Mantar_2026_Brand_Kit_v2_2026-12-21_0125`](https://drive.google.com/drive/folders/1Ua3YNm_CVRI0K2iNv1OWUTZENcPvbW_0) (ID: `1Ua3YNm_CVRI0K2iNv1OWUTZENcPvbW_0`)
- **Toplam Yüklenen Dosya:** **`129`** (Folder `05` dönüşüm modu: `md_to_gdoc` — 6 düzenlenebilir Google Docs taslağı)
- **Canlı Koruma Teyidi:** Mevcut Google Drive dosyalarının hiçbiri silinmedi veya üzerine yazılmadı.

### Alt Klasörler

| Alt Klasör | İçerik Sayısı | Google Drive Bağlantısı |
| :--- | :---: | :---: |
| `01_Tokens_ve_CSS_Yamasi` | `2` dosya | [Klasörü Aç](https://drive.google.com/drive/folders/1um5B3MorAeSN7DEgogFmYqdq_AuINTpd) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `92` dosya | [Klasörü Aç](https://drive.google.com/drive/folders/1mXluXhf5jzcZ2Oy6DJws1ZcXuHPe_ak9) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `16` dosya | [Klasörü Aç](https://drive.google.com/drive/folders/139l6g43e88mN2qdKwJF8iyTYDfZc7S2L) |
| `04_Ambalaj_ve_B2B_Mockuplari` | `4` dosya | [Klasörü Aç](https://drive.google.com/drive/folders/1YSsrKOElOFYNUWnK18qIG1sR1pOFijsQ) |
| `05_Web_Icerik_ve_Marka_Rehberi_Dokumanlari` | `6` dosya | [Klasörü Aç](https://drive.google.com/drive/folders/1-bxfz0iqMbY_wPQhcdx6NT4EWBUroYPP) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `9` dosya | [Klasörü Aç](https://drive.google.com/drive/folders/1fIbuKXmmed72Iy6VXfJ3VvXs4__18hXa) |

### Yüklenen Tüm Varlıklar (Tam Envanter)

| Klasör | Dosya Adı | MIME Tipi | Boyut / Ölçü | Bağlantı |
| :--- | :--- | :--- | :--- | :---: |
| `01_Tokens_ve_CSS_Yamasi` | `field.patch.css` | `text/css` | `-` / `20.7 KB` | [Drive](https://drive.google.com/file/d/19WN1prr_0tQCuJeo7BsAwNXKuiVsAmS8/view) |
| `01_Tokens_ve_CSS_Yamasi` | `tokens.json` | `application/json` | `-` / `33.1 KB` | [Drive](https://drive.google.com/file/d/1qsCTpwoTISFOtLzP3yAKwrhLmixjkEvl/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `apple-touch-icon.png` | `image/png` | `180x180 (RGB)` / `4.4 KB` | [Drive](https://drive.google.com/file/d/1DCkRJ4_mIQ1iO0NnR5uD0GPa27OFXGrF/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `brandkit_paftasi_01_logolar_ve_varyasyonlar_4k.png` | `image/png` | `3840x2160 (RGB)` / `558.4 KB` | [Drive](https://drive.google.com/file/d/1jslpq5dmsBUFTbIWzEIyKwIjn673LOoo/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `brandkit_paftasi_02_renk_tipografi_ve_fazlar_4k.png` | `image/png` | `3840x2160 (RGB)` / `474.3 KB` | [Drive](https://drive.google.com/file/d/1ZOi0SUc8-6oqVdAMIlGZROtk4rE39uIu/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `brandkit_paftasi_03_pinset_hikayesi_ve_moodboard_4k.png` | `image/png` | `3840x2160 (RGB)` / `2.57 MB` | [Drive](https://drive.google.com/file/d/1mJrUxVX9kQeXUoyg71I1z1rRQJFBYQlZ/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `brandkit_paftasi_04_renk_ve_font_varyasyonlari_4k.png` | `image/png` | `3840x2160 (RGB)` / `437.1 KB` | [Drive](https://drive.google.com/file/d/18UntlxKU0xnBtmUkqLyESHyoSQKtt5sc/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `favicon.ico` | `image/x-icon` | `48x48 (RGBA)` / `5.5 KB` | [Drive](https://drive.google.com/file/d/1M3jtvm5fAQp97aiwQfvtWPVbIvGBeOX7/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `favicon.svg` | `image/svg+xml` | `-` / `1.7 KB` | [Drive](https://drive.google.com/file/d/1721pbw_PTj2lB_GBYWzcz03Thq07pXJM/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `favicon_head_snippet.html` | `text/html` | `-` / `0.9 KB` | [Drive](https://drive.google.com/file/d/1QPM_LeAgsh6UgoDURPQGk2UNZ3fdUln4/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `icon-192.png` | `image/png` | `192x192 (RGB)` / `4.6 KB` | [Drive](https://drive.google.com/file/d/1t5Iz_MWq_DVvNIpblQL8IF9kTwjEmdFc/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `icon-512.png` | `image/png` | `512x512 (RGB)` / `13.2 KB` | [Drive](https://drive.google.com/file/d/1rkp2H8fcw2LavIr4YkdBuMT_ho0hnCwA/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social-320x320.png` | `image/png` | `320x320 (RGB)` / `7.7 KB` | [Drive](https://drive.google.com/file/d/11OZYIg62QiedH1yFvRdHkGmdS8Mybd80/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social-4096.png` | `image/png` | `4096x4096 (RGB)` / `151.2 KB` | [Drive](https://drive.google.com/file/d/1-DUER6BUfTNkL6Bu7DgQfNyfvq6GUQB6/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social-forest-1080.png` | `image/png` | `1080x1080 (RGB)` / `31.1 KB` | [Drive](https://drive.google.com/file/d/1yL0rB_57KNpgC4lvJDlDQd0Dhd2K-prT/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social-linen-1080.png` | `image/png` | `1080x1080 (RGB)` / `30.5 KB` | [Drive](https://drive.google.com/file/d/146FX8KGX5EnkAz9V_5qKFBp3QzpRhAj9/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social-sage-1080.png` | `image/png` | `1080x1080 (RGB)` / `30.9 KB` | [Drive](https://drive.google.com/file/d/1CMroooZBHh4PDKgF8yfuSF6wEo7OAUWk/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social.png` | `image/png` | `1080x1080 (RGB)` / `30.3 KB` | [Drive](https://drive.google.com/file/d/1ay_NrQXKP09xPRqthcuRmzBWLFLX7TdJ/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social.svg` | `image/svg+xml` | `-` / `1.8 KB` | [Drive](https://drive.google.com/file/d/1ceXhVkw-FVnORmozaUju8FjjDByFLc2X/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-avatar-social.webp` | `image/webp` | `1080x1080 (RGB)` / `11.1 KB` | [Drive](https://drive.google.com/file/d/1O7P9FvkEsqL7iGPDGWoLZyvOkKU6g4Ln/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-apothecary-dark.png` | `image/png` | `4096x4096 (RGBA)` / `195.9 KB` | [Drive](https://drive.google.com/file/d/13wfrCMmr2FLjc5WcggXu3Z0OcsLNp8n8/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-apothecary-dark.svg` | `image/svg+xml` | `-` / `1.7 KB` | [Drive](https://drive.google.com/file/d/198FPTOnLlCKasR-FfZ5l2SMinod6uduT/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-apothecary-dark.webp` | `image/webp` | `4096x4096 (RGBA)` / `49.3 KB` | [Drive](https://drive.google.com/file/d/1FLwLDKn1Mn-bgG1YepuErH_RvSL8lvaU/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-apothecary-light.png` | `image/png` | `4096x4096 (RGBA)` / `195.1 KB` | [Drive](https://drive.google.com/file/d/1bcZWTlCR2vvfgpELin1KSlsd1sA28loj/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-apothecary-light.svg` | `image/svg+xml` | `-` / `1.7 KB` | [Drive](https://drive.google.com/file/d/11nTcHGhzdhurGafGMEsnMPNRqqDc9sN6/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-apothecary-light.webp` | `image/webp` | `4096x4096 (RGBA)` / `49.7 KB` | [Drive](https://drive.google.com/file/d/1yRG7I1XUriCDMJvDm3lElrMvbFMXDW66/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-forest-dark.png` | `image/png` | `4096x4096 (RGBA)` / `189.3 KB` | [Drive](https://drive.google.com/file/d/1_hKSdr4bAKGI1Wy-TG8D89NVjp16hMBK/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-forest-dark.svg` | `image/svg+xml` | `-` / `1.7 KB` | [Drive](https://drive.google.com/file/d/1KTjG-qtGH4qCYNZiLWfVaZxmLhbEQvgN/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-forest-dark.webp` | `image/webp` | `4096x4096 (RGBA)` / `48.8 KB` | [Drive](https://drive.google.com/file/d/1Wz7BdjRnR79VIibrxH5c9ZcCDz4sE5RP/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-forest-light.png` | `image/png` | `4096x4096 (RGBA)` / `194.9 KB` | [Drive](https://drive.google.com/file/d/1C3ROeZuPq2ylQvC45EYgKFQ2Xf1JFNjg/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-forest-light.svg` | `image/svg+xml` | `-` / `1.7 KB` | [Drive](https://drive.google.com/file/d/1UPUUXz1TF_rYfZL5d2-718QxpJ9tcphe/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-emblem-forest-light.webp` | `image/webp` | `4096x4096 (RGBA)` / `50.2 KB` | [Drive](https://drive.google.com/file/d/1RA2mhJqnCuGj3Z1t_hdnlpHqb8qpA0kB/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-game-campaign-badge.png` | `image/png` | `2400x640 (RGBA)` / `70.7 KB` | [Drive](https://drive.google.com/file/d/1VJZDehO9E82hc3AZinHcQ0_W_E-sXugI/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-game-campaign-badge.svg` | `image/svg+xml` | `-` / `2.5 KB` | [Drive](https://drive.google.com/file/d/1vF2Cvu4g4wOJgVLphOzc1yZho1XyHK_6/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-game-campaign-badge.webp` | `image/webp` | `2400x640 (RGBA)` / `24.8 KB` | [Drive](https://drive.google.com/file/d/1TuMkZErFeKP5kpA0Piq68BJpA0txi0N9/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-game-icon-512.png` | `image/png` | `512x512 (RGB)` / `2.4 KB` | [Drive](https://drive.google.com/file/d/1hhb_KD3ZJFGXnlWFPt7BIOSQjwLieeEB/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-game-pixel-v1b.png` | `image/png` | `1024x1024 (RGBA)` / `6.3 KB` | [Drive](https://drive.google.com/file/d/1sGqi9Omw95BXRG0xvINMYSQWGrLkWWf_/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-game-pixel-v1b.svg` | `image/svg+xml` | `-` / `18.3 KB` | [Drive](https://drive.google.com/file/d/1FZdGk-ZuSIxn2Xc4feB9NnqHVbaeAVoB/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-game-pixel-v1b.webp` | `image/webp` | `1024x1024 (RGBA)` / `0.4 KB` | [Drive](https://drive.google.com/file/d/1Dd3rx5i-dFf1xK99QQKLLQKhXAVwk8wC/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-black.png` | `image/png` | `4096x632 (RGBA)` / `95.5 KB` | [Drive](https://drive.google.com/file/d/1y42-6r0Q42GYLALS7XCOFHRxGoBnjjam/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-black.svg` | `image/svg+xml` | `-` / `7.1 KB` | [Drive](https://drive.google.com/file/d/1OZ11JSb2EUE1i-w_Q2OWuAHOYLUF45Y9/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-black.webp` | `image/webp` | `4096x632 (RGBA)` / `29.5 KB` | [Drive](https://drive.google.com/file/d/19JVsY0qmdahIhtIoVpS9oXZhhavscoQV/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-dark.png` | `image/png` | `4096x632 (RGBA)` / `97.3 KB` | [Drive](https://drive.google.com/file/d/1qV-MPHkxnGtOazkXt_W-s21qXEwzipZB/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-dark.svg` | `image/svg+xml` | `-` / `7.1 KB` | [Drive](https://drive.google.com/file/d/1-t_L4rPul7pmqG9fMlNalM-s0B190SNN/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-dark.webp` | `image/webp` | `4096x632 (RGBA)` / `33.3 KB` | [Drive](https://drive.google.com/file/d/1SoXa0iczEKEUtlSe9wHsbzJgeMNT2dYd/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-forest-dark.png` | `image/png` | `4096x632 (RGBA)` / `90.0 KB` | [Drive](https://drive.google.com/file/d/1AbUCxqh6scG0LqStIHuxQcmdEmVpNCmB/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-forest-dark.svg` | `image/svg+xml` | `-` / `7.1 KB` | [Drive](https://drive.google.com/file/d/1loFJf5XhyegAf-fVeyNhY7Dde_U8CLKR/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-forest-dark.webp` | `image/webp` | `4096x632 (RGBA)` / `32.7 KB` | [Drive](https://drive.google.com/file/d/13ojtaAIMkJbs3ayKr--CiMZpOWlKDsiF/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-forest-light.png` | `image/png` | `4096x632 (RGBA)` / `97.3 KB` | [Drive](https://drive.google.com/file/d/1pEg7j0eHir9fpTZKpjy9H7eE59djZFke/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-forest-light.svg` | `image/svg+xml` | `-` / `7.2 KB` | [Drive](https://drive.google.com/file/d/1j4xLK8JzMert28IRvKhuC4mHDgtvitkv/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-forest-light.webp` | `image/webp` | `4096x632 (RGBA)` / `33.4 KB` | [Drive](https://drive.google.com/file/d/1npNMZzUqOddfqwVU3Ocu55HKpMbye23N/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-light.png` | `image/png` | `4096x632 (RGBA)` / `96.4 KB` | [Drive](https://drive.google.com/file/d/1-RyOpjwYcqN1uE8YY0t3zjkusr4O40uz/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-light.svg` | `image/svg+xml` | `-` / `7.1 KB` | [Drive](https://drive.google.com/file/d/14P_lOvFHjefuUEZLihbjgF6nQBmPibzO/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-light.webp` | `image/webp` | `4096x632 (RGBA)` / `33.6 KB` | [Drive](https://drive.google.com/file/d/1gEGLLexfWU1g1gMA5-OkMfNCH1NduqSS/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-sage.png` | `image/png` | `4096x632 (RGBA)` / `99.1 KB` | [Drive](https://drive.google.com/file/d/1zv70pSf9jWP7TXTtfYvBLuOiTLeYDt91/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-sage.svg` | `image/svg+xml` | `-` / `7.1 KB` | [Drive](https://drive.google.com/file/d/1PRXkHDBi6jgeKrxZ9T3fbN9tb47MmyP6/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-sage.webp` | `image/webp` | `4096x632 (RGBA)` / `33.8 KB` | [Drive](https://drive.google.com/file/d/11ylQ-evJUhkoXrDqYGYphEADXVR6rdgn/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-white.png` | `image/png` | `4096x632 (RGBA)` / `96.3 KB` | [Drive](https://drive.google.com/file/d/11T6emB8XaBa2CYAOgirDvOEpuVhfwwTQ/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-white.svg` | `image/svg+xml` | `-` / `7.1 KB` | [Drive](https://drive.google.com/file/d/1Uo1-UicMFXAbh3ODHsneJEYxcDz8BxYk/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-horizontal-white.webp` | `image/webp` | `4096x632 (RGBA)` / `29.7 KB` | [Drive](https://drive.google.com/file/d/1c2pLpT_9nZQGIkWZhvi5_j4XJtxsC0EM/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-mono-24.svg` | `image/svg+xml` | `-` / `1.3 KB` | [Drive](https://drive.google.com/file/d/1gVrZmfypADESlYYofuo3KATLBZVJoAAu/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal-apothecary.png` | `image/png` | `4096x4096 (RGBA)` / `265.3 KB` | [Drive](https://drive.google.com/file/d/1d7lrdnfrjQagccX6RUlzEMrgEBUYSSHD/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal-apothecary.svg` | `image/svg+xml` | `-` / `15.1 KB` | [Drive](https://drive.google.com/file/d/15OOumdPurT1g2ZDLFIctwtU8P6G8E0yN/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal-apothecary.webp` | `image/webp` | `4096x4096 (RGBA)` / `76.1 KB` | [Drive](https://drive.google.com/file/d/1tpAnIHpaxhflBKCtBKzDgwc7aWeWTlOL/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal-circular-medicinal.png` | `image/png` | `4096x4096 (RGBA)` / `571.4 KB` | [Drive](https://drive.google.com/file/d/15lFlG-4koBHsW6Y76qpy-QkHFX2k671D/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal-circular-medicinal.svg` | `image/svg+xml` | `-` / `15.2 KB` | [Drive](https://drive.google.com/file/d/18XWDcm3pkf6hrD2RuDMTFcNkCE60TqmL/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal-circular-medicinal.webp` | `image/webp` | `4096x4096 (RGBA)` / `190.8 KB` | [Drive](https://drive.google.com/file/d/1e23HtLckDDdO0sYniqPIi0H-94_cFS45/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal.png` | `image/png` | `4096x4096 (RGBA)` / `262.8 KB` | [Drive](https://drive.google.com/file/d/1_BaEhjNfP007S4XBAVqnv2AiqdYzyJD-/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal.svg` | `image/svg+xml` | `-` / `10.9 KB` | [Drive](https://drive.google.com/file/d/1l4Jye_0I0dgeCyramtOaPsM5YJsXfTvs/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-seal.webp` | `image/webp` | `4096x4096 (RGBA)` / `76.2 KB` | [Drive](https://drive.google.com/file/d/14J6JbEW88AsDtGwYmCNQFQawby8knFhw/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-dark.png` | `image/png` | `4096x4096 (RGBA)` / `236.2 KB` | [Drive](https://drive.google.com/file/d/105svEu7UDDtjRgsti1TA6uYlHKZWFKHB/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-dark.svg` | `image/svg+xml` | `-` / `14.6 KB` | [Drive](https://drive.google.com/file/d/1yMI4F53DrIQdjJFyf76VRTZgYHJBNmK-/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-dark.webp` | `image/webp` | `4096x4096 (RGBA)` / `65.6 KB` | [Drive](https://drive.google.com/file/d/1zAkoP1la_MRnmia6H0kZFQ59uEnd-4GT/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-forest-dark.png` | `image/png` | `4096x4096 (RGBA)` / `225.8 KB` | [Drive](https://drive.google.com/file/d/1HMAfa9Rp_lyvjPjME-KWTa9ZdtVXK9Iq/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-forest-dark.svg` | `image/svg+xml` | `-` / `14.7 KB` | [Drive](https://drive.google.com/file/d/1tnNlpx6_Q1nPUf6Tbb9giDJGoJ69u3-2/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-forest-dark.webp` | `image/webp` | `4096x4096 (RGBA)` / `64.4 KB` | [Drive](https://drive.google.com/file/d/1yj6ObuNmbTiPA-C19IRpiEvsMqgiWRaU/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-forest-light.png` | `image/png` | `4096x4096 (RGBA)` / `235.9 KB` | [Drive](https://drive.google.com/file/d/1ES4-4yn9N0zzU3e-IiF31cOkWaLm2fbD/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-forest-light.svg` | `image/svg+xml` | `-` / `14.7 KB` | [Drive](https://drive.google.com/file/d/1xgzFIG76GLaUwrSoyu-78qGT1CWtcWx8/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-forest-light.webp` | `image/webp` | `4096x4096 (RGBA)` / `65.8 KB` | [Drive](https://drive.google.com/file/d/13VKxYOxJNnIii-kSlgjskpRkSERSPS8q/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-gold-foil.png` | `image/png` | `4096x4096 (RGBA)` / `952.1 KB` | [Drive](https://drive.google.com/file/d/17siRT1GqWfMmrk6UXLqFRlOZwyyqLCUL/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-gold-foil.svg` | `image/svg+xml` | `-` / `14.9 KB` | [Drive](https://drive.google.com/file/d/1K3KQVbKTkvrYyf-O92sSEAcIV-_hyFW2/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-gold-foil.webp` | `image/webp` | `4096x4096 (RGBA)` / `453.8 KB` | [Drive](https://drive.google.com/file/d/1IBnJl8OVg6u9UXnaalsKd-1VGstNqpPp/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-light.png` | `image/png` | `4096x4096 (RGBA)` / `235.2 KB` | [Drive](https://drive.google.com/file/d/1hMt0PukFG6vuRGuRuiKQ_xA_0bjPoFZR/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-light.svg` | `image/svg+xml` | `-` / `14.6 KB` | [Drive](https://drive.google.com/file/d/1aRuvCxSs2gVLQFp7rAmsD8RPp1retlAE/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-light.webp` | `image/webp` | `4096x4096 (RGBA)` / `66.0 KB` | [Drive](https://drive.google.com/file/d/1ov1dxosvOGTwpuXd5zatp-daC4YQAXEG/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-sage.png` | `image/png` | `4096x4096 (RGBA)` / `238.5 KB` | [Drive](https://drive.google.com/file/d/1ITmXHPJsihTytNOGaTQ-RmHEA2X-SCVg/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-sage.svg` | `image/svg+xml` | `-` / `14.6 KB` | [Drive](https://drive.google.com/file/d/1OVhLSGEN_ua59zL-WJXIyG1HvCUylwF0/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-stacked-sage.webp` | `image/webp` | `4096x4096 (RGBA)` / `66.2 KB` | [Drive](https://drive.google.com/file/d/1V7TtdEQcpDjGBSHrcZ5Lbhle4npWeiP9/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-wordmark.png` | `image/png` | `4096x537 (RGBA)` / `90.6 KB` | [Drive](https://drive.google.com/file/d/1u7Hp2x8XH8aE68qbnF2WOOWm8H4hyHO6/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-wordmark.svg` | `image/svg+xml` | `-` / `5.6 KB` | [Drive](https://drive.google.com/file/d/1RnFKX_8njdXxTTTAuA2fQwV-l-nlbQpy/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo-wordmark.webp` | `image/webp` | `4096x537 (RGBA)` / `28.8 KB` | [Drive](https://drive.google.com/file/d/1lrAE7S7bCvinEizmq-wGmssuGHMkGqJv/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `logo_avatar_social_rgba.png` | `image/png` | `2048x2048 (RGBA)` / `82.5 KB` | [Drive](https://drive.google.com/file/d/1Y611w3IyPg1A2AqK44s400wXc_Ykn_52/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `manifest.json` | `application/json` | `-` / `0.6 KB` | [Drive](https://drive.google.com/file/d/1-NXUhlFG2yHLdc_JNo5XhQQoAxAonUyd/view) |
| `02_Logo_ve_Favicon_SVG_Paketi` | `youtube-watermark-150x150.png` | `image/png` | `150x150 (RGBA)` / `4.6 KB` | [Drive](https://drive.google.com/file/d/1gK2-V_QBqdA1BEm2on7kQBh47jZi9nx6/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_highlight_kapak_01_hasat.png` | `image/png` | `1080x1920 (RGB)` / `57.8 KB` | [Drive](https://drive.google.com/file/d/1KvwqahfyMvUHY0kBWR6ex4YPJIjCpdXJ/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_highlight_kapak_02_mikoloji.png` | `image/png` | `1080x1920 (RGB)` / `57.7 KB` | [Drive](https://drive.google.com/file/d/18kRDBWWrjkeSkw79BqnWS1dfPaqPjXpN/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_highlight_kapak_03_sefler.png` | `image/png` | `1080x1920 (RGB)` / `59.1 KB` | [Drive](https://drive.google.com/file/d/14PgXuBJZX_-lbk3IPLgF7THt4JhjPfP-/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_highlight_kapak_04_oyun.png` | `image/png` | `1080x1920 (RGB)` / `60.3 KB` | [Drive](https://drive.google.com/file/d/1Lc9RUKIxKbGu7p5tWFG_e0Uqx8X9iR7J/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_highlight_kapak_05_ekip.png` | `image/png` | `1080x1920 (RGB)` / `60.3 KB` | [Drive](https://drive.google.com/file/d/1PFUNsBjehy-Jad-G0cGIe4Alb_D5T20K/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_post_3x4_1080x1440.png` | `image/png` | `1080x1440 (RGB)` / `2.19 MB` | [Drive](https://drive.google.com/file/d/1IrsLVAkNx2LYXLQV6ixnS8NxhHrep9GH/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_post_3x4_katmanli_layer0_bg.png` | `image/png` | `1752x2336 (RGB)` / `6.23 MB` | [Drive](https://drive.google.com/file/d/1VGq7BjtAcC6v1FQjCbJ_FZ0OlNpmTVVU/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_post_3x4_katmanli_layer1_urun_rgba.png` | `image/png` | `1752x2336 (RGBA)` / `5.56 MB` | [Drive](https://drive.google.com/file/d/1awU0fODZlKsgS1N_VmOTahOsGZuRkhAn/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_post_3x4_katmanli_layer2_tipografi_rgba.png` | `image/png` | `1752x2336 (RGBA)` / `2.59 MB` | [Drive](https://drive.google.com/file/d/1BBSP0iMdXrus4mnrSH_6oeoVdBnlQuE-/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_post_4x5_api_1080x1350.png` | `image/png` | `1080x1350 (RGB)` / `2.08 MB` | [Drive](https://drive.google.com/file/d/1BdvnBzpJnPX5O9FzNsFgZNN0UAUOObiZ/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `ig_reels_ve_yt_shorts_9x16.png` | `image/png` | `1080x1920 (RGB)` / `2.30 MB` | [Drive](https://drive.google.com/file/d/1OHJkKC8Hcldp3HqOXby5uuX1chAuXLkW/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `web_og_image_1200x630.png` | `image/png` | `1200x630 (RGB)` / `856.7 KB` | [Drive](https://drive.google.com/file/d/1H2hDBUZltYa2peAo3kw9Upo-qb6GmBQW/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `web_og_image_forest_1200x630.png` | `image/png` | `1200x630 (RGB)` / `841.3 KB` | [Drive](https://drive.google.com/file/d/1-vDCY2mgPwiTRY01RljGW3UOiljCCNFR/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `yt_banner_2560x1440.png` | `image/png` | `2560x1440 (RGB)` / `4.56 MB` | [Drive](https://drive.google.com/file/d/1b50rRCourQOOzKe0Z3hxwG89j5YtBCEK/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `yt_thumbnail_16x9_1280x720.png` | `image/png` | `1280x720 (RGB)` / `801.3 KB` | [Drive](https://drive.google.com/file/d/1rjriA_SWGJ4BB6SRU7p5QQrqO9LK1Sin/view) |
| `03_Nano_Banana_3_Sosyal_Medya_Gorselleri` | `yt_thumbnail_16x9_4k.png` | `image/png` | `3840x2160 (RGB)` / `7.45 MB` | [Drive](https://drive.google.com/file/d/1Toi_fKzbgVzyIDGglq_Dpz8SH2DgQsP6/view) |
| `04_Ambalaj_ve_B2B_Mockuplari` | `ambalaj_01_faz1_istiridye_perakende_250g_4k.png` | `image/png` | `4672x3504 (RGB)` / `20.15 MB` | [Drive](https://drive.google.com/file/d/1kkRCRRO_7IfCSDMt-iPyLmQjdYoGMGnh/view) |
| `04_Ambalaj_ve_B2B_Mockuplari` | `ambalaj_02_faz2_tibbi_aslan_yelesi_reishi_4k.png` | `image/png` | `4672x3504 (RGB)` / `21.26 MB` | [Drive](https://drive.google.com/file/d/1dmU1bNHGEtJTLklXlvj3Pj9pfHLXE2GA/view) |
| `04_Ambalaj_ve_B2B_Mockuplari` | `ambalaj_03_sef_tadim_ve_hediye_kutusu_4k.png` | `image/png` | `4672x3504 (RGB)` / `22.70 MB` | [Drive](https://drive.google.com/file/d/1uNTTk8oT_gZibUokidYS4BHBOwkPzZ4C/view) |
| `04_Ambalaj_ve_B2B_Mockuplari` | `ambalaj_perakende_ve_sef_kutusu_4k.png` | `image/png` | `5440x3060 (RGB)` / `22.01 MB` | [Drive](https://drive.google.com/file/d/1nErXFg3KYm83n-3o4N19WkpMm7WtUmTH/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `pinset_p_to_logo_intro_16x9.mp4` | `video/mp4` | `-` / `189.3 KB` | [Drive](https://drive.google.com/file/d/1vVAQe_q3F4buYumTattxxTd0yA79Nr_y/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `pinset_p_to_logo_intro_9x16.mp4` | `video/mp4` | `-` / `160.6 KB` | [Drive](https://drive.google.com/file/d/1wnO8GW0caSce-bJxgTXCm0Ld3qAbxIwS/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `pinset_p_to_logo_loop.gif` | `image/gif` | `-` / `634.4 KB` | [Drive](https://drive.google.com/file/d/1qL4CRSl6d3jLNk6pOG-CGuwWnsgsw3Np/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `pinset_p_to_logo_morph.html` | `text/html` | `-` / `3.26 MB` | [Drive](https://drive.google.com/file/d/1wXUaCPXj32R9Rw9oEtTRz4i9VZscF08e/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `pinset_p_to_logo_morph.svg` | `image/svg+xml` | `-` / `5.8 KB` | [Drive](https://drive.google.com/file/d/1letbbbioMrOtkHQiZ_eKEgpjf0vzC4Z-/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `pinsetmantar_com_yeni_tasarim_onizleme.html` | `text/html` | `-` / `4.20 MB` | [Drive](https://drive.google.com/file/d/1pdVdK0qV6x1BQA0Me535L2AQzxpsZ7vn/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `site_onizleme_desktop_apothecary.png` | `image/png` | `1440x3520 (RGB)` / `1.40 MB` | [Drive](https://drive.google.com/file/d/1HpcnA1zHRrzh7Hu4nKs4Hn33Ak_PdDI9/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `site_onizleme_desktop_forest.png` | `image/png` | `1440x3520 (RGB)` / `1.40 MB` | [Drive](https://drive.google.com/file/d/1B8oLwxSY_e699We6AYuLVP30BNEmEFki/view) |
| `06_Site_Onizleme_ve_Animasyon_Paketi` | `site_onizleme_mobil_390px.png` | `image/png` | `390x5850 (RGB)` / `885.7 KB` | [Drive](https://drive.google.com/file/d/10c7YJ0IWL4WqR5ksS4f1Ikd9v49ho0bE/view) |
| `05_Web_Icerik_ve_Marka_Rehberi_Dokumanlari` | `[TASLAK] 00_Marka_Kitabi_2026_v2_Master_Rehber` | `application/vnd.google-apps.document` | `-` / `31.0 KB` | [Drive](https://docs.google.com/document/d/1gpPoM5HmCKF1MrH0R9iEplIIRiDwbfhvuTUMqmCpwUY/edit?usp=drivesdk) |
| `05_Web_Icerik_ve_Marka_Rehberi_Dokumanlari` | `[TASLAK] ana_sayfa_ve_ekip_revizyon_taslagi` | `application/vnd.google-apps.document` | `-` / `19.2 KB` | [Drive](https://docs.google.com/document/d/131pHWmQTDHbilUen5NumKPXo5FFru0BuePn3cU-lfVw/edit?usp=drivesdk) |
| `05_Web_Icerik_ve_Marka_Rehberi_Dokumanlari` | `[TASLAK] gunluk_ilk_3_yazi_taslagi` | `application/vnd.google-apps.document` | `-` / `13.0 KB` | [Drive](https://docs.google.com/document/d/1_r9xSRy3HsA1bV0VXI6064TjrtbWPSXAxmsJxLUpAW8/edit?usp=drivesdk) |
| `05_Web_Icerik_ve_Marka_Rehberi_Dokumanlari` | `[TASLAK] kalite_ve_uretim_yaklasimi_taslagi` | `application/vnd.google-apps.document` | `-` / `9.6 KB` | [Drive](https://docs.google.com/document/d/1yjFMZ5QMh8nijwY-VicnIHyZFNI8GXarPcQs8mgjlsw/edit?usp=drivesdk) |
| `05_Web_Icerik_ve_Marka_Rehberi_Dokumanlari` | `[TASLAK] sosyal_medya_ilk_12_icerik_ve_kapak_plani` | `application/vnd.google-apps.document` | `-` / `27.2 KB` | [Drive](https://docs.google.com/document/d/1rAAhihHi9zsuYAEwfwpKCTjiGm6PBYUB3yEb2qSNBbQ/edit?usp=drivesdk) |
| `05_Web_Icerik_ve_Marka_Rehberi_Dokumanlari` | `[TASLAK] urunler_sayfasi_taslagi` | `application/vnd.google-apps.document` | `-` / `13.6 KB` | [Drive](https://docs.google.com/document/d/1OrfGzVEPC4m-yJmJhTMYK-KH4IxNZvmsSBTQOn9XC-I/edit?usp=drivesdk) |
