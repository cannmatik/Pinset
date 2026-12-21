# Popüler Kanal Reverse-Engineering ve HyperFrames Yeniden Üretim Planı

**Tarih:** 19–20 Aralık 2026  
**İlişkili Rehberler:** [`INSTAGRAM_VIRAL_ANALIZ_VE_UYARLAMA.md`](./INSTAGRAM_VIRAL_ANALIZ_VE_UYARLAMA.md) · [`SAKLISANSIM_TARZI_REVERSE_ENGINEERING_SERI.md`](./SAKLISANSIM_TARZI_REVERSE_ENGINEERING_SERI.md) · [`KARAKTER_PROFIL_VE_SES_REHBERI.md`](./KARAKTER_PROFIL_VE_SES_REHBERI.md) · [`PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md`](./PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md)  
**Video Fabrikası:** `C:\Users\Matik\Documents\GitHub\pinset-video-factory\`  
**Yerel Önizleme Merkezi:** `pinset-video-factory/studio-hub.html` (`node scripts/studio-hub-server.mjs` -> `http://127.0.0.1:4190/`)  
**Canlı Pilot Kompozisyonlar:** `ns03-viral-uyarlama`, `ns05-viral-efsane`, `rek02-rifki-gizli-gorev` (**canlı**) · `ns06-viral-pov-besiktas` (**render & R2 hazır, yayınlanmadı**)

---

## 1. 4 GitHub Video Reverse-Engineering Deposu Matrisi

19 Aralık 2026 itibarıyla GitHub API üzerinden doğrudan doğrulanan 4 depo ve `pinset-video-factory` boru hattındaki rolleri:

