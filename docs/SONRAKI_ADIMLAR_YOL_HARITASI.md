# PİNSET — Sonraki Adımlar Yol Haritası

**Son güncelleme:** 20 Aralık 2026 · **Canlı Deploy:** `6b27ee3aa5d4d37a95e3a0f0` (Wave 12: `78` dosya, `15/15` fonksiyon; Anti-Ban `MAX 1/gün` takvim + Admin Gerçek İnsan Videosu Koçu canlı) · **Meta Ads:** `PAUSED` (`ACTIVE=0`, `$3.75` harcama / `$0.34` bakiye) · **GCP:** `pinset-mushroom-empire` (`My Billing Account 1`) · **Ban Kalkanı:** Temmuz 2026 YPP & IG Anti-Ban (`w0hwkDhw1lo`, insan yüzüsüz `MAX 1/gün`)

İlgili belgeler: [EKIP_GOREV_DAGILIMI_VE_PROJE_PLANI.md](EKIP_GOREV_DAGILIMI_VE_PROJE_PLANI.md) · [DURUM.md](DURUM.md) · [PROJE_ANA_DOKUMANTASYONU.md](PROJE_ANA_DOKUMANTASYONU.md) · [ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](ICERIK_REKLAM_VE_GELIR_STRATEJISI.md) · [KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md](KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md) · [VIDEO_TUTMA_ANALIZI_VE_NETSHORT_REHBERI.md](VIDEO_TUTMA_ANALIZI_VE_NETSHORT_REHBERI.md) · [KARAKTER_PROFIL_VE_SES_REHBERI.md](KARAKTER_PROFIL_VE_SES_REHBERI.md) · [TEST_VE_YAYIN.md](TEST_VE_YAYIN.md)

> **Değişmez Doğruluk ve Gelir Kilidi (`20 Aralık 2026`):**
> - **Gerçek dünya:** **Can Matik**, **Doğaç Berk Erenoğlu** ve **Sude Erenoğlu**, Yüksek Ziraat Mühendisi **Raisa Kalkay** ile **1 yıllık mantar yetiştiriciliği eğitimini tamamladı** ve şu an Beşiktaş çevresinde **kendi tesisleri için yer bakıyor**. Henüz kendi balkon miseli, rafı veya hasadı **yoktur**; içerikte sahte üretim/hasat iddiası kullanılmaz. Oyun videolarında **"4 arkadaş" (Can, Doğa, Doğaç, Sude) + mentor Raisa Hoca** kuralı korunur.
> - **Oyun (`pinsetmantar.com/game/`):** **`%100` ücretsiz**, sıfır paywall, sıfır kupon — gerçek Beşiktaş mantar tesisi kurulduğunda hazır topluluk ve müşteri sağlayacak **uzun vadeli marka ve reklam ağı**.
> - **Faz 1 (Şimdi) Gelir Motoru:** **Instagram & YouTube mini dizileri** (`20K–100K+` erişimde `5–8 sn` bölüm içi doğal sponsorluk + **`8–15 dk` yatay sezon derleme / kamera arkası** ile `4.000` saat YPP, yüksek yatay RPM ve gerçek kurucu yüz/sesiyle şablon içerik reddine karşı `%100` koruma).
> - **Faz 2 (Tesis Açılınca):** Spunkram **4 katmanlı Meta hunisi** + birim ekonomisi / başabaş ROAS kalkanı.

---

## Hızlı Özet: Kim Ne Yapacak?

