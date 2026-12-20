# PİNSET — Video Tutma Analizi, 10-Repo Araştırması, NetShort Lock-In Kuralları ve Deterministik Doğrulama Rehberi

**Sürüm:** 2.0  
**Tarih:** 2026-12-19  
**Hazırlayan:** `researcher`  
**Hedef:** `pinset-video-factory` için doğrulanmış **10 açık kaynak video / kısa drama reposu**, FFmpeg telemetrisi, **5 deterministik PASS/BLOCKED kapısı (`scripts/validate-episode.mjs`)**, **0–100 virallik puanlama formülü (`scripts/score-virality.mjs`)** ve **38 maddelik dikey drama rubriği (`Vi7QY/screenwriter-skill`)**.

> **Yöntem Notu:** Tüm 10 repo doğrudan GitHub API ve ham dosya okuma (`raw.githubusercontent.com`) ile 2026-12-19 tarihinde doğrulanmıştır; üçüncü parti kurulum betikleri çalıştırılmamıştır. Oturumda `context7` MCP bağlı olmadığı için doğrulama birincil kaynak URL'leri ve yerel FFmpeg testleriyle yapılmıştır.

---

## 1. Doğrulanan 10 Açık Kaynak Video & Kısa Drama Reposu (2026-12-19)

| # | Repo | HTTP | Yıldız | Son Push / Dal | İncelenen Birincil Dosya(lar) | PİNSET İçin Alınan Somut Kural / Araç |
| --- | --- | --- | ---: | --- | --- | --- |
| 1 | [`F0rger123/claude-video-editing-god-mode`](https://github.com/F0rger123/claude-video-editing-god-mode) | 200 | 26 | 2026-12-15 / `main` | `.agents/skills/short-form-retention/SKILL.md`, `.agents/skills/short-form-edit/references/quality-gates.md`, `.agents/skills/editing-videos/references/hook-and-retention.md` *(Not: ağaçta `inspiration.md` dosyası bulunmadı)* | Tek video = tek kazanç (`payoff`), ilk `~3s` açık döngü, logo girişi yasağı, `~%87` ilk 3s karar eşiği, kodlanmış MP4 üstünde kalite kapıları (`validate-footage.mjs`, `validate-plan.mjs`). |
| 2 | [`BusyBee3333/viral-video-edit-skills`](https://github.com/BusyBee3333/viral-video-edit-skills) | 200 | 5 | 2026-07-19 / `main` | `SKILL.md`, `references/song-analysis.md`, `scripts/choose_viral_window.py`, `scripts/scan_shot_quality.py` | 10 Vazgeçilmez Yasa, `1080×1920 @ 30fps`, `libx264 yuv420p +faststart`, `aac 192k`, `5-test kanca kapısı` (`>= 4/5`), `MIN_GAP = 0.13s` kesim birleştirme, `<= 60 ms` beat yakalama, 15–30s döngü dikişi (`loop_seam`). |
| 3 | [`social-media-skills/video-editing-skill`](https://github.com/social-media-skills/video-editing-skill) | 200 | 64 | 2026-11-11 / `main` | `skills/video-editing-skill/references/editing-rules.md` | Duraklama profilleri (`youtube: 0.50s`, `tight: 0.30s`, `podcast: 0.80s`), kekeleme kesimi `< 0.25s`, punch-in zoom (`1.10x` / `1.15x`), ses hedefi `-14 / -16 LUFS`, `4 ms` fade, `> 190 WPM` hız uyarısı, `42 karakter × 2 satır` altyazı sınırı. |
| 4 | [`nateherkai/herk-edit-kit`](https://github.com/nateherkai/herk-edit-kit) | 200 | 3,673 | 2026-10-14 / `main` | `short-form-edit/SKILL.md`, `make-a-video/references/build-checklist.md` | HyperFrames + GSAP üretim kontrol listesi, `OPEN-LOOPS.json` izleme, 3 farklı açılış denemesi, metronom olmayan 1–2s görsel olay temposu, grafiklerden önce kurgu kilitleme. *(Not: `editing-rules.md` burada değil, #3 `social-media-skills/video-editing-skill` içindedir.)* |
| 5 | [`UnderleveledBuilder/awesome-short-drama-skills`](https://github.com/UnderleveledBuilder/awesome-short-drama-skills) | 200 | 3,592 | 2026-12-19 / `main` | `README.en.md` (121 proje + 16 açık kaynak platform) | **Kör Benchmark Round 1 (2026-10-18):** 10 senaryo skill'i × 3 koşu (Opus & GPT). Kontrol grubunu 3/3 yenen 4 skill: `zenstory-ai/drama-skills`, `Shanyin-ai/shanyin-screenwriting-master`, `jtydhr88/screenwriting-skills`, `adoria111/emma-screenwriting-skills` (kısa replik + eylemle duygu; bölüm sonu kancalarına dikkat). |
| 6 | [`Vi7QY/screenwriter-skill`](https://github.com/Vi7QY/screenwriter-skill) | 200 | 133 | 2026-04-12 / `main` | `references/iron_rules.md` | Repo açıklaması *"37 rule"* dese de `iron_rules.md` gerçekte **6 kategoride 38 kural** içerir (bkz. Bölüm 5). PİNSET mini dizisi için senaryo denetim rubriği olarak uyarlanmıştır. |
| 7 | [`lixiaoxiao9888-create/short-drama-factory`](https://github.com/lixiaoxiao9888-create/short-drama-factory) | 200 | 847 | 2026-12-02 / `master` | `golden-3s-hook-library.md`, `first-three-eps-beat-card.md`, `hongguo-beat-sheet.md`, `cliffhanger-master-formulas.md`, `validate_episode.py` | 7 altın 3s kanca arketipi, 5 açılış çöp-çekim yasağı (uyanma, >2s yol, açıklayıcı dış ses, boş kafe sohbeti), 5 cliffhanger formülü, **15s vites değişimi 4 vuruş kartı**, `E1–E27` / `N12–N14` otomatik doğrulama (`E4` kanca, `E6` cliffhanger, `E16` süre şişirme `4.5 karakter/s`, `E19` 15s yoğunluk, `E21` diyalog/aksiyon `%25–70`, `E24` en fazla 6 kesintisiz diyalog satırı). |
| 8 | [`charliewwdev/OpenMontage`](https://github.com/charliewwdev/OpenMontage) | 200 | 126 | 2026-12-08 / `main` | GitHub API meta verisi doğrulandı | Tek satır fikirden senaryo, kadro, storyboard ve ürün reklamına açık kaynak AI stüdyo akışı (mimari karşılaştırma referansı). |
| 9 | [`ken-fs/awesome-ai-micro-drama`](https://github.com/ken-fs/awesome-ai-micro-drama) | 200 | 27 | 2026-12-14 / `main` | GitHub API meta verisi doğrulandı | Dikey kısa drama açık kaynak araç, ajan skill ve prompt dizini. |
| 10 | [`zhuyansen/awesome-claude-video-skills`](https://github.com/zhuyansen/awesome-claude-video-skills) | 200 | 4,038 | 2026-12-19 / `main` | GitHub API meta verisi doğrulandı | 180 video üretim reposunu kategorize eden üst dizin. |

### 1.1. Ek FFmpeg / Klip Analiz Referansları (v1.0'dan Korundu)
| Araç / Repo | İşlev | Kullanım |
| --- | --- | --- |
| [`slhck/scenecut-extractor`](https://github.com/slhck/scenecut-extractor) | FFmpeg `scdet` çıktısını zaman damgalı JSON'a döker | Kesim aralığı ölçümü için referans model |
| [`Breakthrough/PySceneDetect`](https://github.com/Breakthrough/PySceneDetect) | Python + OpenCV sahne geçiş tespiti | Opsiyonel ikinci doğrulama |
| [`openclaw-easy/ViralMint`](https://github.com/openclaw-easy/ViralMint) | Yerel dikey kırpma ve klip puanlama hattı | Bulut bağımsız ön eleme mantığı |
| [`social-media-skills/video-to-shorts-skill`](https://github.com/social-media-skills/video-to-shorts-skill) | Transkript + rubrik + FFmpeg 9:16 kesim | `render -> puanla -> revize` döngüsü |
| **FFmpeg Yerleşik Filtreler** | `scdet`, `freezedetect`, `silencedetect`, `tblend`+`signalstats` (`YAVG`), `volumedetect` | Sıfır ek bağımlılık, $0 maliyet, %100 deterministik |

---

## 2. Doğrulanan Exact FFmpeg Analiz Komutları (FFmpeg 9.x Uyumlu)

1. **Sahne Kesim Sıklığı (`scdet`):**
   ```bash
   ffmpeg -i input.mp4 -vf "scdet=threshold=8" -an -f null NUL
   ```
   - **Eski sürüm `stderr`:** `pts_time:0.567 ... scene:14.3`
   - **FFmpeg 9.x `stderr`:** `lavfi.scd.score: 14.3, lavfi.scd.time: 0.567`
   - `score-virality.mjs` ve `validate-episode.mjs` **her iki regex biçimini** destekler (`0.35s` debounce).

2. **Kareler Arası Hareket Deltası (`tblend` + `signalstats`):**
   ```bash
   ffmpeg -i input.mp4 -vf "tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-" -an -f null NUL
   ```
   - `0` = tamamen donmuş, `2–8` = hareketli UI/sprite/zoom, `>= 10` = sert kesim / zoom-slam.

3. **Donmuş / Statik Kare Tespiti (`freezedetect`):**
   ```bash
   ffmpeg -i input.mp4 -vf "freezedetect=n=-60dB:d=1.8" -an -f null NUL
   ```
   - `validate-episode.mjs`, video sonunda kapanmamış (`freeze_start` olup `freeze_duration` gelmeyen) donmaları da `durationSec - freeze_start` ile yakalar.

4. **Sessiz Boşluk & Aktif Ses Kapsamı (`silencedetect`):**
   ```bash
   ffmpeg -i input.mp4 -af "silencedetect=noise=-34dB:d=0.25" -vn -f null NUL
   ```
   - `d=0.25` tek geçişte hem `> 0.35s` açılış sessizliğini hem `>= 0.50s` ölü boşluğu (dead air) hem de toplam aktif ses kapsamını (`(süre - toplamSessizlik) / süre × 100`) hesaplar.
   - **Önemli Şeffaflık Notu:** `silencedetect` yalnızca konuşmayı değil **toplam ses yatağını (VO + BGM + SFX)** ölçer. Sadece konuşma oranı veya istenmeyen kelime (`"netlify"` vb.) denetimi için **`gemini-api transcribe`** kullanılır.

5. **Ses Seviyesi Güvenliği (`volumedetect`):**
   ```bash
   ffmpeg -i input.mp4 -af "volumedetect" -vn -f null NUL
   ```
   - Hedef: `mean_volume` **`-20` ile `-10 dB`** (ideal **`-16..-12 dB`**), `max_volume <= -0.5 dB` (`> -0.2 dB` clipping `BLOCK`). `< 3s` kliplerde `loudnorm` / `silenceremove` kullanılmaz.

---

## 3. NetShort / ReelShort / DramaBox "Lock-In" Kurgu Kuralları

| Zaman / Katman | Kesin Kural | Pinset Karşılığı (`NS01–NS04`, `AD01–AD02`, `REK01`) |
| --- | --- | --- |
| **0,0 – 1,5 sn (Çatışma Karesi)** | Logo girişi, yavaş fade-in ve *"Merhaba arkadaşlar"* yok. İlk kare doğrudan çatışma, iddia veya görsel kanıtla açılır. | `Kral Rıfkı` / gece yeşil leke / yarım fiyat şoku + kalın başlık + `0,0s` darbe SFX. |
| **1,2 – 2,2 sn (Altın Kesim)** | Üst sınır `<= 3,0s`; ideal tempo `1,2–2,2s`. Hiçbir çekim `>= 3,0s` donuk kalamaz. | Zoom-slam (`1.0 → 1.14`), kamera sarsıntısı, uçan altın sikke / spor partikülü, karakter poz değişimi (`6×4 = 24` varyant). |
| **15s Vites Değişimi (`13,5–17,5s`)** | `short-drama-factory` 4 vuruş kartına göre ~15s'de **güç dengesi tersine döner** (yeni kanıt, tehdit veya ters köşe). | `NS01` (Rıfkı baskısı → Sude'nin taze hasat kozu), `NS03` (küf paniği → Raisa Hoca teşhisi), `NS04` (yarı fiyat zaferi → bayat mal patlaması). |
| **Kinetik Türkçe Altyazı** | `1–3 kelime` vuruş (en fazla 2 satır), aktif kelime altın/yeşil vurgu, `12–17 CPS` ideal (`<= 20 CPS` üst sınır), tam Türkçe glif (`Jersey20-Regular.ttf`), **sıfır OS emojisi**. | `data-safe-zone="y220-1420"` (üst `220 px`, alt `500 px`, sağ `160–180 px`, sol `>= 60 px`). |
| **Cliffhanger / Seamless Loop** | Bölüm sonu çözüm değil yeni merak sorusu + sert kesim (`hard-cut`) veya `0,0s` karesine kesintisiz döngü + tek CTA. | `pinsetmantar.com/game` + zorunlu UTM (`utm_source`, `utm_campaign`). |

---

## 4. 5 Deterministik Kapı (`scripts/validate-episode.mjs`)

**Konum:** `C:\Users\Matik\Documents\GitHub\pinset-video-factory\scripts\validate-episode.mjs`  
**Bağımlılık:** Sıfır dış npm paketi (Node yerleşik modülleri + `ffmpeg`/`ffprobe`).  
**Çıktı:** `reports/<kategori>/<id>.validate.json` — her video için **`PASS`** veya **`BLOCKED`** (`exit 0` yalnızca tüm videolar `PASS` ise).

| Kapı | Kapsam | `PASS` / `BLOCK` Eşiği | `WARN` Bandı |
| --- | --- | --- | --- |
| **`G1_HOOK_3S`** | Tüm videolar | `1080×1920`, ilk görsel olay **`<= 3.0s`**, açılış sessizliği **`<= 0.35s`**, `hookYavg >= 2.5` | `hookFirstEventSec > 1.8s` veya `leadingSilenceSec > 0.25s` |
| **`G2_PATTERN_INTERRUPT`** | Tüm videolar | `avgCutGapSec <= 3.0s` (`reklamlar`: `<= 3.2s`, `#158/#159` rahat tempo), `maxFreezeSec < 3.0s` | `avgCutGapSec > 2.5s`, `maxCutGapSec > 4.5s` veya `2.5–2.99s` donma |
| **`G3_GEAR_SHIFT_15S`** | `kisa-filmler` (`>= 25s`) | `13.5–17.5s` penceresinde `scdet` kesimi, `YAVG >= 8.0` zirvesi veya HTML `data-gear-shift` işareti | `tanitim` (`>= 25s`) için işaret yoksa uyarı; `< 25s` (`reklamlar`) `SKIP` |
| **`G4_AUDIO_COVERAGE`** | Tüm videolar | Ses kanalı mevcut, aktif ses kapsamı **`>= %80`**, dead air **`< 0.50s`**, `meanDb ∈ [-26, -6]`, `maxDb <= -0.2 dB` | `meanDb` `[-20, -10]` dışı veya `maxDb ∈ (-0.5, -0.2]` |
| **`G5_END_HYGIENE_AND_CAST`** | Tüm videolar + eşleşen HTML | Süre bandı (`tanitim: 15–65s`, `kisa-filmler: 30–60s`, `reklamlar: 12–55s` — 2026-12-19 kullanıcı `#158/#159` güncellemesi), son `3.5s` canlı (`tailYavg >= 0.5` veya kesim), CTA + UTM + `data-safe-zone="y220-1420"`, altyazı, sıfır OS emojisi/jargon/blur, `CAST-LOCK` (`Kerem|Zeynep|Ece` — `preflight-guard.mjs` uyumlu*; tüm oyun videolarında `#155` gereği **"4 arkadaş"** + Doğa Arda bulunur) | `CPS > 20`, `maxWords > 4`, eşleşen HTML yoksa veya `kisa-filmler` sonunda cliffhanger kesim/işareti zayıfsa |

*\*Not: Oyunun gerçek verisinde `Dikilitaş Börekçisi` sahibi olarak `Ece` adı vardır; ancak video kadro kilidinde yalnızca 6 çekirdek karakter (**Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu, Doğa Arda, Raisa Hoca, Kral Rıfkı**) kullanılır.*

### 4.1. CLI Kullanımı
```powershell
# Tüm kategorileri otomatik tara (renders/tanitim, renders/kisa-filmler, renders/reklamlar)
node scripts/validate-episode.mjs

# Tek kategori
node scripts/validate-episode.mjs --category kisa-filmler

# Tek MP4 (+ isteğe bağlı HTML ve JSON stdout)
node scripts/validate-episode.mjs --file renders/kisa-filmler/NS03-bolum3-gece-kuf-sabotaji-9x16.mp4 --json

# Rapor yazmadan kuru çalıştırma
node scripts/validate-episode.mjs --no-write
```

### 4.2. Doğrulama Sonucu (2026-12-19, Mevcut 3 Render)
- **`tanitim/ad01-oyun-ici-tanitim`** (`46.3s`, `1080×1920`, `30fps`): **`PASS`** (`G1..G5 = PASS`, `avgCutGap=2.44s`, `eventsInGearShift=[15.5]`, `audioCoverage=100%`, `mean=-16.1 dB`, `max=-1.3 dB`).
- **`kisa-filmler/ns01-bolum1-iki-raf`** (`43.0s`, `1080×1920`, `30fps`): **`PASS`** (`G1..G5 = PASS`, `avgCutGap=1.87s`, `cutsInGearShift=[14, 15.77, 17.47]`, `audioCoverage=100%`, `mean=-16.9 dB`, `max=-1.3 dB`).
- **`kisa-filmler/ns02-bolum2-yari-fiyat`** (`39.4s`, `1080×1920`, `30fps`): **`PASS`** (`G1..G5 = PASS`, `avgCutGap=2.07s`, `cutsInGearShift=[13.97, 15.5, 17.13]`, `audioCoverage=100%`, `mean=-16.1 dB`, `max=-1.3 dB`).

---

## 5. 38 Maddelik Dikey Drama Senaryo Rubriği (`Vi7QY/screenwriter-skill` — `references/iron_rules.md`)

> Repo açıklamasında `"37 rules"` yazmasına rağmen kaynak `references/iron_rules.md` dosyasında **6 kategoride 38 kural** yer alır. Aşağıda her kategori PİNSET mini dizisine (`NS01–NS04`) uyarlanmıştır.

### I. Yapı ve Ritim (11 Kural — `F1–F3, E1–E2, E8, G3, G8, M3, M5, M8`)
- `F1` İlk bölümde güç düzeni kurulur (2 raf vs Kral Rıfkı'nın dağıtım ağı).
- `F2` Evren sade ama genişleme kapasiteli (Beşiktaş balkon → oda → mahalle pazarı).
- `F3` Her bölüm duygusal/merak kancasıyla kapanır.
- `E1` İlk bölümde üçlü kanca zinciri (şok → duygusal bağ → arkadaş dayanışması).
- `E2` Negatif baskı verilebilir ama izleyicinin bırakmaması için net pozitif kırılma şarttır.
- `E8` Üst düzey çıkar diyaloğu kısa ve keskin (1–2 cümlede güç dengesi).
- `G3` Temel önerme tek cümlede anlatılır (*"4 arkadaş ve 2 rafla Beşiktaş'ta Kral Rıfkı'ya meydan okumak."* — oyun videoları `#155` override).
- `G8` Tekrarlayan yapı + değişen duygu (her bölüm farklı kriz, tanıdık atölye ritmi).
- `M3` Kritik bilgi (rakip motivasyonu, ilişki, tehdit) geciktirilmeden öne alınır.
- `M5` Kilit nesneler/kurallar tekrar hatırlatılır (2 raf, yeşil leke, şef masası, taze hasat).
- `M8` İlk bölüm sadece ezilme olamaz; izleyiciye net bir *"iyi ki buradayım"* zaferi verilir.

### II. Karakter ve Persona (10 Kural — `F4–F5, E5, G1, G4, G6, M1, M6, D3, C1`)
- `F4` Kadın kahraman (Sude) kurtarılmayı beklemez, görünür hamle yapar.
- `F5` Yan karakterler tutarlı motivasyona sahiptir.
- `E5` Sude / Doğa'nın somut parlama anları (`sude_*`, `doga_*`) bulunur.
- `G1` Güç kendi kendine söylenmez, başkalarının tepkisinden okunur (esnaf/şef tepkisi).
- `G4` Güçlü hamlenin görünür bir bedeli vardır (uykusuz gece, kısıtlı bütçe, risk).
- `G6` Rakibin (Kral Rıfkı) anlaşılır bir çıkar gerekçesi vardır (pazar tekelini kaybetme korkusu).
- `M1` Karakter kartı yetmez; özellik doğrudan sahne eyleminde görünmelidir.
- `M6` Durum değişimlerinin kuralı net olmalı (neden şoka girdi / neden öfkelendi).
- `D3` Mütevazı başlangıcın nedeni ve bedeli net gösterilir (sıfırdan kurulum, kurumsal değil).
- `C1` Kısa formatta uzun değişim yayından önce **ilk anda okunan karakter çekiciliği** önceliklidir.

### III. Diyalog ve Anlatım (3 Kural — `E3, G2, M4`)
- `E3` Kurallar vaazla değil sahneyle anlatılır (bozulmuş mantar, yeşil leke, boş raf).
- `G2` Tek replik birden fazla iş görür (gerilim + karakter + amaç).
- `M4` Çatışma dış sesle/iç monologla değil yüz yüze replikle taşınır.

### IV. Tatmin ve Duygu (5 Kural — `E4, V3, M9, D1–D2`)
- `E4` Olumsuz baskı yalnızca kuruluma yarar; hedef izleyiciye tatmin vermektir.
- `V3` Komik, heyecanlı veya gaza getiren anlar yorumlarda alıntılanabilir olmalıdır.
- `M9` Ters köşe vaatleri eksiksiz ödenir (kriz → dost desteği → rakibin bozulması → ilk kazanç).
- `D1` Başlangıçtaki haksızlık yeterince somut hissedilmezse karşılığı da zayıf kalır.
- `D2` Sadece olayı anlatmak yetmez; tepki ve duygu ritimle büyütülür.

### V. İlişki Çizgisi (4 Kural — `E6, G7, M7, M10`)
- `E6` Kısa sürede gereksiz uzatmadan net takım/dostluk dinamiği kurulur.
- `G7` Bağlılığın testi: bedelini gördükten sonra hâlâ atölyede kalmak (Can, Doğaç, Sude, Doğa).
- `M7` Sıcaklık ve mizah dozu sıfırlanmaz (kuru kurumsal ton yasak).
- `M10` Güven sözle değil ortak olayla kanıtlanır (gece 03:00 baskını, şef masası yetiştirme).

### VI. Avantaj / Dünya Kuralı ve Kaldıraç (5 Kural — `M2, G5, E7, V1–V2`)
- `M2` Ekibin ayırt edici gücü (taze hasat + mahalle bağı + Raisa Hoca bilgisi) ilk 3 bölümde netleşir.
- `G5` Her ticaret/teslimat adımı yeni bir gerilim doğurur (*"fiyat mı tazelik mi?"*).
- `E7` Büyük rakip her sahnede görünmek zorunda değildir; gölgesi/sesi gerilim kurar (`NS03`).
- `V1` Revize edilmiş sıkı senaryo ile ham taslak arasında tutma farkı katlanarak büyür.
- `V2` Görsel sadelik (piksel sanat) olsa bile **güçlü hikâye en büyük kaldıraçtır**.

---

## 6. `scripts/score-virality.mjs` 0–100 Puanlama Özeti

**Geçer Eşik:** **`>= 85 / 100`** (`VIRAL_TIER >= 90`, `PASS_READY 85–89`, `REVISE 75–84`, `BLOCK < 75`).

| Bileşen | Ağırlık | Tam Puan Kriteri |
| --- | ---: | --- |
| **1. İlk 1,5s Kanca (`hook`)** | 20 | `hookYavg >= 4.0`, ilk olay `<= 1.5s`, açılış sessizliği `<= 0.25s` |
| **2. Kesim Temposu (`cutPacing`)** | 20 | Ortalama kesim aralığı **`1,2–2,2s`** |
| **3. Hareket & Donma (`motion`)** | 15 | `meanYavg >= 3.0`, `maxFreezeSec < 2.0s` (`>= 2.5s` her pencere `-5`) |
| **4. Ses & Miks (`audio`)** | 15 | `silencesOver0_4s = 0`, `meanDb ∈ [-20, -10]`, `maxDb <= -0.5 dB` |
| **5. Altyazı & Güvenli Alan (`caption`)** | 15 | `data-safe-zone="y220-1420"`, `9–20 CPS`, `<= 4 kelime/vuruş` |
| **6. Süre, CTA & UTM (`structure`)** | 15 | Süre bandı + CTA + UTM + `0` preflight ihlali |

> **Canlı Ölçüm Notu (`score-virality.mjs`):** Mevcut raporlarda (`reports/kisa-filmler/ns01`, `ns02`, `reports/tanitim/ad01`) sırasıyla **96 / 96 / 94** alınmıştır (`captionCps: 6.3–8.2`, çünkü ekrandaki `cap-beat` vuruşları kısa 2–3 kelimelik vurgulu başlıklar olarak kurulmuştur; `validate-episode.mjs` ayrıca olası iç HTML etiketlerini temizleyerek `stripTags` ile CPS hesaplar). `score-virality.mjs` içindeki `TARGETS` listesi ise eski düz `renders/` yollarını işaret ettiğinden, klasör taşıması sonrası `@brand-video` tarafından yeni `tanitim/kisa-filmler/reklamlar` yollarıyla hizalanmalıdır.

---

## 7. Kaynaklar
- [F0rger123/claude-video-editing-god-mode](https://github.com/F0rger123/claude-video-editing-god-mode) · [BusyBee3333/viral-video-edit-skills](https://github.com/BusyBee3333/viral-video-edit-skills) · [social-media-skills/video-editing-skill](https://github.com/social-media-skills/video-editing-skill) · [nateherkai/herk-edit-kit](https://github.com/nateherkai/herk-edit-kit)
- [UnderleveledBuilder/awesome-short-drama-skills](https://github.com/UnderleveledBuilder/awesome-short-drama-skills) · [Vi7QY/screenwriter-skill](https://github.com/Vi7QY/screenwriter-skill) · [lixiaoxiao9888-create/short-drama-factory](https://github.com/lixiaoxiao9888-create/short-drama-factory)
- [charliewwdev/OpenMontage](https://github.com/charliewwdev/OpenMontage) · [ken-fs/awesome-ai-micro-drama](https://github.com/ken-fs/awesome-ai-micro-drama) · [zhuyansen/awesome-claude-video-skills](https://github.com/zhuyansen/awesome-claude-video-skills)
- [slhck/scenecut-extractor](https://github.com/slhck/scenecut-extractor) · [Breakthrough/PySceneDetect](https://github.com/Breakthrough/PySceneDetect) · [openclaw-easy/ViralMint](https://github.com/openclaw-easy/ViralMint) · [social-media-skills/video-to-shorts-skill](https://github.com/social-media-skills/video-to-shorts-skill)
