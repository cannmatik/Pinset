# Beşiktaş Mantar Savaşları — 6 Bölümlük Instagram Mini Dizi Senaryoları (Sezon 1)

Bu kılavuz [`data/mini_dizi_seed.json`](../data/mini_dizi_seed.json) ile birebir senkronizedir ve Pinset Admin Panel `bulk_import` şemasıyla uyumludur.

## 1. Seri Kimliği, Gerçek Durum ve Sıfır Yeni Yüz Kilidi

- **Hesaplar:** Instagram [`@pinset.mantar`](https://www.instagram.com/pinset.mantar/) · TikTok [`@pinset.mantar`](https://www.tiktok.com/@pinset.mantar) · YouTube [`Pinset Mantar`](https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg)
- **Gerçek Durum:** Can Matik, Doğaç Berk Erenoğlu ve Sude Erenoğlu, Yüksek Ziraat Mühendisi **Raisa Kalkay** ([eğitmen profili](https://www.anadoluegitimakademisi.com/egitmen/raisa-kalkay)) ile 1 yıllık mantar eğitimini tamamladı ve Beşiktaş çevresinde tesis için yer bakıyor. Henüz kendi misel denemesi, rafı veya hasadı yoktur; dizideki gerçek dünya kesitleri yalnızca eğitim, tesis arayışı ve Beşiktaş sokaklarıdır, kendi üretimimiz varmış gibi sunulmaz.
- **Ekip.** Can, Doğa, Doğaç ve Sude, Pinset Mantar ekibini oluşturur. Doğa Arda tesis hazırlıklarına genel destek verir. Oyunda ve oyun videolarında dört arkadaş (Can, Doğa, Doğaç ve Sude) ile mentor Raisa Hoca birlikte yer alır.
- **Birebir Benzerlik Kilidi:** Hiçbir yeni yüz veya yeni çizim uydurulmaz; yalnızca aşağıdaki doğrulanmış oyun varlıkları kullanılır. **Turgut** ve **Kamil** yalnızca altyazı/ses konuşmacısıdır.

| Kişi / Öğe | Statü | Doğrulanmış Varlık Yolları |
| :--- | :--- | :--- |
| **Can** | Oyun + gerçek eğitim arkadaşı | `assets/nano_banana_3/can_chibi_sprite_hd.png`, `assets/nano_banana_3/can_buyuk_model_2k.png` |
| **Doğaç** | Oyun + gerçek eğitim arkadaşı | `assets/nano_banana_3/dogac_chibi_sprite_hd.png`, `assets/nano_banana_3/dogac_buyuk_model_2k.png` |
| **Sude** | Oyun + gerçek eğitim arkadaşı | `assets/nano_banana_3/sude_chibi_sprite_hd.png`, `assets/nano_banana_3/sude_buyuk_model_2k.png` |
| **Doğa** | Ekip üyesi · Tesis hazırlıkları | `assets/nano_banana_3/doga_chibi_sprite_hd.png`, `assets/nano_banana_3/doga_buyuk_model_2k.png` |
| **Raisa Hoca** | Oyun mentoru (gerçek karşılığı eğitmen Raisa Kalkay) | `assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg`, `assets/nano_banana_3/raisa_hoca_chibi_sprite_hd.png` |
| **Kral Rıfkı** | Oyun içi rakip | `assets/ui/kral_rifki_portre_pixel.png`, `assets/ui/kral_rifki_truck_pixel.png`, `assets/ui/icons/icon_crown_rifki.png` |
| **Misel Muhittin** | Sezon 2 gölge antagonisti | `assets/map/muhittin.png` |
| **Mekânlar** | Mevcut sahne varlıkları | `assets/nano_banana_3/ev_ve_balkon_izometrik_hd.png`, `assets/map/koyici.png`, `assets/map/fulya_hal.webp`, `assets/map/akaretler.webp`, `assets/map/ortakoy.png`, `assets/map/tent.png` |
| **Raflar** | Mevcut raf varlıkları | `assets/racks/rackwood_0.png`, `assets/racks/rackgrown_0.png`, `assets/racks/rackgrown_5.png`, `assets/racks/rackgrown_11.png` |
| **Turgut & Kamil** | Yalnızca altyazı/ses (yüz yok) | `yanci_turgut_0.mp3`, `yanci_kamil_0.mp3` |

## 2. NetShort Kitlemeli Ritim ve Çift Mod Üretim Standardı

- **Format:** `9:16` (`1080×1920`), `30 fps`, güvenli altyazı bandı `y:220..1420` (sağ `180px` boş).
- **Tempo:** `0.0–1.5s` çatışma kancası, `1.2–2.2s` kesim, bölüm sonu cliffhanger. **Anlaşılırlık notu:** her sahne ve altyazı en az `2.5s` okunabilir kalır; toplam süre `42–55s` bandında rahat nefes alır.
- **Çift Mod:** **Mod A** Oyun İçi Piksel HyperFrames animasyonu (tamamen mevcut oyun varlıkları). **Mod B** Gerçek Dünya Hibrit çekim (eğitim defteri, tesis arayışı mekân kapıları, Beşiktaş sokağı, mutfak sesi; kendi üretimimiz gibi sunulmaz).
- **Yasaklar:** Sıfır OS emojisi, sıfır ham mühendislik kısaltması, sıfır AI klişesi.

## 3. Sezon 1 Özet Tablosu

| Bölüm | Yayın | Süre | Başlık | Cliffhanger | UTM Kampanya | Site |
| :---: | :---: | :---: | :--- | :--- | :--- | :---: |
| **1** | 1.H 1.G | 24 sn | Bölüm 1 — İki Rafla mı? (Beşiktaş Mantar Savaşları) | Rıfkı Köyiçi'nde fiyatı yarıya kıracak mı? (Bölüm 2) | `mini_dizi_b1` | Öne çıkan |
| **2** | 1.H 3.G | 25 sn | Bölüm 2 — Yarı Fiyatına Sabotaj (Beşiktaş Mantar Savaşları) | Raisa Hoca'nın Akaretler kör tadım planı tutacak mı? (Bölüm 3) | `mini_dizi_b2` | Öne çıkan |
| **3** | 1.H 5.G | 26 sn | Bölüm 3 — Raisa Hoca'nın Şef Masası (Beşiktaş Mantar Savaşları) | Şeflerin geri çevirdiği sulu kasa Rıfkı'nın kamyonundan nasıl sızdı? (Bölüm 4) | `mini_dizi_b3` | - |
| **4** | 2.H 1.G | 26 sn | Bölüm 4 — Kamyonun İçinden Sızan (Beşiktaş Mantar Savaşları) | Rıfkı'nın mavi kamyonu Fulya'ya boş dönebilecek mi? (Bölüm 5) | `mini_dizi_b4` | - |
| **5** | 2.H 3.G | 25 sn | Bölüm 5 — Tekel Kırılıyor (Beşiktaş Mantar Savaşları) | Rıfkı düştü ama telefondaki asıl patron kim? (Sezon Finali Bölüm 6) | `mini_dizi_b5` | - |
| **6** | 2.H 5.G | 28 sn | Bölüm 6 — İmparatorluk Çöker (Sezon 1 Finali) | Sezon 2: Misel Muhittin Beşiktaş'a nasıl saldıracak? | `mini_dizi_b6` | Öne çıkan |

## 4. Bölüm Senaryoları ve Çift Mod Çekim Planı

### Bölüm 1 — Bölüm 1 — İki Rafla mı? (Beşiktaş Mantar Savaşları) (`mini-dizi-b1-iki-rafla-mi`)

- **Süre:** `24 sn` | **Yayın:** `1. Hafta / 1. Gün` | **Durum:** `cekilecek`
- **Kanca (0.0–1.5s):** Sizin paranız yok, bu iki rafla ne yapacaksınız? Kral Rıfkı balkonu bastı.
- **Yalnızca Altyazı/Ses Konuşmacıları:** Turgut, Kamil
- **Mod A (Oyun İçi Piksel HyperFrames):** 9:16 (1080x1920), 30fps, 1.2-1.8s kesim, y:220..1420 güvenli alan. MOD A (Oyun İçi Piksel HyperFrames): ev_ve_balkon_izometrik_hd.png + rackwood_0.png; kral_rifki_truck_pixel.png zoom-slam ve kral_rifki_portre_pixel.png + icon_crown_rifki.png; can/dogac/sude_buyuk_model_2k.png + oyunda doga_buyuk_model_2k.png. Turgut ve Kamil yalnızca altyazı/ses balonu (yeni yüz yok).
- **Mod B (Gerçek Dünya Hibrit):** MOD B (Gerçek Dünya Hibrit): Tesis için baktığımız bir mekânın kapısında veya kurs defterinin başında Can, Doğaç ve Sude kameraya iddialı bakar; yan masada iki raflık bir maket veya çizim durur; kapıdan ters ışıkta telefonla rakip sesi gelir [çekim notu: gerçek bir üretim rafı varmış gibi sunmayın].
- **Saniye Saniye Senaryo / Replik:**
  > [0.0-1.5s] KANCA | EKRAN: İKİ RAFLA MI? | RIFKI: Sizin paranız yok, bu iki rafla ne yapacaksınız?
  > [1.5-5.0s] ÇATIŞMA | EKRAN: TURGUT (Şoför - altyazı) | TURGUT: Abi Rıfkı Bey yolladı, bu balkondan çıkan mantarı çarşıya sokturmam dedi ama... kokusu mis gibi!
  > [5.0-8.5s] YANCI | EKRAN: KAMİL (Çırak - altyazı) | KAMİL: Patron duymasın, iki kasa kenara ayırır mısınız?
  > [8.5-15.5s] İDDİA | EKRAN: rackgrown_0.png -> rackgrown_5.png hız kesiti | CAN: Beşiktaş'ta 4 arkadaş sıfırdan başladık. | DOĞAÇ: Temizlik bizde. | SUDE: Sepet bizde. | DOĞA: Hesap tuttu, iddia kabul!
  > [15.5-20.5s] CLIFFHANGER | EKRAN: kral_rifki_truck_pixel.png sarsıntı | RIFKI: Haftaya Köyiçi'ne inin de göreyim.
  > [20.5-24.0s] CTA + DÖNGÜ | EKRAN: BÖLÜM 2 YARIN · ÜCRETSİZ OYNA (@pinset.mantar) | İlk kareye kamyon kornasıyla dön.
- **Gönderi Açıklaması (Caption):**
  > Beşiktaş Mantar Savaşları başladı. Bölüm 1: İki Rafla mı?
  >
  > Oyunda Can, Doğa, Doğaç ve Sude 4 arkadaş balkondaki iki rafla başlıyor. Gerçekte ise Can Matik, Doğaç Berk Erenoğlu ve Sude Erenoğlu Raisa Kalkay ile 1 yıllık mantar eğitimini bitirdi ve kendi tesisleri için yer bakıyor.
  >
  > Sen olsan bu iddiaya girer miydin? Bölüm 2 için @pinset.mantar takipte kal, oyunu profildeki linkten ücretsiz aç.
- **Bölüm Sonu Cliffhanger:** Rıfkı Köyiçi'nde fiyatı yarıya kıracak mı? (Bölüm 2)
- **Kullanılan Doğrulanmış Varlıklar:** `assets/nano_banana_3/ev_ve_balkon_izometrik_hd.png`, `assets/nano_banana_3/can_buyuk_model_2k.png`, `assets/nano_banana_3/dogac_buyuk_model_2k.png`, `assets/nano_banana_3/sude_buyuk_model_2k.png`, `assets/nano_banana_3/doga_buyuk_model_2k.png`, `assets/ui/kral_rifki_portre_pixel.png`, `assets/ui/kral_rifki_truck_pixel.png`, `assets/ui/icons/icon_crown_rifki.png`, `assets/racks/rackwood_0.png`, `assets/racks/rackgrown_0.png`, `assets/racks/rackgrown_5.png`
- **Hashtagler:** `#pinsetmantar #besiktasmantarsavaslari #minidizi #besiktas #kralrifki #indieoyun #turkceoyun`
- **UTM Linki:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=reels&utm_campaign=mini_dizi_b1`

### Bölüm 2 — Bölüm 2 — Yarı Fiyatına Sabotaj (Beşiktaş Mantar Savaşları) (`mini-dizi-b2-yari-fiyatina-sabotaj`)

- **Süre:** `25 sn` | **Yayın:** `1. Hafta / 3. Gün` | **Durum:** `cekilecek`
- **Kanca (0.0–1.5s):** Tam Köyiçi'ne satış yapacakken Kral Rıfkı fiyatı yarıya kırdı, kasada kriz patladı!
- **Yalnızca Altyazı/Ses Konuşmacıları:** Turgut
- **Mod A (Oyun İçi Piksel HyperFrames):** 9:16 (1080x1920), 30fps, 1.2-1.8s kesim. MOD A (Oyun İçi Piksel HyperFrames): koyici.png üzerinde sude_chibi_sprite_hd.png sepet taşırken kral_rifki_truck_pixel.png sağdan zoom-slam ile girer; kırmızı '%50 İNDİRİM' bandı ve sıfıra yaklaşan kasa göstergesi titrer; can/dogac/sude_buyuk_model_2k.png + oyunda doga_buyuk_model_2k.png. Turgut sadece altyazı.
- **Mod B (Gerçek Dünya Hibrit):** MOD B (Gerçek Dünya Hibrit): Sude elinde kraft kese kâğıdıyla bir mahalle esnafının kapısından döner; masada tesis bütçe defterinde kırmızı çizgi çekilir [çekim notu: defter planlama defteridir, gerçek satış kaydı değil].
- **Saniye Saniye Senaryo / Replik:**
  > [0.0-1.5s] KANCA | EKRAN: FİYAT YARIYA İNDİ! | RIFKI: İndir fiyatını Turgut! Bugün kimse onlardan bir kilo almayacak!
  > [1.5-5.5s] SABOTAJ | EKRAN: koyici.png + kırmızı fiyat etiketi | TURGUT (altyazı): Abi mal zaten zar zor çıktı, kamyon mazotunu çıkarmıyor...
  > [5.5-10.5s] KRİZ | EKRAN: Satılmamış sepet + kasa uyarısı | SUDE: Köyiçi'ndeki herkes Rıfkı'nın ucuz kasasına baktı, sepet elimde kaldı!
  > [10.5-16.5s] TARTIŞMA | EKRAN: can / dogac / doga kesitleri | CAN: Fiyatı biz de kırarsak yarın elektrik bile ödeyemeyiz. | DOĞAÇ: Zararına satmak intihar! | DOĞA: Elde taze hasat var, başka kapı lazım.
  > [16.5-21.5s] CLIFFHANGER | EKRAN: raisa_hoca_stardew_portre_2k.jpg gölge girişi | RAİSA HOCA: Fiyatla savaşmayın çocuklar. Yarın Akaretler'e gidin.
  > [21.5-25.0s] CTA + DÖNGÜ | EKRAN: BÖLÜM 3'TE KÖR TADIM · @pinset.mantar | Oyna ve tekelini kır.
- **Gönderi Açıklaması (Caption):**
  > Bölüm 2: Yarı Fiyatına Sabotaj.
  >
  > Tam ilk satış sevinci yaşarken Kral Rıfkı Köyiçi'nde fiyatı yarıya kırıp piyasayı kilitledi. Kurumsal devlerle fiyat yarışı değil, akıllı hamle lazım.
  >
  > Sence ekip ne yapmalı? Yorumda yaz, Bölüm 3'te Raisa Hoca'nın planını gör. Oyun linki @pinset.mantar profilinde.
- **Bölüm Sonu Cliffhanger:** Raisa Hoca'nın Akaretler kör tadım planı tutacak mı? (Bölüm 3)
- **Kullanılan Doğrulanmış Varlıklar:** `assets/map/koyici.png`, `assets/nano_banana_3/sude_chibi_sprite_hd.png`, `assets/nano_banana_3/can_buyuk_model_2k.png`, `assets/nano_banana_3/dogac_buyuk_model_2k.png`, `assets/nano_banana_3/sude_buyuk_model_2k.png`, `assets/nano_banana_3/doga_buyuk_model_2k.png`, `assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg`, `assets/ui/kral_rifki_portre_pixel.png`, `assets/ui/kral_rifki_truck_pixel.png`
- **Hashtagler:** `#pinsetmantar #besiktasmantarsavaslari #minidizi #koyici #kralrifki #besiktas #indieoyun`
- **UTM Linki:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=reels&utm_campaign=mini_dizi_b2`

### Bölüm 3 — Bölüm 3 — Raisa Hoca'nın Şef Masası (Beşiktaş Mantar Savaşları) (`mini-dizi-b3-raisa-hocanin-sef-masasi`)

- **Süre:** `26 sn` | **Yayın:** `1. Hafta / 5. Gün` | **Durum:** `cekilecek`
- **Kanca (0.0–1.5s):** Fiyatla değil, tazelikle vurun! Raisa Hoca tek cümleyle oyunu tersine çevirdi.
- **Yalnızca Altyazı/Ses Konuşmacıları:** Yok
- **Mod A (Oyun İçi Piksel HyperFrames):** 9:16 (1080x1920), 30fps, 1.3-1.8s kesim. MOD A (Oyun İçi Piksel HyperFrames): raisa_hoca_stardew_portre_2k.jpg merkezde altın çerçeve, ardından rackgrown_11.png taze hasat parlama; akaretler.webp arka planında İKİ TABAK yan yana (Rıfkı'nın solgun kasası vs bizim taze salkım). sude_chibi_sprite_hd.png masaya bırakır.
- **Mod B (Gerçek Dünya Hibrit):** MOD B (Gerçek Dünya Hibrit): Mutfakta döküm tavada su bırakmadan mühürlenen taze istiridye (cızırtı sesi) + iki kese kâğıdını masaya koyup üstten çekim [çekim notu: mantar mutfakta pişirme amaçlı alınmış olabilir; kendi hasadımız olarak sunulmaz]. Raisa Hoca'nın eğitimden bir notu defter karesiyle araya girer.
- **Saniye Saniye Senaryo / Replik:**
  > [0.0-1.5s] KANCA | EKRAN: FİYATLA DEĞİL TAZELİKLE! | RAİSA HOCA: Fiyatla değil, tazelikle vurun çocuklar!
  > [1.5-6.0s] PLAN | EKRAN: raisa_hoca_chibi_sprite_hd.png + defter | RAİSA HOCA: Rıfkı'nın mantarı kamyonda üç gün geziyor. Sabah kestiğinizi Akaretler'e etiketsiz götürün.
  > [6.0-12.0s] HAZIRLIK | EKRAN: rackgrown_11.png + kraft kese kâğıdı | DOĞAÇ: Spor dökülmeden, terletmeden paketledik. | CAN: Sabah nem dengesi tam yerindeydi.
  > [12.0-18.0s] KÖR TADIM | EKRAN: akaretler.webp · TABAK A vs TABAK B | SUDE: Şefim ikisinin de etiketi kapalı. Birini seçin.
  > [18.0-22.5s] CLIFFHANGER | EKRAN: Şef çatalı kaldırır, ekran kararır | RAİSA HOCA: Şimdi nefes almayın...
  > [22.5-26.0s] CTA + DÖNGÜ | EKRAN: BÖLÜM 4'TE KAMYON SIZINTISI · @pinset.mantar | Oyunda Akaretler'i aç.
- **Gönderi Açıklaması (Caption):**
  > Bölüm 3: Raisa Hoca'nın Şef Masası.
  >
  > Ucuz fiyatla yarışmak yerine sabah kesilmiş taze hasadı Akaretler'de kör tadıma çıkardık. Raisa Kalkay'ın eğitiminde de en büyük farkı hep tazelik ve doğru saklamanın yarattığını öğrendik.
  >
  > Şef hangi tabağı seçti? Bölüm 4'te hem sonucu hem Rıfkı'nın kamyonundaki krizi gör. @pinset.mantar
- **Bölüm Sonu Cliffhanger:** Şeflerin geri çevirdiği sulu kasa Rıfkı'nın kamyonundan nasıl sızdı? (Bölüm 4)
- **Kullanılan Doğrulanmış Varlıklar:** `assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg`, `assets/nano_banana_3/raisa_hoca_chibi_sprite_hd.png`, `assets/racks/rackgrown_11.png`, `assets/map/akaretler.webp`, `assets/nano_banana_3/can_buyuk_model_2k.png`, `assets/nano_banana_3/dogac_buyuk_model_2k.png`, `assets/nano_banana_3/sude_chibi_sprite_hd.png`
- **Hashtagler:** `#pinsetmantar #besiktasmantarsavaslari #minidizi #akaretler #raisahoca #besiktas #tazemantar`
- **UTM Linki:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=reels&utm_campaign=mini_dizi_b3`

### Bölüm 4 — Bölüm 4 — Kamyonun İçinden Sızan (Beşiktaş Mantar Savaşları) (`mini-dizi-b4-kamyonun-icinden-sizan`)

- **Süre:** `26 sn` | **Yayın:** `2. Hafta / 1. Gün` | **Durum:** `cekilecek`
- **Kanca (0.0–1.5s):** Akaretler'den geri dönen sulu kasalar Rıfkı'nın kendi şoförünü bile çileden çıkardı!
- **Yalnızca Altyazı/Ses Konuşmacıları:** Turgut, Kamil
- **Mod A (Oyun İçi Piksel HyperFrames):** 9:16 (1080x1920), 30fps, 1.2-1.8s kesim. MOD A (Oyun İçi Piksel HyperFrames): fulya_hal.webp önünde kral_rifki_truck_pixel.png titrer, kırmızı 'İADE' damgası art arda düşer; Turgut ve Kamil yalnızca altyazı/ses balonuyla (yeni yüz yok!) bizim tarafa göz kırpar; can/dogac/sude_chibi_sprite_hd.png + oyunda doga_chibi_sprite_hd.png.
- **Mod B (Gerçek Dünya Hibrit):** MOD B (Gerçek Dünya Hibrit): Buğulanmış kapalı kutu ile kuru nefes alan kraft kese kâğıdı yakın çekim karşılaştırması; Can, Doğaç ve Sude eğitimden öğrendikleri paketleme notunu tezgâhta anlatır.
- **Saniye Saniye Senaryo / Replik:**
  > [0.0-1.5s] KANCA | EKRAN: KASALAR İADE! | RIFKI: Ne demek şefler geri gönderdi? Kim açtı bu kasaları?
  > [1.5-6.5s] İADE KRİZİ | EKRAN: fulya_hal.webp + İADE damgaları | TURGUT (altyazı): Abi naylon kutuda üç gün bekledi, su saldı. Vallahi ben bile taşımaya utanıyorum!
  > [6.5-11.5s] KOPUŞ | EKRAN: KAMİL (altyazı) + not defteri ikonu | KAMİL: Rıfkı Bey bağırıyor ama bizim istiridye diye verdiğimiz malı şef çöpe attı. Ben karşı tarafa geçiyorum.
  > [11.5-18.0s] BİZİM CEPHE | EKRAN: dogac / can / sude + doga | SUDE: Sabah kesilen kasa terlemedi bile. | DOĞAÇ: Fişler elimizde. | DOĞA: Kalite kazandırıyor!
  > [18.0-22.5s] CLIFFHANGER | EKRAN: kral_rifki_portre_pixel.png karanlıkta telefon açar | RIFKI: Alo... Evet, yancılar da kaçıyor.
  > [22.5-26.0s] CTA + DÖNGÜ | EKRAN: BÖLÜM 5'TE TEKEL KIRILIYOR · @pinset.mantar | Oyunda Fulya Hal'i aç.
- **Gönderi Açıklaması (Caption):**
  > Bölüm 4: Kamyonun İçinden Sızan.
  >
  > Ucuz mal kısa vadede göz boyuyor ama kapalı kapta üç gün dolaşan mantar şefin mutfağından geri dönüyor. Turgut ve Kamil bile Rıfkı'nın yanında durmaktan vazgeçti.
  >
  > Bölüm 5'te Beşiktaş esnafı kararını veriyor. Kaçırmamak için @pinset.mantar takipte kal, oyunu profildeki linkten dene.
- **Bölüm Sonu Cliffhanger:** Rıfkı'nın mavi kamyonu Fulya'ya boş dönebilecek mi? (Bölüm 5)
- **Kullanılan Doğrulanmış Varlıklar:** `assets/map/fulya_hal.webp`, `assets/ui/kral_rifki_truck_pixel.png`, `assets/ui/kral_rifki_portre_pixel.png`, `assets/nano_banana_3/can_chibi_sprite_hd.png`, `assets/nano_banana_3/dogac_chibi_sprite_hd.png`, `assets/nano_banana_3/sude_chibi_sprite_hd.png`, `assets/nano_banana_3/doga_chibi_sprite_hd.png`
- **Hashtagler:** `#pinsetmantar #besiktasmantarsavaslari #minidizi #fulyahal #kralrifki #besiktas #indieoyun`
- **UTM Linki:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=reels&utm_campaign=mini_dizi_b4`

### Bölüm 5 — Bölüm 5 — Tekel Kırılıyor (Beşiktaş Mantar Savaşları) (`mini-dizi-b5-tekel-kiriliyor`)

- **Süre:** `25 sn` | **Yayın:** `2. Hafta / 3. Gün` | **Durum:** `cekilecek`
- **Kanca (0.0–1.5s):** Rıfkı'nın mavi kamyonu Köyiçi'nden hayatında ilk kez bomboş geri döndü!
- **Yalnızca Altyazı/Ses Konuşmacıları:** Turgut
- **Mod A (Oyun İçi Piksel HyperFrames):** 9:16 (1080x1920), 30fps, 1.2-1.6s tempolu kesim. MOD A (Oyun İçi Piksel HyperFrames): koyici.png -> akaretler.webp -> ortakoy.png hızlı harita geçişi; her durakta yeşil onay rozeti + yükselen itibar; sağda hakimiyet barı %95 -> %18'e düşer; kral_rifki_truck_pixel.png sola boş gider.
- **Mod B (Gerçek Dünya Hibrit):** MOD B (Gerçek Dünya Hibrit): Beşiktaş sokaklarında kraft kese kâğıdıyla tempolu yürüyüş ve tesis arayışında gezilen mekânların hızlı kesitleri [çekim notu: gerçek teslimat yapılmıyorsa teslimat kasası görüntüsü kullanılmaz].
- **Saniye Saniye Senaryo / Replik:**
  > [0.0-1.5s] KANCA | EKRAN: TEKEL KIRILIYOR: %95 -> %18 | RIFKI: Köyiçi'nde kimse mi kapıyı açmadı Turgut?
  > [1.5-5.5s] BOŞ KAMYON | EKRAN: kral_rifki_truck_pixel.png boş dönüş | TURGUT (altyazı): Abi herkes sabah gelen taze kese kâğıdını istedi. Kamyon Fulya'ya bomboş dönüyor!
  > [5.5-12.5s] BÖLGELER | EKRAN: koyici -> akaretler -> ortakoy hızlı vuruşlar | SUDE: Köyiçi bizde! Akaretler şefleri bizde! | CAN: Tekrar siparişler yağmaya başladı. | DOĞAÇ: Sıfır küf, tertemiz parti!
  > [12.5-17.5s] KUTLAMA | EKRAN: rackgrown_5.png + rackgrown_11.png | DOĞA: Rıfkı'nın tekeli kırıldı, rozet açıldı!
  > [17.5-21.5s] CLIFFHANGER | EKRAN: ev_ve_balkon_izometrik_hd.png -> tent.png | SUDE: Balkon artık yetmiyor... Çadıra mı geçiyoruz?
  > [21.5-25.0s] CTA + DÖNGÜ | EKRAN: SEZON FİNALİ BÖLÜM 6 · @pinset.mantar | Oyunda kendi tekelini kır.
- **Gönderi Açıklaması (Caption):**
  > Bölüm 5: Tekel Kırılıyor.
  >
  > Önce Köyiçi, sonra Akaretler, sonra Ortaköy. Sabır ve tazelik sonunda kazandı, Rıfkı'nın mavi kamyonu ilk kez boş döndü.
  >
  > Sezon finali Bölüm 6'da ekip yeni tesise yürürken hiç beklemediğimiz bir telefon çalıyor. @pinset.mantar profilindeki linkten oyna.
- **Bölüm Sonu Cliffhanger:** Rıfkı düştü ama telefondaki asıl patron kim? (Sezon Finali Bölüm 6)
- **Kullanılan Doğrulanmış Varlıklar:** `assets/map/koyici.png`, `assets/map/akaretler.webp`, `assets/map/ortakoy.png`, `assets/map/tent.png`, `assets/ui/kral_rifki_truck_pixel.png`, `assets/racks/rackgrown_5.png`, `assets/racks/rackgrown_11.png`, `assets/nano_banana_3/ev_ve_balkon_izometrik_hd.png`
- **Hashtagler:** `#pinsetmantar #besiktasmantarsavaslari #minidizi #ortakoy #besiktas #kralrifki #turkceoyun`
- **UTM Linki:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=reels&utm_campaign=mini_dizi_b5`

### Bölüm 6 — Bölüm 6 — İmparatorluk Çöker (Sezon 1 Finali) (`mini-dizi-b6-imparatorluk-coker`)

- **Süre:** `28 sn` | **Yayın:** `2. Hafta / 5. Gün` | **Durum:** `cekilecek`
- **Kanca (0.0–1.5s):** Kral Rıfkı yenildi ama çadırın kapısında çalan telefon bizi buz kestirdi.
- **Yalnızca Altyazı/Ses Konuşmacıları:** Yok
- **Mod A (Oyun İçi Piksel HyperFrames):** 9:16 (1080x1920), 30fps, 1.2-1.8s kesim + son 4s gerilim duraksaması. MOD A (Oyun İçi Piksel HyperFrames): İlk 14s kral_rifki_portre_pixel.png düşen taç (icon_crown_rifki.png) ve tent.png önünde Can/Doğaç/Sude/Doğa ve Raisa Hoca. 18-24s: ekran kararır, telefon titrer, gölgeden assets/map/muhittin.png zoom-in!
- **Mod B (Gerçek Dünya Hibrit):** MOD B (Gerçek Dünya Hibrit): Can, Doğaç ve Sude'nin gezdikleri yeni bir mekânın kapısından kutusuz yürüyüşü + finalde masada çalan telefona donuk bakış [çekim notu: tesis henüz kurulmadıysa 'yeni mekân' arayışı olarak çekin].
- **Saniye Saniye Senaryo / Replik:**
  > [0.0-1.5s] KANCA | EKRAN: İMPARATORLUK ÇÖKTÜ! | RIFKI: Tamam... Bu mahallede işim bitti.
  > [1.5-6.0s] YENİLGİ | EKRAN: icon_crown_rifki.png düşer | RIFKI: İki rafla geldiniz, bütün çarşıyı aldınız.
  > [6.0-13.5s] YENİ TESİS | EKRAN: tent.png + 4 arkadaş (Can, Doğaç, Sude, Doğa) | CAN: Balkondan çadıra çıktık! | DOĞAÇ: Kendi kompostumuzu yapıyoruz! | SUDE: Şimdi Beşiktaş sofrası bizde. | DOĞA: Sıradaki hedef daha büyük!
  > [13.5-17.5s] HUZUR | EKRAN: raisa_hoca_stardew_portre_2k.jpg | RAİSA HOCA: Fırtına bitti sanmayın çocuklar...
  > [17.5-24.0s] SEZON 2 CLIFFHANGER | EKRAN: [Telefon çalar] · muhittin.png gölge reveal | MUHİTTİN: Alo... Rıfkı düştü demek. Sıra bende. | EKRAN: SEZON 2 YAKINDA
  > [24.0-28.0s] CTA + DÖNGÜ | EKRAN: HİKÂYEYİ KENDİN OYNA · @pinset.mantar | pinsetmantar.com/game
- **Gönderi Açıklaması (Caption):**
  > Sezon 1 Finali — Bölüm 6: İmparatorluk Çöker.
  >
  > İki raflık balkondan kendi çadırımıza yürürken Kral Rıfkı'yı yendik ama asıl patron Misel Muhittin yeni ortaya çıktı.
  >
  > Gerçek tarafta Can Matik, Doğaç Berk Erenoğlu ve Sude Erenoğlu eğitimi bitirip Beşiktaş'ta tesis için yer bakıyor; oyunda ise 4 arkadaşın hikâyesi sürüyor.
  >
  > Sezon 2'de ne olsun? Yorumlara yaz, hikâyeyi profildeki linkten kendin oyna. @pinset.mantar
- **Bölüm Sonu Cliffhanger:** Sezon 2: Misel Muhittin Beşiktaş'a nasıl saldıracak?
- **Kullanılan Doğrulanmış Varlıklar:** `assets/ui/kral_rifki_portre_pixel.png`, `assets/ui/icons/icon_crown_rifki.png`, `assets/map/tent.png`, `assets/nano_banana_3/can_buyuk_model_2k.png`, `assets/nano_banana_3/dogac_buyuk_model_2k.png`, `assets/nano_banana_3/sude_buyuk_model_2k.png`, `assets/nano_banana_3/doga_buyuk_model_2k.png`, `assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg`, `assets/map/muhittin.png`
- **Hashtagler:** `#pinsetmantar #besiktasmantarsavaslari #sezonfinali #minidizi #miselmuhittin #besiktas #indieoyun`
- **UTM Linki:** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=reels&utm_campaign=mini_dizi_b6`

## 5. Admin Panel İçe Aktarım ve Pilot KPI Hedefleri

1. `https://pinsetmantar.com/admin/` -> **Sosyal Medya** -> **Hazır İçerik Paketini İçe Aktar** bölümünden `data/mini_dizi_seed.json` dosyasını yükleyin.
2. Bölümler `mini_dizi_b1..mini_dizi_b6` kampanya kodlarıyla ayrı ölçülür.
3. **Hedefler:** `3s Thumbstop >= %35–42`, `Tamamlama >= %25–35`, `Bölüm-arası profil geçiş >= %4`, `score-virality >= 85/100`.