| Sorumlu | Görevler | Durum / Zamanlama |
|---|---|---|
| **Otomatik (Sistem)** | Canlı IG/YT izlenme auto-sync (panel açılışı + `Tümünü Yenile` + `*/15` cron `syncPublishedPostMetrics`, Meta `v23.0` Story `views` & `(#10)` koruması); `deferred_quota` satırlarını `planlandi` kilitleme; **Dalga 12 Anti-Ban `MAX 1/gün` Sezon 1 takvimi** (`<= 18 saat` YT ön zamanlama): `21 Ara 10:00` `S01E00` YT retry (`0` IG — 48s soğuma), `22 Ara 10:00` `S01E01` YT retry (`0` IG), `23–27 Ara 19:30` `S01E02–S01E06` (`1/gün` IG + `1/gün` YT, `uploadLimitExceeded` 4 saatlik soğuma); Komuta Merkezi'nde günlük **Gerçek İnsan Videosu Koçu + 8 çekim önerisi** (`hub.mjs` + `HumanContentCoachCard`). | Canlı (`6b27ee3aa5d4d37a95e3a0f0`) |
| **Kurucu (Can / Doğaç / Sude)** | `/admin/#social` -> `Kanallar & Araçlar` üzerinden 1-tık **`YouTube'u Yeniden Bağla`** (`youtube.force-ssl`); Instagram'da eski **`DhJFJt1oju8`** (`REK01` `"Link Bioda"`) gönderisini manuel 1-tık silme; **Temmuz 2026 Ban Kalkanları Kurulumu** (**`yapım kanıt klasörü`** oluşturma + AI/animasyon videolarda **YouTube AI içerik etiketi AÇIK**); `Blackmagic Camera` ile ilk gerçek çekimler (2 pratik Mantar Bilimi Shorts + Beşiktaş belgesel Bölüm 1); fiziksel iOS/Android el testi; TikTok manuel paylaşım. | Aşama 1–2 (`20 Ara 2026 – 3 Oca 2027`) |
| **Ajan (Birlikte Yapabileceğimiz)** | Sezon 1 organik karne analizi (`28 Ara+`, `27 Ara 19:30` Final sonrası); `8–15 dk` yatay Sezon 1 derleme kurgu planı & metinleri; Sezon 2 (*Misel Muhittin*) senaryo + `check-tts-qa.mjs --transcribe` + `4` Ban Kalkanı + `8` maddelik QA; `REK02 v2` (`nWqRMV0Vpro` swap) takibi; Komuta Merkezi v2 / oyun QA & A/B oylama içerikleri; Faz 2 birim ekonomisi tablosu. | Aşama 1–5 (Veri koşullu) |

---

## Mevcut Canlı Altyapı Özeti (`20 Aralık 2026`)

