# PİNSET — Mushroom Empire

Dört arkadaş, Beşiktaş’ta bir balkon ve iki raf. İlk hasadı Sude’yle mahalleye götür, esnafın güvenini kazan ve atölyeni büyüt. Altı bölgenin hikâyesini tamamladığında üretim ve satış devam eder.

**v1.5.1** · [Tarayıcıda oyna](https://pinset.netlify.app/) · [Açılışı izle veya indir](https://pinset.netlify.app/intro/) · [Dikey tanıtım ve kapak](https://6b258f5bc9e030a8b9277549--pinset.netlify.app/)

## Nereden başlamalı?

| İhtiyacım | Başvuru |
|---|---|
| Özel karışım, Raisa, otomasyon ve toplu ekim | [Atölye ve oyun karşılaştırması](docs/PINSET_OYUN_INCELEMESI.md) |
| Yerel kayıt, Firebase ve yönetim | [Doğrulama raporu](docs/PINSET_FIREBASE_QA.md) |
| İlk satış, raflar, stok, parasız kalınca yapılacaklar | [Oyuncu rehberi](docs/PINSET_V1_5.md) |
| Projeyi devralmak veya sürüm farklarını görmek | [Belge dizini ve devir](docs/README.md) |
| Mimari, kayıt, tema ve platform desteği | [Teknik kılavuz](docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md) · [Proje kuralları](AGENTS.md) |
| Oyunu doğrulamak, paketlemek veya geri almak | [Test ve yayın](docs/TEST_VE_YAYIN.md) |
| Görseller, sesler ve filmler | [Medya üretimi](docs/MEDYA.md) |
| Bildirilen hatalar, kanıtlar ve sonraki sürümler | [Durum ve yol haritası](docs/DURUM.md) |
| Mobil ve web hatalarını tekrar etmek | [Etkileşim testi ve devir](docs/QA_DEVIR.md) |

## Yerel çalıştırma

Godot 4.8 Standard ile `project.godot` dosyasını içe aktar ve F5’e bas. Ana sahne `TitleScreen` açılır. PowerShell kullanıyorsan proje kökünden çalıştır. `$godot` değişkenini kurulu yürütülebilir dosyaya göre ayarla.

```powershell
$godot = "$HOME/Desktop/Godot_v4.8-stable_win64.exe"
if (!(Test-Path -LiteralPath $godot)) { throw "Godot 4.8 yolunu ayarlayın" }
$import = Start-Process -FilePath $godot -ArgumentList '--headless --path . --import' -WindowStyle Hidden -Wait -PassThru
if ($import.ExitCode) { throw "İçe aktarma başarısız" }
Start-Process -FilePath $godot -ArgumentList '--path .'
```

Oyun yerel MP3 dosyalarını çalar. Oyuncunun ses üretim anahtarına ihtiyacı yoktur. Testler için [yalıtılmış kayıt komutlarını](docs/TEST_VE_YAYIN.md) kullan. Bazı testler kendi kayıtlarını sıfırlar.

**Sürüm uyarısı** — 18 Aralık 2026 incelemesinde son yerel Git kaydı `8d393ea` v1.2.0’dı. Çalışma alanındaki v1.5 dosyalarının bir kısmı henüz izlenmiyor. Temiz bir kopyadan v1.5 oluşturabildiğini doğrulamadan yerel dosyaları temizleme. `builds/web` klasörünü doğrudan yayımlamak eski paketi geri getirebilir.
