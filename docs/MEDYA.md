# Sanat, ses ve film kaynakları

[Devir](README.md) · [Yayın kontrolü](TEST_VE_YAYIN.md) · [Sürüm defteri](DURUM.md)

## Birbirinden ayrı üç çıktı

| İçerik | İzleme ve dosya | Teslim biçimi |
|---|---|---|
| Yatay açılış | [İntro sayfası](https://pinset.netlify.app/intro/) · `Pinset-v1.5-intro-1080p.mp4` | 1920×1080, 24 kare/sn, 75,375 sn. İlk 2,5 sn logonun açılışı. |
| Telefon Story | Aynı sayfada `Pinset-v1.5-Story.mp4` | 1080×1920, 24 kare/sn, 78,875 sn. İlk 3,5 sn sola çevir uyarısı, dönen yazı ve geri sayım. Ardından saat yönünde 90° dönen yatay film. |
| Beşiktaş Reels | [Önizleme ve kapak](https://6b258f5bc9e030a8b9277549--pinset.netlify.app/) · [MP4](https://6b258f5bc9e030a8b9277549--pinset.netlify.app/Pinset-Besiktas-Reels.mp4) | Doğrudan dikey anlatım, 1080×1920, 30 kare/sn, 3.210 kare, 107 sn, H.264/AAC. Instagram paylaşımı yapılmadı. |

Oyun içi açılış, oyuncunun ilerlettiği beş sahnedir. Oyun seslerinde yapılan değişiklikler önceden işlenmiş filmlere kendiliğinden yansımaz. Yeni paylaşım öncesinde her çıktıyı ayrı dinle.

## Görsel dil ve coğrafya

Gerçek Beşiktaş üretime referans oldu. Oyunda duraklar ve yollar elle eşleştirildi. Birebir konum, gerçek adres ve canlı harita bağlantısı bulunması beklenmez. Evlerde karakter adlarını koru. Genişleme bağlantıları için [geliştirici haritasına](HIKAYE.md) bak.

`tools/map/districts.mjs` içindeki model adı `gemini-nano-banana-3`, çalışma alanı `.godot/geo`. Bu, betiğin seçimini gösterir. Geçmişteki her çizimin üreticisini kanıtlamaz. Teslimde yedi 2720×1530 WebP, Köyiçi ve Ortaköy için 1672×941 PNG kaynakları bulunuyor. Dört iç mekân çizimi 1536×1024, son bileşik RGBA çalışma yüzeyi 2688×1512. Vektör denemesi tercih edilmedi. Yeni bir sahnede zemin, ayak noktaları, satış kapıları, su hattı, geçiş kenarları ve yakınlaştırma sınırını birlikte kontrol et. Sadece zemini değiştirince yürüyüş ve satış koordinatları değişmez.

## Ses yönetimi

| Rol | Ses yönü | Dinleme ölçütü |
|---|---|---|
| Anlatıcı · Charon | Kadim, sakin, tok ve akıcı | “Beşiktaş’ta sabah ilk vapurun düdüğüyle başlar” kesintisiz. Düdük cümle sonunda duyulsun. “Küçük bir mantar aldı” sonrasında bekle. |
| Raisa Hoca · Sulafat | Sıcak, kararlı kadın öğretmen | Adı üç hece, Ra-i-sa. Öğretmenin kendi repliğini anlatıcı okumaz. |
| Kral Rıfkı · Orus | Gür, ağırbaşlı, kendini beğenmiş | Anlatıcıdan ayırt edilsin. Soruyu soran bir ezgi, ardından alaycı gülüş. Hal sözcüğünde kısa a. |
| Sude · Aoede | Kıvrak, doğal satış dili | `venta2` yalnız filmde. İspanyolca kelime oyunu anlaşılır olmalı. |
| Gizli ses · Fenrir | Eksantrik bilim insanı | Filmde tek söz, siyah silüet. Adını, yüzünü veya kimliğini açıklayan altyazı ekleme. |

Doğaç adının ilk sesi D. İş kurma sorusu endişeli duyulmalı. Rıfkı’nın bölümüne girerken gerilim kur. Oyunda müzik kısılmasını ses çalarken, biterken, odak kaybında ve yeniden oynatırken dene. Girişteki sesi telefon hoparlöründe de dinle. Tarayıcı ses sinyalinin ölçülebilmesi konuşmanın anlaşıldığını tek başına göstermez.

`node tools/narrate_intro.mjs --check` çevrimdışı metin kontrolüdür. Betiğin üretim modeli `gemini-3.8-flash-tts`. Oyun paketinde 20 konuşma MP3’ü var. Farklı tarihlerde alınan film kayıtları için tek bir model sürümü varsayma. Seçilen kayıtları sakla. Rıfkı’nın kesintisiz cümlesi ve kahkahası için `rifki_base.wav`, `ending_a.wav` ve `snicker.wav` kullanıldı. Yeniden üretim ağ erişimi ve ücret doğurabilir. Anahtarları betiğe, belgeye, pakete veya loga ekleme.

## Reels kurgu notu

| Yaklaşık zaman | Kontrol |
|---|---|
| 00.07 | Sude’nin İspanyol Dili ve Edebiyatı okuduğu söylenir. |
| 00.44 | Satış sırasında “gracias / gratis” esprisi önceki bilgiye bağlanır. |
| 01.09 | “İki rafla bana kafa mı tutuyorsunuz? Benim şoförün torpidosunda üç raf var!” |
| 01.15 | Raisa cevabı verir. |
| 01.20 | “Fulya’da benim bir tek rakibim var. Onu da her sabah aynada görüyorum!” |
| 01.27 | Kahkahadan sonra müzik kesilir. Ölçülen sessizlik 87,09. saniyeden itibaren 2,217 sn. |
| 01.29–01.42 | Yeni tehlikeler ve rakipler. 97,6. saniyede kimliği açıklanmayan tek ses. |
| 01.43 | “Hadi, maceramızda bize katıl!” |

Son miks yaklaşık −15 LUFS, gerçek tepe −0,6 dBTP. Reels’in doğrulanan dosyası 71.371.756 bayt. SHA-256 değeri `C615D1D1CA77879826496BBBA93238DEECC749E3B0FD251AC6F2E2CE14A87747`.

## Yerel kaynakları geri yükleme

`Downloads/Pinset-Devir-Medya-2026-12-18.zip` özel arşivi 120 dosyadan oluşur. SHA-256 değeri `0B0C503E0F8ADF8C64B4CE8903DE5624A9850752D2ED4C36C41B465BA94B93EC`. Ayrı, boş bir klasöre aç. Arşivde Hyperframes sahnesi, görseller, miks, seçilen ham kayıtlar, tarayıcı yakalama betikleri, bağımlılık kilidi, oyun sesleri ve yardımcı araçlar var. Tam proje ve son MP4’leri ayrıca sakla. `.godot` yeniden oluşturulabilir bir dizin olduğu için tek kaynak kopyasını orada bırakma.

Reels için arşivin açıldığı kökten, Node, Chrome ve FFmpeg kurulu ortamda çalıştır. Önce `mix.cjs` ile mevcut miksin üzerine yazılacağını dikkate al. Önizleme için proje dizini `.godot/reel`, giriş `index.html`. Hyperframes CLI kuruluysa `hyperframes preview .godot/reel --background` ile sunucunun yazdığı yerel adresi aç.

```powershell
npm ci --prefix .godot/webqa
node .godot/reel/mix.cjs
node .godot/webqa/film.cjs
node .godot/webqa/film.cjs 0 3210
ffmpeg -i .godot/reel/part0.mp4 -i .godot/reel/assets/sound.wav -c:v copy -c:a aac -b:a 224k -movflags +faststart Pinset-Besiktas-Reels-review.mp4
```

Yakalama Chrome ile GSAP zaman çizgisini kare kare ilerletir. Yayındaki son çağrı 3084. kareden itibaren ayrıca işlendi. Yeniden oluşturulan dosyanın özeti farklı olabilir. Kapak, son çağrı, siyah silüet ve ses geçişini yan yana karşılaştır.

İntro için projenin ayrı bir çalışma kopyasında `node tools/intro_titles.mjs .godot/reel/assets/gsap.min.js` ile `.godot/film-logo` ve `.godot/film-turn` üret. Hyperframes CLI `render` komutuyla 24 kare/sn hızında sırasıyla `.godot/logo.mp4` ve `.godot/countdown.mp4` oluştur. `.godot/record_intro.gd` kayıt sıfırladığı için **yalıtılmış APPDATA** kullan. Godot parametreleri `--resolution 1920x1080 --fixed-fps 24 --write-movie .godot/newintro.avi --script res://.godot/record_intro.gd`. Çıktı dizini hazır olduğunda `node tools/intro_film.mjs .godot/newintro.avi <çıktı-dizini>` çalıştır. Önceki dosyaların üzerine yazmamak için yeni bir hedef seç.

## Güncel Sosyal Video Çıktıları, R2 CDN ve Studio Hub (20 Aralık 2026)

Yukarıdaki üç çıktı önceki devir teslim arşivine aittir. Güncel kısa video üretimi ayrı kardeş depoda (`C:\Users\Matik\Documents\GitHub\pinset-video-factory\`) yürütülmektedir (`11` adet `1080×1920`, `30 fps`, `h264+aac` MP4). Aktif medya dağıtımı yalnızca **`https://cdn.pinsetmantar.com`** üzerinden yapılır; `*.r2.dev` Türkiye ISP engeli nedeniyle canlıda yasaktır.

### 7/7 Instagram Reels <-> YouTube Shorts Canlı Eşleşme

*(Not: `data/social_live_inventory.json` içindeki `2026-12-19T21:36:12.659Z` tarihli kayıt daha erken bir anlık görüntüdür; aşağıdaki tablo 20 Aralık 2026 doğrulanan canlı durumu yansıtır.)*

| # | Video ID & Başlık | Dosya (`renders/`) | Boyut (Bayt) | Süre | Instagram Reels | YouTube Shorts | R2 CDN (`cdn.pinsetmantar.com/social/...`) | Meta Ads Durumu |
| :-: | :--- | :--- | ---: | :---: | :--- | :--- | :--- | :--- |
| 1 | `ns05-viral-efsane` — **3 Mantar Efsanesi vs Gerçek** | `kisa-filmler/ns05-viral-efsane.mp4` | `57,541,975` | `42.4s` | `DhJXpulBngb` | [mXDdhKQZ-kw](https://youtube.com/shorts/mXDdhKQZ-kw) | `ns05-viral-efsane.mp4` | `NS05` — **İşlem Sürüyor** |
| 2 | `ns03-viral-uyarlama` — **Sarı Damlalar: Çöpe mi Atıyoruz?** | `kisa-filmler/ns03-viral-uyarlama.mp4` | `59,961,569` | `44.8s` | `DhJXjw0Bica` | [7ACIOFJ6y0I](https://youtube.com/shorts/7ACIOFJ6y0I) (`132` izl., `1` beğ.) | `ns03-viral-uyarlama.mp4` | `NS03` — **Taslak halinde** |
| 3 | `ad01-oyun-ici-tanitim` — **Oyun İçi Tanıtım (Balkondan Tesise)** | `tanitim/AD01-oyun-ici-tanitim-9x16.mp4` | `62,789,189` | `46.3s` | `DhIX5IYoYQk` | [ouyuMWvQsaE](https://youtube.com/shorts/ouyuMWvQsaE) | `ad01-oyun-ici-tanitim.mp4` | — |
| 4 | `ns01-bolum1-iki-raf` — **Bölüm 1 — İki Rafla mı?** | `kisa-filmler/NS01-bolum1-iki-raf-9x16.mp4` | `63,982,941` | `43.0s` | `DhJFBA2Iztp` | [6PlWL-lBFoM](https://youtube.com/shorts/6PlWL-lBFoM) | `ns01-bolum1-iki-raf.mp4` | — |
| 5 | `ns02-bolum2-yari-fiyat` — **Bölüm 2 — Yarı Fiyatına Sabotaj** | `kisa-filmler/NS02-bolum2-yari-fiyat-9x16.mp4` | `56,572,352` | `39.4s` | `DhJFn65ovoY` | [8TqlojiWBOM](https://youtube.com/shorts/8TqlojiWBOM) | `ns02-bolum2-yari-fiyat.mp4` | — |
| 6 | `rek01-iki-raf-reklam` — **Link Bioda** | `reklamlar/REK01-iki-raf-reklam-9x16.mp4` | `90,604,196` | `45.8s` | `DhJFJt1oju8` | [iA6ZHlEEknI](https://youtube.com/shorts/iA6ZHlEEknI) | `rek01-iki-raf-reklam.mp4` | — |
| 7 | `rek02-rifki-gizli-gorev` — **Rıfkı'nın Gizli Görevi: On Üçüncü Kasa** | `reklamlar/rek02-rifki-gizli-gorev.mp4` | `67,876,999` | `52.0s` | [DhJhuU-Mekq](https://www.instagram.com/reel/DhJhuU-Mekq/) | [nWqRMV0Vpro](https://youtube.com/shorts/nWqRMV0Vpro) | `rek02-rifki-gizli-gorev.mp4` | Taslak `120252559777430189` (hazırlıkta) |

- **Render edildi ve R2'de hazır, henüz yayınlanmadı:** `ns06-viral-pov-besiktas` — **POV: Beşiktaş'ta 4 Arkadaşın Sabah 06:00 Rotası** (`kisa-filmler/ns06-viral-pov-besiktas.mp4`, `52,073,191` B, `38.2s`, `100/100`, R2 `https://cdn.pinsetmantar.com/social/ns06-viral-pov-besiktas.mp4`).
- **Diskte render edilmiş diğer 3 video:** `NS03-bolum3-gece-kuf-sabotaji-9x16.mp4` (`72,695,916` B, `53.28s`), `NS04-bolum4-rifkinin-imparatorlugu-9x16.mp4` (`75,270,264` B, `52.82s`), `AD02-besiktas-tanitim-9x16.mp4` (`70,070,032` B, `62.0s`).

### Yerel Önizleme Merkezi (`studio-hub.html`)

Render edilen tüm videoları, doğrulama/virallik raporlarını ve HyperFrames önizleme bağlantılarını tek ekranda incelemek için `pinset-video-factory/studio-hub.html` (`42,730` bayt) kullanılır. Statik snapshot `node scripts/build-studio-hub.mjs` ile güncellenir; canlı yerel sunucu **`node scripts/studio-hub-server.mjs`** (`http://127.0.0.1:4190/`, sıfır harici bağımlılık, `.env`/API anahtarı okumaz/yazmaz).

Detaylı üretim kuralları ve tersine mühendislik araç zinciri için [PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md](PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md), [POPULER_KANAL_REVERSE_ENGINEERING.md](POPULER_KANAL_REVERSE_ENGINEERING.md) ve [SAKLISANSIM_TARZI_REVERSE_ENGINEERING_SERI.md](SAKLISANSIM_TARZI_REVERSE_ENGINEERING_SERI.md) belgelerine bak.