| Repo | Durum & Temel Özellik | Güçlü Yan / Çıktı | `pinset-video-factory` Kullanımı |
| :--- | :--- | :--- | :--- |
| [`Pranav-Conova/video-reverse-engineer`](https://github.com/Pranav-Conova/video-reverse-engineer) (`editast`) | **Doğrulandı (200 OK, MIT, Python 3.10+, 17 yıldız)** | %100 çevrimdışı CPU üzerinde çalışır; kesim, ritim, zoom, whip, flash ve altyazıları okunabilir **Edit AST** ağacına döker | Referans viral klibin kesim ve zoom zamanlamasını HyperFrames GSAP zaman çizelgesine taşımak |
| [`JuneYaooo/rea-video`](https://github.com/JuneYaooo/rea-video) | **Doğrulandı (200 OK, Python 3.10+, 20.3K yıldız)** | Her çekimi kare kare *çekim / yapay zekâ / kod* olarak sınıflandırır; açık **`VIDEO.md`** formatı üretir (Türkçe README mevcut) | Ajanların doğrudan okuyabileceği shot-by-shot yeniden üretim tarifi (`VIDEO.md` -> HTML sahne) çıkarmak |
| [`AndrewPopesku/video-reverse-engineering`](https://github.com/AndrewPopesku/video-reverse-engineering) (`reverse-engine`) | **Doğrulandı (200 OK, Python, 7 yıldız)** | Tek boru hattı: `yt-dlp` -> `PySceneDetect` -> keyframe -> `Demucs` -> `Whisper` -> Gemini görsel/ses/metin analizi | Tam analiz referansı (ağır CUDA/`Demucs`/`Whisper` bağımlılıkları yerel hızlı modda atlanır, yalnızca hafif fikir ve yapı alınır) |
| [`Breakthrough/PySceneDetect`](https://github.com/Breakthrough/PySceneDetect) | **Doğrulandı (200 OK, Python + OpenCV, 5.8K yıldız)** | Hafif ve güvenilir sahne kesimi / geçiş algılama CLI ve kütüphanesi | `scripts/reverse-analyze.py` içinde kesim zaman damgaları, ortalama çekim süresi ve anahtar kare (PNG) çıkarımı |

### Önerilen Hafif Boru Hattı
1. **Girdi:** Referans URL (`yt-dlp`) veya yerel `.mp4` dosyası.
2. **Kesim & Tempo:** `PySceneDetect` + `ffmpeg` / `ffprobe` -> toplam süre, sahne sayısı, ortalama çekim süresi (**hedef: 1.8–3.0 sn/çekim**, **kanca < 1.5 sn**), ses yüksekliği/sessizlik haritası ve keyframe PNG'leri.
3. **Yapı Haritası:** `rea-video` (`VIDEO.md` şeması) ve `editast` mantığıyla ilk 1.5 sn kanca, ritim değişim noktası, cliffhanger / ters köşe ve CTA karesi belirlenir.
4. **Pinset Yeniden Üretimi:** Kopyalama yerine yalnızca tempo ve kurgu omurgası alınır; mevcut piksel karakter varyantları (`assets/cast/variants/`), `Jersey20-Regular.ttf`, `gemini-3.8-flash-tts` ve HyperFrames ile sıfırdan üretilir.

---

## 2. Üretim, Kadro ve Dürüstlük Kuralları (Tüm Blueprintler İçin Zorunlu)

- **Oyun / Mini Dizi Kadrosu:** Tüm bölümlerde daima **4 arkadaş (`Can`, `Doğa`, `Doğaç`, `Sude`) + mentor `Raisa Hoca`** yer alır. Video içinde `"3 arkadaş"` veya `"OYUNDA DOĞA"` ayrım etiketi **kesinlikle konulmaz**.
- **Sıfır Yasaklı / Yeni Karakter:** Yeni yüz çizilmez; **yasaklı eski/yanlış isimler (`Ece`, `Şef Kerem`, `Zeynep`) ve bu şablonlarda kullanılmayan eski rakip karakterleri yer almaz**. Yalnızca `pinset-video-factory/assets/cast/variants/` içindeki doğrulanmış PNG pozlar kullanılır.
- **Gerçek Hayat vs Oyun Ayrımı:** Aşağıdaki 3 blueprint **oyun evreni** videolarıdır; gerçek hayatta *"balkonda denedik / kendi hasadımız / ilk mantarımızı kestik"* gibi sahte üretim iddiası içermez.
- **Dil & Ses:** İşletim sistemi emojisi ve ham mühendislik kısaltması yoktur. TTS sesleri `KARAKTER_PROFIL_VE_SES_REHBERI.md` ile uyumludur:
  - **Can:** sıcak, pratik, hafif heyecanlı genç maker sesi (gerçek Can sesi veya `Charon` genç/sıcak varyantı)
  - **Doğaç:** `Fenrir` (sakin, güven veren, kuru mizahlı mühendis; ilk ses net **D**, `Do-ğaç`)
  - **Sude:** `Aoede` (sıcak, kıvrak, enerjik satış ve hikâye sesi)
  - **Doğa:** keskin, ölçülü, esprili planlayıcı tonu (mevcut `doga_0.mp3` referansı veya `Charon` kuru mizahlı varyant)
  - **Raisa Hoca:** `Sulafat` (sıcak, bilge, hafif muzip kadın hoca; **3 hece: `Ra-i-sa`**)
- **Teknik Format:** 9:16 dikey (`1080×1920`), `30 fps`, opak koyu ahşap zemin (`#24140B`), keskin piksel render (`image-rendering: pixelated`), yüksek kontrastlı Türkçe altyazı (y: `220..1420` güvenli alan), final miks `-14 LUFS`, `TP <= -1.2 dBTP`.

---

## 3. 3 Shot-by-Shot HyperFrames Yeniden Üretim Blueprint'i

### Blueprint #1 (`ns03-viral-uyarlama`) — Cliffhanger Mikro-Dizi: *"Sarı Damlalar: Çöpe mi Atıyoruz?"*
- **Format Kökeni:** `@saklisansim` 3 vuruşlu cliffhanger mikro-dizi (*"Bir şey gördü... Sence ne?"* yorum oylaması mekaniği).
- **Süre / Çekim / Tempo:** **`30.0 sn`** · **`13 çekim`** · Ortalama çekim: **`2.31 sn`** · Kanca: **`1.4 sn`** (`< 1.5 sn`).
- **Müzik (BGM):** İlk `18.5 sn` `assets/audio/voice/ns03_bgm_suspense.mp3` (veya kısık gerilim ritmi), `18.5–30.0 sn` `assets/audio/voice/ns03_bgm_warm_turn.mp3` (veya `assets/audio/bgm/bgm_workshop_cozy.mp3`).
- **İzleyici Oylama CTA:** *"Sence bu sarı damlalar ne? A) Küf · B) Mantarın doğal sıvısı · C) Susuzluk"*

| # | Zaman Aralığı (Süre) | Görsel & Hareket (`pinset-video-factory/assets/`) | Dinamik Altyazı | SFX | Karakter TTS Repliği |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.0–1.4s` (`1.4s`) | `cast/ev_ve_balkon_izometrik_hd.png` + `racks/rackgrown_5.png` sert punch-in (`scale 1.0 -> 1.18`), amber damla parlaması | **ÇÖPE Mİ ATIYORUZ?** | `alert.wav` | **Can:** Eyvah! Rafta sarı damlalar çıktı! |
| 2 | `1.4–3.6s` (`2.2s`) | `cast/variants/can_saskin.png` soldan hızlı giriş + kırmızı çerçeve nabzı | **BALKONDA PANİK!** | `switch.wav` | **Can:** Sabaha kadar bekledik, hepsi bozuldu mu şimdi? |
| 3 | `3.6–6.0s` (`2.4s`) | `cast/variants/dogac_inceleme.png` yakın plan, büyüteç/tarama vurgusu | **KARANTİNA MI?** | `click.wav` | **Doğaç:** Kimse yaklaşmasın! Önce masayı izole edelim. |
| 4 | `6.0–8.5s` (`2.5s`) | `cast/variants/sude_saskin.png` sağdan kesim, arkada `map/akaretler.webp` blur-free hızlı geçiş | **SEPET SÖZÜ VARDI!** | `pack.wav` | **Sude:** Şeflere sabah taze sepet sözü verdim! Ne diyeceğim? |
| 5 | `8.5–11.0s` (`2.5s`) | `cast/variants/doga_not.png` sakin merkez giriş, diğerleri kenarda küçülür | **DURUN, SİLMEYİN.** | `switch.wav` | **Doğa:** Bir saniye. Çöpe atmadan önce ölçelim, acele etmeyelim. |
| 6 | `11.0–13.4s` (`2.4s`) | `cast/variants/doga_konusma.png` + üstte telefon titreşim animasyonu | **RAİSA HOCA'YI ARAYIN** | `click.wav` | **Doğa:** Hemen Raisa Hoca'yı arayın, o bakmadan tek poşet çıkmaz. |
| 7 | `13.4–15.9s` (`2.5s`) | `cast/variants/can_konusma.png` + `cast/variants/dogac_konusma.png` split 50/50 | **4 ARKADAŞ BEKLİYOR** | — | **Can:** Hocam görüntü geldi mi? Bütün raf sapsarı oldu! |
| 8 | `15.9–18.5s` (`2.6s`) | `cast/variants/raisa_hoca_uyari.png` altın çerçeve ile yukarıdan iniş | **SAKIN ELLEMEYİN!** | `alert.wav` | **Raisa Hoca:** Çocuklar sakın ellemeyin, kamerayı iyice yaklaştırın. |
| 9 | `18.5–21.2s` (`2.7s`) | `racks/rackgrown_5.png` makro odak + `racks/rackgrown_11.png` kıyas parlaması (müzik ısınır) | **ŞU DAMLAYA BAKIN...** | `sow.wav` | **Raisa Hoca:** Hm... Doğaç, bu yeşil küf gibi dağılıyor mu, yoksa tek damla mı? |
| 10 | `21.2–23.8s` (`2.6s`) | `cast/variants/dogac_sevinc.png` şaşkın/meraklı aydınlanma kesiti | **YAYILMIYOR HOCAM!** | `reward.wav` | **Doğaç:** Hocam tertemiz duruyor, sadece yüzeyde inci gibi bekliyor! |
| 11 | `23.8–26.2s` (`2.4s`) | `cast/variants/raisa_hoca_gururlu.png` muzip gülümseme zoom-in, arkada saat/duraksama | **CEVABI BİLİYOR MUSUN?** | `switch.wav` | **Raisa Hoca:** İşte! O düşündüğünüz şey hiç değil çocuklar... |
| 12 | `26.2–28.2s` (`2.0s`) | Parşömen oylama kartı: `A) Küf` · `B) Doğal Sıvı` · `C) Susuzluk` + 4 arkadaş alt şeritte (`can`, `doga`, `dogac`, `sude`) | **A · B · C — YORUMA YAZ!** | `coin.wav` | **Sude:** Sence bu sarı damlalar ne? Tahminini yoruma bırak! |
| 13 | `28.2–30.0s` (`1.8s`) | `brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png` + `ÜCRETSİZ OYNA · pinsetmantar.com/game` (hard-cut döngü) | **CEVAP OYUNDA & BÖLÜM 2'DE** | `harvest.wav` | **Can:** Cevabı sonraki bölümde ve tarayıcıdaki oyunda gör! |

---

### Blueprint #2 — Hızlı Kesim Kıyas / Efsane Çürütücü: *"3 Mantar Efsanesi vs Gerçek"*
- **Format Kökeni:** 2026 sonu yüksek kaydetme/DM paylaşımı alan rapid-cut myth-buster (`Hook + 3 Mit + Kanıt + Döngü`).
- **Süre / Çekim / Tempo:** **`26.0 sn`** · **`11 çekim`** · Ortalama çekim: **`2.36 sn`** · Kanca: **`1.3 sn`** (`< 1.5 sn`).
- **Müzik (BGM):** `assets/audio/bgm/bgm_workshop_cozy.mp3` (tempolu, kısık seviye).

| # | Zaman Aralığı (Süre) | Görsel & Hareket (`pinset-video-factory/assets/`) | Dinamik Altyazı | SFX | Karakter TTS Repliği |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.0–1.3s` (`1.3s`) | `cast/variants/raisa_hoca_uyari.png` + `racks/rackgrown_0.png` hızlı zoom | **3 YANLIŞ BİLGİ!** | `alert.wav` | **Raisa Hoca:** Mantar sanıp çöpe atılan üç şey! |
| 2 | `1.3–3.8s` (`2.5s`) | `racks/rackgrown_0.png` üzerinde kırmızı `KÜF MÜ?` damgası | **EFSANE 1: BEYAZ AĞ** | `switch.wav` | **Can:** Poşetin içi bembeyaz sardı, küf bastı sandım! |
| 3 | `3.8–6.3s` (`2.5s`) | `cast/variants/dogac_konusma.png` + yeşil `DOĞRU: MİSEL` damgası | **ASLINDA SAĞLIKLI MİSEL** | `reward.wav` | **Doğaç:** Değil Can! Bembeyaz gelişim en temiz miselin işareti. |
| 4 | `6.3–8.7s` (`2.4s`) | `cast/variants/doga_not.png` + `racks/rackgrown_5.png` yan yana | **EFSANE 2: TÜYLENME** | `click.wav` | **Doğa:** Peki sapın dibindeki minik beyaz tüyler bozulma mı? |
| 5 | `8.7–11.4s` (`2.7s`) | `cast/variants/raisa_hoca_konusma.png` + mavi rüzgâr çizgisi animasyonu | **TAZE HAVA İSTİYOR** | `sow.wav` | **Raisa Hoca:** Hayır çocuklar, sadece taze hava istiyorlar! Fanı açınca yatışır. |
| 6 | `11.4–13.9s` (`2.5s`) | `cast/variants/sude_saskin.png` + kapalı poşet uyarısı | **EFSANE 3: NAYLON** | `alert.wav` | **Sude:** Tazeliği saklamak için naylon poşete sıkıca bağlasak? |
| 7 | `13.9–16.5s` (`2.6s`) | `cast/variants/sude_sevinc.png` + `pack.wav` kese kâğıdı vurgusu | **NEFES ALAN KESE KÂĞIDI** | `pack.wav` | **Sude:** Sakın! Naylonda su salar; nefes alan kese kâğıdı kurtarır. |
| 8 | `16.5–18.8s` (`2.3s`) | `racks/rackgrown_11.png` parlak hasat kesiti | **TAM ZAMANINDA HASAT** | `harvest.wav` | **Doğa:** Üstelik şapka kenarı dönmeden alırsan taptaze kalır! |
| 9 | `18.8–21.4s` (`2.6s`) | 4 arkadaş şerit (`can_sevinc`, `doga_sevinc`, `dogac_sevinc`, `sude_sevinc`) | **MİKOLOJİ DEFTERİ OYUNDA** | `coin.wav` | **Can:** Eğitimde not aldığımız tüm bu kurallar oyunun defterinde! |
| 10 | `21.4–23.8s` (`2.4s`) | `cast/ev_ve_balkon_izometrik_hd.png` + hızlı raf geçişi | **SEN KAÇINI BİLİYORDUN?** | `click.wav` | **Doğaç:** Üçte kaç bildin? Yorumlara skorunu yaz. |
| 11 | `23.8–26.0s` (`2.2s`) | `brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png` + `pinsetmantar.com/game` | **ÜCRETSİZ OYNA · KAYDET** | `reward.wav` | **Raisa Hoca:** Gönderiyi kaydet, balkondan başlamak için link profilde! |

---

### Blueprint #3 — POV Keşif Kancası: *"POV: Beşiktaş'ta 4 Arkadaşın Sabah 06:00 Rotası"*
- **Format Kökeni:** 2026 sonu *"POV: gizli bir indie oyun buldun"* + mahalle keşfi / yorumla semt seçme döngüsü.
- **Süre / Çekim / Tempo:** **`28.0 sn`** · **`12 çekim`** · Ortalama çekim: **`2.33 sn`** · Kanca: **`1.2 sn`** (`< 1.5 sn`).
- **Müzik (BGM):** `assets/audio/bgm/ad02_besiktas_cinematic.mp3` (sıcak sinematik İstanbul sabahı).

| # | Zaman Aralığı (Süre) | Görsel & Hareket (`pinset-video-factory/assets/`) | Dinamik Altyazı | SFX | Karakter TTS Repliği |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.0–1.2s` (`1.2s`) | `cast/besiktas_harita_izometrik_2k.jpg` hızlı zoom-in | **POV: SAAT 06:00 BEŞİKTAŞ** | `switch.wav` | **Can:** Beşiktaş'ta mantar oyunu yapan 4 arkadaş! |
| 2 | `1.2–3.6s` (`2.4s`) | `cast/ev_ve_balkon_cutout.png` + `racks/rackgrown_11.png` | **1. DURAK: BALKON** | `sow.wav` | **Can:** Gün iki raflık balkonda nem dengesiyle başlıyor. |
| 3 | `3.6–6.0s` (`2.4s`) | `map/dikilitas.webp` + `cast/variants/doga_yurume.png` | **2. DURAK: DİKİLİTAŞ** | `click.wav` | **Doğa:** Adımları saydım, yolu yarıya indirdim. Sıfır israf! |
| 4 | `6.0–8.4s` (`2.4s`) | `map/ihlamurdere.webp` + `cast/variants/raisa_hoca_yurume.png` | **3. DURAK: IHLAMURDERE** | `reward.wav` | **Raisa Hoca:** Sabah ilk iş temizlik ve sabır çocuklar! |
| 5 | `8.4–10.8s` (`2.4s`) | `cast/variants/dogac_yurume.png` + `cast/variants/dogac_inceleme.png` | **STERİL KONTROL** | `pack.wav` | **Doğaç:** Kavanozlar tertemiz, taze kasalar hazır! |
| 6 | `10.8–13.3s` (`2.5s`) | `map/koyici.png` + `cast/variants/sude_yurume.png` | **4. DURAK: KÖYİÇİ** | `coin.wav` | **Sude:** Sepet elimde, Köyiçi esnafı sabah tazesini bekliyor! |
| 7 | `13.3–15.8s` (`2.5s`) | `map/akaretler.webp` + `cast/variants/sude_konusma.png` | **5. DURAK: AKARETLER** | `harvest.wav` | **Sude:** Akaretler yokuşunda iki selam, bütün sepet tamam! |
| 8 | `15.8–18.3s` (`2.5s`) | `map/ortakoy.png` + `cast/variants/can_sevinc.png` | **6. DURAK: ORTAKÖY** | `coin.wav` | **Can:** Sahile indiğimizde günün kazancı kasaya akıyor. |
| 9 | `18.3–20.7s` (`2.4s`) | `map/meydan_iskele.webp` + vapur titreşim vurgu | **7. DURAK: İSKELE** | `switch.wav` | **Doğa:** Vapur düdüğü çalmadan son teslimatı yakaladık! |
| 10 | `20.7–23.3s` (`2.6s`) | `cast/tesis_izometrik_2k.jpg` geniş plan zoom-out | **BALKONDAN ATÖLYEYE** | `reward.wav` | **Doğaç:** İki rafla başlayıp kendi atölyemizi kuruyoruz. |
| 11 | `23.3–25.7s` (`2.4s`) | `cast/workshop_scenery_backdrop.jpg` + 4 arkadaş yan yana | **SIRADAKİ SEMT NE OLSUN?** | `click.wav` | **Sude:** Sıradaki güncellemede hangi semti açalım? Yorumlara yaz! |
| 12 | `25.7–28.0s` (`2.3s`) | `brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png` + `pinsetmantar.com/game` (haritaya döngü) | **İNDİRMEDEN ÜCRETSİZ OYNA** | `harvest.wav` | **Can:** Tarayıcıda ücretsiz aç, sabah rotasına hemen katıl! |

---

## 4. Üretim ve Doğrulama Akışı (`@video-producer`)
1. **TTS Üretimi:** Blueprint #1'in 13 repliğini `gemini-3.8-flash-tts` ile üret (`24000 Hz`, mono, `64 kbps` MP3; `silenceremove` yok, `Ra-i-sa` 3 hece, `Do-ğaç` net D).
2. **HyperFrames Kompozisyonu:** `compositions/kisa-filmler/ns03-viral-uyarlama.html` (`1080×1920`, `30 fps`, keskin piksel render, `y:220..1420` güvenli altyazı).
3. **Otomatik Kontroller:** `node scripts/preflight-guard.mjs` -> MP4 render -> `node scripts/score-virality.mjs` -> `scripts/reverse-url.ps1` ile kesim temposunun `1.8–3.0 sn/çekim` bandında olduğunu doğrula.
4. **Görsel İnceleme:** `pinset-video-factory/studio-hub.html` (`node scripts/build-studio-hub.mjs` + `node scripts/studio-hub-server.mjs` -> `http://127.0.0.1:4190/`) üzerinden çıktıyı ve JSON raporlarını doğrula.

---

## 5. Kurulu Araç Zinciri, Uyarlanan Videoların Canlı Yayın Durumu ve Meta Ads Testleri (20 Aralık 2026)

### 5.1 Diskte Doğrulanan Yerel Tersine Mühendislik Araçları (`pinset-video-factory/tools/`)

| Katman | Doğrulanmış Paket / Dosya | Rol |
| :--- | :--- | :--- |
| **`tools/venv/` (Python)** | `scenedetect 0.7.4`, `yt-dlp 2026.12.12`, `editast 0.1.1` (editable: `tools/video-reverse-engineer`), `opencv-python 5.1.0.95`, `numpy 2.5.5`, `scipy 1.16.3`, `imageio-ffmpeg 0.8.2` | Kesim/sahne tespiti, opsiyonel URL indirme, CPU Edit AST analizi ve ses/onset hesapları |
| **`tools/venv/Scripts/` CLI** | `scenedetect.exe`, `yt-dlp.exe`, `editast.exe` | Doğrudan komut satırı çağrıları |
| **Sistem CLI & Python 3.12** | `ffmpeg 9.1-full_build-www.gyan.dev`, `ffprobe`, `node`, `onnxruntime 1.32.0` | Medya ölçümü, ses yüksekliği (`volumedetect`/`loudnorm`), kontakt pafta ve betik yürütme |
| **Klonlanmış Depolar (`tools/`)** | `rea-video`, `video-reverse-engineer`, `video-reverse-engineering` | `VIDEO.md` taksonomisi, Edit AST ve boru hattı referansları |
| **Yardımcı Betikler (`scripts/`)** | `reverse-analyze.py`, `reverse-url.ps1` | Yerel MP4 veya URL -> `analysis.json`, `keyframes/`, `contact_sheet.png`, `VIDEO_BREAKDOWN.md` |

> [!NOTE]
> **Şeffaf Kurulum Notu:** **RapidOCR** (`rapidocr`) bu ortamda `tools/venv/` veya sistem Python altında **kurulu değildir**. Mevcut yerel tersine mühendislik hattı OCR olmadan kesim, tempo, ses ve anahtar kare analizi çalıştırır.

### 5.2 Uyarlanan Videoların Üretim & Canlı Yayın Durumu (`NS03`, `NS05`, `NS06`, `REK02`)

Aktif CDN yalnızca **`https://cdn.pinsetmantar.com`** (`*.r2.dev` Türkiye ISP engeli nedeniyle canlıda yasaktır). Tüm renderlar `1080×1920`, `30 fps`, `h264+aac` formatındadır.

| Kod / ID | Başlık & Dosya | Boyut (Bayt) | Süre | `score-virality` / Tempo | `validate-episode` | Yayın & R2 Durumu | Meta Ads Kreatif Testi |
| :--- | :--- | ---: | :---: | :--- | :--- | :--- | :--- |
| **`NS05`** (`ns05-viral-efsane`) | **3 Mantar Efsanesi vs Gerçek** (`renders/kisa-filmler/ns05-viral-efsane.mp4`) | `57,541,975` | `42.4s` | **`100/100`** (`24` kesim, ort. `1.70s`) | `validate.json` henüz yok | **CANLI** — IG `DhJXpulBngb` · YT [mXDdhKQZ-kw](https://youtube.com/shorts/mXDdhKQZ-kw) · R2 `.../social/ns05-viral-efsane.mp4` | `NS05` — **İşlem Sürüyor** |
| **`NS03`** (`ns03-viral-uyarlama`) | **Sarı Damlalar: Çöpe mi Atıyoruz?** (`renders/kisa-filmler/ns03-viral-uyarlama.mp4`) | `59,961,569` | `44.8s` | **`100/100`** (`22` kesim, ort. `1.95s`) | `validate.json` henüz yok | **CANLI** — IG `DhJXjw0Bica` · YT [7ACIOFJ6y0I](https://youtube.com/shorts/7ACIOFJ6y0I) (`132` izl., `1` beğ.) · R2 `.../social/ns03-viral-uyarlama.mp4` | `NS03` — **Taslak halinde** |
| **`NS06`** (`ns06-viral-pov-besiktas`) | **POV: Beşiktaş'ta 4 Arkadaşın Sabah 06:00 Rotası** (`renders/kisa-filmler/ns06-viral-pov-besiktas.mp4`) | `52,073,191` | `38.2s` | **`100/100`** (`21` kesim, ort. `1.74s`) | `validate.json` henüz yok | **HAZIR / YAYINLANMADI** — R2 `https://cdn.pinsetmantar.com/social/ns06-viral-pov-besiktas.mp4` | Henüz oluşturulmadı |
| **`REK02`** (`rek02-rifki-gizli-gorev`) | **Rıfkı'nın Gizli Görevi: On Üçüncü Kasa** (`renders/reklamlar/rek02-rifki-gizli-gorev.mp4`) | `67,876,999` | `52.0s` | **`100/100`** (`27` kesim, ort. `1.86s`) | **`PASS`** (`0` blocked, `1` warn) | **CANLI** — IG [DhJhuU-Mekq](https://www.instagram.com/reel/DhJhuU-Mekq/) · YT [nWqRMV0Vpro](https://youtube.com/shorts/nWqRMV0Vpro) · R2 `.../social/rek02-rifki-gizli-gorev.mp4` | Taslak `120252559777430189` (hazırlıkta) |

### 5.3 7/7 Instagram Reels <-> YouTube Shorts Canlı Eşleşme Özeti (20 Aralık 2026)

Yukarıdaki `NS05`, `NS03` ve `REK02` ile birlikte toplam **7 video** her iki platformda eşzamanlı yayındadır:
1. `ns05-viral-efsane`: IG `DhJXpulBngb` | YT `mXDdhKQZ-kw` | Meta Ad `NS05` (`İşlem Sürüyor`)
2. `ns03-viral-uyarlama`: IG `DhJXjw0Bica` | YT `7ACIOFJ6y0I` (`132` izl., `1` beğ.) | Meta Ad `NS03` (`Taslak halinde`)
3. `ad01-oyun-ici-tanitim`: IG `DhIX5IYoYQk` | YT `ouyuMWvQsaE` (`62,789,189` B, `46.3s`)
4. `ns01-bolum1-iki-raf`: IG `DhJFBA2Iztp` | YT `6PlWL-lBFoM` (`63,982,941` B, `43.0s`)
5. `ns02-bolum2-yari-fiyat`: IG `DhJFn65ovoY` | YT `8TqlojiWBOM` (`56,572,352` B, `39.4s`)
6. `rek01-iki-raf-reklam` (`Link Bioda`): IG `DhJFJt1oju8` | YT `iA6ZHlEEknI` (`90,604,196` B, `45.8s`, `1080×1920`)
7. `rek02-rifki-gizli-gorev`: IG `DhJhuU-Mekq` | YT `nWqRMV0Vpro` (`67,876,999` B, `52.0s`, `1080×1920`, `h264+aac`) | Meta Ad taslak `120252559777430189`

*(Not: `data/social_live_inventory.json` `2026-12-19T21:36:12.659Z` tarihli önceki anlık görüntüdür — 4 IG / 0 YT.)*