- **Wave 12 (`6b27ee3aa5d4d37a95e3a0f0` — Temmuz 2026 AI Ban Kalkanı, `MAX 1/gün` Takvim & Gerçek İnsan Videosu Koçu):** Kamera karşısında gerçek insan yüzü olmayan dikey içeriklerde Instagram (`Zamanın Yıldızları` hesap kapatma vakası) ve YouTube YPP banına karşı platform başına **`MAX 1/gün`**, `48 saat` IG soğuma (`21–22 Ara`), `<= 18 saat` YT ön zamanlama penceresi (`social.mjs`), **4 Ban Kalkanı**, **`yapım kanıt klasörü`**, **YouTube AI etiketi AÇIK** ve **8 maddelik** QA kilitlendi; Komuta Merkezi v2'ye günlük **Gerçek İnsan Videosu Koçu (`HumanContentCoachCard.jsx` + `hub.mjs`)**, **`8` dürüst çekim önerisi + tek tıkla taslak** ve `ComposerDrawer` Ban Kalkanı anahtarları canlıya alındı (`78` dosya, `15/15` fonksiyon, `6/6` URL HTTP `200`, `studio-app.js` SHA256 doğrulandı).
- **Wave 11 (`6b27e9ba6c8c0d73a09977b8`):** `pinsetmantar.com` performans, erişilebilirlik ve vitrin güncellemesi — `256×256` WebP logolar (`-910 KB`, `-98%`), `mantar.webp` LCP preload, `skip-link`, `#gallery-dots` ARIA `role="tab"`, `JSON-LD` (`Organization` + free `VideoGame`) ve `Beşiktaş Mantar Savaşları — Sezon 1` canlı vitrini (`78` dosya, `15/15` fonksiyon, `6/6` HTTP `200`, `web_handoff` `7/7 PASS`).
- **Wave 10 (`6b27e6b3171f851b1dac5ea6`):** Komuta Merkezi'nde tek tık **`Yeniden Dene`** (`ComposerDrawer` + tablo satırı + 3-nokta menüsü; yayındaki Instagram'a dokunmadan yalnızca hatalı platformu yeniden dener) ve `deferred_quota` satırlarını `planlandi` durumuna kilitleyen koruma (`76` dosya, `15/15` fonksiyon, SHA256 doğrulandı).
- **Wave 9 (`6b27e4f68c97fd2d1ba9795f`):** Canlı IG/YT izlenme auto-sync (`syncPublishedPostMetrics`, `*/15` cron), Meta Graph API `v23.0` Story `views` geçişi, `(#10) Not enough viewers` yanlış alarm düzeltmesi, `sync_metrics` `planlandi` koruması.
- **Wave 7 (`6b27e1974a1a76619492fc3d`):** `3/3` full-bleed (`?v=2`) Instagram yayını (`S01E00` Story `18140517850737697`, `S01E01` Reels `DhLEk2mACxA`, `REK02 v2` Reels `DhLEyxABJO-`), eski siyah şeritli YT taslakları (`8ZX_DIstqoU`, `YpIECn7zkig`) `DELETE HTTP 204` ile silindi, `/v23.0` normalizasyonu, canlı IG çift yayın koruması (`dedupe`), YT `uploadLimitExceeded` `4` saatlik soğuma.
- **Wave 6 (`6b27dd341c9260f49c8e8ec7`):** `8/8` full-bleed MP4 (`S01E00–S01E06` + `9` sesli `REK02 v2`) R2'de `?v=2` birebir boyut doğrulamalı (`cf=DYNAMIC`).
- **Meta Ads (`act_1505473848188480`):** **`PAUSED` (`ACTIVE=0`)** — kampanya `120252559679610189` (`PINSET_Trafik_Oyun_TR_2026-12`), içindeki `3` reklam (`REK02`, `NS05`, `NS03`) ve eski `2` boost `20 Aralık 2026 17:27 TRT`'de kurucu onayıyla duraklatıldı (harcama durdu, veri korundu; toplam harcama `$3.75`, bakiye `$0.34`).
- **GCP / Faturalandırma (Seçenek A):** Tek ortak proje **`pinset-mushroom-empire`** + **`My Billing Account 1`** (`01EAE5-0A08CB-6EE077`); kısıtlı `Pinset Gemini API` anahtarı yerel `Pinset/.env`'ye kaydedildi (`HTTP 200`); `4` eski proje `DELETE_REQUESTED`; her iki faturalama hesabı da açık bırakıldı.

---

## Aşama 1 — Anti-Ban `MAX 1/gün` Sezon 1 Takvimi & Ban Kalkanı Kurulumu (`20–27 Ara 2026`)

