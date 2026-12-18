# Hikâye, ticaret ve karakterler

**Geliştirici notudur. Sürprizleri açıklar.** Oyuncu desteğinde [sürprizsiz rehberi](PINSET_V1_5.md) kullan. [Belge dizini](README.md)

## Hikâyenin omurgası

Gerçek hayatta mantar işine girmek isteyen dört arkadaşın fikri, Beşiktaş’ta geçen bir atölye oyununa dönüştü. Sokaklar ve esnaf oyun için yorumlandı. Evleri yalnızca ortakların adlarıyla göster. Kurgu içindeki ticari suçlamaları gerçek kişilere veya işletmelere bağlama.

| Kişi | Oyuncuyla ilişkisi | Davranış ve anlatım |
|---|---|---|
| Can | Sistem ve iklim | Atölye düzenini kurar. Doğa ile Dikilitaş’taki evi paylaşır. |
| Doğa | Hasat ve düzen | Verim ve depo korumasında rol alır. Üçüncü seviyede yaşlanma koruması sağlar. |
| Doğaç | Laboratuvar ve kültür | Sude ile başlangıç balkonunun ev sahibidir. Şüpheli teslimatlardaki farkı fişlerle takip eder. |
| Sude | Satış ve esnaf | Oyuncunun gönderdiği turda kamera onu izler. İspanyol Dili ve Edebiyatı geçmişi tanıtımda satış esprisine dönüşür. |
| Raisa Hoca | Dört ortağın hocası | Abbasağa’daki mentor. Pano görevleri dostluğu artırır. Dostluk puanı tedarik hikâyesinin anahtarıdır. |
| Kral Rıfkı | Fulya’daki rakip | Veresiye ve avans sunar. Kendini öven, ağırbaşlı ve alaycı bir konuşması vardır. |
| Misel Muhittin | Rıfkı’nın arkasındaki kişi | İlk görünümde kimliği gizli kalır. Tedarikçiyi açığa çıkaran kişi Raisa’dır. Kamuya açık tanıtımda yalnızca siyah silüet ve tek ses duyulur. |

Dostluk kademeleri 0 Yeni Kursiyer, 20 Gözde Öğrenci, 40 Saha Ortağı, 60 Güvenilir Üretici, 80 Akademik İttifak. Pano dört görev içerir. Karttaki vaatleri uygulanan etkilerden ayırmak için `raisa_friendship_tiers` ve `GameState` denetimlerini birlikte incele.

## Altı bölge ve 30 aşama

Kaynaklar [bölge ve esnaf verisi](../data/besiktas_characters_and_quests.json), [bölüm sırası](../data/besiktas_story.json) ve [ilerleme kodu](../scripts/BesiktasStory.gd). Her satır sırayla ilerler. Bölge teslimatları birikimlidir. Belirli bir müşterinin ziyareti ve belirli bir kontratın tamamlanması ayrı sayaçlardır.

| Bölge | Açılış TL | Esnaf | Beş koşul |
|---|---:|---:|---|
| Ihlamurdere & Abbasağa | 0 | 11 | İlk hasat → İlk esnaf satışı → Saha Büfesi × 3 → Raisa 20 → Tesis 2 |
| Köyiçi & Balıkçılar Çarşısı | 1800 | 4 | 4 bölge teslimatı → Tesis 3 → Şirket → Balıkçı kontratı × 1 → Meyhane kontratı × 3 |
| Akaretler Sıraevler | 6500 | 4 | 6 bölge teslimatı → Akaretler Bistro × 5 → Umami kontratı × 2 → Tesis 4 → 18 bölge teslimatı |
| Beşiktaş Meydan & İskele | 15000 | 4 | 3 bölge teslimatı → Vapur Mutfağı × 4 → 10 bölge teslimatı → Vapur Mutfağı × 8 → 22 bölge teslimatı |
| Fulya Hal & Tedarik Depoları | 35000 | 4 | Şirket → Kanıt → Raisa 40 → Mührü incele → Kendi kompostu × 3 |
| Çırağan & Ortaköy | 95000 | 8 | Yokuş Pastanesi × 3 → Saray’a 5 teslimat → Saray kontratı × 3 → İskele Terası kontratı × 4 → 35 bölge teslimatı |

