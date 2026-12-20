# PİNSET v1.5.0 • Etkileşim ve dayanıklılık devri

> Bu belge 1.5.0 denetiminin arşividir. Güncel sonuçlar [1.5.1 test raporunda](PINSET_FIREBASE_QA.md).

18 Aralık 2026 • [Test komutları](TEST_VE_YAYIN.md) · [Sürüm defteri](DURUM.md) · [Belge dizini](README.md)

**Sonraki oturum için karar** — Kullanıcı bulguların önce devredilmesini istedi. Oyun, görseller, ekonomi ve dağıtım bu incelemede değiştirilmedi. Aşağıdaki hatalar açık. Yeni düzeltme talebi gelince önce aynı testte hatayı göster, ardından aynı testi tekrarla. Testin hedefini oynatarak hatayı gizleme.

## Önce bunlara bak

### P1 · QA-01 · İlk rafı yeniden açınca hedef yer değiştiriyor

1. Yeni misafir kaydında balkonda **Raflar**’a dokun. %55’teki hazır poşet ilk raftadır. İlk pencerede ders zamanı durdurur.
2. 390×844 Chrome dokunma emülasyonunda düğmenin alt kısmına, CSS (322, 444) noktasına dokun. İlk açılışta tek dokunuşla büyümeye geçer. Bu kontrolü ayrı, temiz oturumda yap.
3. İkinci temiz oturumda **Raflar → X → Raflar** yap. Önce (322, 444), ardından (322, 419) noktasına dokun. İlk dokunuş boşa gider. İkincisinden sonra raf büyür ve İklim görünür. Yenile, **Atölyeye Devam Et → Raflar** ile geri dön. Büyüme devam eder.
4. Godot ölçümünde 390×844 için mantıksal alan 540×1168. Düğme 104×48, başlangıç y=573, dönüş y=554. 360×740 için y=544 → 525. Her iki telefonda 19 mantıksal piksel yukarı kayma var. Tablet ve üç yatay senaryoda bu konum testi geçti.

**Gözlem** — Kapanıştan sonra ilk ders görülmüş sayılıyor. “Duraklatıldı” metni düşüyor, dar ekranda başlık iki satırdan bire iniyor. Hedefin eski alt kısmı artık düğmenin dışında kalıyor. `scripts/ui/TutorialDirector.gd` içinde `start` ve `stop`, `scripts/ui/RacksManagerModal.gd` içinde `refresh` ve `_build_rack_card`, `scripts/ui/MainHUD.gd` içinde `_layout_modals` ilk inceleme noktaları. Bu, bildirilen hissin tekrarlanabilen bir yolu. Kullanıcının her seferinde aynı sebeple karşılaştığı kesinleşmedi.

**Durum doğrulaması** — Başarılı tek girişte ilk rafın `fruiting_opened` değeri bellekte ve diskte doğru, rehber 1’den 2’ye geçiyor. Merkezden doğrudan basış, kapatıp merkezden basış, aynı koordinata üç kare arayla iki basış, 90 kare basılı tutma ve yeni Godot sürecinde başlıktan devam ayrı ayrı geçti. İlk **oyuncu ekimi** 2. raftır. Aşıla, tür seç, iklim, ilk rafı hasat et, ikinci raf %55 olunca kapat ve aç, tek şokla ve yeniden aç dizisi de geçti. Altı boyutta bu altı varyant için 36 başarılı koşu var. `rack_conditioned` ekimde de yayıldığından yalnız açılmış poşet sinyallerini say. İki raf için sıra `[1,2]`. Çifte ödeme, iki başarılı şok veya kayıtta geriye dönüş gözlenmedi.

**Kabul** — Her iki dar boyutta ilk ve sonraki açılışta dokunma hedefi sabit kalsın. Gövde metni değişebilir. `anchor` eski konuma tek dokunuşla geçmeli. `double` iki işlem uygulamamalı. Hedef dışındaki rastgele dokunuşlar şoklama yapmamalı.

### P1 · QA-02 · Raisa’nın ardışık görevlerinde teslim erişimi kayboluyor

Temiz kampanya, 1. gün, tesis 2, Ihlamurdere 3/5. Defter → Hikâyeyi ilerlet → Raisa’nın Panosu → Anladım. Uygun görevleri **pencereyi kapatmadan** sırayla teslim et. 390×844 ve 360×740 koşularında 71 başarılı tıklamadan sonra sıradaki düğme y=1144–1192 aralığında kalıyor. Merkez y=1168. 768×1024 tablette 70 tıklamadan sonra merkez y=908 ve girdi alttaki HBox’a gidiyor. 90 kare bekletip tekrar kaydırmak sonucu değiştirmedi.

