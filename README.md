# PİNSET: Mushroom Empire

Beşiktaş'ta bir balkondan doğup modern bir mantar atölyesine ve mahalle ticaretine uzanan **2.5D izometrik piksel sanatlı** cozy tycoon oyunu.

- **Canlı Web Sürümü:** [https://pinset.netlify.app/](https://pinset.netlify.app/)
- **Motor:** Godot 4.8 (GDScript, GL Compatibility — Web WASM + Mobil + Masaüstü)
- **İmza:** `Pinset by Can Matik v1.0.0`

## Öne Çıkan Özellikler
- **Gerçek Mikoloji Döngüsü:** Misel aşılama -> kuluçka -> şoklama (`Şokla!`) -> pinleme -> hasat, 10 mantar türü ve 7 substrat/harç formülü.
- **Goldilocks İklim Dengesi:** Az / İdeal / Fazla 3 bölgeli sıcaklık, nem ve taze hava simülasyonu (`SimTranslator`).
- **5 Oda & 32 Ekipman:** Balkondan kompost, kuluçka, soğuk depo ve tam otomasyona kadar genişleyen tesis.
- **Beşiktaş 6 Bölge & 20 Kavşak `AStar2D` Haritası:** Sude'nin mağaza mağaza satış turu, Kral Rıfkı rekabeti ve mahalle esnaf kontratları.
- **%100 Piksel Sanat & Mobil/Web UX:** Tek satır mobil üst bar, başparmak köşeleri, `TouchScrollHelper` parmakla kaydırma, Raisa Hoca 6 adımlı rehber ve Firebase (`pinset-mushroom-empire`) Google Giriş + çift yönlü bulut kayıt.

## Hızlı Geliştirme & Yayın Komutları (Windows PowerShell 5.1)

```powershell
# 1) Başsız içe aktarım ve 213 testin çalıştırılması
C:\Users\Matik\Desktop\Godot_v4.8-stable_win64.exe --headless --path . --import --quit
C:\Users\Matik\Desktop\Godot_v4.8-stable_win64.exe --headless --path . res://tests/TestRunner.tscn

# 2) Godot-free Web export + OG/ikon doğrulaması
powershell -ExecutionPolicy Bypass -File scripts\export_web.ps1

# 3) Canlı Netlify yayını
netlify deploy --prod --dir=builds/web
```

## Mimari & Kurallar
- [Mimari, Piksel Tema & Tasarım Sistemi Kılavuzu](docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md)
- [Antigravity Ajan Kuralları (AGENTS.md)](AGENTS.md)
- [Mikoloji & Teknik Araştırma Rehberi](docs/ANTIGRAVITY_MANTAR_OYUNU_TEKNIK_REHBERI.md)