| # | İşlem | Sahip | Kabul Ölçütü |
|---|---|---|---|
| 1 | **`YouTube'u Yeniden Bağla` (`youtube.force-ssl`):** Komuta Merkezi -> `Kanallar & Araçlar` üzerinden YT OAuth yenile. | Kurucu | Eski video silme/değiştirme yetkisi (`force-ssl`) aktif; token yenilendi. |
| 2 | **Eski `REK01` IG silme:** `DhJFJt1oju8` (`"Link Bioda"`, API `subcode=2207085`) gönderisini Instagram uygulamasından 1-tık sil. Link: https://www.instagram.com/pinset.mantar/reel/DhJFJt1oju8/ | Kurucu | Profilde eski `"Link Bioda"` `REK01` kalmadı. |
| 3 | **Temmuz 2026 Ban Kalkanları Kurulumu (`w0hwkDhw1lo`):** (a) Telifsiz müzik lisansları + Godot/HyperFrames kurgu proje/ekran görüntülerinden oluşan **`yapım kanıt klasörü`** oluştur; (b) AI/animasyon içeriklerde **YouTube AI içerik etiketini AÇIK** tut; (c) kamera karşısında gerçek insan yüzü olmayan dikey içeriklerde platform başına **`maks. 1/gün`** hız sınırını kilitle. | Kurucu + Ajan | `yapım kanıt klasörü` arşivlendi, YouTube AI etiketi açık, `@pinset.mantar` ve `@PinsetMantar` anti-ban `MAX 1/gün` kuralına tam uyumlu. |
| 4 | **`S01E00` (`21 Ara`) ve `S01E01` (`22 Ara`) full-bleed (`?v=2`) YT retry + `48 saat` IG soğuma:** `20 Ara`'da `S01E00` Story, `S01E01` Reel (`DhLEk2mACxA`) ve `REK02 v2` Reel (`DhLEyxABJO-`) IG'de canlı. **`21 Ara 10:00 TRT`** (`07:00Z`) yalnızca `S01E00` YT (`1` YT, `0` IG); **`22 Ara 10:00 TRT`** (`07:00Z`) yalnızca `S01E01` YT (`1` YT, `0` IG) yüklenir; gerekirse `Gönderiler & Takvim` üzerinden tek tık **`Yeniden Dene`** kullanılır. | Sistem / Kurucu | `S01E00` (`21 Ara`) ve `S01E01` (`22 Ara`) YouTube'da full-bleed `?v=2` canlı; `48 saat` IG soğuma bozulmadı, canlı IG kayıtlarına dokunulmadı. |
| 5 | **`REK02 v2` (`nWqRMV0Vpro` swap):** Eski public `nWqRMV0Vpro` (`8` izlenme) yerine tam ekran `9` sesli `REK02 v2` sürümünün YouTube'da güncellenmesi (`maks. 1/gün` YT hız sınırını bozmadan). | Kurucu / Ajan | YT'de eski siyah şeritli `REK02` yerine `?v=2` full-bleed sürüm yayında. |
| 6 | **`S01E02–S01E06` reklamsız Anti-Ban organik testi (`23–27 Ara 19:30 TRT`):** Meta Ads `PAUSED` (`ACTIVE=0`) korunur; `<= 18 saat` YT ön zamanlama penceresiyle **`S01E02` (`23 Ara 19:30`)**, **`S01E03` (`24 Ara 19:30`)**, **`S01E04` (`25 Ara 19:30`)**, **`S01E05` (`26 Ara 19:30`)**, **`S01E06` (`27 Ara 19:30` Final)** TRT slotlarında platform başına kesin **`1/gün` IG + `1/gün` YT** yayınlanır. | Sistem | `5/5` bölüm `23–27 Ara 19:30 TRT` slotlarında sıfır reklam harcamasıyla (`1/gün` IG + `1/gün` YT) yayında; auto-sync izlenmeleri işliyor. |

- [ ] `YouTube'u Yeniden Bağla` (`youtube.force-ssl`) tamamlandı.
- [ ] `DhJFJt1oju8` Instagram'dan manuel silindi.
- [ ] **`yapım kanıt klasörü`** oluşturuldu, AI/animasyon videolarda **YouTube AI içerik etiketi AÇIK** doğrulandı ve insan yüzüsüz **`maks. 1/gün`** kuralı kilitlendi.
- [ ] `21 Ara 10:00 TRT` (`S01E00` YT) ve `22 Ara 10:00 TRT` (`S01E01` YT) yüklemeleri `48 saat` IG soğuma ile doğrulandı.
- [ ] `REK02 v2` (`nWqRMV0Vpro` swap) tamamlandı.
- [ ] `S01E02–S01E06` organik yayınları (`23–27 Ara 19:30 TRT`, `1/gün` IG + `1/gün` YT, Meta Ads `PAUSED`) izlendi.

---

## Aşama 2 — Sezon 1 Finali Sonrası Karne, Yatay Derleme & Gerçek Kamera (`28 Ara 2026 – 3 Oca 2027`)