Dikey telefonda kaydırma alanı kendisini 1965 birim yüksekliğinde ölçüyor, içerik yüksekliği 1064, kayma 0. Görünen yüzey çok daha kısa. Otomatik `ensure_control_visible` da hedefe ulaşamıyor. Ekran görüntüsü son kartın alt menüde kesildiğini doğruluyor. Hazır ileri durumla paneli **bir kez açmak** bu kusuru göstermedi. Görev teslimi sonrası yenilemeyi sınamak gerekli. `CodexDrawer._build_raisa_board`, `refresh` ve `MainHUD._layout_modals` birlikte incelenmeli.

**Geçici yol** — Her görevden sonra X → Defter → Dostlar ve esnaf → Raisa’nın panosu. 390×844’te bu ayrı rota kampanyayı %100’e götürdü. `-ReopenBoard` yalnız bu rotayı ölçer. Olağan kampanyanın başarısızlığını kapatmaz.

**Kabul** — Üç dikey boyutta açık panodan sırayla teslim, gerçek sürükleme, fare tekeri ve oyun kumandası odağıyla son kart görünür kalmalı. Aynı görev iki kez ödül vermemeli. Varsayılan kampanya `-ReopenBoard` olmadan bitmeli.

### P2 · QA-03 · Çalışma Alanları içeriği bittikten sonra panel uzuyor

Altı boyutta `rooms` paneli 1127 mantıksal birim yükseklik bildirdi. 1280×720’de y=110, 390×844’te y=293. Görüntüde ahşap arka plan kesiliyor ve fazladan boşluk var. Denenen aktif düğmelerin merkezleri erişilebilir. Bu bulgu tek başına oda seçiminin engellendiği anlamına gelmiyor. `MainHUD.open_rooms_modal` ile `_layout_modals` içindeki boy ve asgari içerik hesabını karşılaştır. Kabul için panel güvenli alana sığmalı, oda sayısı değiştiğinde alt menüye taşmamalı.

### P2 · QA-04 · Geniş ekranda kaydırma ve küçük dokunma alanları

1280×720 ileri tesis örneği. “Sayfa” en uzun kaydırma alanının toplam yüksekliğinin görünen yüksekliğine oranıdır. İlk görünümde merkezleri görünmeyen etkin kontroller sayıldı. Kapat ve sekmeler de paydaya dahildir.

| Ekran | Sayfa | Başta görünmeyen | En geniş etkin düğme |
|---|---:|---:|---:|
| Raflar, 40 yuva görünümü | 4,70 | 32/50 | 296 |
| Defter, esnaf | 4,63 | 29/37 | 1126 |
| Pazar, satış | 3,81 | 9/16 | 1126 |
| Atölye, mantarlar | 2,88 | 8/15 | 286 |
| Pazar, kontratlar | 1,92 | 7/16 | 548 |
| Pazar, siparişler | 1,00 | 0/7 | 1160 |

Siparişlerde geniş düğme var, bu örnekte kaydırma yok. Satış ve esnafta tek sütun ile sınırlı panel boyu birlikte değerlendirilmeli. 1920×1080’de de çekmece üst sınırı 1180×560. `WorkshopDrawer.apply_responsive` ve `_rebuild_equipment_grid` sütun seçimlerini, `MarketDrawer` kasa düzenini, `StoryBook` esnaf satırlarını karşılaştır. Sonraki tasarım denemesinde çok sütun, gruplama ve ilk eylemin kaydırmadan görünmesini karşılaştır. Bir metni kısaltarak veya dokunma alanını küçülterek sayfa sayısını düşürme.

| Pencere | Panel durumu | Etkin hedef | İlk bakışta dışarıda | En az bir kenar 48 birimden küçük | Ölçeğe göre tahmini 48 ekran pikselinden küçük |
|---|---:|---:|---:|---:|---:|
| 360×740 | 24 | 257 | 76 | 7 | 256 |
| 390×844 | 24 | 257 | 73 | 7 | 256 |
| 768×1024 | 24 | 257 | 85 | 7 | 7 |
| 844×390 | 24 | 257 | 87 | 61 | 257 |
| 1280×720 | 24 | 257 | 87 | 61 | 61 |
| 1920×1080 | 24 | 257 | 87 | 61 | 46 |

