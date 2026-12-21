# `@saklisansim` Tarzı Format Anatomisi & GitHub Video Reverse-Engineering Rehberi

**Tarih:** 19–20 Aralık 2026  
**Referans Hesap:** [`@saklisansim`](https://www.instagram.com/saklisansim/) (*"Saklı Şansım"* — YouTube **Çizgi Seri** ekosisteminin dikey Reels/TikTok kesitleri)  
**Hedef Klasör:** `C:\Users\Matik\Documents\GitHub\pinset-video-factory\compositions\kisa-filmler\` (`SS01`–`SS03`)  
**Yerel Önizleme Merkezi:** `pinset-video-factory/studio-hub.html` (`node scripts/studio-hub-server.mjs` -> `http://127.0.0.1:4190/`)

> [!NOTE]
> **Ölçüm Güncellemesi (19–20 Aralık 2026):** İlk taslakta giriş duvarı nedeniyle doğrudan analiz yoktu; ardından `pinset-video-factory/scripts/reverse-analyze.py` (`PySceneDetect` + `yt-dlp` + `ffmpeg` + `numpy`) ile **2 adet `@saklisansim` Reels** ve karşılaştırma için **1 adet kendi çıktımız (`NS01`)** disk üzerinde çözümlenmiştir (`reports/reverse/`):
> - `saklisansim-top1` ([DglAEDTsKsP](https://www.instagram.com/saklisansim/reel/DglAEDTsKsP/)): `174.42s`, `540×960`, `vp9`, `10.69 MB`, **`48` çekim / `47` kesim**, ort. `3.63s` (medyan `3.62s`), kanca `7.70s`, `16.2 kesim/dk`, `-14.1 LUFS`
> - `saklisansim-top2` ([DgkkmklhHXM](https://www.instagram.com/saklisansim/reel/DgkkmklhHXM/)): `167.72s`, `540×960`, `vp9`, `10.41 MB`, **`44` çekim / `43` kesim**, ort. `3.81s` (medyan `3.80s`), kanca `4.13s`, `15.4 kesim/dk`, `-14.1 LUFS`
> - Karşılaştırma `ns01-bolum1-iki-raf-9x16`: `43.00s`, `1080×1920`, `h264`, `61.02 MB`, **`24` çekim / `23` kesim**, ort. `1.79s` (medyan `1.80s`), kanca `1.83s`, `32.1 kesim/dk`, `-14.1 LUFS`

---

## 1. Doğrulanmış GitHub Video Reverse-Engineering Repoları

| Repo | Rol & Çıktı | Pinset Video Fabrikasında Kullanım |
|---|---|---|
| [`Pranav-Conova/video-reverse-engineer`](https://github.com/Pranav-Conova/video-reverse-engineer) | Herhangi bir viral kurguyu **AST (cut / beat / zoom / transition / caption)** ağacına ayırır, kendi görsellerinle şablon olarak yeniden derler. | `SS01–SS03` şablonlarının kesim ve punch-in zamanlamasını sabitlemek için. |
| [`jakalwaz/reelscope`](https://github.com/jakalwaz/reelscope) | Yerel tersine mühendislik eklentisi (`yt-dlp` + Whisper + `librosa` + `ffmpeg`): hook sınıflandırması, vuruş haritası, ses enerjisi. | Referans MP4'ten kelime-zamanlı ritim ve ses enerji profili çıkarmak için. |
| [`creatify-ai/video-ad-reverse-engineer`](https://github.com/creatify-ai/video-ad-reverse-engineer) | 7 adımlı reklam çözümleme çatısı, `extract_frames.py` otomatik sahne kesimi ve 10 kanca tipi. | `reklamlar/` serisi için ilk 3 sn kanca sınıflandırması ve yeniden kullanılabilir yapı. |
| [`beatra-ai/viral-video-remake-skill`](https://github.com/beatra-ai/viral-video-remake-skill) | Kısa videoyu hook, anlatı vuruşları ve CTA'ya bölüp yeni shot-list & storyboard üretir. | Her yeni kısa film bölümünde storyboard dönüşümü. |
| `social-media-skills/viral-reverse-engineering` | Gözlemlenebilir sinyaller + karşı-olgusal sürücü testi (*"bu unsur çıkarsa izlenme düşer mi?"*) ile aktarılabilir ilkeyi ayıklar. | Kopyalamak yerine formatın psikolojik çekirdeğini Pinset'e uyarlamak için. |
| Yerel **`reverse-any-video`** Becerisi | HyperFrames `measure cuts` + kare aralığı okuma + `diff` ile kare kare eşleştirme ve düzenlenebilir HTML kompozisyona çevirme. | Kullanıcı 1–2 referans `.mp4` attığında birebir tempo/altyazı klonu üretmek için. |

### Önerilen 5 Adımlı Tersine Mühendislik Hattı
1. **Girdi:** Referans Reels `.mp4` dosyası (`pinset-video-factory/assets/references/`).
2. **Kesim & Tempo:** `ffmpeg` / `hyperframes measure cuts` ile her kesim karesi ve punch-in zamanı çıkarılır.
3. **Ses & Konuşma:** `gemini-api transcribe` veya Whisper ile kelime-zamanlı döküm; `librosa` / `volumedetect` ile müzik yükseliş ve susma noktaları işaretlenir.
4. **Kanca & Ters Köşe Haritası:** `0–3s` aşağılama/küçümseme kancası → `15s` gizli ipucu → `30–40s` statü tersine dönüşü → `hard-cut` merak sonu (Reels/TikTok'tan YouTube tam bölüm veya oyuna yönlendirme).
5. **Pinset Yeniden Üretimi:** Kendi 6×4 = 24 piksel karakter varyantlarımız (`assets/cast/variants/`), `Jersey20-Regular.ttf`, `gemini-3.8-flash-tts` ve `lyria-4` ile sıfırdan render + `scripts/validate-episode.mjs` (`PASS`).

---

## 2. *"Saklı Şansım"* Format Anatomisi → **Pinset** Uyarlaması

*"Saklı Şansım"* serisinin izleyiciyi kilitleyen formülü 4 ayaktır:
1. **Küçümseme / Statü Şoku (0–3s):** Güçlü/kibirli karakter (*Kral Rıfkı*), sıradan görünen gençleri herkesin önünde küçümser.
2. **Gizli Gerçek / İpucu (12–18s):** İzleyiciye **kahramanın bilmediği veya sakladığı gerçek değer** gösterilir (*Yusuf'un gizli varis olması* → Pinset'te **4 arkadaşın Yüksek Ziraat Mühendisi Raisa Kalkay'dan aldığı 1 yıllık eğitim + tertemiz sistem bilgisi**).
3. **Ters Köşe / Çene Düşüren Kanıt (28–40s):** Şeflerin, esnafın veya halin gözü önünde küçük görülen taraf, bilimsel/kalite üstünlüğüyle kibirli rakibin elindeki işi boşa çıkarır.
4. **Merak Köprüsü / Çift Platform Döngüsü (40–48s):** Tam itiraf/sır anında `hard-cut` kesilir → *"Bölümün tamamı YouTube Pinset Mantar'da / Sırrı oyunda çöz: pinsetmantar.com/game"*.

> [!IMPORTANT]
> **Kadro & Gerçek Durum Kuralları:**
> - **Oyun Videoları (`SS01`–`SS03`, `kisa-filmler/`):** Kullanıcı override kararı uyarınca daima **"4 arkadaş"** (Can, Doğa, Doğaç, Sude + mentor Raisa Hoca + rakip Kral Rıfkı). **Doğa Arda** her bölümde doğal ekip üyesi olarak yer alır; `"3 arkadaş"` veya `"OYUNDA DOĞA"` ayrımı **yasaktır**.
> - **Gerçek Hayat Ayrımı:** Gerçek dünyada (site, günlük, kurucu vlogları) 3 kurucu arkadaş (Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu) **Raisa Kalkay** ([profil](https://www.anadoluegitimakademisi.com/egitmen/raisa-kalkay)) ile 1 yıllık eğitimi tamamladı ve şu an tesis yeri bakıyor; henüz gerçek misel denemesi/hasadı yapılmadı. Doğa Arda, Pinset Mantar ekibinde tesis hazırlıklarına genel destek verir. `SS01–SS03` oyun-evreni mikro dramalarıdır.

---

## 3. Üretime Hazır 3 Pilot Bölüm (`SS01`–`SS03`)

### `SS01 — "Çırak Sandılar, Ustası Çıktı!"` (`44–48s`)
- **0–3s Kanca (Küçümseme):** `kral_rifki_alayci.png` Akaretler kapısında güler: *"Dört genç gelmiş, bir de şefe mantar anlatacaklar!"*
- **3–15s Gerginlik:** `sude_saskin.png` ve `can_saskin.png` sessizce kutularını tutar; `doga_not.png` not alır; `dogac_inceleme.png` Rıfkı'nın kasasındaki nem sorununu fark eder.
- **15–20s Gizli İpucu (Vites Değişimi):** Altın flash + `raisa_hoca_konusma.png` kısa silüet/ses hatırası: *"Şapkanın kenarından anlarsınız çocuklar; taze mal kendini saklamaz."*
- **20–38s Statü Şoku:** `dogac_konusma.png` ve `can_sevinc.png` şefin önünde iki örneği yan yana koyar. `kral_rifki_sok.png` donar! Şef *"Bunun hocası kim?!"* der.
- **38–46s Hard-Cut Merak Sonu:** `sude_sevinc.png` gülümser, arkada `raisa_hoca_gururlu.png` silüeti belirir — **"Tamamı Bölüm 2'de · pinsetmantar.com/game"**.

### `SS02 — "İkinci Rafın İçindeki Not"` (`42–46s`)
- **0–3s Kanca:** `can_saskin.png` eski bir zarfı açar: *"Rıfkı'nın şoförü kapıya bırakıp kaçmış!"*
- **3–15s İpucu Zinciri:** `doga_konusma.png` ve `dogac_inceleme.png` zarftaki harita işaretini `fulya_hal.webp` üzerinde eşleştirir.
- **15–20s Vites Değişimi:** Gece ışığı + `kral_rifki_ofkeli.png` telefonda bağırır: *"O zarf kimin eline geçti?!"*
- **20–38s Gizli Gerçek:** 4 arkadaş zarfın içinde Fulya Hal'deki şeflerin gizli fiyat listesini değil, eski bir mikoloji defteri sayfasını bulur (`raisa_hoca_uyari.png`).
- **38–44s Hard-Cut:** `muhittin.png` siyah gölge belirir: *"O defteri bende unuttular..."* → **hard-cut + `pinsetmantar.com/game`**.

### `SS03 — "Yarı Fiyatına Satan Adamın Büyük Sırrı"` (`44–48s`)
- **0–3s Kanca:** `kral_rifki_alayci.png`: *"Benim depom bitmez! İsterseniz bedavaya veririm!"*
- **3–15s Merak:** `sude_konusma.png` ve `doga_sevinc.png` fiyatları hesaplar: *"Bu fiyata taze mal yetişmez... Neyi saklıyor?"*
- **15–20s Vites Değişimi:** `kral_rifki_yurume.png` + `kral_rifki_truck_pixel.png` gece yarısı gizlice başka bir kapıya yanaşır.
- **20–38s Açığa Çıkış:** `can_konusma.png` ve `dogac_sevinc.png` tazelik farkını Beşiktaş esnafına gösterir; Rıfkı'nın ucuz malının sırrı açığa çıkar → `kral_rifki_sok.png` → `kral_rifki_ofkeli.png`!
- **38–46s Hard-Cut + YouTube Köprüsü:** 4 arkadaş yan yana (`CAN | DOĞA | DOĞAÇ | SUDE`) — **"Büyük yüzleşme YouTube Pinset Mantar'da · Oyna: pinsetmantar.com/game"**.

---

## 4. Üretim & Kalite Kontrol Listesi (`SS01`–`SS03` Gelecek Pilotları)
- [x] `2` adet `@saklisansim` Reels (`DglAEDTsKsP`, `DgkkmklhHXM`) yerel araç zinciriyle çözümlendi (`reports/reverse/saklisansim-top{1,2}/`)
- [x] `ns03-viral-uyarlama`, `ns05-viral-efsane`, `ns06-viral-pov-besiktas` ve `rek02-rifki-gizli-gorev` uyarlamaları üretildi ve `cdn.pinsetmantar.com` üzerine yüklendi
- [ ] `SS01–SS03` için ayrı HTML kompozisyonları ve `gemini-3.8-flash-tts` + `lyria-4` seslendirme üretimi (`compositions/kisa-filmler/ss01..03`)
- [ ] `node scripts/preflight-guard.mjs` + `node scripts/validate-episode.mjs` (`PASS`, `0 BLOCKED`) + `studio-hub.html` görsel onay
- [ ] Google Drive `04-Render-Reklam-Videolari` yedek yüklemesi

---

## 5. Kurulu Araç Zinciri, Uyarlanan Videoların Yayın Durumu ve Meta Ads Testleri (20 Aralık 2026)

### 5.1 Doğrulanmış Yerel Araç Zinciri (`pinset-video-factory/tools/`)
- **`tools/venv/` (Python):** `scenedetect 0.7.4`, `yt-dlp 2026.12.12`, `editast 0.1.1` (editable: `tools/video-reverse-engineer`), `opencv-python 5.1.0.95`, `numpy 2.5.5`, `scipy 1.16.3`, `imageio-ffmpeg 0.8.2` (`scenedetect.exe`, `yt-dlp.exe`, `editast.exe`).
- **Sistem CLI & Python 3.12:** `ffmpeg 9.1-full_build-www.gyan.dev`, `ffprobe`, `node`, `onnxruntime 1.32.0`.
- **Klonlanmış Referans Depolar:** `tools/rea-video`, `tools/video-reverse-engineer`, `tools/video-reverse-engineering`.
- **Betikler & Önizleme:** `scripts/reverse-analyze.py`, `scripts/reverse-url.ps1` ve yerel önizleme merkezi **`pinset-video-factory/studio-hub.html`** (`node scripts/studio-hub-server.mjs` -> `http://127.0.0.1:4190/`).
- **Şeffaf Not:** **RapidOCR** (`rapidocr`) bu ortamda `tools/venv/` veya sistem Python altında **kurulu değildir**.

### 5.2 Uyarlanan Videolar ve Meta Ads Kreatif Testi Durumu

Aktif CDN yalnızca **`https://cdn.pinsetmantar.com`** (`*.r2.dev` Türkiye ISP engeli nedeniyle canlıda yasaktır). Aşağıdaki 4 uyarlama videosunun tamamı `1080×1920`, `30 fps`, `h264+aac` olarak üretilmiş ve `score-virality.mjs` testinden **`100/100`** (`VIRAL_TIER`) almıştır (`SS01–SS03` ise henüz render edilmemiştir):

| Video | Boyut (Bayt) | Süre | `validate-episode` | IG Reels | YouTube Shorts | R2 CDN | Meta Ads Durumu |
| :--- | ---: | :---: | :--- | :--- | :--- | :--- | :--- |
| **`NS05`** (`ns05-viral-efsane` — *3 Mantar Efsanesi vs Gerçek*) | `57,541,975` | `42.4s` | `validate.json` yok | `DhJXpulBngb` | [mXDdhKQZ-kw](https://youtube.com/shorts/mXDdhKQZ-kw) | `.../social/ns05-viral-efsane.mp4` | `NS05` — **İşlem Sürüyor** |
| **`NS03`** (`ns03-viral-uyarlama` — *Sarı Damlalar: Çöpe mi Atıyoruz?*) | `59,961,569` | `44.8s` | `validate.json` yok | `DhJXjw0Bica` | [7ACIOFJ6y0I](https://youtube.com/shorts/7ACIOFJ6y0I) (`132` izl., `1` beğ.) | `.../social/ns03-viral-uyarlama.mp4` | `NS03` — **Taslak halinde** |
| **`NS06`** (`ns06-viral-pov-besiktas` — *POV: Beşiktaş'ta 4 Arkadaşın Sabah 06:00 Rotası*) | `52,073,191` | `38.2s` | `validate.json` yok | Yayınlanmadı | Yayınlanmadı | `.../social/ns06-viral-pov-besiktas.mp4` | Henüz oluşturulmadı |
| **`REK02`** (`rek02-rifki-gizli-gorev` — *Rıfkı'nın Gizli Görevi: On Üçüncü Kasa*) | `67,876,999` | `52.0s` | **`PASS`** (`0` blocked, `1` warn) | [DhJhuU-Mekq](https://www.instagram.com/reel/DhJhuU-Mekq/) | [nWqRMV0Vpro](https://youtube.com/shorts/nWqRMV0Vpro) | `.../social/rek02-rifki-gizli-gorev.mp4` | Taslak `120252559777430189` (hazırlıkta) |

Toplam canlı parite **7/7 Instagram Reels <-> YouTube Shorts**'tur (`NS05`, `NS03`, `AD01`, `NS01`, `NS02`, `REK01`, `REK02`). Tüm tablo ve önceki snapshot notu için [`PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md`](./PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md) Bölüm 7'ye bak.