| # | İşlem | Sahip | Kabul Ölçütü |
|---|---|---|---|
| 1 | **Sezon 1 organik karne analizi (`28 Ara+`):** `27 Ara 19:30 TRT` `S01E06` finalinden hemen sonra `Organikte tutmayana 0 TL` kuralıyla `S01E00–S01E06` ve `REK02 v2` ilk 3 sn tutma, ortalama izlenme `%`, beğeni oranı (`hedef >= %2,0`), yorum/paylaşım ve site/oyun tıklama verilerini değerlendir. | Ajan + Kurucu | Sezon 2 (*Misel Muhittin*) için veri bazlı "devam / revize / durdur" kararı kaydedildi. |
| 2 | **Yatay YouTube Sezon 1 Derleme + Kamera Arkası (`8–15 dk`):** *"Beşiktaş Mantar Savaşları — Sezon 1 Tek Parça + Seslendirme ve Yapım Hikâyesi"* kurgulanıp yayınlanır (`4.000` saat YPP, yüksek yatay RPM, gerçek kurucu yüz/sesiyle Temmuz 2026 şablon banına karşı `%100` koruma). | Ajan + Kurucu | Yatay derleme `Dark Mode` yüksek kontrastlı kapak (`4–5` kelime), *Test & Compare* ve **`8` maddelik Yayın/Ban Kontrol Listesi** ile YouTube'da yayında. |
| 3 | **İlk gerçek kamera çekimleri (`Blackmagic Camera`):** `2K`, `H.265`, `100 Mbps`, `25 FPS`, `1/50` shutter, `ISO 100`, `5500K WB` (`Tint: 0`), manuel focus + çift RGB ışık + yaka mikrofonu. | Kurucu | Ham görüntüler ve temiz yaka mikrofonu sesleri kurguya hazır. |
| 4 | **`2` pratik Mantar Bilimi Shorts:** Marketten alınan **gerçek istiridye mantarıyla** çekilir (sıfır sahte balkon hasadı!). Cevap video içinde verilir; platforma özgü CTA (`YT ≠ IG`: YT'de *"gönderiyi kaydet / link profilde"* yok). | Kurucu + Ajan | `2/2` Shorts yayın öncesi **8 maddelik Yayın ve Ban Kontrol Listesi**nden geçti ([ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](ICERIK_REKLAM_VE_GELIR_STRATEJISI.md)). |
| 5 | **Yatay belgesel Bölüm 1 (`12–20 dk`):** *"Beşiktaş'ta 0'dan Mantar Tesisi Kuruyoruz — Bölüm 1"* (1 yıllık Raisa Kalkay eğitimi, gerçek dükkân/tesis yer arayışı ve planlama; `4–10–30 sn` kurgu ritmi + `2–5 sn` ASL). | Kurucu + Ajan | Bölüm 1 yayında; en güçlü kesitler günlük dikey kliplere ayrıldı. |

- [ ] Sezon 1 organik karne raporu çıkarıldı (`28 Ara+`).
- [ ] `8–15 dk` yatay Sezon 1 Derleme + Kamera Arkası yayınlandı.
- [ ] `2` gerçek kameralı pratik Mantar Bilimi Shorts yayınlandı (market mantarı, cevap video içinde, `YT ≠ IG`, `8` maddelik QA).
- [ ] *"Beşiktaş'ta 0'dan Mantar Tesisi Kuruyoruz — Bölüm 1"* yatay belgesel yayınlandı.

---

## Aşama 3 — Ocak 2027 (Sezon 2 & Faz 1 Gelir Motoru)

- **Sezon 2 (*Misel Muhittin* arkı — veri koşullu):** Yalnızca Sezon 1 gerçek tutma ve beğeni verisi eşiği karşılıyorsa yeni animasyon bütçesi ayrılır.
- **Zorunlu Kalite, 4 Ban Kalkanı & Maliyet Kapısı (Her Yeni Bölüm İçin):**
  - **Temmuz 2026 4 Ban Kalkanı (`w0hwkDhw1lo`):** (1) Kanal *Hakkında* ve içerikte gerçek kurucu yüzü/sesi/dokunuşu, (2) hareketsiz AI görsel + TTS şablonu yerine gerçek hareket ve manuel kurgu müdahalesi, (3) tek tutarlı konsept/dizi devamlılığı, (4) AI/animasyon desteği varsa **YouTube AI içerik etiketi AÇIK** + telifsiz müzik lisansları ve Godot/HyperFrames ekran görüntülerinden oluşan **`yapım kanıt klasörü`**; ayrıca insan yüzüsüz dikey içeriklerde platform başına **`maks. 1/gün`**.
  - **`$0,15/sn` AI Maliyet Kalkanı:** Saniyesi `$0,15` (`200 dk` = `$1.800` -> `24.000` izlenme) kontrolsüz AI üretim tuzağına girilmez; hibrit kamera çekimi + kontrollü B-roll ile video başı **`8–16 USD`** tavanı korunur.
  - **Ses & Miksaj:** Aksiyon **SFX/Foley & ambiyans (`-8 dB` Hard Limiter)**, vokal **`-6 dB` Hard Limiter**, sahneye uygun **kurgu içi gömülü müzik (`-16,5..-20 dB`)** *(IG/TikTok içinden sonradan müzik eklenmez)*.
  - **TTS QA:** Sentetik ses gereken sahnelerde `pinset-video-factory/scripts/check-tts-qa.mjs --transcribe` (`gemini-transcribe-1` kekeleme/hece tekrarı/kesilme denetimi) + insan kulak kontrolü (*Raisa, kompost, misel, Beşiktaş*).
  - **Altyazı & "3. Uyarıcı Kuralı":** Aynı karede `4` metin kutusu yasak. Tek satır **`3–4` kelime (`25–30` krk)** senkronize altyazı; belge/fiyat kartı/ekran görüntüsü çıktığında **`[ALTYAZI GİZLE]`**.
  - **Soğuk Kitle & Canlı Oynanış:** İlk `2 sn` soğuk izleyiciye bağlam veren somut kanca + alt yarıda canlı `pinsetmantar.com/game/` oynanışı ile **split-screen** + kısa kurucu kamera arkası dokunuşu.
  - **Kadro, Dürüstlük & 8 Maddelik QA:** Oyun videolarında `"4 arkadaş" + mentor Raisa Hoca`; gerçek belgesellerde `3` kurucu + eğitim + Beşiktaş yer arayışı; her video **8 maddelik Yayın ve Ban Kontrol Listesi**nden geçer ([ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](ICERIK_REKLAM_VE_GELIR_STRATEJISI.md)).
- **Faz 1 Sponsorluk Paketleri (`20K–100K+` erişimde):**
  - `5–8 sn` bölüm içi doğal ürün/esnaf/ekipman entegrasyonu (**IG Reels + YT Shorts + Yatay Derleme** çoklu paket).
  - Şeffaf etiketleme: `(reklam)` vs `(reklam değil)`; yalnızca niş otorite uyumlu ortaklar (`80K Uzman > 2M Eğlence`).

---

## Aşama 4 — Oyun (`%100` Ücretsiz Reklam Ağı) & Altyapı

| Alan | Yapılacak İş | Not / Sınır |
|---|---|---|
| **Ücretsiz Oyun Modeli** | `pinsetmantar.com/game/` **`%100` ücretsiz** kalır (sıfır paywall, sıfır kupon). | Gerçek tesis açıldığında hazır topluluk ve marka ağı oluşturur. |
| **Fiziksel Mobil El Testi** | Gerçek iOS Safari ve Android Chrome üzerinde yeni kayıt, devam, odak dönüşü, ses, yön değiştirme ve ayrı test hesabında bulut çatışması denemesi. | [DURUM.md](DURUM.md) P1 kabul ölçütü. |
| **Steam Deck & Yerel Derleme** | `focus_neighbor` kumanda zinciri (`LB/RB`), yerel Android/iOS ve masaüstü paket provası. | Gerçek cihazlarda test edilir. |
| **Toplulukla Birlikte Geliştirme** | A/B yorum oylamasıyla yeni semt/türler (Dikilitaş sonrası Gayrettepe & Nişantaşı yönü; [YOUTUBE_BIRLIKTE_GELISTIRME_FORMATI.md](YOUTUBE_BIRLIKTE_GELISTIRME_FORMATI.md)). | Takvim sözü verilmez; oyundaki `"4 arkadaş" + Raisa Hoca` kuralı korunur. |
| **TikTok API Onayı** | `non_sandbox_target` kısıtı ve alan adı doğrulaması tamamlanana kadar **manuel paylaşım**. | Doğrudan OAuth hazır, onay bekliyor. |
| **Google Ads (`v19`)** | Şu an salt-okunur beklemede (`standby`); yalnızca ihtiyaç olduğunda ve onaylandığında etkinleştirilir. | Kod entegrasyonu hazır (`pinset-ads.mjs`). |
| **GCP & Eklenti Hijyeni** | `pinset-mushroom-empire` + `My Billing Account 1` (`01EAE5-0A08CB-6EE077`) takibi, `4` eski projenin `DELETE_REQUESTED` temizliğinin tamamlanması, Plugins Manager'da yinelenen eski `context7` girdisinin temizlenmesi. | `context7_context7`, `gemini-api` ve `modern-web-guidance` aktif. |

---

## Aşama 5 — Gerçek Beşiktaş Tesisi Açıldığında (Faz 2)

1. **Hazır Topluluk & Müşteri Ağı:** Ücretsiz oyundan (`pinsetmantar.com/game/`) ve IG/YouTube mini dizilerinden biriken sadık kitle, **Sıcak Kitle** olarak ilk lansmanı organik ve düşük maliyetle karşılar.
2. **Spunkram 4 Katmanlı Meta Hunisi:** `Profil Ziyareti` -> `Soğuk Kitle` (`5×–10×`) -> `Ilık Kitle` (`~15×`) -> `Sıcak Kitle` (`~30×`; profilde paylaşılmamış özel lansman videosu). Meta Business Paneli zorunlu (IG içi "Öne Çıkar" butonu yasak), DM/yorum açık denetimi zorunlu.
3. **Birim Ekonomisi & Başabaş ROAS Kalkanı:** Ürün lansmanından ve reklam ölçeklemeden önce tüm maliyetler kilitlenir:
   - `Net Birim Kâr = Satış Fiyatı - (Üretim + Kargo + Ambalaj/Soğuk Zincir + Vergi + POS)`
   - `Başabaş ROAS = 100 / Net Birim Kâr Marjı (%)`
   - Zorunlu kalemler: **`%2,5` Sanal POS**, **`1.000 TL` üzeri ücretsiz kargo** (`1.000 TL` altı `70 TL`), **`+40 TL` strafor soğuk zincir** (`2.000 TL+` ücretsiz, `2` buz aküsü), **Perşembe–Cuma kargo çıkış yasağı**, mutfakta kalıcı eşantiyon (**bez çanta / magnet**).
   - Ürün portföyü: Kurucular ve Raisa Kalkay onaylı taze istiridye mantarı + **"Balkonda İstiridye Mantarı Başlangıç Kiti + Bakım Rehberi"**.

Detaylı hesaplama tabloları ve durdurma eşikleri: [ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](ICERIK_REKLAM_VE_GELIR_STRATEJISI.md).

---

## Takip & Güncelleme Kuralı

- Her yeni Netlify üretim yayını sonrası Deploy ID ve doğrulama sonuçları [DURUM.md](DURUM.md) üst tablosuna eklenir.
- Kampanya durumu, bütçe veya canlı platform hesabı **yalnızca kurucu açık onayıyla** değiştirilir.
- Hiçbir dokümana, HTML dosyasına veya Git kaydına API anahtarı, OAuth token'ı veya işletim sistemi emojisi eklenmez.