Bir görev satırı `[başlık, konuşan, metin, koşul, eşik, isteğe bağlı hedef]` biçimindedir. `trust` son alanda sayısal dükkân kimliği, `contract` metin kontrat kimliği bekler. `district` o bölgedeki bütün ziyaretleri toplar. `claim` bölgeyi ve koşulu tekrar kontrol eder. Başarıda 5 Ar-Ge, 1 itibar, son rozet ve kayıt güncellenir.

Her açık bölge 1, alınan her adım 1 puandır. Yüzde `floor(100 × puan / 36)` olur. Başlangıç bölgesinin açık olması %2’yi açıklar. %100 olunca kapanış konuşması başlar. Serbest oyun devam eder. Şirket kurulduktan sonra Rıfkı’nın payını %20’nin **altına** indirmek `ACH_BARON_BREAKER` rozetini bir kez tetikler. Bu başarı %100’e şart değildir.

### Fulya’daki sır

1. Üçüncü tesiste 6.500 TL ile şirket kurulur. Kimlik açığa çıkmadan Bereket Tedarik’ten alınan hazır poşetler %10 indirimlidir. Sayaç şirketten itibaren başlar. Fulya kilidi ayrı bir koşuldur.
2. `register_bag` bütün partileri numaralar ve son sekiz fişi saklar. Yalnız bu tedarikçinin 4. ve 7. alımları sorunludur. Kendi poşeti ve Rıfkı kredisi sayacı artırmaz. Sorunlu hasadın katsayısı 0,8 olur ve kanıt kaydedilir.
3. Fulya’yı 35.000 TL ile açıp ilk adımı alınca isimsiz arama etkinleşir. Şirket ve açık bölgeyle `steps.fulya_hal` 1–3 arasındayken telefon erişilebilir. Kanıt yoksa ilk adımdan sonra Basri’nin teslimat fişi alternatif yol sağlar.
4. Kanıt, ardından Raisa ile 40 dostluk gerekir. Rıfkı’nın açık kalan hattı ve mühür incelemesi dördüncü adımı tamamlar. `revealed()` artık doğrudur, eski tedarikçi devre dışı kalır. Önceki konuşmalarda isim ve açık portre gösterilmez.
5. Açığa çıkıştan sonra atölyede hazırlanan **üç parti** bağımsızlığı tamamlar. Tek partiden çıkan üç poşet bir sayılır. %100 konuşması İstanbul’a uzanan yolu ima eder.

## Mahalleler ve satış durakları

[Mahalle tanımları](../data/neighborhoods.json) her görünüm için doku, yerel yol, durak eşlemesi ve komşular içerir. 70 ağ düğümünden sahibi olan 35’i esnaftır. `stop` içindeki kesirli değer yerel yol üzerindeki konumdur. Komşuluk listesi satış izni vermez. † işaretli esnaf şirket ister.

| Görünüm | Alan kimliği | Bağlantılar | Düğüm ve müşteri |
|---|---|---|---|
| Doğaç & Sude’nin Evi | `atolye_yokusu` | Ihlamurdere, Çırağan | 5 Yıldız Lokantası, 25 Fıstık Fırını, 26 Balkon Kahvaltı, 27 Yokuş Şarküteri |
| Can & Doğa’nın Evi | `dikilitas` | Fulya Hal, gayrettepe (gelecek), Ihlamurdere | 2 Saha Büfesi, 6 Dikilitaş Börekçisi, 30 Çınar Manavı |
| Ihlamurdere | `ihlamurdere` | Can & Doğa’nın Evi, Doğaç & Sude’nin Evi, Köyiçi • Çarşı | 3 Seba Büfesi, 4 Ihlamurdere Manavı, 31 Abbasağa Sofrası, 32 Park Kafe |
| Köyiçi • Çarşı | `koyici` | Ihlamurdere, Akaretler | 7 Aşık Garip Bakkalı, 8 Çarşı Lokantası, 20 Balıkçılar Çarşısı †, 21 Kartal Meyhaneleri † |
| Akaretler | `akaretler` | Köyiçi • Çarşı, Meydan • İskele | 10 Galeri Kafe, 11 Akaretler Bistro, 12 Sıraevler Izgara, 46 Yokuş Ramen |
| Meydan • İskele | `meydan_iskele` | Akaretler, Çırağan | 14 İskele Kafe, 53 Rıhtım Tostçusu, 54 Barbaros Lokantası, 55 Vapur Mutfağı |
| Fulya Hal | `fulya_hal` | nisantasi (gelecek), Can & Doğa’nın Evi | 15 Hal Çorbacısı, 16 Fulya Hal Deposu, 17 Kasa Pazarı, 67 Sabahçı Lokantası |
| Çırağan | `ciragan` | Doğaç & Sude’nin Evi, Meydan • İskele, Ortaköy | 18 Çırağan Saray Mutfağı †, 28 Yokuş Pastanesi, 29 Çırağan Teras, 57 Saray Davetleri † |
| Ortaköy | `ortakoy` | Çırağan | 19 Sahil Kumpircisi, 22 Feriye Sofrası †, 23 İskele Terası †, 24 Ortaköy Lokantası † |

