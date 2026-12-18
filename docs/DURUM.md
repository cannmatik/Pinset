# Sürüm durumu ve sonraki işler

## 19 Aralık 2026 · v1.5.1

[Canlı oyun ve yönetim kontrolü](PINSET_FIREBASE_QA.md) ile [üretim döngüsü ve karşılaştırma](PINSET_OYUN_INCELEMESI.md) güncel sonuçları içerir. Aşağıdaki kayıtlar 1.5.0 arşividir.

18 Aralık 2026 • [Devir dizini](README.md) · [Açık hataları tekrar et](QA_DEVIR.md) · [Test ve yayın](TEST_VE_YAYIN.md)

**v1.5.0 web paketi yayında.** Bu denetimde oyun değiştirilmedi ve yeni paket yayımlanmadı. Dikey oyunda üç boyutta görev teslimi engeli, iki boyutta ilk rafın değişen dokunma hedefi var. [Kanıt, geçici yol ve kabul ölçütleri](QA_DEVIR.md) sonraki çalışma için başlangıç noktasıdır.

## Hangi sürüme bakıyoruz?

| Dönüm noktası | Kanıt ve sınır |
|---|---|
| v1.2.0 | Yerel Git HEAD `8d393ea`. 2K harita, vapur, Sude’nin turu, sekiz adım, tesis önizlemesi ve efektler mesajda kayıtlı. |
| v1.3 dönemi | Önceki tasarım notlarında tesis yerleşimi, harita ve ev konumlarına ilişkin denemeler var. Ayrı sürüm etiketiyle doğrulanamadı. |
| v1.4 dönemi | Eski marka ve arayüz belgelerinde geçen referans. Tek başına dağıtım kaydı sayılmamalı. |
| v1.5.0 | Godot 4.8 çalışma kopyası, veri dosyaları, testler ve doğrulanan web paketi. HEAD ile arada izlenmeyen dosyalar dahil yerel değişiklikler var. Yalnız Git geçmişinden aynı paketin oluşturulacağı varsayılmamalı. |

## Mevcut içerik

- Beşiktaş’ta altı bölge, 30 ana adım, 35 esnaf, güven ve dönüşümlü siparişler. Her bölge 5/5 olduğunda %100. Rıfkı’nın pazar payı ayrı rekabet hedefi. Oyun sona ermez.
- Üretim, hasat, parti bazlı depo, satış turu, giderler, veresiye, yeniden açma ve tesis gelişimi. Makine satın alma, yerleştirme, taşıma ve depolama ayrı işlemler. [Oyuncu akışı](PINSET_V1_5.md) ve [geliştirici koşulları](HIKAYE.md) ayrı tutuldu.
- Pencerelerde tek hedefle başlayan rehber, sekiz ana adım ve 34 bağlamsal konu. Karakterler içinde Raisa Hoca’nın portreleri, görevleri ve sesleri. Bölge, ilişki, kriz ve tedarik ilerlemesi kayıtlı.
- Anlatıcılı açılış, telefon ses başlatma ekranı, Rıfkı’nın ayrı tonu, oyun içi replik güncellemeleri ve bağımsız tanıtım filmleri. [Medya devir dosyası](MEDYA.md) çekimleri, karıştırma ve kurgu adımlarını içerir.

## Dağıtım ve dosya kimlikleri

