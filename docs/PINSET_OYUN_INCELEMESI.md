# PİNSET · Atölye, görevler ve otomasyon

19 Aralık 2026 · Godot 4.8 · v1.5.1 · [Atölyeyi aç](https://pinset.netlify.app/)

## Ekranlarda ne değişti?

Karakterler, Atölye, Pazar, Defter, raflar, kasa, odalar, iklim, semtler, olaylar ve istasyonlar aynı sayfa düzenini kullanıyor. Yeterli yer varsa sayfa düğmeleri gizleniyor. Uzun içerikte **Önceki / Sonraki**, klavyede Page Up / Page Down çalışıyor. Portreli ortak kartında yetenek, görev ve seviye ön planda. Özgeçmiş portre ipucuna taşındı. Tek başına ekrandan uzun bir metin için hâlâ editoryal kısaltma gerekebilir.

**Raflar → Tümünü Aşıla** önce türü sorar. **Liste** açık ve kilitli türleri, kullanıldığı kontratı, müşteriyi ya da satış fiyatını gösterir. Türü seçtikten sonra kaç rafın ekileceğini, depodan kaç poşet çıkacağını ve alış tutarını görürsün. Onay vermeden çıkabilirsin. Dolu, hastalıklı ve devre dışı raflar ile otomasyon ayarları korunur.

## İlk otomasyonu nasıl kurarım?

1. Tesisi 2. seviyeye çıkar. **Atölye → Otomasyon** ekranını aç. **Karakterler → İşçiler** de aynı işleri yönetir.
2. **Hasat → İşe Al ve başlat** ile ilk işçiyi al. İşe alım 3.500 TL, ücret her oyun günü 160 TL.
3. **Döngüyü başlat** ile aşı, şok ve hasadı birlikte aç. **Poşet • Yalnız stok** yeni oyunun varsayılanıdır. Hazır poşetler bittiğinde otomatik alış istiyorsan bu düğmeye basıp **Stok bitince kasadan al** seçeneğine geç. Açık ekimle gelen eski kayıtlarda alış izni korunur.
4. **Raf ayarları ve bakım** bölümünde raf başına tür belirle. Kuluçka sekmesi seviye 3'te açılır. Öncesinde aynı gelişim aşaması ana raflarda çalışır. **Tesisler → Kuluçka → Kuluçka takibi** bekleyen ve sorunlu raf sayılarını, hazırları şoklama ve otomasyona geçişi gösterir.
5. İşçi 12 oyun saniyesinde bir kontrol eder. 3x hızda yaklaşık 4 gerçek saniyedir. Düşük ustalıktaki hızlı işlemlerde kayıp olabilir. Ürün depoya sığmıyorsa rafta kalır. **Döngüyü durdur** üç raf işini birlikte durdurur. Maaş, kompost işçisi, paketçi ve satış ayrı yönetilir.

| İş | Ne zaman çalışır? | Takıldığında |
|---|---|---|
| Hasat | Olgun, sağlıklı ürünü toplar | Raflar → Depo'dan alan aç veya sat |
| Kompost | Bir rafın türüne uygun stok 4 poşetin altına düşünce kayıtlı karışımı standart parti boyutunda hazırlar | Makine, depo, klima ve işlem ekipmanı kurulu olmalı. Boş üretim poşeti ve para gerekir. İşçi kiralama yapmaz. İlk tür engelliyse diğer türleri de kontrol eder |
| Ekim | Boş raf ve uygun poşet bulunca eker | Uygun stok yoksa alış izni ve para gerekir. Depo doluysa yeni ekim bekler |
| Poşet açma | İlgili raf oyun içinde hazır olduğunda | Sorunlu rafı incele |
| Paketleme | Paketlenebilir hasat ve satış seti varsa ucuz setten başlar | Paketleme odasından satış seti al. Görevlinin satış ve teslimat avantajları da vardır |

## Bağlantı denetimi

Önce tek başına hasatçıyla 90 simülasyon adımı çalıştırıldı. Bir raf şoklama bekledi, diğer raf boş kaldı. Önceden ayrı anahtarları açarak, düzenlemeden sonra tek döngü düğmesiyle aynı örnek sınandı. Yüksek ustalık, satın alma izni ve 110 ek adım kullanılan örnekte stok 2,5 kg'dan 47,6 kg'a çıktı. Yeniden ekim de gerçekleşti. Bu sonuç bir kazanç garantisi değildir. [Tekrar testi](../tests/production_loop.gd) yalnız raf ve işçi adımlarını çalıştırır.

[Cornell'in işletme karşılaştırması](https://smallfarms.cornell.edu/resources/indoor-production/indoor-mushroom-grower-scenario-research-report/) hazır malzeme alımı ile işletme içi hazırlığı farklı maliyet modelleri olarak ele alır. [FarmVille 3 depolama örneği](https://zyngasupport.helpshift.com/hc/en/91-farmville-3/faq/14486-how-do-i-use-the-barn-and-silo-storage/) kapasiteyi görünür kılar. PİNSET'te kendi üretimi seçen oyuncunun karışımı, uygun poşeti ve kurulu ekipmanı birlikte kontrol edilir. Hazır alım bu masraflara alternatif sunar.

Kuluçka ve üretim aynı raf kaydının ardışık durumlarıdır. Oda ayrı bir takip ekranı sunar. Bağımsız ikinci bir raf kapasitesi, ayrı oda iklimi veya uygulama kapalıyken üretim yoktur. Karışımda kullanılan ham maddelerin bedeli üretim anında kasadan düşer. Ayrı hammadde deposu bulunmaz.

**Hızlı Satış** düğmesi borç ve gider sonrasında kasaya girecek bedeli gösterir. Alıcı ürünü atölyeden alır. Harita açılmaz ve Sude gönderilmez. Sude zaten yoldaysa yanındaki yük korunur. Bölgeden gönderim, siparişler ve satış turu kendi teslimat kurallarını kullanır.

## Diğer oyunlardan neleri aldık?

| Referans | Pinset'te güçlü taraf | Sorun ve bu sürümdeki karar |
|---|---|---|
| [FarmVille 3 sipariş panosu](https://zyngasupport.helpshift.com/hc/en/91-farmville-3/faq/14479-what-is-the-order-board/) ve [başlangıç görevleri](https://zyngasupport.helpshift.com/hc/en/91-farmville-3/faq/22489-introducing-new-quest-system/) | Semtler, siparişler ve esnaf güveni birbirine bağlı | Teslim edilebilir siparişler önde. Eksik kilo ve gidilecek yer aynı kartta. Görev düğmesi ilgili tek kontratı açıyor. Kilitli liste isteğe bağlı |
| [AdVenture Capitalist yöneticileri](https://screenzilla.helpshift.com/hc/en/5-adventure-capitalist/faq/42-i-m-not-earning-any-offline-progress/) | Personel maliyeti, kapasite ve tür seçimi şirket kararlarını anlamlı kılıyor | İşe alma ve otomasyonun ayrı yerlerde olması belirsizlik yaratıyordu. İki giriş aynı iş kartını kullanıyor. Oyuncu çalışma durumunu, bekleme nedenini ve sonraki kontrolü görüyor |
| [Stardew Valley](https://www.stardewvalley.net/press/) | Mahalle, ilişkiler ve ilk satışın bir hikâyesi var | Defter bir sonraki hedefi, ilerlemeyi ve ödülü öne çıkarıyor. Hikâyeler tek bölüm olarak okunuyor. Esnafın ikincil eylemleri katlanıyor |

Bu bir işlev ve arayüz karşılaştırması. Ticari oyunların kaynak koduna erişilmedi. İndirilen altı GitHub deposu aşağıda. Kodlar okunarak karşılaştırıldı. Dış projelerin kurulum betikleri çalıştırılmadı.

## Odalar ve satın alma

- **Kompost odası → Ekim için hazırla** ekilecek türe özel poşet üretir. Boş üretim poşeti, hazırlanmış poşet ve satış ambalajı ayrı stoklardır. Bir başkasının stoğu tüketilmez. Eski etiketsiz poşetler başlangıç türü Yaprak İstiridye'ye aktarılır.
- **Paketleme odası → Hasadı paketle** satış seti kullanır. Set bir ıslak mendil ve bir satış ambalajı içerir. Miktar eksi ve artıyla seçilir. Önce set alınır, ardından ürün paketlenir. En yakın tarihli parti önce işlenir. Ürün yaşı korunur, aynı ürünü tekrar paketleyerek süre eklenemez.
- **Raflar → Depo** doluluk yüzdesini, kullanılan kiloyu, kapasiteyi ve farklı partilerin kalan süresini gösterir. Kapasite aktif raf başına 12 kg, her yükseltme +50 kg. İlk artış 1.000 TL, sonraki her artış 1.000 TL daha pahalı. Eski kayıt yüklenirken fazla stok silinmez.
- **Atölye → Ekipman** makinenin simgesini, faydasını ve maliyetini gösterir. Doğrudan alıp yerleştirebilir veya Can, Doğa ya da Doğaç'ı gönderebilirsin. Ücret çıkışta bir kez alınır. Dönen ekipmanın depodan kurulması gerekir. Aynı ekipman ikinci kez satın alınamaz.
- Kompost ve paketleme için ayrı oda odağı, karakterler, istasyon ve yerleşim alanı kullanılır. Mevcut tesis çiziminin farklı odaları kullanıldı. Karakterler yerleştirilmiş makinelerin çevresinden yürür. Engel modeli zemin ve makine tabanlarını kapsar. Arka plana çizilmiş her dekor için ayrı çarpışma sınırı yoktur.

## Kompost tezgâhı ve araştırma

[Üniversitenin malzeme yönetimi özeti](https://extension.psu.edu/forage-and-food-crops/mushrooms/substrate-management) farklı kaynakların besin içeriğinin değiştiğini, [Cornell'in sektör incelemesi](https://smallfarms.cornell.edu/2020/04/the-three-sectors-of-the-specialty-mushroom/) farklı üretim sistemlerini, [Unicorn Bags ürün bilgileri](https://unicornbags.com/education/faqs/) filtreli ambalajlarda malzeme farklarını ele alıyor. Filtre ve ısı dayanımı farklı niteliklerdir. Gerçek ürünlerde ikisi aynı poşette bulunabilir.

| Önceki açık | Şimdi oyuncu ne görüyor? |
|---|---|
| Hayalî ürün adları ve ortak stok | Katalogdaki buğday samanı, pamuk kapçığı, meşe talaşı ve diğer malzeme seçenekleri. Tür ve tesis ilerlemesine göre seçenekler değişir |
| Aynı karışım her türe gidiyordu | On bir oyun çeşidi için ayrı poşet stokları. Beyaz Şapka, Kestane Mantarı'nın mevcut oyun modeli ve simgesini kullanan ayrı bir satış çeşidi |
| İşlem ekipmanının faydası belirsizdi | Malzeme kartı işlem yolunu ve gerekli üretim poşetini belirler. Pastörizasyon ve otoklav ekipmanları kendi yollarında kira ve kaliteyi etkiler |
| Poşetsiz hazırlık mümkündü | Üretim uygun boş poşet olmadan başlamaz. Yanlış poşet ve para tüketilmez. Görevler de aynı tezgâhı açar |
| Karışım yönetilemiyordu | Malzeme adına dokunarak değiştir. Üç satırda artı ve eksi payları 10 puan oynatır. Sıfır pay o malzemeyi dışarıda bırakır. Toplam her zaman %100 olur. Tür başına son taslak saklanır |

### İsteğe bağlı raporlar

[Missouri Üniversitesi laboratuvarı](https://extension.missouri.edu/programs/soil-and-plant-testing-laboratory/spl-compost-analysis) ve [Penn State örnek raporu](https://extapps.dec.ny.gov/fs/projects/SWMF/Annual%20Reports_Solid%20Waste%20Management%20Facility/Annual%20Reports_by%20Activity%20Type/Composting%20-%20Yard%20Trimmings/Composting%20-%20Yard%20Trimmings%20-%202019/R2/03Y03_Soundview%20Park_ywc_R2_2019.2020-07-15.AR.pdf#page=21) numune ile ölçüm sonuçlarını ayırıyor. Oyunda tür ve malzeme payları numuneyi tanımlar. Raporlar kurgusal tedarik puanına dayanır. Gerçek yetiştiricilik reçetesi veya kimyasal ölçüm sunulmaz.

- **Raisa Hoca’ya sun** 30 TL. İlk seviyede 25 puanlık aralık verir. **Analize gönder** 60 TL. İlk seviyede 10 puanlık aralık ve poşet başına maliyet verir. İkisinin de sonucu anında gelir. Analizi atlayarak üretime geçebilirsin.
- Bağ 20, 40, 60 ve 80 puanda yükselir. Her iki sonuç daha hassas hale gelir. En yüksek kademede tam puan görünür. Rapor satın almak kaliteyi değiştirmez. Son 40 farklı numunenin ödenmiş raporları kayıtta kalır. Aynı numuneye dönünce raporu tekrar satın alman gerekmez.
- Paylar maliyeti ve oyun puanını belirler. En büyük pay işlem kartını seçer. Eşitlikte katalog sırası geçerlidir. Kurulu işlem makinesi 5 puan kazandırır. 50 altı zayıf, 50’den itibaren normal, 75’ten itibaren iyi kalite çıkar. Başlangıç katsayıları sırasıyla 0,80 / 1,00 / 1,15. Her eksik ekipmanın manuel parti kirası 30 TL'dir.
- Geniş ekranda iki sütun, dar ekranda iki adım vardır. İkinci adımdan geri dönmek karışımı sıfırlamaz. Malzeme, stok veya masraf değiştiyse eski onayla üretim yapılmaz.

## İklim, ekip ve satış

- Kötü iklim büyümeyi yavaşlatabilir, kaliteyi düşürebilir ve krizleri sıklaştırabilir. İlk iki seviye ve Yaprak İstiridye daha toleranslıdır. İklim paneli olası sonucu söyler.
- Can'ın 1. seviyeden sonraki her eğitimi hızlı otomasyondaki hata veya kayıp etkisini başlangıca göre 15 puan daha azaltır. 5. seviyede toplam azalma %60. Doğaç'ın seviyeye ve odaya bağlı koruması kriz hızına ve hızlı ekimdeki küf olasılığına uygulanır. Üst sınır %80. Doğa büyümeyi ve kaliteyi, Sude satışı destekler.
- **Pazar araştırması** günde bir kez üç esnafı işaretler. Stok çıkmaz, teslimat veya ödeme yazılmaz. Günlük fiyat katsayısına 0,10 eklenir. **Satış turu** stoğu alır ve duraklarda ödeme getirir. Hızlı satış ayrı bir anlık işlemdir. Kontratların gösterdiği teklif brüttür, borç kesilirse kasaya giren tutar azalabilir.
- Yedi kısa efekt eklendi. Paketleme, parti, kurulum, anahtar, araştırma, ödül ve ekipman dönüşü. Araştırma sırasında para sesi çalmaz. Yeni seslendirme kaydı üretilmedi.

## Kod karşılaştırması

| İncelenen sürüm | Pinset için çıkarım |
|---|---|
| [godot-farming · hasat testi](https://github.com/dongyu-games/godot-farming/blob/3d4e81df40e7c21468b0b89f65d2f3964edf5384/tests/harvest_stage_test.gd) | Son görsel aşama ve gerçekten toplanabilir ürün ayrı sınanmalı. Depo dolunca ürünün rafta kaldığı kontrol edildi |
| [sunset-valley · kayıt yöneticisi](https://github.com/Daniel-Geo/sunset-valley/blob/718d6861a21781805bfbfc3dc629dabb611c8249/scripts/globals/save_game_manager.gd) | Diyalog ve ilerleme verisi sunumdan ayrılmalı. Pinset'te bölüm, stok ve ilişki durumu kayıtla korunuyor |
| [clicker-engine · zaman testi](https://github.com/blixxurd/clicker-engine/blob/feeafc157f04aab56b2bbab86390b02ae2e11863/tests/unit/offline.test.ts) | Çevrimdışı gelir eklenirse geçen süre, ücret, kapasite ve tekrar tahsilat durumları sabit zamanla sınanmalı |
| [cylinderclicker · denge botu](https://github.com/fruutek/cylinderclicker/blob/c36c21cda9f78d68daa005a8c9cf485c2e906a85/tests/balance_bot.gd) | Uzun kampanyaya ek olarak ilk otomasyona erişim süresini izlemek yararlı |
| [Firebase · anonim oturum](https://github.com/firebase/quickstart-js/blob/474e779bc3f0af1c620fb9dfa53e933e6aa3edd7/auth/anon.ts) | Misafir oturumunu ve hesap bağlamayı ayrı sınamak gerekiyor |
| [Firebase · kurallar](https://github.com/firebase/quickstart-testing/blob/cb6486e2c779e11539c6abd2e6abe4cc19a59948/unit-test-security-rules/test/firestore.spec.ts) | İzin verilen kullanıcının yanı sıra başka hesap ve oturumsuz erişim de sınanmalı |

## Sonraki öncelikler

| Öncelik | Oyuncu açısından neden önemli? | Kabul ölçütü |
|---|---|---|
| 1 · Kayıt çakışması | İki cihazda ilerleme kaybı | Yerel ve bulut sürümleri gün, para ve tarihle karşılaştırılıp oyuncu seçebilmeli |
| 2 · İlk kez oynayanlarla deneme | Otomasyonun gerçekten anlaşıldığını tıklama testleri göstermez | Yardımsız ilk hasat, ilk işe alım ve ilk parti süresi ölçülsün |
| 3 · Ekonomi dengesi | Anında alım ile ekip gönderme aynı fiyatlı. Personelin geri ödeme süresi belirsiz | Her rol için ücret, ürün kaybı ve nakit akışı ayrı ölçülsün |
| 4 · Görsel çeşitlilik ve ses | Beyaz Şapka ortak simge kullanıyor. Etki sesleri dinleyici onayı bekliyor | Düşük sesli telefon ve kulaklıkta ayrı deneme, bağımsız yeni tür resmi |
| 5 · Çevrimdışı üretim | Oyunu yeniden açınca geçen sürenin değeri görünmüyor | Çift kazanç, depoya sığmayan hasat, günlük gider ve cihaz saati testleri tamamlanmalı |

Test kapsamı ve yayın sınırları için [Firebase ve doğrulama raporuna](PINSET_FIREBASE_QA.md) bakın.