Gayrettepe ve Nişantaşı bağlantı adlarının varlığı oynanabilir bir mahalle anlamına gelmez. Yeni görünüm eklerken `area`, ticaret `district`, `road`, `stop` ve ağdaki düğüm kimliğini eşleştir. Mevcut kimlikleri değiştirmek kayıtlı güveni ve teslimatları etkiler. Her düğüm için başlangıçtan yol bulunmalı. `CheckNeighborhoods.gd` içindeki kapsam beklentilerini yeni içeriğe göre güncelle.

## Sipariş ve ödeme kuralları

- Satılabilir müşteriler arasından gün ve mevsimle belirlenen en fazla üç farklı teklif çıkar. Günlük durum kayıtla korunur. Kilitli favori ürün yerine istiridye sunulur.
- 0–2, 3–5 ve 6+ ziyarette güven sırasıyla 1, 2 ve 3 olur. Temel miktarlar 2, 4 ve 6 kg, fiyat katsayıları 1,00, 1,10 ve 1,20’dir. Günün teklifinde ek prim, maç ve hafta sonu tekliflerinde 2 kg ek miktar olabilir.
- Dükkân teslimatı Sude içeride ve müsaitken gerçekleşir. Stok düşer, ziyaret ve satış yazılır. Öne çıkan teslimat 2, diğer teslimat 1 itibar kazandırır. Satış turunda ödeme durağa varınca gerçekleşir. Saray düğümü 18 rastgele tura dahil edilmez.
- 13 kontrat tanımlıdır. Saray kontratı için şirket, açık bölge, 18 numaralı müşteride en az üç ziyaret ve 12 kg aslan yelesi gerekir. Bu giriş eşiği ile hikâyenin beş ziyaret koşulu farklıdır.
- Satışta önce kredi bakiyesini aşmadan brütün %25’i yukarı yuvarlanarak ayrılır. Kalanla gecikmiş faturalar ödenir. Örneğin 1.000 TL satış, 500 TL kredi ve 120 TL gecikmiş gider varsa kasaya 630 TL girer. Yardımlar ve rehber ödülleri bu kesintiye girmez.

## Personel

| Görev | Alan | Asgari tesis | İşe giriş TL | Günlük TL |
|---|---|---:|---:|---:|
| Kompost & Poşetleme Ustası | `compost_room` | 2 | 3200 | 140 |
| Paketleme & Depo Görevlisi | `packing_cold_room` | 2 | 2800 | 120 |
| Lab Aşılama Teknisyeni | `spawn_lab_room` | 3 | 5500 | 220 |
| Kuluçka & İklim Bakıcısı | `incubation_room` | 3 | 4200 | 180 |
| Hasat İşçisi (Yevmiyeci) | `fruiting_room` | 2 | 3500 | 160 |

Tesis seviyesi ile bir işçinin işe alınması farklı koşullardır. Otomasyon için çalışan gerekir. İşe giriş maliyeti ve günlük ücret farklı zamanlarda kesilir. Oda, makine ve ücret hesabı değişikliklerinde [test kılavuzunu](TEST_VE_YAYIN.md) izle.
