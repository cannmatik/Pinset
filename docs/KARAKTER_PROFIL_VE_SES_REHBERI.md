# Pinset — Tek Kaynak Karakter Profil ve Ses Rehberi (Master Bible)

Bu belge hem **oyun içi diyalog yazımı** hem **video/kısa film/TTS ses üretimi** için tek kaynaktır. Tüm veriler `data/besiktas_characters_and_quests.json`, `data/besiktas_story.json`, `data/on_ucuncu_kasa.json`, `scripts/ui/drawers/StoryBook.gd`, `docs/MEDYA.md`, `docs/HIKAYE.md`, `tools/narrate_intro.mjs`, `pinset-video-factory/scripts/generate-missing-voices.mjs` ve diskteki `assets/` dosyalarından doğrudan doğrulanmıştır.

---

## 1. Gerçek Hayat vs Oyun Kuralı, Benzerlik Kilidi ve KVKK

1. **Gerçek Durum (Yanlış Bilgi Yasağı):** **Can Matik**, **Doğaç Berk Erenoğlu** ve **Sude Erenoğlu**, Yüksek Ziraat Mühendisi **Raisa Kalkay** ile ([eğitmen profili](https://www.anadoluegitimakademisi.com/egitmen/raisa-kalkay)) **1 yıllık mantar yetiştiriciliği eğitimini tamamladı** ve şu an Beşiktaş çevresinde **kendi tesisleri için yer bakıyor**. Henüz kendi misel denemesi, rafı veya hasadı yoktur; hiçbir metinde "balkonda denedik, kendi hasadımız, kendi nem hatamız" gibi üretim iddiası kurulmaz. Gerçek tarafta yalnızca eğitim, tesis arayışı ve planlama anlatılır; kurumsal bir işletme vitrini yerine samimi bir yolculuk dili kullanılır.
2. **Doğa Arda ve Oyun Videosu Kuralı:**
   - **Gerçek tesis / kuruluş notları:** **Doğa Arda** gerçek hayatta mantar işinde yer almaz; Can Matik'in oyunda yanına koyduğu özel dostu olarak oyundaki 4 kişilik ekibi tamamlar.
   - **Zorunlu oyun videosu override kuralı (kullanıcı kararı):** Oyunla ilgili **TÜM videolarda** (`AD01`, `AD02`, `NS01–NS04`, `REK01` ve gelecek oyun videoları) daima **"4 arkadaş"** (`Can`, `Doğa`, `Doğaç`, `Sude` + mentor `Raisa Hoca`) denir; `"3 arkadaş"`, `"3 kurucu + oyunda Doğa"` veya `"OYUNDA DOĞA"` ayrım etiketleri oyun videolarında kullanılmaz. **Doğa Arda** mevcut piksel varyantlarıyla (`doga_konusma.png`, `doga_not.png`, `doga_sevinc.png`, `doga_yurume.png`) her oyun videosunda doğal ekip üyesidir.
3. **Birebir Benzerlik Kilidi (Sıfır Yeni Yüz):** Hiçbir video, sosyal gönderi veya oyun içi ekranda yeni karakter ya da yeni yüz çizilmez. Yalnızca bu rehberde listelenen doğrulanmış `assets/...` sprite, portre ve mekân dosyaları kullanılır. **Turgut** ve **Kamil** yalnızca hikâye/altyazı/ses konuşmacısıdır.
4. **KVKK & Gerçek Kişi Sesi:** `data/besiktas_characters_and_quests.json` uyarınca gerçek kişilerin (Raisa Hoca vb.) ses klonlaması veya özel portrelerinin ticari Steam/Mobil sürümde kullanımı açık rıza beyanına tabidir. Üretimde `gemini-3.8-flash-tts` sentetik sesleri kullanılır; API anahtarları hiçbir belgeye, koda veya sohbete yazılmaz.
5. **Dil Disiplini:** İşletim sistemi emojisi kullanılmaz. Ham mühendislik kısaltmaları yerine doğal Türkçe mantarcılık dili (`misel`, `harç/kompost`, `kuluçka`, `şoklama`, `pinleme`, `flaş`, `hasat`) tercih edilir.
6. **Gerçek Sosyal Hesaplar:** Instagram `@pinset.mantar` (`https://www.instagram.com/pinset.mantar/`), TikTok `@pinset.mantar` (`https://www.tiktok.com/@pinset.mantar`), YouTube `Pinset Mantar` (`https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg`).

---

## 2. Tek Bakışta Master Ses ve Varlık Tablosu

> **Model:** `gemini-3.8-flash-tts` (çıktı: `24000 Hz`, mono, `64 kbps` MP3 — agresif sessizlik kırpma / `silenceremove` yapılmaz; `<3s` kliplerde `loudnorm` uygulanmaz).

| Karakter | Grup | Gerçek / Oyun Rolü | TTS Sesi | Ton / Tempo | Kritik Telaffuz | Ana Görsel Varlık |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Can Matik** (`can`) | Ortak | Gerçek kurucu (1/3) + Sistem & İklim | *(Ayrı oyuncu/yeni kayıt; şimdilik doğal kurucu sesi veya `Charon` anlatım)* | Pratik, meraklı, sıcak, gece yarısı heyecanlı | `"Can"` Türkçe erkek adı | `assets/nano_banana_3/can_chibi_sprite_hd.png` |
| **Doğaç Berk Erenoğlu** (`dogac`) | Ortak | Gerçek kurucu (2/3) + Steril Kültür | `Fenrir` (`dogac_mold_save.mp3`) | Odaklı, güven veren, kuru mizahlı mühendis | İlk ses **D** (`Do-ğaç`) | `assets/nano_banana_3/dogac_chibi_sprite_hd.png` |
| **Sude Erenoğlu** (`sude`) | Ortak | Gerçek kurucu (3/3) + Satış & Marka | `Aoede` (`sude_rifki_counter.mp3`) | Kıvrak, enerjik, doğal satış dili | `gracias / gratis` net ayrım | `assets/nano_banana_3/sude_chibi_sprite_hd.png` |
| **Doğa Arda** (`doga`) | Ortak | **Yalnızca oyun** (Can'ın özel dostu) + Verim & Düzen | *(Mevcut `doga_0..2.mp3` / `shift_doga.mp3`)* | Ölçülü, hızlı düşünen, esprili planlayıcı | `Do-ğa` yumuşak `ğ` | `assets/nano_banana_3/doga_chibi_sprite_hd.png` |
| **Raisa Hoca** (`raisa_hoca`) | Mentor | Oyun içi Mikoloji Mentoru (Abbasağa) | `Sulafat` | Sıcak, kararlı, hafif muzip kadın hoca | **3 hece:** `Ra-i-sa` | `assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg` |
| **Anlatıcı** (`narrator`) | Dış ses | Açılış, geçiş ve rehber anlatıcısı | `Charon` | Kadim, sakin, tok bas-bariton (~145 kelime/dk) | `"sabah ilk"` bitişik aksın | Yok (dış ses) |
| **Kral Rıfkı** (`kral_rifki`) | Rakip | Fulya Hal toptancı baronu | `Orus` | Gür, ağırbaşlı, kibirli, alaycı bas | `"Hal"` **kısa a**, gülüş cümle sonunda | `assets/ui/kral_rifki_portre_pixel.png` |
| **Misel Muhittin** (`misel_muhittin`) | Gizli rakip | Rıfkı'nın arkasındaki isim (Sezon 2) | `Fenrir` | Eksantrik, sivri, alaycı bilim insanı | `"kompost"` ve `"mantarcı"` vurgulu | `assets/map/muhittin.png` |
| **Turgut** | Yan (yüz yok) | Rıfkı'nın hal şoförü | `Orus` (babacan/çekingen varyant) | Başta sert görünmeye çalışan, sonra iştahlı/komik | `"ama..."` sonrası durak | Yok (altyazı/ses) |
| **Kamil** | Yan (yüz yok) | Komisyoncu çırağı | `Fenrir` (fısıldayan hızlı varyant) | Telaşlı, fısıldayan, sevimli genç çırak | Hızlı ama net diksiyon | Yok (altyazı/ses) |
| **Mustafa** (`compost_master`) | İşçi (1/5) | Kompost & Poşetleme Ustası | Mevcut `compost_master.mp3` | Usta, sakin, emekçi | — | Oda içi işçi |
| **Yusuf** (`packaging_clerk`) | İşçi (2/5) | Paketleme & Depo Görevlisi | Mevcut `packaging_clerk.mp3` | Titiz, düzenli | — | Oda içi işçi |
| **Ahmet** (`lab_technician`) | İşçi (3/5) | Lab Aşılama Teknisyeni | Mevcut `lab_technician.mp3` | Dikkatli, steril disiplinli | — | Oda içi işçi |
| **Ali** (`incubation_keeper`) | İşçi (4/5) | Kuluçka & İklim Bakıcısı | Mevcut `incubation_keeper.mp3` | Gözlemci, sabırlı | — | Oda içi işçi |
| **Hüseyin** (`harvest_worker`) | İşçi (5/5) | Hasat İşçisi (Yevmiyeci) | Mevcut `harvest_worker.mp3` | Pratik, eline çabuk | — | Oda içi işçi |
| **Mehmet** (`sales_helper`) | Satış / Esnaf | Sude'nin Satış Yardımcısı | Mevcut `sales_helper.mp3` | Çalışkan, mahalle dostu | — | `pazar_satis` |

---

## 3. Detaylı Karakter Kartları — 4 Ortak

### 3.1 Can Matik (`can`) — Sistem & İklim Ustası · Gerçek Kurucu (1/3)
- **Kişilik & Arka Plan:** Kurumsal hayatta yıllarca ERP otomasyonuyla uğraştı; şimdi Raisa Kalkay ile 1 yıllık mantar eğitimini bitiren üç arkadaştan biri olarak Beşiktaş'ta tesis için yer arıyor. Oyunda balkondaki iki rafı ve iklim dengesini kurar, Doğa ile Dikilitaş'taki evi paylaşır.
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** Sensör ve düzen takıntısı sayesinde gece 03:00'te uyanıp balkona bakması ekibin daimi şakasıdır. Bulunduğu odada büyümeyi hızlandırır, elektrik giderini düşürür; Sv.3'te yaz sıcağı ve klima arızalarını yarı maliyetle çözer.
- **İlişki Haritası:** Doğaç ve Sude ile gerçek kurucu ortak. Doğa'nın oyundaki özel dostu ve ev arkadaşı. Raisa Hoca'nın gözde sistem öğrencisi. Kral Rıfkı'ya soğukkanlı ve rakamlarla karşılık verir.
- **Konuşma Dili & Örnek Replikler:**
  - *"Gece 03:00'te telefonuma nem bildirimi gelmezse uyuyamıyorum, gidip balkona bakacağım!"*
  - *"Pano vidaları sıkı, sıcaklık ve nem sensörleri tıkır tıkır çalışıyor!"*
  - *"Doğa yerleşimi çizdi, ben de otomasyona bağladım; balkon değil uzay üssü maşallah!"*
  - *"Herkes bir sussun. On üçüncü kasanın altında telefonum çalıyor."*
- **ASLA Söylemeyeceği Şeyler:** Kurumsal satış jargonu, soğuk teknik rapor dili, `"verimlilik sinerjisi"`, ham kısaltmalar veya mantarı "fabrika ürünü" gibi anlatan ifadeler.
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts` (mevcut `can_0..2.mp3` ve `shift_can.mp3` korunur; videoda gerçek Can Matik sesi veya `Charon` genç/sıcak varyantı önerilir).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. Can, a warm, slightly nerdy but approachable 30-year-old Turkish maker building a real mushroom workshop with friends in Besiktas. Practical, upbeat, mildly obsessed with checking humidity sensors at 3 AM. Speak only the transcript."`
  - Mevcut ses dosyaları: `assets/audio/voice/can_0.mp3`, `assets/audio/voice/can_1.mp3`, `assets/audio/voice/can_2.mp3`, `assets/audio/voice/shift_can.mp3`
- **Görsel & Video Kullanım Kılavuzu:** `assets/nano_banana_3/can_chibi_sprite_hd.png`, `assets/nano_banana_3/can_buyuk_model_2k.png`, `assets/nano_banana_3/3d-profiller/can_3d_1_on_profil_2k.png`, `assets/nano_banana_3/3d-profiller/can_3d_turnaround_4_aci_2k.png`. Video kurgusunda telefon bildirimi/sensör ışığıyla eşleştirilir; gerçek dünya kesitlerinde (eğitim ve tesis arayışı) kurucu (1/3) olarak görünür; oyun videolarında 4 arkadaşın biri olarak anılır.

### 3.2 Doğaç Berk Erenoğlu (`dogac`) — Steril Aşılama & Kültür Ustası · Gerçek Kurucu (2/3)
- **Kişilik & Arka Plan:** Kapalı devre iletişim ve ağ güvenliği geçmişinden gelir; aynı disiplini mantar kültürüne taşıdı. Raisa Kalkay ile eğitimi bitiren üç arkadaştan biri; oyunda Sude ile başlangıç balkonunun ev sahibi.
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** "Küfün erişim izni yok" ciddiyeti ve temiz masa hassasiyeti komik bir zıtlık yaratır. Oyunda küf çıkma ihtimalini azaltır, tür ustalığını hızlandırır ve Sv.3'te küflenen bir rafın yarısını kurtarır; şüpheli teslimatlarda fişleri biriktirir.
- **İlişki Haritası:** Sude ile hem eş hem kurucu ortak. Can ile oyunda teknik problem çözen ikili. Raisa Hoca'nın laboratuvar disiplinini en ciddiye alan öğrencisi.
- **Konuşma Dili & Örnek Replikler:**
  - *"Steril çalışma disiplinimizle bu odaya tek bir yabancı küf sporu bile giremez!"*
  - *"Sude dışarıda şefleri bağlıyor, ben içeride en saf miselleri çoğaltıyorum!"*
  - *"Tamamdır, steril izolasyonla yayılmasını kestik! Mahsulün yarısını kurtardık."*
  - *"Şu kavanozdaki bembeyaz gelişimi Raisa Hoca görse gözleri dolar!"*
- **ASLA Söylemeyeceği Şeyler:** `"Biraz tozdan bir şey olmaz"`, aceleci veya özensiz aşılama önerileri, `"yüzde şu oran"` gibi soğuk teknik kısaltmalar.
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts`, Ses: **`Fenrir`** (odaklı, genç mühendis tonu; `Misel Muhittin`'in eksantrik tonundan sakinliğiyle ayrılır).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. Dogac, a focused young Turkish engineer with a calm, reassuring voice and dry understated humor about keeping the mushroom workspace spotless. Confident and relieved when contamination is stopped. Pronounce Dogac clearly starting with D. Speak only the transcript."`
  - Mevcut ses dosyaları: `assets/audio/voice/dogac_0.mp3`, `assets/audio/voice/dogac_1.mp3`, `assets/audio/voice/dogac_2.mp3`, `assets/audio/voice/dogac_mold_save.mp3`, `assets/audio/voice/shift_dogac.mp3`
- **Görsel & Video Kullanım Kılavuzu:** `assets/nano_banana_3/dogac_chibi_sprite_hd.png`, `assets/nano_banana_3/dogac_buyuk_model_2k.png`, `assets/nano_banana_3/3d-profiller/dogac_3d_1_on_profil_2k.png`, `assets/nano_banana_3/3d-profiller/dogac_3d_turnaround_4_aci_2k.png`. Kavanoz, karantina ve kalkan ikonlu sahnelerde yakın çekimle kullanılır.

### 3.3 Sude Erenoğlu (`sude`) — Beşiktaş Satış & Marka Lideri · Gerçek Kurucu (3/3)
- **Kişilik & Arka Plan:** İspanyol Dili ve Edebiyatı mezunu eski İK'cı; sepeti koluna taktığında Akaretler ve Köyiçi'nde ikna edemeyeceği şef yoktur. Raisa Kalkay ile eğitimi bitiren üç arkadaştan biri; oyunda Doğaç ile başlangıç balkonunun ev sahibi.
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** Sıcakkanlı enerjisi ve İspanyolca `"gracias / gratis"` şakasıyla mahallede kapıları açar. Oyunda tüm satış fiyatlarını artırır, günlük itibar kazandırır, Sv.3'te Kral Rıfkı fiyat kırdığında şefleri kaliteyle ikna eder; satış turunda harita kamerası onu izler.
- **İlişki Haritası:** Doğaç ile evli ve ortak. Can ile oyunda ve tesis arayışında iletişim yüzü. Mehmet (satış yardımcısı) onun sağ kolu. Kral Rıfkı'nın kibirli laflarına en hızlı ve zarif cevabı o verir.
- **Konuşma Dili & Örnek Replikler:**
  - *"Akaretler'deki tapas şefine İspanyolca iki selam verdim, tüm sepeti kapattı!"*
  - *"Akaretler'deki şefler Rıfkı'nın sulu mantarını geri çevirdi, bizim taze kasalar kapış kapış gitti!"*
  - *"Doğaç düdüklü başında, ben Çarşı'da tadım turundayım; hem evlilik hem ortaklık tıkırında!"*
  - *"Can, parayı gönderme! Rıfkı şu an bizim mantarı bize satıyor."*
- **ASLA Söylemeyeceği Şeyler:** Agresif, itici `"hemen satın al!"` pazarlama dili, müşteriyle soğuk veya kibirli konuşma.
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts`, Ses: **`Aoede`**.
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. Sude, an upbeat, warm, witty young Istanbul woman leading neighborhood sales and tasting tours. Quick conversational rhythm, bright confident smile in her voice, completely natural and never shouty. Speak only the transcript."`
  - Mevcut ses dosyaları: `assets/audio/voice/sude_0.mp3`, `assets/audio/voice/sude_1.mp3`, `assets/audio/voice/sude_2.mp3`, `assets/audio/voice/sude_deals.mp3`, `assets/audio/voice/sude_rifki_counter.mp3`, `assets/audio/voice/call_sude.mp3`
- **Görsel & Video Kullanım Kılavuzu:** `assets/nano_banana_3/sude_chibi_sprite_hd.png`, `assets/nano_banana_3/sude_buyuk_model_2k.png`, `assets/nano_banana_3/sude_portre.png`, `assets/nano_banana_3/3d-profiller/sude_3d_1_on_profil_2k.png`, `assets/nano_banana_3/3d-profiller/sude_3d_turnaround_4_aci_2k.png`. Harita teslimatları ve kraft kese kâğıdı açılışlarında ana odak karakteridir.

### 3.4 Doğa Arda (`doga`) — Verim & Düzen Mimarı · Yalnızca Oyun Kadrosu (Özel Dost)
- **Kişilik & Arka Plan:** **Önemli gerçek/oyun ayrımı:** Doğa Arda gerçek hayatta mantar işinde olmayacaktır; Can Matik'in oyunda yanına koyduğu özel dostu olarak oyundaki 4 kişilik ekibi tamamlar. Oyun dünyasında endüstri mühendisi gözüyle ilk hasatta adım sayan ve iki rafın yerini değiştirip yolu yarıya indiren düzen mimarıdır.
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** Kronometreyle ölçüm yapıp sıfır israf savunur. Oyunda her raftan daha bol hasat çıkarır, harç masrafını düşürür ve Sv.3'te pazar krizlerinde taze mantarların yaşlanıp bozulmasını önler.
- **İlişki Haritası:** Can ile Dikilitaş evini ve sıcak dostluğu paylaşır. Doğaç ve Sude'nin oyun içi operasyon arkadaşı.
- **Konuşma Dili & Örnek Replikler:**
  - *"Balkon raflarının yerini iki karış kaydırdım, hava sirkülasyonu tam kıvamına oturdu!"*
  - *"Kronometre yalan söylemez gençler; sıfır israf, tam bereket!"*
  - *"On üç saydım. Şu kırmızı kasa bizim! Dün telefonla beraber kayboldu."*
  - *"Yok, yürüyerek de götürebilirsin. Hava güzel."*
- **ASLA Söylemeyeceği Şeyler:** Gerçek tesisin fiziksel ortağı/işletmecisi olduğunu iddia eden cümleler; dağınık ve plansız acelecilik.
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts` (mevcut `doga_0..2.mp3` ve `shift_doga.mp3` korunur; ek repliklerde sakin, net ve hafif alaycı esprili ton kullanılır).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. Doga, a sharp, organized, friendly young industrial engineer with quick deadpan wit and warm camaraderie. Crisp conversational timing, zero arrogance. Speak only the transcript."`
  - Mevcut ses dosyaları: `assets/audio/voice/doga_0.mp3`, `assets/audio/voice/doga_1.mp3`, `assets/audio/voice/doga_2.mp3`, `assets/audio/voice/shift_doga.mp3`
- **Görsel & Video Kullanım Kılavuzu:** `assets/nano_banana_3/doga_chibi_sprite_hd.png`, `assets/nano_banana_3/doga_buyuk_model_2k.png`, `assets/nano_banana_3/3d-profiller/doga_3d_1_on_profil_2k.png`, `assets/nano_banana_3/3d-profiller/doga_3d_turnaround_4_aci_2k.png`, `brand/04-karakter-varyantlari/doga_konusma.png`, `brand/04-karakter-varyantlari/doga_not.png`, `brand/04-karakter-varyantlari/doga_sevinc.png`, `brand/04-karakter-varyantlari/doga_yurume.png`. **Oyun videoları (`AD01`, `AD02`, `NS01–NS04`, `REK01`):** `"OYUNDA DOĞA"` / `"3 arkadaş"` ayrım etiketi **konulmaz**; 4 arkadaşın doğal ekip üyesi olarak her oyun videosunda yer alır. *(Yalnızca gerçek tesis kurumsal/kuruluş günlüğü metinlerinde gerçek durum ayrıca belirtilir.)*

---

## 4. Detaylı Karakter Kartları — Mentor, Anlatıcı ve Rakipler

### 4.1 Raisa Hoca (`raisa_hoca`) — Mikoloji Mentoru (Abbasağa Serası)
- **Kişilik & Arka Plan:** Yüksek Ziraat Mühendisi; oyunda dört ortağı kursunda bir araya getiren bilge, sıcakkanlı ve tatlı-sert hoca. **Gerçek karşılığı:** Raisa Kalkay, gerçekte Can, Doğaç ve Sude'nin 1 yıllık mantar eğitimini verdi ([eğitmen profili](https://www.anadoluegitimakademisi.com/egitmen/raisa-kalkay)).
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** Öğrencilerin ilk sarı damlada paniklemesini gülümseyerek durdurur. Gönül puanı (0–80+ beş kademe) arttıkça yanlış alarm teşhisi, ustalık artışı, ücretsiz küf kurtarma, nadir kültür hediyesi ve kalite sertifikası verir; Fulya Hal'deki mührü tanıyan kişidir.
- **İlişki Haritası:** Tüm ortakların güvenilir hocası. Misel Muhittin'in eski numaralarını yıllar öncesinden bilir.
- **Konuşma Dili & Örnek Replikler:**
  - *"Çocuklar, bu iş sabır ister. Acele eden ancak küf toplar!"*
  - *"Korkmayın çocuklar, o kehribar damlalar mantarın doğal savunma sıvısı! Sakın çöpe atmayın, hasada devam!"*
  - *"Bu küf değil, sadece taze hava istiyorlar! Pencereyi ya da fanı açınca tüyler hemen yatışır."*
  - *"Konteynere hoş geldiniz! Önce ilk ekipmanı kurun, sonra kompost tezgâhında kendi harcınızı hazırlayalım."*
- **ASLA Söylemeyeceği Şeyler:** Öğrencileri küçümseyen sert azarlar, tıbbi/tedavi edici kesin vaatler, bilimsellikten uzak uydurma hurafeler.
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts`, Ses: **`Sulafat`** (telaffuz: 3 hece **`Ra-i-sa`**).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. A warm mature woman professor teaching in an Istanbul classroom. Kind, reassuring, and feminine with a subtle mischievous smile, speaking directly to her students. Calm clarity, never shouting. Speak only the transcript."`
  - Mevcut ses dosyaları: `assets/audio/voice/raisa_intro.mp3`, `assets/audio/voice/raisa_note.mp3`, `assets/audio/voice/raisa_first.mp3`, `assets/audio/voice/raisa_oyster.mp3`, `assets/audio/voice/raisa_pink_yellow_oyster.mp3`, `assets/audio/voice/raisa_king_oyster.mp3`, `assets/audio/voice/raisa_batch_oyster.mp3`, `assets/audio/voice/raisa_batch_pink_yellow_oyster.mp3`, `assets/audio/voice/raisa_batch_king_oyster.mp3`, `assets/audio/voice/stage2_welcome.mp3`, `assets/audio/voice/compost_tip.mp3`, `assets/audio/voice/raisa_metabolites_ok.mp3`, `assets/audio/voice/raisa_fuzzy_ok.mp3`, `assets/audio/voice/raisa_sample_ok.mp3`, `assets/audio/voice/seal_0.mp3`, `assets/audio/voice/seal_1.mp3`, `assets/audio/voice/seal_2.mp3`
- **Görsel & Video Kullanım Kılavuzu:** `assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg`, `assets/nano_banana_3/raisa_hoca_portre.png`, `assets/nano_banana_3/raisa_hoca_chibi_sprite_hd.png`, `assets/nano_banana_3/raisa_hoca_buyuk_model_2k.png`, `assets/nano_banana_3/3d-profiller/raisa_hoca_3d_turnaround_4_aci_2k.png`. Kriz açıklamaları, bilim kartları ve Mini Dizi Bölüm 3 dönüm noktasında altın çerçeveyle öne çıkar.

### 4.2 Anlatıcı (`narrator`) — Açılış ve Rehber Sesi
- **Kişilik & Arka Plan:** Ateş başında eski bir mahalle anısını anlatan bilge ve samimi İstanbul sesi.
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** Beşiktaş sabahını, arkadaşların endişesini ve ilk adım rehberini sakin bir akışla taşır. Raisa Hoca'nın kendi repliklerini okumaz, ona pas atar.
- **İlişki Haritası:** Oyuncuyla doğrudan bağ kuran görünmez anlatıcı.
- **Konuşma Dili & Örnek Replikler:**
  - *"Beşiktaş'ta sabah ilk vapurun düdüğüyle başlar. O sabah arkadaşların aklında aynı kaygı vardı..."*
  - *"Doğaç'la Sude'nin balkonunda iki raf ve tek bir poşet vardı. Şimdi sıra sende."*
- **ASLA Söylemeyeceği Şeyler:** Abartılı fragman bağırışı (`"Efsanevi bir dünyaya hazır mısınız!"`), mekanik yardım masası dili.
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts`, Ses: **`Charon`**.
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. A wise elderly Turkish storyteller. Deep, resonant bass-baritone, expressive and agile. Calm, intimate epic storytelling, a living memory told by the fire. Flowing natural conversational pace, about 145 words per minute. No trailer voice. Speak only the transcript."`
  - Mevcut ses dosyaları: `assets/audio/voice/narrator_0.mp3`, `assets/audio/voice/narrator_1.mp3`, `assets/audio/voice/narrator_2.mp3`, `assets/audio/voice/narrator_4.mp3`, `assets/audio/voice/help_0.mp3`, `assets/audio/voice/help_1.mp3`, `assets/audio/voice/help_2.mp3`, `assets/audio/voice/help_3.mp3`, `assets/audio/voice/help_4.mp3`, `assets/audio/voice/help_5.mp3`, `assets/audio/voice/help_6.mp3`, `assets/audio/voice/help_7.mp3`, `assets/audio/voice/help_map.mp3`, `assets/audio/voice/help_rack.mp3`, `assets/audio/voice/help_return.mp3`
- **Görsel & Video Kullanım Kılavuzu:** Yüzü yoktur; arka planda `assets/map/besiktas.png` veya `assets/nano_banana_3/ev_ve_balkon_izometrik_hd.png` üzerinde sıcak altyazıyla akar.

### 4.3 Kral Rıfkı (`kral_rifki`) — Fulya Hal Toptancı Baronu (Rakip)
- **Kişilik & Arka Plan:** Siyah saçlı, kirli sakallı, siyah eşofmanı ve altın kolyesiyle külüstür mavi kamyonundan inmeyen kurnaz toptancı. Şirket kurulmadan iki raflık ekibi ciddiye almaz; şirket kurulunca fiyat kırıp şeflere baskı yapmaya çalışır.
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** Kendini dev aynasında görür ama patronu Misel Muhittin arayınca sesi anında incelir. Oyunda veresiye/avans teklif eder, piyasa hakimiyeti %20'nin altına düştüğünde tekel rozeti kırılır.
- **İlişki Haritası:** Misel Muhittin'in ön cephe adamı. Turgut ve Kamil'in sabrı taşan patronu. Bizim ekibin ilk büyük rakibi.
- **Konuşma Dili & Örnek Replikler:**
  - *"Sektörün yüzde doksan beşi benim. Beşi de rekabet olsun diye duruyor."*
  - *"Fulya'da benim bir tek rakibim var. Onu da her sabah aynada görüyorum!"*
  - *"İki rafla bana kafa mı tutuyorsunuz? Benim şoförün torpidosunda üç raf var!"*
  - *"Efendim patron? Yok, faturayı görmediler. Ne? Raisa Hoca mı?"*
- **ASLA Söylemeyeceği Şeyler:** Alçakgönüllü özür, adil rekabet övgüsü, gerçek bir kişi veya işletmeye yönelik suçlama.
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts`, Ses: **`Orus`** (`"Hal"` **kısa a**, alaycı gülüş yalnızca cümle sonunda).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. Rifki, a heavy-set bearded 55-year-old Istanbul wholesale kingpin with a massive, low, resonant bass voice. Dense dark chest register, dry gravelly edge, clipped endings. Absolute self-importance and controlled contempt. Measured unhurried Turkish street diction. No sing-song, no shouting, no theatrics."`
  - Mevcut ses dosyaları: `assets/audio/voice/rifki_intro.mp3`, `assets/audio/voice/rifki_taunt_1.mp3`, `assets/audio/voice/rifki_taunt_2.mp3`, `assets/audio/voice/rifki_taunt_3.mp3`, `assets/audio/voice/rifki_taunt_4.mp3`, `assets/audio/voice/rifki_taunt_5.mp3`, `assets/audio/voice/rifki_taunt_6.mp3`, `assets/audio/voice/story_4.mp3`
- **Görsel & Video Kullanım Kılavuzu:** `assets/ui/kral_rifki_portre_pixel.png`, `assets/ui/kral_rifki_truck_pixel.png`, `assets/ui/icons/icon_crown_rifki.png`. Videolarda kamyon zoom-slam, korna SFX ve sarsıntıyla girer.

### 4.4 Misel Muhittin (`misel_muhittin`) — Gölge Rakip (Sezon 2 Kancası)
- **Kişilik & Arka Plan:** Kral Rıfkı'nın arkasındaki gizli tedarikçi patronu (`Bereket Tedarik`). Fulya Hal mührü çözülene dek kimliği ve yüzü gizli tutulur.
- **Güçlü / Komik Yönleri & Oyundaki İşlevi:** Şen ama ürkütücü bir bilimsel kibir taşır; kompostu oyuncak gibi görür. Kamuya açık ilk tanıtımda yalnızca siyah silüet ve tek gizli sesle duyulur.
- **İlişki Haritası:** Rıfkı'nın korktuğu patron. Raisa Hoca'nın geçmişten tanıdığı hasım.
- **Konuşma Dili & Örnek Replikler:**
  - *"Rıfkı mı? Oğlum gibidir. Biraz çok konuşur yalnız..."*
  - *"Ben kimsenin ekmeğiyle oynamam evladım. Benim oyuncağım kompost!"*
  - *"Siz mantar yetiştiriyorsunuz çocuklar. Ben mantarcı yetiştiriyorum."*
  - *"Alo... Çocuklar Beşiktaş'ı aldı. İstanbul'dakilere haber verin."*
- **ASLA Söylemeyeceği Şeyler:** Ucuz sokak küfürleri, panikle bağırış (tam tersine ürkütücü soğukkanlılıkla gülümser).
- **TTS Ses Profili:**
  - Model: `gemini-3.8-flash-tts`, Ses: **`Fenrir`** (eksantrik bilim insanı tonu; Doğaç'tan daha keskin, alaycı ve tiyatral).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. An eccentric middle-aged mad scientist. Wiry, reedy, slightly nasal male voice. Conversational, clearly spoken, then quick bursts of delighted manic glee and playful dark wit. Sharp diction, never shouting. Speak only the transcript."`
  - Mevcut ses dosyaları: `assets/audio/voice/story_0.mp3`, `assets/audio/voice/story_1.mp3`, `assets/audio/voice/story_2.mp3`, `assets/audio/voice/story_3.mp3`, `assets/audio/voice/story_5.mp3`
- **Görsel & Video Kullanım Kılavuzu:** `assets/map/muhittin.png` (açığa çıkmadan önce tamamen siyah silüet!). Yalnızca Fulya Hal sırrı çözüldüğünde veya Mini Dizi Sezon 1 final kancasında gölgeden görünür.

---

## 5. Kral Rıfkı'nın Çevresi (Hikâye/Video Yan Karakterleri)

### 5.1 Turgut — Hal Şoförü (Yalnızca Ses & Altyazı)
- **Kişilik & Arka Plan:** Rıfkı'nın külüstür mavi kamyonunu süren 40'lı yaşlarında babacan ama çekingen İstanbul şoförü.
- **Güçlü / Komik Yönleri & İşlevi:** Sert görünmeye çalışsa da mantarın kokusunu duyunca hemen yumuşar; `StoryBook.gd` ve Mini Dizi Bölüm 1–5'te komik iç çelişki ve gerçeklik sesi taşır.
- **İlişki Haritası:** Rıfkı'nın emirlerine uymaya çalışır ama taze mantarın hakkını gizlice teslim eder.
- **Örnek Replikler:**
  - *"Abi Rıfkı Bey yolladı, bu balkondan çıkan mantarı çarşıya sokturmam dedi ama... vallahi kokusu buradan mis gibi geliyor!"*
  - *(Senaryo varyantı)* *"Abi naylon kutuda üç gün bekledi, su saldı. Vallahi ben bile taşımaya utanıyorum!"*
- **ASLA Söylemeyeceği Şeyler:** Kötü niyetli sabotaj övgüsü, patronu kadar kibirli tehditler.
- **TTS Ses Profili:** `gemini-3.8-flash-tts`, **`Orus`** (babacan/çekingen varyant).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. Turgut, a gruff but lovable and funny 40-year-old Istanbul wholesale truck driver. Start tough trying to sound intimidating, hesitate nervously after ama, then soften with genuine appetite and surprise on mis gibi geliyor. Speak only the transcript."`
  - Mevcut ses: `assets/audio/voice/yanci_turgut_0.mp3`
- **Görsel & Video Kullanımı:** **Yeni çizim/yüz yok.** Kamyon (`assets/ui/kral_rifki_truck_pixel.png`) ve parşömen altyazı balonuyla sunulur.

### 5.2 Kamil — Komisyoncu Çırağı (Yalnızca Ses & Altyazı)
- **Kişilik & Arka Plan:** Fulya Hal'de kasa sayıp sipariş yazan genç, telaşlı ve çabuk konuşan çırak.
- **Güçlü / Komik Yönleri & İşlevi:** Patron duymasın diye fısıldayarak bizimkilerden iki kasa taze mantar ayırmasını istemesi Rıfkı'nın otoritesini komik biçimde çökertir.
- **İlişki Haritası:** Rıfkı'dan çekinir, ekibin taze ürünlerine hayrandır.
- **Örnek Replikler:**
  - *"Patron duymasın ama sizin istiridyeler haldekilerden taze, iki kasa kenara ayırır mısınız?"*
- **ASLA Söylemeyeceği Şeyler:** Ağırbaşlı tehditler, yavaş ve soğuk monologlar.
- **TTS Ses Profili:** `gemini-3.8-flash-tts`, **`Fenrir`** (fısıldayan hızlı çırak varyant).
  - İngilizce `style` direktifi: `"Act in native Istanbul Turkish. Dry studio dialogue only. Kamil, a young, nervous, fast-talking Istanbul market apprentice whispering a secret tip so his boss will not hear. Eager, slightly worried, warm and comic. Speak only the transcript."`
  - Mevcut ses: `assets/audio/voice/yanci_kamil_0.mp3`
- **Görsel & Video Kullanımı:** **Yeni çizim/yüz yok.** `assets/map/fulya_hal.webp` önünde not defteri/kasa grafiği ve hızlı fısıltı altyazısıyla sunulur.

> *Ek Not (`On Üçüncü Kasa` bölümü):* `data/on_ucuncu_kasa.json` içinde yer alan **Selçuk** (`assets/map/selcuk.png`) ve **Nihat** (`assets/map/nihat.png`) de doğrulanmış mevcut piksel karakterler olarak saklanır (`assets/audio/voice/kasa_0.mp3`..`kasa_22.mp3`).

---

## 6. Atölye İşçileri (5 Üretim İşçisi)

Tüm işçiler `data/besiktas_characters_and_quests.json` (`hireable_workers`) ve `autoload/GameState.gd` üzerinden işe alınır. (İşe giriş maliyeti ve günlük ücret farklı zamanlarda kesilir; yeni yüz çizilmeden oda içi işçi ve ses efektleriyle kullanılır.)

| İsim (`id`) | Görev & Oda | Açılış | Giriş / Günlük | Kişilik, İşlev & Örnek Replik | ASLA Söylemeyeceği Şeyler | Mevcut Ses Dosyası |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| **Mustafa** (`compost_master`) | Kompost & Poşetleme Ustası (`compost_room`) | Tesis Sv.2 | `3.200 TL` / `140 TL` | Sakin, eli sağlam usta. Harcı otomatik karıştırıp poşet stoğu üretir. *"Harç nemini elime alınca anlarım, bu parti tertemiz."* | *"Karıştırmayı atlayıp acele edelim."* | `assets/audio/voice/compost_master.mp3` |
| **Yusuf** (`packaging_clerk`) | Paketleme & Depo Görevlisi (`packing_cold_room`) | Tesis Sv.2 | `2.800 TL` / `120 TL` | Titiz, düzenli. Hasadı paketleyip soğuk korur (`+2 gün` raf ömrü, `+%18` satış). *"Nefes alan kese kâğıdı olmadan kasa çıkmaz."* | *"Naylona tıkıp sıcağa bırakalım."* | `assets/audio/voice/packaging_clerk.mp3` |
| **Ahmet** (`lab_technician`) | Lab Aşılama Teknisyeni (`spawn_lab_room`) | Tesis Sv.3 | `5.500 TL` / `220 TL` | Dikkatli, steril disiplinli. Boş rafları otomatik aşılar. *"Eldiven, temiz masa ve sakin nefes."* | *"Kapıyı açık bırak, bir şey olmaz."* | `assets/audio/voice/lab_technician.mp3` |
| **Ali** (`incubation_keeper`) | Kuluçka & İklim Bakıcısı (`incubation_room`) | Tesis Sv.3 | `4.200 TL` / `180 TL` | Sabırlı gözlemci. Kuluçkayı bitiren rafları otomatik çizip şoklayarak pinlemeyi başlatır. *"Bir gün daha sabır, sonra şoklama."* | *"Sarmadan çizelim de çabuk çıksın."* | `assets/audio/voice/incubation_keeper.mp3` |
| **Hüseyin** (`harvest_worker`) | Hasat İşçisi / Yevmiyeci (`fruiting_room`) | Tesis Sv.2 | `3.500 TL` / `160 TL` | Pratik, neşeli, eline çabuk. Olgun rafları spor dökmeden otomatik hasat eder. *"Kenarlar dönmeden aldım kasaya, taptaze."* | *"Yarın keseriz, sabaha kadar dursun."* | `assets/audio/voice/harvest_worker.mp3`, `assets/audio/voice/harvest_shift.mp3` |

*(TTS üretiminde gerekirse yeni işçi satırları için `Charon` — Mustafa, `Orus` yumuşak — Hüseyin/Ali, `Fenrir` sakin — Ahmet, `Charon` genç — Yusuf varyantları tercih edilir; mevcut kayıtlar korunur.)*

---

## 7. Beşiktaş Esnafı ve Sokak Karakterleri

### 7.1 Mehmet (`sales_helper`) — Sude'nin Satış Yardımcısı
- **Kişilik & İşlev:** `pazar_satis` alanında çalışır (`Tesis Sv.2`, `3.000 TL` giriş / `140 TL` günlük). Depo `2 kg` olunca yarısını ayrı bir dükkâna götürüp normal fiyatın `%90`'ına satar.
- **Konuşma Dili:** Hızlı, güvenilir, mahalle esnafına saygılı. *"Sude abla kasa hazır, Köyiçi'ne yetiştiriyorum!"*
- **ASLA Söylemeyeceği Şeyler:** Müşteriye bayat ürün satmaya çalışmak, kaba pazarlık.
- **TTS & Mevcut Ses:** `assets/audio/voice/sales_helper.mp3`, `assets/audio/voice/sales_shift.mp3` (`Charon` genç/enerjik veya `Fenrir` hızlı olmayan samimi varyant).

### 7.2 Öne Çıkan Beşiktaş Esnafı ve Şefler (35 Dükkânın Kilit Temsilcileri)

| Düğüm | Semt | Dükkân | Sahibi | Favori Tür | Şirket Şartı | Öne Çıkan Hikâye / Replik (`besiktas_story.json`) |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- |
| `2` | Ihlamurdere | Saha Büfesi | **Tarık** | İstiridye | Hayır | *"Antrenmandan sonra herkes bizim büfeye uğruyor."* |
| `4` | Ihlamurdere | Ihlamurdere Manavı | **Cemil** | İstiridye | Hayır | Mahalle manavı ve Raisa'nın serasına yakın komşu |
| `6` | Ihlamurdere | Dikilitaş Börekçisi | **Ece** *(mevcut oyun esnafı)* | İstiridye | Hayır | Mevcut sokak dükkânı sahibi |
| `8` | Köyiçi | Çarşı Lokantası | **Melek** | Pembe & Sarı İstiridye | Hayır | *"Kartal'ın orada iki lokantaya uğra, adın duyulsun."* |
| `11` | Akaretler | Akaretler Bistro | **Defne** | Kral İstiridye | Hayır | *"Müdavimler artık mantarın nereden geldiğini soruyor."* |
| `14` | Meydan & İskele | İskele Kafe | **Gül** | İstiridye | Hayır | *"Sabah vapurunu kaçırmadan uğra."* |
| `16` | Fulya Hal | Fulya Hal Deposu | **Basri** | İstiridye | Hayır | Sorunlu tedarikçi fişi için alternatif tanık |
| `18` | Ortaköy | Çırağan Saray Mutfağı | **Şef Selin** | Aslan Yelesi | Evet | *"Önce küçük siparişlerle birbirimizi tanıyalım."* |
| `19` | Ortaköy | Sahil Kumpircisi | **Fikret** | İstiridye | Hayır | Ortaköy sahil durağı |
| `20` | Köyiçi | Balıkçılar Çarşısı | **Volkan** | İstiridye | Evet | *"Fatura kesebiliyor musun?"* (`assets/audio/voice/shop_fish.mp3`) |
| `21` | Köyiçi | Kartal Meyhaneleri | **Meltem** | Kral İstiridye | Evet | *"Kartal'ın oradaki meyhanelere üç akşamlık sipariş lazım."* |
| `23` | Ortaköy | İskele Terası | **Sarp** | Şitake | Evet | *"İskele Terası'nda akşam servisini sana emanet ediyorum."* |
| `28` | Ortaköy | Yokuş Pastanesi | **Jale** | İstiridye | Hayır | *"Atölyeden inerken pastaneye de uğra."* |
| `46` | Akaretler | Yokuş Ramen | **Bora** | Şitake | Hayır | *"İki servislik şitake siparişimi bekliyorum."* |
| `55` | Meydan & İskele | Vapur Mutfağı | **Naci** | İstiridye | Hayır | *"Vapur mutfağında seni bekliyorum."* |

---

## 8. Telaffuz Sözlüğü ve TTS Üretim Kontrol Listesi

| Kelime / İsim | Doğru Okunuş / Yön | Yaygın Hata |
| :--- | :--- | :--- |
| `Raisa` | **3 hece:** `Ra-i-sa` (`i` ayrı başlar) | `"Ray-sa"` |
| `Doğaç` | İlk ses net **D**, yumuşak `ğ` | `"Boğaç"` veya sert `g` |
| `Hal` (Fulya Hal) | **Kısa a** | Uzun `"Hâl"` |
| `Can` | Türkçe erkek adı | İngilizce `"can"` |
| `pinleme` / `pinset` | Türkçe doğal heceleme (`pin-set`) | — |
| `sabah ilk` | Tek nefeste bitişik | `"sabah... ilk"` kopuk |

### Teknik Üretim Kuralları
1. Çıktı: `24000 Hz`, mono, `64 kbps` MP3 (`assets/audio/voice/<id>.mp3`).
2. `silenceremove` kesinlikle kullanılmaz; başta `95–100 ms`, sonda `100–110 ms` sessiz tampon korunur.
3. `3 sn` altındaki repliklerde `loudnorm` uygulanmaz; nihai video mix çıkışında `-14 LUFS` (sosyal) / `-16 LUFS` (web), `TP <= -1.2 dBTP`.
4. Mevcut betikler: `tools/narrate_intro.mjs` (`--check` çevrimdışı doğrulama) ve `pinset-video-factory/scripts/generate-missing-voices.mjs` (`--dry-run` doğrulama).
5. Üretilen her ses dosyası yayın öncesi hem telefon hoparlöründe hem kulaklıkta dinlenir.


---

## Ek: 2x2 Piksel Poz & İfade Varyant Paketleri (`brand/04-karakter-varyantlari/`)

> **`index.pck` Bütçe Koruması:** Oyun paketinin (`builds/web/index.pck`) 80 MB sınırını korumak için yüksek çözünürlüklü 2×2 poz/ifade varyantları `brand/04-karakter-varyantlari/` ve `pinset-video-factory/assets/cast/variants/` altında tutulur. Tüm görseller mevcut oyun içi karakterlerin birebir benzerliğiyle `#24170E` temiz arka planda üretilip `ffmpeg` ile 4'er PNG kareye kesilmiştir (`6 sheet + 24 poz PNG`).

| Karakter | 2×2 Sheet | Sol Üst | Sağ Üst | Sol Alt | Sağ Alt |
| --- | --- | --- | --- | --- | --- |
| **Can Matik** | `brand/04-karakter-varyantlari/can_varyant_2x2.jpg` | `can_konusma.png` | `can_yurume.png` | `can_saskin.png` | `can_sevinc.png` |
| **Doğaç Berk Erenoğlu** | `brand/04-karakter-varyantlari/dogac_varyant_2x2.jpg` | `dogac_konusma.png` | `dogac_yurume.png` | `dogac_inceleme.png` | `dogac_sevinc.png` |
| **Sude Erenoğlu** | `brand/04-karakter-varyantlari/sude_varyant_2x2.jpg` | `sude_konusma.png` | `sude_yurume.png` | `sude_saskin.png` | `sude_sevinc.png` |
| **Doğa Arda** *(oyunda)* | `brand/04-karakter-varyantlari/doga_varyant_2x2.jpg` | `doga_konusma.png` | `doga_yurume.png` | `doga_not.png` | `doga_sevinc.png` |
| **Raisa Hoca** | `brand/04-karakter-varyantlari/raisa_hoca_varyant_2x2.jpg` | `raisa_hoca_konusma.png` | `raisa_hoca_yurume.png` | `raisa_hoca_uyari.png` | `raisa_hoca_gururlu.png` |
| **Kral Rıfkı** | `brand/04-karakter-varyantlari/kral_rifki_varyant_2x2.jpg` | `kral_rifki_alayci.png` | `kral_rifki_yurume.png` | `kral_rifki_ofkeli.png` | `kral_rifki_sok.png` |