Bu sayılar aynı bileşenin farklı ekranlarda tekrarını içerir. Yaklaşık ekran ölçüsü mantıksal boyutun pencere oranıyla çarpımıdır. Fiziksel milimetre veya doğrudan hata sayısı değildir. 390×844’te üç toplu eylem, ozon, gece tarifesi, tadım ve Google girişi 44 birim yüksek, yaklaşık 32 ekran pikseli. Yatay telefon özellikle incelenmeli. 144 panel örneğindeki 1542 etkin hedefin merkezine programlı kaydırmayla ulaşıldı. Bu test hedefe fare taşır, satın almaz, tümünü çalıştırmaz. `TapArea`, harita, sürgüler, kapalı seçenekler ve her olası içerik durumu bu sayıya dahil değildir.

## Kampanya ve süre kanıtları

| Yol | Başarılı tıklama | Sonuç |
|---|---:|---|
| 1280×720 standart | 1368 | 28. gün, altı bölge 5/5 |
| 1920×1080 standart | 1376 | 29. gün, altı bölge 5/5 |
| 844×390 standart | 1363 | 28. gün, altı bölge 5/5 |
| 390×844 standart | 71 | QA-02 yüzünden durdu |
| 360×740 standart | 71 | QA-02 yüzünden durdu |
| 768×1024 standart | 70 | QA-02 yüzünden durdu |
| 390×844 her görevden sonra panoya geri dön | 1379 | 28. gün, altı bölge 5/5 |

Temiz Godot kampanyasında para, stok veya ilerleme eklenmedi. Düğme merkezi ve üstteki gerçek kontrol doğrulanıp basma / bırakma uygulandı. Kaydırma programlı, beklemeler hızlandırıldı. Olaylar ve sonuçlar değişebilir. Tam koşular **Godot pencere simülasyonu**. Chrome paketi için ayrı çalışan rota giriş, raf, kapat/aç, şok ve sayfa yenilemeyle sınırlıdır. Kaynak taramasında `scripts` ve `autoload` altında 149 adet `.pressed.connect(` satırı bulundu. Bir satır birçok düğme yaratabilir. Tam tıklama kapsamı yüzdesi çıkarılamaz.

- `soak` modeli 730 gün sınırını doğrudan çağırdı. İlk kapanış 163. gün. Normal zaman bu durumda durur. Devamı kayıt ve takvim dayanıklılık testi. 49 disk dönüşünde mevsim, para, stok, borç, sipariş kimliği ve açık dükkân koşulları korundu. Örnek kayıt boyları 8845–8959 bayt.
- `cycles` ayrı modelde 365 gün, 365 kayıt yükleme, 42 kapanış, bir kredi ve 122 örnek tahsilat içeriyor. Her gün parti ekleme, fazla satış reddi, borç kesintisi, kapalıyken saat durması, yinelenen kurtarma işlemi ve parti toplamı kontrol edildi. En fazla 10 parti, sıfır doğrulama hatası. Bu koşu yapay işlem kullanır. Gelir dengesi ve gerçek 6–10 saatlik oynanış kanıtı sayılmaz.

## Sonraki oturum

1. [Komutlarla](TEST_VE_YAYIN.md) `anchor` ve dikey `campaign` kırmızı sonuçlarını doğrula. Özel kanıt arşivinde `edge`, `control`, `campaign-miss` ve `layout-images` klasörlerini karşılaştır.
2. Önce işlemi engelleyen iki akışı ele al. Düzeltme talebi geldiğinde testin eski koordinat ve kapatmama koşullarını koru. Tek başına alternatif yolun geçmesi yeterli değil.
3. Tarayıcıda gerçek sürükleme, kaydırırken bırakma, açılış sırasında yön değiştirme, arka plana düşme ve hızlı geri dönüş ekle. Gerçek iOS Safari ve Android Chrome’da çentik, ses, yakınlaştırma ve parmak hedeflerini sına.
4. Yeni turda bulut çakışması, silinmiş çevrimdışı kayıt, tam depoda bozulma, tur ortasında kayıt yenileme, ağ kesilmesi, art arda kriz, kumanda odağı, giriş ve ödeme gerektiren işlemler ayrı kapsama alınmalı. Gerçek hesapları ve kayıtları kullanma.