| Çıktı | 18 Aralık kontrol kaydı |
|---|---|
| [Web oyunu](https://pinset.netlify.app/) | Netlify `6b258f63fd6a4658d073f39b`, son Rıfkı repliği. `index.pck` 137.428.916 bayt. SHA-256 `519303834C6C4AFC5A333CB56DEE28B2A758EA570A0C9FF922B33A149EE1B8EA`. |
| Önceki oyun dağıtımları | `6b258e48ea3d15d2243af6e6` mentor ve replik güncellemesi, `6b258b12fc05c0ce10f88d01` mobil ses girişi. Geri almadan önce dosya bütünlüğünü kontrol et. |
| [İntro ve Story](https://pinset.netlify.app/intro/) | Yatay tam HD ve dikey telefon sürümü. |
| [Beşiktaş Reels](https://6b258f5bc9e030a8b9277549--pinset.netlify.app/) | Bağımsız önizleme `6b258f5bc9e030a8b9277549`. Tam oyunun dağıtım kökü olarak kullanılmaz. |

Chrome testi `Downloads/Pinset-v1.5.0-Ses2` kopyası üzerinde çalıştı. PCK özeti doğrulanan üretim dosyasıyla aynı. `builds/web` altında önceki incelemede 70.202.984 baytlık eski bir PCK vardı. Dosya özeti, HTML ve ses girişi denetlenmeden bu klasörden yayın yapma. PCK eşleşmesi tek başına HTML, sunucu başlıkları, ağ ve önbellek davranışının eşleştiğini kanıtlamaz.

## Doğrulama kaydı

| Denetim | Sonuç ve sınır |
|---|---|
| Çekirdek | 295 geçti, 0 hata. |
| Açılış ve rehber | 22 açılış kontrolü, 128 rehber kontrolü, sıfır senaryo hatası. |
| Akış ve mentor | `flow` bitiş kodu 0. Geniş ve telefon mentor kontrolleri geçti. Beş portre ve üç ses kontrolü dahil. |
| Temiz kampanya | İlk belgelenen koşu 1365 tıklama, 28. gün %100. Boyutlar ve sonraki tekrarlar [QA raporunda](QA_DEVIR.md). Şansa bağlı olaylar tıklama sayısını etkiliyor. |
| Ders kapsamı | %100 koşuda 31/34 başlık görüldü. Karantina, gecikmiş gider ve kapanış ayrı koşullarda incelendi. Bunların üçü de her temiz kampanyada otomatik gösterilmiş sayılmamalı. |
| Ses ve medya | `node tools/narrate_intro.mjs --check` alternatiflerle 33 metin eşleşmesi. Bu ölçüm ses kalitesine veya telaffuza puan vermez. |
| Arayüz ve uzun oyun | Altı boyutta 144 panel örneği, eski dokunma noktası kontrolü, tarayıcı ekranları, 730 gün sınırı ve 365 günlük işlem modeli. Açık hatalar nedeniyle genel kabul tamamlanmadı. |

Özel arşivler `Downloads/Pinset-QA-Devir-2026-12-18.zip` ve `Downloads/Pinset-Devir-Medya-2026-12-18.zip`. İlki ölçüm logları, seçili ekranlar, testler ve belgeler içindir. İkincisi film kaynakları içindir. İkisi de kaynak kodun veya dağıtımın eksiksiz yedeği değildir. Geliştirici belgeleri ve oyun kayıtlarına dair ayrıntıları sosyal medyada paylaşma.

## Öncelikler

| Öncelik | İş | Kabul |
|---|---|---|
| P1 | QA-01, QA-02 | İlk hedef eski ve yeni konumda tutarlı. Dikey kampanya panoyu kapatmadan sonuna kadar ilerliyor. |
| P1 | Mobil giriş, kayıt ve ses | Fiziksel iOS Safari ve Android Chrome’da yeni kayıt, devam, odak dönüşü, ses ve yön değiştirme kontrolü. Ayrı test hesabında bulut çatışmasında ilerleme kaybolmuyor. |
| P2 | QA-03, QA-04 | Oda paneli güvenli alanda. İlk eylemler görünür. Satış ve esnaf listelerinin ölçülen kaydırma yükü azalıyor. Dokunma hedefleri küçülmüyor. |
| P2 | İlerleme dengesi | Birkaç gerçek oturumda Beşiktaş hedefinin 6–10 saat sürüp sürmediğini ölç. Simülasyon gününü insan süresine çevirmeden sıkışma ve geri dönüş nedenlerini kaydet. |
| P2 | Tekrar üretilebilirlik | İzlenmeyen gerekli kaynakları ve özel medya yedeğini denetle. Temiz çalışma kopyasında içe aktarma, paket, test ve geri alma provası yap. |
| P3 | Platform ve gelecekteki bölgeler | Steam Deck kumanda zinciri, yerel mobil derlemeler ve diğer masaüstü paketleri kendi cihazlarında sınansın. Yeni bölgeye geçmeden geçiş, esnaf ve eski kayıt testleri ekle. |

Dikilitaş mevcut dünyada yer alıyor. Gayrettepe ve Nişantaşı bağlantıları ilerisi için plan. İstanbul → Türkiye → dünya genişlemesi yön gösterir. Takvim veya erişilebilir içerik sözü verilmedi. Şimdilik %100 sonrasında üretim, satış, siparişler, ustalık ve Defter koleksiyonları devam eder.
