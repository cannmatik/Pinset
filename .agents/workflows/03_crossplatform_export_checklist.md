# İş Akışı 03: Cross-Platform (Steam + Mobil + Web) Yayın Kontrol Listesi

## 1. Steam (Windows / macOS / Linux & Steam Deck)
- **GDExtension:** `addons/godotsteam/` yalnızca masaüstü (`pc` feature tag) derlemelerinde yüklenir. `PlatformService.gd` içinde `Engine.has_singleton("Steam")` kontrolü zorunludur; böylece Web ve Mobil çıktıları `Steam` sınıfını arayıp çökmez.
- **Steam Deck (1280x800, 16:10):**
  - Tüm UI fontları `1280x800` ekranda net okunmalı.
  - Dokunmatik ekran + Gamepad aynı anda sorunsuz çalışmalı.
  - Kayıt dosyası `user://pinset_save.json` yoluna yazılmalı (Steam Auto-Cloud bu dizini otomatik senkronize eder).
- **Başarımlar (Achievements):**
  - `ACH_FIRST_FLUSH`: İlk balkon hasadını topla.
  - `ACH_BESIKTAS_COURIER`: Köyiçi ve Akaretler şeflerine ilk teslimatı yap.
  - `ACH_RAISA_ALLY`: Raisa Hoca ile Akademik İttifak (80+ Gönül Puanı) kur.
  - `ACH_BARON_BREAKER`: Şitake Baronu Kral Rıfkı'nın pazar hakimiyetini %20'nin altına indir.
  - `ACH_BIOTECH_EMPIRE`: Ortaköy İhracat İskelesi ve Biyoteknoloji Kompleksini aç.

## 2. Mobil (Android `.aab` & iOS Xcode)
- **Renderer:** `gl_compatibility` (eski/orta segment telefonlarda ısınmadan sabit 60 FPS ve düşük pil tüketimi).
- **Dokular:** Import ayarlarında `VRAM Compressed (ETC2/ASTC)` açık.
- **Güvenli Alan (Notch / Dynamic Island / Home Bar):** `MainHUD` kökündeki `SafeAreaRoot` her ekran dönüşünde `PlatformService.apply_safe_area_margins()` çağırır.
- **Arka Plana Atılma:** `NOTIFICATION_APPLICATION_PAUSED` ve `NOTIFICATION_APPLICATION_FOCUS_OUT` sinyallerinde anında otomatik kayıt (`SaveManager.save_game()`) tetiklenir; geri dönüldüğünde geçen süre `OfflineReport` kartıyla gösterilir.

## 3. Web (HTML5 / WASM — Tarayıcı, itch.io, Poki)
- **Thread Support:** `threads/enabled = false` (Tek iş parçacıklı WASM çıktısı; böylece `SharedArrayBuffer` / COOP-COEP başlığı desteklemeyen web portallarında ve mobil tarayıcılarda doğrudan açılır).
- **Ses Sıkıştırması:** Kısa SFX dosyaları `QOA` / hafif WAV, müzikler mono/stereo `OGG Vorbis (-q:a 3)` olarak tutularak ilk yükleme paketi ~20 MB altında korunur.
- **Odak & Ses Kilidi:** Tarayıcı otomatik ses politikası için ilk kullanıcı tıklamasında ses motoru yumuşakça devreye girer.
