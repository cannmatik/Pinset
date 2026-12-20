# Pinset — Video Fabrikası Mimarisi, 2025–2026 Kısa Video Trendleri ve Reklam Kreatifleri

> **Kapsam:** 3 kardeş video fabrikasının (`25-squares-video-factory`, `sorgera-video-factory`, `valmatik-launch-film`) salt-okunur teknik denetimi, **Pinset Video Fabrikası** mimari planı, 2025–2026 TikTok / Instagram Reels / YouTube Shorts trend analizi ve **yalnızca mevcut oyun kadrosuyla** (`Can`, `Doğa`, `Doğaç`, `Sude`, `Raisa Hoca` — **yeni karakter yok**) hazırlanmış 15–25 saniyelik **sosyal medya reklam kreatif şablonları** (`TikTok Spark Ads`, `Meta Reels Ads`, `YouTube Shorts`).
>
> **İlgili Belgeler:** [SOSYAL_LOGO_REHBERI.md](file:///c:/Users/Matik/Documents/GitHub/Pinset/docs/SOSYAL_LOGO_REHBERI.md) · [SWARM_ARASTIRMA_VE_HOSTING.md](file:///c:/Users/Matik/Documents/GitHub/Pinset/docs/SWARM_ARASTIRMA_VE_HOSTING.md) · [AGENTS.md](file:///c:/Users/Matik/Documents/GitHub/Pinset/AGENTS.md)

---

## 1. Kardeş Video Fabrikalarının Teknik Denetimi (Salt-Okunur Bulgular)

Üç aktif üretim reposu incelendi ve Pinset için doğrudan yeniden kullanılabilir mühendislik desenleri çıkarıldı:

| Repo | Odak & Teknoloji | En Güçlü Kalıp / Araç | Pinset İçin Alınacak Ders |
| :--- | :--- | :--- | :--- |
| **`25-squares-video-factory`** | Mobil/web bulmaca oyunu; HyperFrames + GSAP + Vertex AI (`Veo 3.1`, `Gemini 2.5 Pro TTS`, `Gemini 2.5 Flash Image`) + kablosuz ADB `60fps` gerçek telefon kaydı | `scripts/lib/deterministic-renderer.mjs` (statik kare dedup), `scripts/run-qa.mjs` (`ffprobe` + `volumedetect` + 4×3 contact sheet), `scripts/upload-youtube.mjs` (`--expect-channel` koruması), `research/HOOKS_AND_GROWTH_PLAYBOOK.md` | **Gerçek cihaz/oyun kaydı zorunluluğu**, güvenli dikey alan (`y=220..1420`, `720px` genişlik), **Veo tek konuşmacılı shot/reverse-shot kuralı**, **`<3s loudnorm` tuzağı** ve **kanal adı koruma kilidi** |
| **`sorgera-video-factory`** | Çoklu en-boy B2B launch filmleri (`9:16`, `16:9`, `4:5`); `hyperframes@0.10.29`, `gsap@3.15.1`, `lyria-3-pro-preview`, `Chirp 3 HD` IPA SSML, `@napi-rs/canvas` | `sorgera-v2-films/shared/` (`seams.js`, `camera-rig.js`, `brand-reveal.js`, `tokens.css`), `scripts/preflight-guard.mjs`, `scripts/run-v2-qa.mjs` (1 görselde contact sheet QA), `scripts/generate-thumbnails.mjs` | **Seam Ledger + Track 0/1 ping-pong**, **opak `#root` beyaz flaş koruması**, **`preserveHeadTailRoomWav()`** (`silenceremove` yasağı!), **`preflight-guard.mjs`** otomatik kural kilidi ve **sıfır `filter: blur()`** |
| **`valmatik-launch-film`** | 60sn `1920×1080` lansman filmi; `hyperframes@0.10.29`, `Algenib` derin bariton TTS, DSP stereo SFX, Playwright gerçek UI çekimi | `docs/VIDEO-PRODUCTION-GUIDE.md`, `scripts/build-valmatik-audio.mjs` (5 saf Node DSP SFX + `-16 LUFS` mastering), `scripts/capture-real-ui.mjs`, `compositions/s1..s7.html` | **Audio-as-Clock disiplini** (her sahne geçişinden önce `>=400ms` temiz nefes payı), **ilk karede gizli DOM flaşını önlemek için timeline dışı `gsap.set`**, **`ffprobe` + gerçek MP4 kare doğrulaması** |

### 1.1 Kritik Üretim Tuzakları ve Doğrulanmış Çözümleri

| Tuzak | Kaynak Repo & Gözlem | Pinset İçin Zorunlu Çözüm |
| :--- | :--- | :--- |
| **`<3s` `loudnorm` ses ezilmesi** | `25-squares` `README.md`: FFmpeg tek geçişli `loudnorm`, 3 sn altı klipte Shot 1'i **`-57.9 dB`**'e düşürdü | Kısa replik/SFX kliplerinde yalnızca doğrusal `volume=` + `alimiter`; `loudnorm` (`I=-14 LUFS` sosyal / `-16 LUFS` web, `TP=-1.2 dBTP`) **yalnızca nihai mix** çıkışında |
| **FFmpeg `silenceremove` ünsüz kırpması** | `sorgera` `PITFALLS_AND_GUARDRAILS.md` (`AUDIO-HEAD-TRIM`): `"Windows Desktop"` `"k-top"` olarak kesildi | `silenceremove` yasak; 16-bit PCM `-52 dB` taramasıyla başta **`95–100 ms`**, sonda **`100–110 ms`** sessiz tampon (`preserveHeadTailRoomWav`) |
| **Veo 3.1 çoklu konuşmacı karışması** | `25-squares` `README.md`: Aynı karede iki konuşan yüz ses/dudak senkronunu bozuyor | Gerçek/AI hibrit kliplerde **her karede tek konuşmacı** (`Shot / Reverse-Shot`); oyun içi sahneye 3. anlatıcı yüzü koyma |
| **Beyaz geçiş flaşı ve opaklık düşüşü** | `sorgera` `MOTION_AND_3D_CAMERA_GUIDE.md` & `valmatik` | `#root`, `html`, `body` opak zemin (`#24140B` koyu ahşap veya `#FAF2DF` krem parşömen); Track 0 / Track 1 `0.24–0.44s` örtüşme + `clipWipe` / `cutTheCurve` |
| **Dikey metin kırpılması (`overflow: hidden`)** | `sorgera` (`MASK-ZERO-PADDING`): `"On-Premise"` sol kenarı kesildi | Tüm yatay açılma maskelerinde en az **`8–12 px` sol iç boşluk** |
| **Yanlış YouTube kanalına yükleme** | `25-squares` `AUTOMATION_SETUP.md`: İlk deneme kişisel kanala gitti | `upload-youtube.mjs` içinde **`--expect-channel "Pinset Mantar"`** (veya resmi kanal adı) zorunlu kontrolü |
| **Emülatör / düşük FPS oyun kaydı** | `25-squares` `README.md`: Android emülatör ~15–20fps takıldı | Godot 4.8 **masaüstü doğrudan kayıt** veya **POCO/gerçek telefon ADB 60fps kare çıkarımı** (`assets/frames/`) |
| **UTM kaybı (`loader.js`)** | `#14` `@researcher` bulgusu: `loader.js` L50 `location.origin + '/game/'` kopyalarken `?utm_source=...` düşüyor | Tüm reklam bağlantıları `/game/?utm_source=...&utm_medium=...&utm_campaign=...&utm_content=...` biçiminde kullanılmalı (`@web-pwa` düzeltmesiyle eş zamanlı) |

---

## 2. Pinset Video Fabrikası Mimarisi (Blueprint)

`pinset-video-factory/` bağımsız kardeş repo olarak (`C:\Users\Matik\Documents\GitHub\pinset-video-factory`) **aktif üretimdedir**. Böylece Godot oyun reposu ağır MP4/kare dosyalarıyla şişmez.

```text
pinset-video-factory/
├── hyperframes.json                 # Varsayılan 1080x1920 @ 30fps (9:16 reklam/Reels)
├── package.json                     # npm run new-ad / build-audio / preflight / qa / render
├── shared/
│   ├── tokens.css                   # Pinset ahşap/parşömen/terracotta palet + Jersey/Pixeloid yerel fontlar
│   ├── seams.js                     # Opaque root guard + clipWipe + cutTheCurve (sıfır blur!)
│   ├── captions-rail.js             # Güvenli alan (y=220..1420) sessiz-izleme altyazı şeridi
│   └── brand-outro.js               # brand/02-sosyal-medya-logo/pinset-sosyal-rozet.png + brand/03-oyun-logo/pinset-oyun-ikon.png CTA kartı
├── assets/
│   ├── game-captures/               # Godot 4.8 / gerçek telefon 60fps kareleri (f_0001.jpg...)
│   ├── real-farm/                   # Beşiktaş gerçek tesis time-lapse + fısfıs/hasat ASMR ham klipleri
│   ├── cast/                        # Yalnızca mevcut 5'li: can, doga, dogac, sude, raisa_hoca portreleri
│   ├── fonts/                       # Jersey15, Jersey20, Pixeloid (Türkçe tam destekli, .ttf/.woff2)
│   ├── sfx/                         # fisfis.wav, hasat_cit.wav, sikke_ses.wav, ahsap_tik.wav, pin_pop.wav
│   └── music/                       # Telifsiz akustik/lo-fi + sıcak piksel loop (90-108 BPM)
├── compositions/
│   ├── ads-9x16/                    # TikTok Spark Ads / Meta Reels Ads / YouTube Shorts (1080x1920)
│   ├── feed-1x1/                    # Meta Carousel / X / Instagram 1:1 (1080x1080) & 4:5 (1080x1350)
│   └── web-16x9/                    # Site hero & Steam/Play fragmanları (1920x1080)
├── scripts/
│   ├── preflight-guard.mjs          # Pinset kuralları: sıfır OS emoji, sıfır ham teknik terim, 5'li kadro kilidi
│   ├── build-ad-audio.mjs           # PCM head/tail guard + BGM -14dB ducking + ASMR katmanlama
│   ├── run-qa.mjs                   # ffprobe + volumedetect + tek görsel contact sheet (qa-contact-sheet.jpg)
│   ├── generate-thumbnails.mjs      # 9:16 kapak + 16:9 YouTube thumbnail + 4:5 Meta kartı
│   └── upload-youtube.mjs           # --expect-channel korumalı Shorts/16:9 yükleme
├── renders/                         # Çıktı MP4'ler (9x16, 1x1, 16x9)
└── reports/contact-sheets/          # Görsel QA onay tabloları
```

### 2.1 Pinset Preflight Kural Seti (`preflight-guard.mjs`)

- **`NO-OS-EMOJI`:** Altyazı ve overlay içinde `🍄`, `🔥`, `⚡`, `♥`, `⚙` vb. işletim sistemi emojisi yasak (`AGENTS.md` Yasa 1); piksel ikon PNG (`assets/ui/icons/*.png`) kullan.
- **`NO-TECH-JARGON`:** Reklam kartlarında `%BE`, `CO2 ppm`, `%RH`, `VPD`, `15 PSI`, `WASM`, `Godot` yasak; `nem`, `taze hava`, `pinleme`, `ilk hasat`, `misel`, `kompost` gibi doğal Türkçe kullan.
- **`CAST-LOCK`:** İsim/portre referansları yalnızca `can`, `doga`, `dogac`, `sude`, `raisa_hoca` (ve gerekiyorsa oyun içi rakip olarak yalnızca `kral_rifki`) olabilir; yeni karakter adı veya yüzü yakalanırsa `exit 1`.
- **`GAME-VIDEO-4-FRIENDS-OVERRIDE` (Zorunlu Kullanıcı Kararı):** Oyunla ilgili **TÜM videolarda** (`AD01`, `AD02`, `NS01–NS04`, `REK01` ve gelecek oyun videoları) daima **"4 arkadaş"** (`Can`, `Doğa`, `Doğaç`, `Sude` + mentor `Raisa Hoca`) ifadesi kullanılır. `"3 arkadaş"`, `"3 kurucu + oyunda Doğa"` veya `"OYUNDA DOĞA"` ayrım etiketleri oyun videolarında **kesinlikle kullanılmaz**; **Doğa Arda** mevcut piksel varyantlarıyla (`doga_konusma.png`, `doga_not.png`, `doga_sevinc.png`, `doga_yurume.png`) her oyun videosunda doğal ekip üyesi olarak yer alır. *(Not: Doğa Arda'nın gerçek hayatta mantar işinde olmadığı bilgisi yalnızca kurumsal/gerçek tesis kuruluş notlarında geçerlidir, oyun videolarında override uygulanır.)*
- **`NO-BLUR-AND-SAFE-ZONE`:** `filter: blur(` yasak; tüm metin/CTA blokları `x: 100..900` (sağ TikTok ikon sütunu boş) ve `y: 220..1420` güvenli bandında kalmalı.
- **`AUDIO-GUARD`:** `silenceremove` ve `<3s` `loudnorm` tespit edilirse render bloklanır; toplam master çıkış **`-14.0 LUFS ±1`**, **`TP <= -1.2 dBTP`**.
- **`UTM-REQUIRED`:** End-slate ve açıklama metinlerindeki her linkte `utm_source` ve `utm_campaign` zorunludur.

### 2.2 Çoklu En-Boy Üretim Matrisi

| Format | Çözünürlük | FPS | Platform / Kullanım | Güvenli Metin Bandı | Hedef Dosya Boyutu |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **9:16 Dikey** | `1080×1920` | `30` (`60` oyun kesitlerinde) | TikTok Spark Ads, IG Reels Ads, YouTube Shorts | `y: 220..1420`, sağdan `180px` boşluk | `6–18 MB` |
| **4:5 Akış** | `1080×1350` | `30` | Meta Feed / LinkedIn | `64px` X, `74px` Y kenar payı | `4–12 MB` |
| **1:1 Kare** | `1080×1080` | `30` | Carousel / Web gömme / X | `60px` her kenar | `4–10 MB` |
| **16:9 Yatay** | `1920×1080` | `30/60` | YouTube, Steam, Play Store, `pinsetmantar.com` | `84px` X, `56px` Y | `6–20 MB` |

---

## 3. 2025–2026 Kısa Video Trendleri (Indie Oyun + Gerçek Çiftlik)

Güncel web araştırması (TikTok, Instagram Reels, YouTube Shorts — indie game build-in-public ve mushroom time-lapse ASMR ekosistemleri) Pinset'in benzersiz **"Gerçek Beşiktaş mantar tesisi + Piksel cozy tycoon oyunu"** ikilisini **5 yüksek tutundurmalı format** ile öne çıkarıyor:

### 3.1 Ritim Eğrisi (Pacing Curve) — Tüm Formatlar İçin Standart

```text
0.0s ── 1.5s : GÖRSEL KANCA (Sıfır logo, sıfır "Merhaba"! Hareket/kontrast/fısfıs/sorun ortasından başla)
1.5s ── 4.0s : MERAK BOŞLUĞU ("Peki Beşiktaş'taki balkonda 48 saatte ne oldu?")
4.0s ── 18.0s: ÖDÜL / OYNANIŞ KANITI (Hızlı kesitler, her 1.5–2.5sn'de görsel değişim, tek ana mesaj)
18.0s ─ 22.0s: NET CTA + KUSURSUZ DÖNGÜ (End-slate + ilk kareye görsel/ses bağlantısı = %100+ rewatch)
```

- **Sessiz İzleme Kuralı (`Muted-First`):** İzleyicilerin ~%80–85'i ilk 3 saniyeyi sessiz izler. İlk karedeki üst altyazı tek başına kancayı taşımalıdır (en fazla 6–8 kelime, kalın koyu dış kontur veya yüksek kontrastlı parşömen/ahşap bant).
- **Sıfır Logo Girişi:** İlk 1.5 saniyede logo veya stüdyo açılış ekranı **kesinlikle gösterilmez** (`25-squares` `HOOKS_AND_GROWTH_PLAYBOOK.md` & indie pazarlama bulguları).

### 3.2 Beş Ana Viral Format

1. **Bölünmüş Ekran: "Gerçek Tesis vs Piksel Oyun" (Dual-Stimulus Retention)**
   - **Neden çalışır:** Üst yarıda gerçek mantar poşeti/fısfıs/hasat, alt yarıda Pinset oyunundaki birebir aynı raf/nem/hasat animasyonu. İki uyaran aynı anda gözü ekranda tutar ve *"Bu gerçek bir çiftliğin kendi oyunu mu?!"* şaşkınlığı yorum tetikler.
   - **Örnek Başlık:** `"Soldaki gerçek Beşiktaş atölyesi, sağdaki bizim yaptığımız oyun."`
2. **"Gün-N" Build-in-Public Mini Bölümleri**
   - **Neden çalışır:** Seri takibi yaratır (algoritma geri dönen izleyiciyi ödüllendirir). Gerçek hatalar (ters takılan nem fişi, yeşil küf kavanozu, küçük balkona sığmayan raf) kusursuz reklamlardan çok daha fazla güven ve yorum üretir.
   - **Örnek Başlık:** `"Beşiktaş'ta gerçek mantar tesisi kuruyoruz — Gün 14: İlk pinler göründü!"`
3. **Cozy POV / Karakter Mikro-Dramaları (Yalnızca Mevcut 5'li Kadro!)**
   - **Neden çalışır:** İzleyici karakterlerle duygusal bağ kurar (`Can`, `Doğa`, `Doğaç`, `Sude`, `Raisa Hoca`). Oyunun kendi portreleri ve gerçekçi esprileri (`besiktas_characters_and_quests.json` replikleri) kullanılır.
   - **Örnek Senaryo:** `Can` gece `03:00` nem bildirimi ekranına bakar → `Doğaç` yeşil küf kavanozuna *"Küfün erişim izni yok!"* der → `Raisa Hoca` sakince *"Önce taze hava verin"* uyarısı verir → oyun içi raf canlanır.
4. **48 Saatlik Mantar Time-Lapse + Hasat ASMR + 2sn Piksel Kesit**
   - **Neden çalışır:** İstiridye (özellikle **Pembe İstiridye**, **Altın/Sarı İstiridye** ve **Aslan Yelesi**) mantarlarının hızlandırılmış büyümesi hipnotiktir. Sabit LED ışık (güneş titremesi yok) + keskin bıçak/hasat çıtırtısı + ince fısfıs sesi → en tatmin edici anda 2 saniyelik piksel hasat ve altın sikke kesitiyle oyuna bağlanır.
   - **Döngü İpucu:** Video sonu hasat sonrası taze fısfıs anında kesilir ve ilk karedeki minik pin başlangıcına kusursuz bağlanır.
5. **Yorum Odaklı Topluluk Meydan Okumaları**
   - **Neden çalışır:** Yorum sayısı = TikTok/Reels organik erişim çarpanı. (**Kural:** Yeni oynanabilir karakter ekleme sözü **verilmez**; bunun yerine esnaf/sipariş notu, raf düzeni, renk/ayar veya test soruları sorulur.)
   - **Örnek Başlık:** `"Yorumda en çok istenen Beşiktaş lezzet/pazar siparişini test listemize alıyoruz!"` veya `"İlk partide nem mi kaçırdık, taze hava mı? Tahminini yaz, cevabı sonda!"`

### 3.3 Ses ve Müzik Tasarımı

| Katman | Kaynak / Stil | Hedef Seviye | Not |
| :--- | :--- | :---: | :--- |
| **ASMR / Oyun SFX** | Gerçek fısfıs, bıçakla hasat çıtırtısı, oyun içi sikke/pin sesi | `-6 dB` tepe | İlk 1.5s içinde mutlaka 1 keskin ses tetikleyicisi |
| **Konuşma (Varsa)** | Tek kişi doğal samimi ses (veya sentetik piksel blip + yüksek okunabilir altyazı) | `-16 LUFS` | `preserveHeadTailRoomWav` zorunlu; sessiz izlemeye %100 altyazı |
| **Müzik Yatağı (BGM)** | Sıcak akustik gitar / lo-fi / cozy piksel loop (`90–106 BPM`) | Konuşma altında `-14 dB` ducking | Telif riski sıfır (CC0 veya Vertex `lyria-3-pro-preview`) |

---

## 4. Sosyal Medya Reklam Kreatif Şablonları (15–25sn · Spark Ads / Reels Ads / Shorts)

> **Öncelikli Hedef (#15):** Doğrudan ücretli ve organik büyütmeye (TikTok Spark Ads, Meta Reels Ads, YouTube Shorts Ads) takılabilir **5 adet hazır 15–25 saniyelik reklam şablonu**. Tüm şablonlarda **yalnızca mevcut kadro (`Can`, `Doğa`, `Doğaç`, `Sude`, `Raisa Hoca`)** yer alır.

### Reklam 1 — **"Gerçek Mi Oyun Mu?"** (`18sn` · Split-Screen · Tüm Soğuk Kitle)
- **Kanal:** TikTok Spark Ads + Meta Reels Ads + YouTube Shorts
- **UTM:** `https://pinsetmantar.com/game/?utm_source=tiktok&utm_medium=paid&utm_campaign=ad01_gercek_vs_oyun`
- **Akış:**
  - `0.0–2.0s` *(Kanca)*: Üst yarı gerçek pembe istiridye fısfıs yakın çekimi (ASMR *fıss!*), alt yarı Pinset balkon rafı fısfıs animasyonu. Üst bant: **`Soldaki gerçek Beşiktaş. Sağdaki bizim oyun.`**
  - `2.0–6.0s` *(Merak)*: `Can` portre balonu: *"Gerçekte nem cihazının fişini ters taktık..."* → gerçek atölye kısa kesit + oyunda `Nem İstiyor` tepkisi.
  - `6.0–14.5s` *(Oynanabilir Kanıt)*: `Ek → Fısfısla → Hasat Et` hızlı 3'lü döngü (uçan piksel sikkeler, Beşiktaş pazarı satışı).
  - `14.5–18.0s` *(CTA + Döngü)*: `04-cift-kimlik-karakter.png` rozeti + **`ÜCRETSİZ OYNA — Tarayıcıda & Mobilde`** (`pinsetmantar.com/game`). İlk kareye fısfıs sesiyle döngü.
- **HyperFrames Spec:** `1080×1920`, `30fps`, `split-50-50` (`top: 0..960px` gerçek video kareleri, `bottom: 960..1920px` Godot 60fps kareleri, ortada `8px` ahşap ayırıcı `#5A341C`), `captions` `y: 880..950px` kalın `#FFF5DF` / `#231209` konturlu.

### Reklam 2 — **"Gece 03:00 Nem Krizi"** (`20sn` · Karakter Mikro-Draması · Can & Doğa)
- **Kanal:** TikTok Spark Ads + IG Reels Ads
- **UTM:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=paid&utm_campaign=ad02_can_gece03`
- **Akış:**
  - `0.0–2.0s` *(Kanca)*: Koyu mavi gece ışığında `Can` piksel portresi + telefon titreme sesi. Metin: **`Gece 03:00. Balkondan bildirim geldi.`**
  - `2.0–6.5s` *(Gerilim)*: Gerçek sensör ekranı / oyunda kırmızı uyarı (teknik rakam yok: **`Oda Bunaldı!`**) → `Can`: *"Uyumuyorum, gidip balkona bakacağım!"*
  - `6.5–13.5s` *(Çözüm)*: `Doğa` portresi gelir: *"İki rafı kaydır, hava dönsün."* → oyuncu dokunur → taze hava → mantarlar yaylanarak büyür!
  - `13.5–17.0s` *(Ödül)*: Sabah güneşi Boğaz vapuru geçerken bol hasat + `Sude` teslimat tezgahı.
  - `17.0–20.0s` *(CTA)*: `01-samimi-piksel-maskot.png` + **`Balkonunu Kur, İlk Hasadını Al · Ücretsiz Oyna`**.
- **HyperFrames Spec:** Track 0/1 ping-pong `cutTheCurve` (`distance: 110px`, `LEFT`), `Jersey20` `56px` başlık, konuşma balonları `#FFF5DF` parşömen 9-slice görünümü (`border: 4px solid #231209`), `#00000000` değil opak `#1D2738 -> #24140B` arka plan.

### Reklam 3 — **"Küfün Erişim İzni Yok!"** (`18sn` · Komedi + Bilgi · Doğaç & Raisa Hoca)
- **Kanal:** YouTube Shorts Ads + TikTok Spark Ads
- **UTM:** `https://pinsetmantar.com/game/?utm_source=youtube&utm_medium=paid&utm_campaign=ad03_dogac_kuf`
- **Akış:**
  - `0.0–2.0s` *(Kanca)*: Gerçek kavanozda beyaz misel vs yeşil küf makro karşılaştırma. Metin: **`Bu beyazlık iyi mi, küf mü?`**
  - `2.0–6.0s` *(Komedi)*: `Doğaç` portresi + kalkan ikonu: *"Yıllarca ağ güvenliği kurdum. Küfün erişim izni yok!"*
  - `6.0–12.0s` *(Oynanabilir Kanıt)*: Oyunda şüpheli rafa dokun → `Karantina` dairesel menüsü → `Raisa Hoca` sıcak uyarısı: *"Beş dakika sabır, iki haftalık emeği kurtarır."*
  - `12.0–15.5s` *(Payoff)*: Tertemiz bembeyaz kavanozdan dev altın istiridye salkımı çıkar.
  - `15.5–18.0s` *(CTA)*: **`Gerçek Mikolojiyi Oynayarak Öğren · Ücretsiz Oyna`**.
- **HyperFrames Spec:** `before-after-wipe` dikey tarayıcı çizgisi (`#B5482A` `6px`), `0.35s` *"stillness before climax"* duraksaması, salkım çıkışında `pop` SFX + `scale: 0.92 -> 1.0`.

### Reklam 4 — **"48 Saatlik Mantar Time-Lapse + Tek Dokunuş Hasat"** (`15sn` · ASMR / En Düşük CPM)
- **Kanal:** Meta Reels Ads + TikTok + Shorts
- **UTM:** `https://pinsetmantar.com/game/?utm_source=meta&utm_medium=paid&utm_campaign=ad04_timelapse_asmr`
- **Akış:**
  - `0.0–1.5s` *(Kanca)*: Patlamaya hazır pembe istiridye pin başlangıcı. Metin: **`2. günden 4. güne… sesi aç.`**
  - `1.5–9.5s` *(Hipnoz)*: Gerçek 48 saatlik hızlandırılmış açılım + amplifiye edilmiş yumuşak nem/büyüme ASMR sesi; ekranda temiz `Gün 2 → Gün 3 → Gün 4` piksel sayacı.
  - `9.5–12.5s` *(Sürpriz Kesit)*: Bıçakla *çıt!* hasat anında 2 saniyelik **Pinset piksel hasat** kesiti (`+ALTIN` sikke uçuşu + `Sude`: *"Sepet Beşiktaş'a gidiyor!"*).
  - `12.5–15.0s` *(CTA + Döngü)*: **`Kendi Atölyeni Büyüt · Ücretsiz Oyna`** → son kare taze fısfıs ile başa döner.
- **HyperFrames Spec:** Minimal metin (`y: 230px` üst etiket + `y: 1260px` CTA hapı), orta alanın %80'i ham mantar dokusuna ayrılır; kesitte `clipWipe` (`LEFT`, `0.26s`).

### Reklam 5 — **"Beşiktaş'ta 2 Rafla Başladık"** (`24sn` · Marka Hikayesi + Sude & 4 Ortak)
- **Kanal:** IG Reels Ads + Meta Feed (`4:5` varyant) + YouTube Shorts
- **UTM:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=paid&utm_campaign=ad05_besiktas_hikaye`
- **Akış:**
  - `0.0–2.5s` *(Kanca)*: Beşiktaş balkonundan Boğaz'a kısa gerçek çekim → anında `pinset_thumbnail_og.png` tarzı piksel Beşiktaş sahnesine dönüşür. Metin: **`Balkonda 2 raf. Gerçek çiftlik + piksel oyun.`**
  - `2.5–8.0s` *(Ekip Tanıtım — Hızlı 4'lü)*: `Can` (iklim), `Doğa` (düzen), `Doğaç` (steril kültür), `Sude` (Beşiktaş satış) — her biri 1.2sn, tek cümlelik espri.
  - `8.0–15.0s` *(Oynanış & Mahalle)*: `Raisa Hoca` rehberliğinde ilk hasat → `Atölye → Beşiktaş Haritası` sıcak geçişi → Cumartesi Pazarı'nda satış!
  - `15.0–20.0s` *(Gerçek Kanıt)*: Gerçek kese kağıdı + atölye rafı (`"Telefonuna uygulama gibi ekle, her yerde oyna"` küçük ipucu rozeti — `@researcher` #14 PWA bulgusuyla uyumlu).
  - `20.0–24.0s` *(CTA)*: **`Ücretsiz Oyna · pinsetmantar.com/game`**.
- **HyperFrames Spec:** `9:16` ana + `?aspect=4x5` alternatif (`1080×1350`); her ortak kartında `waterfallEntry` (`gap: 0.08s`, `decay: 0.84`).

### 4.1 HyperFrames Standart Sahne Token'ları (Tüm Reklamlar İçin)

| Öğe | Değer / Kural |
| :--- | :--- |
| **Opak Sahne Zemini** | Koyu `#24140B` (ahşap/gece), Açık `#FAF2DF` (parşömen/gündüz), Vurgu `#B5482A` (terracotta), Orman `#0E2922` |
| **Tipografi** | Yerel `Jersey20` / `Jersey15` / `Pixeloid` (Türkçe `ğ, ü, ş, ı, İ, ö, ç, ₺` tam destek; `image-rendering: pixelated`) |
| **Altyazı / Hook Stili** | `48–60px` başlık, `#FFF5DF` veya `#FFE28A` dolgu, `8–10px` `#231209` kontur + hafif sert piksel gölge (`4px 4px 0 #231209`) |
| **Bitiş Kartı (End-Slate)** | `04-cift-kimlik-karakter.png` veya `01-samimi-piksel-maskot.png` (`220px` dairesel), `ÜCRETSİZ OYNA` yeşil/pirinç piksel buton (`#2E7D4A` / `#F2B450`), kısa URL (`pinsetmantar.com/game`) |
| **Sıfır Yasak Öğeler** | `filter: blur()` yok, OS emojisi yok, modern SaaS yuvarlak cam kutu yok, `"Godot"` metni yok |

---

## 5. KPI Hedefleri ve Ölçüm Hunisi

`#14`, `#16`, `#17`, `#18` ile kurulacak Firebase Analytics (`G-0SJPHFD1Z8`) ve `pinset-open` UTM hunisi üzerinden takip edilecek başlangıç hedefleri (ilk 14 günlük pilot test sonrası kendi verimizle kalibre edilmelidir):

| Metrik | Pilot Hedef (İlk 2 Hafta) | Ölçüm Yeri | İyileştirme Aksiyonu |
| :--- | :---: | :--- | :--- |
| **3 Saniye Tutma (`3s Hold / Thumbstop`)** | **`>= %32–40`** | TikTok / Meta Ads Manager | Düşükse ilk 1.5s görsel kancayı ve üst metni değiştir (gövdeyi yeniden çekme!) |
| **Tamamlama Oranı (`Completion Rate`)** | **`>= %22–30`** (`15–20sn`) | TikTok / IG / YT Studio | Düşükse 4–12s arası kesit hızını artır, kusursuz döngü ekle |
| **Tekrar İzleme / Kaydetme / Paylaşım** | **`>= %3–5`** kaydet/paylaş | Platform Analytics | `ASMR + Split-Screen` veya `"Doğru/Yanlış"` merak boşluğu ekle |
| **Profil/Link Tıklama (`CTR`)** | **`>= %1.2–2.2`** | Ads Manager + UTM | CTA metnini `"İndirme yok, tarayıcıda ücretsiz oyna"` ile netleştir |
| **Oyun İçi İlk Eylem (`game_launch_ready` → `first_harvest`)** | Firebase hunisiyle ölçülecek *(baz veri **EKSİK**)* | `G-0SJPHFD1Z8` + `web/admin/` | `@web-pwa` + `@game-ux` Faz 2 yayını sonrası ölç |

---

## 6. İlk 2 Haftalık Pilot Üretim Sırası (10 Video)

| # | Kod | Format | Kadro | Süre | Birincil Platform |
| :-: | :--- | :--- | :--- | :-: | :--- |
| 1 | `AD01` | Split-Screen Gerçek vs Oyun | Can | `18s` | TikTok Spark + Reels |
| 2 | `AD02` | Gece 03:00 Nem Krizi | Can, Doğa | `20s` | TikTok Spark + Reels |
| 3 | `AD03` | Küfün Erişim İzni Yok | Doğaç, Raisa Hoca | `18s` | YT Shorts + TikTok |
| 4 | `AD04` | 48 Saat Time-Lapse ASMR | Sude (kısa kapanış) | `15s` | Meta Reels + Shorts |
| 5 | `AD05` | Beşiktaş'ta 2 Rafla Başladık | Can, Doğa, Doğaç, Sude, Raisa Hoca | `24s` | Reels + Feed `4:5` |
| 6 | `ORG01` | Build-in-Public Gün 1 | Can | `22s` | TikTok + Reels |
| 7 | `ORG02` | Build-in-Public Gün 7 (İlk Hata) | Doğaç | `20s` | TikTok + Reels |
| 8 | `ORG03` | Telefonuna Uygulama Gibi Ekle (PWA) | Sude (yönlendirme) | `16s` | Reels + TikTok |
| 9 | `ORG04` | Yorum Odaklı Esnaf/Sipariş Sorusu | Sude, Doğa | `17s` | TikTok + YT Shorts |
| 10 | `ORG05` | Pembe vs Altın İstiridye Hasat | Raisa Hoca | `19s` | Reels + YT Shorts |

---

## 7. Canlı Üretim Durumu, Studio Hub ve Tersine Mühendislik Araç Zinciri (20 Aralık 2026)

### 7.1 7/7 Instagram Reels <-> YouTube Shorts Canlı Eşleşme + Render Matrisi

`C:\Users\Matik\Documents\GitHub\pinset-video-factory\renders\` altında toplam **11 adet `1080×1920`, `30 fps`, `h264+aac` MP4** üretilmiştir. Aktif medya CDN adresi yalnızca **`https://cdn.pinsetmantar.com`** (`*.r2.dev` Türkiye ISP engeli nedeniyle canlıda yasaktır). *(Not: `data/social_live_inventory.json` içindeki `2026-12-19T21:36:12.659Z` tarihli kayıt daha erken bir denetim anlık görüntüsüdür — 4 IG / 0 YT — aşağıdaki tablo 20 Aralık 2026 doğrulanan canlı durumu yansıtır.)*

| # | Video ID & Başlık | Dosya (`renders/`) | Boyut (Bayt) | Süre | Skor / Doğrulama | Instagram Reels | YouTube Shorts | R2 CDN | Meta Ads |
| :-: | :--- | :--- | ---: | :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `ns05-viral-efsane` — **3 Mantar Efsanesi vs Gerçek** | `kisa-filmler/ns05-viral-efsane.mp4` | `57,541,975` | `42.4s` | `100/100` (`VIRAL_TIER`; `validate.json` yok) | `DhJXpulBngb` | [mXDdhKQZ-kw](https://youtube.com/shorts/mXDdhKQZ-kw) | `.../social/ns05-viral-efsane.mp4` | `NS05` — **İşlem Sürüyor** |
| 2 | `ns03-viral-uyarlama` — **Sarı Damlalar: Çöpe mi Atıyoruz?** | `kisa-filmler/ns03-viral-uyarlama.mp4` | `59,961,569` | `44.8s` | `100/100` (`VIRAL_TIER`; `validate.json` yok) | `DhJXjw0Bica` | [7ACIOFJ6y0I](https://youtube.com/shorts/7ACIOFJ6y0I) (`132` izl., `1` beğ.) | `.../social/ns03-viral-uyarlama.mp4` | `NS03` — **Taslak halinde** |
| 3 | `ad01-oyun-ici-tanitim` — **Oyun İçi Tanıtım (Balkondan Tesise)** | `tanitim/AD01-oyun-ici-tanitim-9x16.mp4` | `62,789,189` | `46.3s` | `94/100` (`PASS`, `0` warn) | `DhIX5IYoYQk` *(önceki ölçüm: `14` beğ., `2` yorum)* | [ouyuMWvQsaE](https://youtube.com/shorts/ouyuMWvQsaE) | `.../social/ad01-oyun-ici-tanitim.mp4` | — |
| 4 | `ns01-bolum1-iki-raf` — **Bölüm 1 — İki Rafla mı?** | `kisa-filmler/NS01-bolum1-iki-raf-9x16.mp4` | `63,982,941` | `43.0s` | `96/100` (`PASS`, `0` warn) | `DhJFBA2Iztp` | [6PlWL-lBFoM](https://youtube.com/shorts/6PlWL-lBFoM) | `.../social/ns01-bolum1-iki-raf.mp4` | — |
| 5 | `ns02-bolum2-yari-fiyat` — **Bölüm 2 — Yarı Fiyatına Sabotaj** | `kisa-filmler/NS02-bolum2-yari-fiyat-9x16.mp4` | `56,572,352` | `39.4s` | `96/100` (`PASS`, `0` warn) | `DhJFn65ovoY` | [8TqlojiWBOM](https://youtube.com/shorts/8TqlojiWBOM) | `.../social/ns02-bolum2-yari-fiyat.mp4` | — |
| 6 | `rek01-iki-raf-reklam` — **Link Bioda** | `reklamlar/REK01-iki-raf-reklam-9x16.mp4` | `90,604,196` | `45.8s` | `83/100` (`REVISE`; `validate PASS`, `2` warn) | `DhJFJt1oju8` | [iA6ZHlEEknI](https://youtube.com/shorts/iA6ZHlEEknI) | `.../social/rek01-iki-raf-reklam.mp4` | — |
| 7 | `rek02-rifki-gizli-gorev` — **Rıfkı'nın Gizli Görevi: On Üçüncü Kasa** | `reklamlar/rek02-rifki-gizli-gorev.mp4` | `67,876,999` | `52.0s` | `100/100` (`PASS`, `1` warn) | [DhJhuU-Mekq](https://www.instagram.com/reel/DhJhuU-Mekq/) | [nWqRMV0Vpro](https://youtube.com/shorts/nWqRMV0Vpro) | `.../social/rek02-rifki-gizli-gorev.mp4` | Taslak `120252559777430189` (hazırlıkta) |

**Render edilmiş & R2'ye yüklenmiş, henüz yayınlanmamış:**
- `ns06-viral-pov-besiktas` — **POV: Beşiktaş'ta 4 Arkadaşın Sabah 06:00 Rotası** (`kisa-filmler/ns06-viral-pov-besiktas.mp4`, `52,073,191` B, `38.2s`, `100/100` `VIRAL_TIER`, `validate.json` yok, R2 `https://cdn.pinsetmantar.com/social/ns06-viral-pov-besiktas.mp4`).

**Diskte render edilmiş diğer 3 video (henüz IG/YT canlı eşleşmede değil):**
- `NS03-bolum3-gece-kuf-sabotaji-9x16.mp4` (`72,695,916` B, `53.28s`, `94/100`, `validate PASS`, `1` warn)
- `NS04-bolum4-rifkinin-imparatorlugu-9x16.mp4` (`75,270,264` B, `52.82s`, `92/100`, `validate PASS`, `1` warn)
- `AD02-besiktas-tanitim-9x16.mp4` (`70,070,032` B, `62.0s`, `77/100` `REVISE`, `validate PASS`, `1` warn)

### 7.2 Yerel Önizleme Merkezi (`studio-hub.html`)

- **Dosya:** `C:\Users\Matik\Documents\GitHub\pinset-video-factory\studio-hub.html` (`42,730` bayt)
- **Üretici & Sunucu:** `node scripts/build-studio-hub.mjs` (statik HTML snapshot) ve `node scripts/studio-hub-server.mjs` (varsayılan **`http://127.0.0.1:4190/`**, sıfır harici bağımlılık, `.env` veya API anahtarı okumaz/yazmaz).
- **Amaç:** Render edilen tüm videoları, `validate`/`virality` JSON özetlerini ve HyperFrames önizleme akışını yerel ortamda tek ekranda incelemek.

### 7.3 Doğrulanmış Yerel Tersine Mühendislik Araç Zinciri (`tools/`)

Disk üzerinde `C:\Users\Matik\Documents\GitHub\pinset-video-factory\tools\` ve sistem PATH'inde doğrulanmış kurulumlar:

- **`tools/venv/` Python paketleri:** `scenedetect 0.7.4`, `yt-dlp 2026.12.12`, `editast 0.1.1` (editable: `tools/video-reverse-engineer`), `opencv-python 5.1.0.95`, `numpy 2.5.5`, `scipy 1.16.3`, `imageio-ffmpeg 0.8.2` (+ CLI: `scenedetect.exe`, `yt-dlp.exe`, `editast.exe`).
- **Sistem CLI & kütüphaneler:** `ffmpeg 9.1-full_build-www.gyan.dev`, `ffprobe`, `node`, `python` (3.12; `onnxruntime 1.32.0`).
- **Klonlanmış referans depolar (`tools/`):** `rea-video`, `video-reverse-engineer`, `video-reverse-engineering`.
- **Yardımcı betikler:** `scripts/reverse-analyze.py` (`PySceneDetect` + `ffmpeg`/`ffprobe` + `numpy` + opsiyonel `yt-dlp`) ve `scripts/reverse-url.ps1` (opsiyonel `-RunEditAst`).
- **Şeffaf Not:** **RapidOCR** (`rapidocr`) bu makinede `tools/venv/` veya sistem Python altında **kurulu değildir**; mevcut yerel analiz hattı OCR olmadan kesim, tempo, ses ve anahtar kare analizi yapar.
