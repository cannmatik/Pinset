# PİNSET geliştirici devri

19 Aralık 2026 · Godot 4.8 · v1.5.1 · Beşiktaş

[Oyun](https://pinset.netlify.app/) · [Proje ana sayfası](../README.md) · [Durum ve açık işler](DURUM.md)

## Belge dizini

| Okur | Belge | İçerik |
|---|---|---|
| Oyun tasarımı | [Atölye ve oyun karşılaştırması](PINSET_OYUN_INCELEMESI.md) | Özel karışım, ücretli analiz, otomasyon ve oynanış |
| Yönetim | [Firebase, kayıtlar ve yayın](PINSET_FIREBASE_QA.md) | Aktif oyuncular, kayıt kurtarma, testler ve canlı sürüm |
| Oyuncu ve destek | [Beşiktaş rehberi](PINSET_V1_5.md) | İlk oturum, ekranların açılması, stok, satış, atölye, kurtarma yolları |
| Tasarım ve geliştirme | [Hikâye ve ekonomi](HIKAYE.md) | **Sürpriz içerir.** Karakterler, 30 görev koşulu, kanıtlar, 35 esnaf ve bölge bağlantıları |
| Geliştirme | [Mimari ve tasarım](PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md) | Başlangıç, servisler, kayıt uyumu, tema, kontrol ve platformlar |
| Test ve yayın | [Doğrulama kılavuzu](TEST_VE_YAYIN.md) | PowerShell, test ortamı, paketleme, önizleme, dağıtım, geri alma |
| Sanat ve ses | [Medya üretimi](MEDYA.md) | Kaynaklar, ses eşlemesi, intro, Story, Reels ve yeniden üretim |
| Ürün ve kalite | [Sürüm defteri](DURUM.md) | Değişiklikler, kanıtlar, sınırlar, öncelikler, kabul ölçütleri |
| Sonraki oturum | [Açık etkileşim hataları](QA_DEVIR.md) | İlk raf, Raisa, ekran sınırları, kaydırma, kampanya ve uzun vadeli kayıt |
| Geçmiş araştırma | [İlk teknik notlar](ANTIGRAVITY_MANTAR_OYUNU_TEKNIK_REHBERI.md) | Tarihsel tasarım fikirleri. Güncel oyun davranışını kod ve testten doğrula. |

Oyuncuyla yalnızca oyuncu rehberini ve onaylı tanıtım sayfalarını paylaş. Hikâye belgesini ayırmak erişimi kısıtlamaz. Depoyu herkese açmadan önce bu belgeyi, görev verisini ve ses adlarını incele. Web dışa aktarımında `docs/*` hariç tutulur.

## İlk yarım saat

1. `git status --short`, `git log -1 --oneline` ve `git ls-files --others --exclude-standard` ile çalışma kopyasını belirle. Kullanıcı değişikliklerini koru. Yayının sürümünü yalnızca Git etiketinden çıkarma.
2. `project.godot` içinde sürümü, giriş sahnesini ve autoload sırasını oku. Godot 4.8 ile içe aktar. Yeni kayıtla denemeyi ayrı bir kullanıcı dizininde yap.
3. [Çekirdek ve arayüz testlerini](TEST_VE_YAYIN.md) çalıştır. Ekonomi veya özellik kilitlerinde değişiklik yaptıysan temiz kampanyayı da çalıştır.
4. [Açık işleri](DURUM.md) sırayla incele. Özellikle fiziksel telefon sesi, görsel taşma ve yerel medya kaynaklarını kontrol et.
5. Üretim değişikliği planlanıyorsa doğru paketi ve son başarılı Netlify dağıtımını eşleştir. Oyun, açılış sayfası ve Reels ayrı çıktılardır.

## Bir değişikliği nereden izlemeli?

| Soru | İlk bakılacak yer | Çapraz kontrol |
|---|---|---|
| Bir özellik neden görünmüyor? | `ProgressionService.allows` | `GameState` kazanımları, `MainHUD` ve çekmece görünürlüğü |
| Hedef neden tamamlanmadı? | `BesiktasStory.value` ve `claim` | Bölge kilidi, görev satırı, kayıtlı ziyaretler |
| Rehber neden durdu? | `TutorialDirector` ve `OnboardingGuide` | Aktif pencere, `lesson_paused`, eylem sinyali |
| Sude nerede? | `GameState` ve `BesiktasMapLayer` | Tur yükü, rota, kamera, `partner_is_inside` |
| Satılan kilonun parası neden farklı? | `Storehouse.take` ve `WorkshopLedger.settle` | Brüt tutar, tur ödemesi, borç payı ve gider |
| Makine neden etkisiz? | `is_equipment_active` | Sahiplik, oda, `machine_placements` ve pasif istisnalar |
| İlk replik neden duyulmadı? | `pinset_shell.html` ve `AudioManager` | Tarayıcı ses durumu, odak, efekt seviyesi, sahne geçişi |

## Belge bakımı

Fiyat ve koşullarda kaynak veri dosyalarıyla davranışı uygulayan GDScript birlikte esas alınır. Yeni görevle birlikte veri, kayıt uyumu, rehber tetikleyicisi, test ve oyuncu metnini aynı değişiklikte değerlendir. Yayından sonra doğrulama tarihini ve kullanılan paket kimliğini güncelle. Kişisel adresleri, erişim anahtarlarını, gerçek kayıtları ve oturum bilgilerini belgelere koyma.
