# PİNSET 1.5.1 · Kayıt ve yönetim raporu

19 Aralık 2026 · [Oyun](https://pinset.netlify.app/) · [Oyuncu panosu](https://pinset.netlify.app/admin/) · [Oyun ve otomasyon](PINSET_OYUN_INCELEMESI.md)

## Oyuncu neden görünmüyordu?

Masaüstü önceki bildirim kodunun dışında kalıyordu. Canlı projede anonim giriş kapalıydı. Misafir isteği ADMIN_ONLY_OPERATION ile reddedildi. Yönetici ekranını açmak oyun oturumu başlatmaz. Takip edilen zaman diliminde yönetici uç noktasına istek geldiği halde oyuncu bildirimi görülmemişti. Ekran görüntüsündeki belirli oturumun kimliği bilinmiyor.

[Firebase anonim girişi](https://firebase.google.com/docs/auth/web/anonymous-auth) yalnız [ilgili yapılandırma alanı](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v2/projects/updateConfig) değiştirilerek açıldı. Google girişi ve canlı alan adı zaten tanımlıydı. Firestore kuralları depodaki sürümle eşleşti. Yöneticiye başka oyuncuların kayıtlarını okuma hakkı verilmedi.

## Panel neyi sayıyor?

- **Canlı** son 120 saniyede atölyeden ön planda bildirim gönderen farklı Firebase kimliklerini gösterir. Bildirim yaklaşık dakikada bir yenilenir. Yeniden bağlanınca ve sekmeye dönünce tekrar denenir. İki farklı misafir profili iki hesap sayılabilir. [Firestore çevrimiçi durum yaklaşımı](https://firebase.google.com/docs/firestore/solutions/presence) ve mevcut altyapı göz önüne alınarak süreli bildirimler Netlify DB'de tutuldu.
- **Genel** İstanbul gününe göre günlük ve son yedi günlük tekil hesapları, geri dönenleri ve kaynak bazında site açılışlarını gösterir. Açılışlar tekrarlanabilir. Önceki altı günde görülen bugünkü hesaplar geri dönenlerdir. Dün ile bugünün kesişimi ayrıca gösterilir. Geçmiş günlerin kullanıcı verileri geriye dönük üretilmedi. İlk hafta eksik günlerin sıfır görünmesi beklenir. Grafik CSV olarak indirilebilir.
- **İlerleme** ilk hasat, esnaf satışı, ikinci tesis ve aktif işçi göstergelerini son bildirime göre özetler. Aşamalar bağımsızdır. Yüzdelerin paydası ilerleme bilgisi gönderen hesaplardır. Bir aşamanın düşük oranı tek başına bırakma nedenini kanıtlamaz. [Unity Analytics](https://docs.unity.com/en-us/analytics/dashboards/dashboards) ve [GameAnalytics](https://docs.gameanalytics.com/products-and-features/analytics-iq/funnels/) tasarım örneği olarak incelendi.
- **Firebase** Google ve misafir sayılarını, eşitleme bildirimini ve Firestore kayıt varlığını gösterir. İşlev, oyuncunun kendi erişim yetkisiyle [alan maskesi](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents/get) kullanarak yalnız updated_at ister. İlk kontrolden sonra kayıt bulunduysa en erken 15 dakika sonra, eksikse sonraki uygun bildirimde tekrar bakılır. Birinci bildirim bulut yazımından önce gelebilir. Kayıt bulunması güncel ilerlemenin yüklendiğini kanıtlamaz.
- **Yetkiler** doğrulanmış Google hesabına bağlıdır. Sahip erişimi düzenler. Ek yöneticiler yalnız toplu ölçümleri görür. Yönetim oturumu sayfa kapandığında sona erer. İstatistik tabloları oyuncu e-postası, erişim anahtarı ve oyun içeriği tutmaz. Sunucu oyuncu kimliğinin özetini kullanır. Canlı durum kayıtları 24 saatten, günlük satırlar yedi takvim gününden sonra yeni bildirimlerle temizlenir. Yönetici e-postaları ayrı izin tablosundadır.

## Kayıt ve geri dönüş

Atölyede 30 saniyelik yerel kayıt sayacı duraklatma ve ders sırasında da işler. Önce geçici dosyaya yazılır. Başarılı yazım sonrası asıl kayıt değiştirilir. Pencere odağı kaybolduğunda, kapanışta veya web sekmesi gizlendiğinde de kayıt denenir. Ayarlar yalnız başarı durumunda cihazda kayıt mesajı gösterir.

Web sürümünde IndexedDB yanında tek bir yerel kopya saklanır. Açılışta daha yeni kopya seçilir. Tarayıcı verilerini silmek iki kopyayı da kaldırabilir. Aynı alan adı ve tarayıcı profili gerekir. Yerel kayıt cihazda ortaktır. Paylaşılan cihazlarda hesap başına ayrı yerel profil yoktur.

Bulut ilk yazmadan önce okunur. İstemci [Firestore yazma önkoşulu](https://firebase.google.com/docs/firestore/reference/rest/v1/Precondition) kullanır. Daha yeni bulut sürümüyle çakışmada o oturumun yüklemeleri durur. Otomatik birleştirme yoktur. Bulutu elle yüklemek yerel ilerlemeyi değiştirebilir. Eski istemcilerin koşulsuz yazmaları ve kayıt metninin içeriği kural düzeyinde hâlâ ayrı risklerdir. Firebase bağlantısı, güncel kayıt güvencesi olarak yorumlanmamalıdır.

## Yayın kanıtı

- Son önizleme 6b25c377851cde10a0247a90, [canlı dağıtım](https://app.netlify.com/projects/pinset/deploys/6b25c3e8a0af3c9c800d0b67) 6b25c3e8a0af3c9c800d0b67. Önceki tam oyun dağıtımı 6b25c0a181697397cb0d0e7a. Yeni günlük tablo geçişi 202612190003 önce kuru çalıştırmada, ardından uygulanmış geçişler listesinde doğrulandı.
- Önizleme ve canlıda giriş sayfası, panel, motor ve 26 oyun parçasının içerikleri yerel adayla eşleşti. Birleştirilmiş 46.975.540 baytlık paketin SHA-256 özeti `44e179ea1340b5a763d22737654b0c1b875d803e7f60cacbac6c3029f21e2960`.
- Temiz Chrome profilinde gerçek misafir oturumu açıldı. Yeni Firestore kaydı ilk okumada 404, yazmada 200 ve ikinci okumada 200 döndürdü. Aktif oyuncu isteği 204 verdi. Oturumsuz yönetim 401, misafir erişimi 403 oldu. Bu kontrol geçici bir hesap olarak günlük istatistiğe yansıyabilir.
- İzole Godot testlerinde 298 kontrol geçti. İki işlemle duraklatılmış kayıt ve yeniden açılışta para, stok ve raf ilerlemesi korundu. Tarayıcıda yeni sekme, eski IndexedDB kaydından daha yeni yerel kopyayı kullandı.
- İstasyonlar 360×740, 390×844, 768×1024, 844×390 ve 1280×720 boyutlarında sınandı. İlk üçünde 506, diğerlerinde 550 kontrol geçti. 390×844 ve 1280×720 kampanyaları sırasıyla 1.387 ve 1.376 tıklamayla 25. günde tamamlandı. 730 günlük sentetik dayanıklılık koşusunda 49 yeniden yükleme yapıldı. Bu, oyunda gelir olmadan 730 gün ayakta kalınacağını göstermez.
- İndirme kesintisi, önbellek, çevrimdışı açılış, ses odağı ve yedi tarayıcı taklidi kontrol edildi. Firebase Auth ve Firestore emülatörlerinde sahiplik, anonim hesap bağlama ve eski sürüm çakışması sınandı. Test imzaları ve geçici PostgreSQL ile yönetici rolleri, 120 saniye sınırı, tekilleştirme, geri dönüş, grafikler ve kayıt kontrolü denendi. Yönetim ekranları 360 ve 1280 pikselde temsili verilerle kontrol edildi. Canlı sahibin Google oturumu ve fiziksel telefonlar denenmedi.

## Yeniden çalıştırma

```powershell
npm.cmd ci
npm.cmd --prefix tests/cloud ci
node tests/panel.mjs
npm.cmd --prefix tests/cloud test
./tests/Run-LocalSave.ps1
./tests/Run-Stations.ps1
./tests/Run-UXAudit.ps1 -Sizes 390x844,1280x720 -Phases first,reload,anchor,cycles,soak,campaign
node tests/cloud/presence.mjs --native --web "$out/publish" --minute
```

Web paketi ve izole test profili kurulumu için [test ve yayın kılavuzuna](TEST_VE_YAYIN.md) bakın.
