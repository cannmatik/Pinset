# PİNSET 1.5.3 · Mobil ve masaüstü kontrolü

19 Aralık 2026 · [Canlı oyun](https://pinset.netlify.app/) · [Netlify yayını](https://app.netlify.com/projects/pinset/deploys/6b265fd9b726f7406ebc769e)

## Ölçüm

Godot 4.8 üzerinde ayrı profillerle her boyutta 26 ileri oyun ve 8 başlangıç veya ara durum tarandı. Masaüstünde çubuk ve tuşlar, dokunmatik düzende gizli çubuk ve ilk kaydırmada sönen ok denetlendi. Etkin düğmelerin boyutu, görünür alana taşınması ve merkezindeki girdi hedefi ölçüldü. Aynı düğme birden çok durumda sayılabilir. Tüm kontroller aynı geliştirme sürecinde birkaç ayrı derlemede yapıldı.

| Ekran | Düzen | Etkin düğme kontrolü | Merkezine erişilemeyen | Sona ve başa kaydırılan liste |
|---|---|---:|---:|---:|
| 320×568 | Dokunmatik | 329 | 0 | 16 |
| 360×740 | Dokunmatik | 329 | 0 | 10 |
| 390×844 | Dokunmatik | 329 | 0 | 8 |
| 430×932 | Dokunmatik | 329 | 0 | 6 |
| 844×390 | Dokunmatik | 333 | 0 | 22 |
| 768×1024 | Dokunmatik | 329 | 0 | 7 |
| 1024×768 | Dokunmatik | 333 | 0 | 4 |
| 1280×720 | Masaüstü | 333 | 0 | 7 |
| 1920×1080 | Masaüstü | 333 | 0 | 7 |
| 1280×800 | Masaüstü | 333 | 0 | 7 |

- 390×844’te son tesis sekmesinin yüksekliği 970’ten 311’e, Siparişler 970’ten 448’e düştü. Bunlar Godot yerleşim birimi. 320×568’de üst şeridin sahneyi genişletmesi giderildi. 1024×768’de mahallenin son dükkânı da erişilebilir.
- Mantar, kompost ve kriz testleri keşfedilmiş bir kaydı Arşiv’den açıp geri döner. Eski testin doğrudan boş ayrıntı açtığı kareler oyuncu hatası kanıtı sayılmadı.
- Ekipman listesindeki düğme üzerinde basıp sürükledikten sonra aynı noktada bırakma satın alma tetiklemedi. Yön değişiminde sekme ve liste konumu, tablette ara yönde tüm listenin sığması dahil kontrol edildi.
- Temiz kampanyalar on boyutta altı tesis ve 30 hikâye görevini bitirdi. Önceki tablet kapanması tekrar koşularında oluşmadı. Bu gözlem motor düzeyinde kesin neden saptandığı anlamına gelmez.
- İlk poşet, kapatıp açma, çift dokunma, basılı tutma, ikinci raf, hızlı hasat ve yarıda kalmış ders denendi. Arka planda kesilen ses, sessiz onay, açıkça geçme, depo, satış ve tek ödül kontrol edildi. Otomasyonu kurma ve ilk otomatik hasadı depoya alma sınandı.
- Modelde 730 gün ile 49 kayıt geri okuması, ayrı bir 365 günlük üretim denemesi ve 303 temel kontrol çalıştı. Hızlandırılmış kampanyalar gerçek zamanlı oyuncu davranışı ölçmez.

## Yeni oyun ve bulut

Yeni Oyun onayı, Vazgeç, çift dokunma, 134. günden ilk güne geçiş, yerel dosyayı yeniden okuma, geç gelen bulut verisi, farklı hesap ve açıkça istenen geri yükleme ayrı sınandı. Yeni oyunun başlangıç zamanı kayda girer. Hesap eşleştirmesi yerelde kalır. Kurucu desteği bilinçli olarak baştan başlanan oyunu yeniden son tesise çıkarmaz. Çevrimdışı sıfırlamada hesap belirlenemiyorsa eski bulut kaydının üstüne otomatik yazılmaz.

Chrome’un 390×844 dokunmatik görünümünde yalıtılmış bir deneme kaydıyla canlı adreste sıfırlama ve yenileme doğrulandı. Oyun dışındaki istekler engellendi. Gerçek Google hesabı veya oyuncu kaydı kullanılmadı. Bulut yanıt sıralaması sentetik yanıtlarla, Firestore ve oturum kuralları yerel emülatörle denendi. Eski istemciler sürüm önkoşulu olmadan yazabilir, kurallar kayıt içeriğinin tamamını doğrulamıyor. Bu iki önceki sınırlama sürüyor. Gerçek cihaz, çentik, fiziksel kumanda ve iki fiziksel cihaz arasında eşzamanlı kayıt manuel test gerektiriyor.

## Tekrar çalıştırma

[Temel komutlar ve dışa aktarma](TEST_VE_YAYIN.md) ile aynı yalıtılmış profil yöntemini kullan. Her koşu için farklı profil aç. Sadece ilk giriş ve geri yükleme çifti aynı profili paylaşır.

```powershell
$sizes = '320x568','360x740','390x844','430x932','844x390','768x1024','1024x768','1280x720','1920x1080','1280x800'
./tests/Run-UXAudit.ps1 -Sizes $sizes -Phases layout,starter,swipe,lesson,campaign
./tests/Run-UXAudit.ps1 -Sizes 390x844,844x390,320x568,1280x720 -Phases first,reload,direct,double,hold,seed,anchor,soak,cycles
./tests/Run-UXAudit.ps1 -Sizes 390x844,844x390,320x568,1280x720 -Phases layout,starter,lesson -Screenshots
node tests/web_ux.cjs "$out/publish" --restart
node tests/web_ux.cjs "$out/publish" --swipe
```

Kayıt sıralaması testi [restart_paths.gd](../tests/restart_paths.gd), taşınma ve Adeks testi [expansion_paths.gd](../tests/expansion_paths.gd). Betiklere ayrı APPDATA ve aynı klasörü gösteren PINSET_QA_PROFILE ile --isolated-test verilir. Web testleri için playwright-core ve Chrome gerekir.

## Adeks görsel kaynakları

[Adeks konumu ve mekân bilgisi](https://www.adeks.net/hakkimizda/), [işletme logosu](https://www.adeks.net/wp-content/uploads/2023/11/adeksfooter1.png), [salon fotoğrafı](https://www.adeks.net/wp-content/uploads/2023/12/adeks-anasayfa-galeri-03.jpg) ve [iç mekân referansı](https://linerender.com/portfolio/adeks-cafe/) temel alındı. Oyundaki iki kat, karakterler ve fikir masası PİNSET için yorumlandı.
