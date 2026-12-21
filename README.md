# PİNSET — Mushroom Empire

Dört arkadaş (Can, Doğa, Doğaç, Sude), Beşiktaş'ta bir balkon ve iki raf. İlk hasadı Sude'yle mahalleye götür, esnafın güvenini kazan ve atölyeni büyüt.

Pinset Mantar ekibinde **Can Matik**, **Doğaç Berk Erenoğlu**, **Sude Erenoğlu** ve **Doğa Arda** yer alır. Can, Doğaç ve Sude kuruculardır. Doğa Arda tesis hazırlıklarına genel destek veren ekip üyesidir. Ekip tanıtımlarında dördü birlikte yer alır. Üç kurucu, Yüksek Ziraat Mühendisi **Raisa Kalkay** ile bir yıllık mantar yetiştiriciliği eğitimini tamamladı. Ekip Beşiktaş’ta tesis için yer arıyor. Henüz üretim başlamadı.

**v1.5.3+** · Deploy `6b27d6534249cf6df18ae8f2` · [Ana Site](https://pinsetmantar.com/) · [Tarayıcıda oyna](https://pinsetmantar.com/game/) · [Günlük](https://pinsetmantar.com/gunluk/) · [Komuta Merkezi v2](https://pinsetmantar.com/admin/#social) · [CDN](https://cdn.pinsetmantar.com)

## Nereden başlamalı?

| İhtiyacım | Başvuru |
|---|---|
| Tüm sistemlerin tek çatı teknik el kitabı | [Proje Ana Dokümantasyonu](docs/PROJE_ANA_DOKUMANTASYONU.md) |
| Son durum, canlı yayınlar, IG/YT eşitliği ve reklamlar | [Durum ve yol haritası](docs/DURUM.md) |
| Tüm aktif ve arşiv belgelerin dizini | [Belge dizini](docs/README.md) |
| Proje kuralları ve pazarlama bağlamı | [AGENTS.md](AGENTS.md) · [GEMINI.md](GEMINI.md) · [Product Marketing](.agents/product-marketing.md) |
| Mimari, Zero-Dead-End UX ve tasarım sistemi | [Mimari ve tasarım](docs/PINSET_ARCHITECTURE_AND_DESIGN_SYSTEM.md) · [Web/Mobil UX](docs/PINSET_WEB_MOBIL_UX_STANDARDI.md) |
| Komuta Merkezi v2, sosyal API, OAuth ve kanal optimizasyonu | [Komuta Merkezi Mimarisi](docs/KOMUTA_MERKEZI_MIMARI_VE_OPTIMIZASYON.md) · [Sosyal Bağlantı](docs/SOSYAL_MEDYA_BAGLANTI_REHBERI.md) · [Kanal Optimizasyonu](docs/KANAL_VE_VIDEO_OPTIMIZASYON_RAPORU.md) · [Kanal Temizliği](docs/KANAL_TEMIZLIK_VE_DUZEN_RAPORU.md) |
| 3-Plugin doğrulaması ve video fabrikası | [Plugin Doğrulama Raporu](docs/PLUGIN_DOGRULAMA_RAPORU.md) · [Video Fabrikası GEMINI.md](../pinset-video-factory/GEMINI.md) |
| Test, paketleme, R2 CDN ve yayın | [Test ve yayın](docs/TEST_VE_YAYIN.md) · [Web yayını](docs/PINSET_MANTAR_WEB.md) · [Hosting & R2](docs/SWARM_ARASTIRMA_VE_HOSTING.md) |
| Marka logoları, karakterler, sesler ve video fabrikası | [Sosyal Logo](docs/SOSYAL_LOGO_REHBERI.md) · [Karakter ve Ses](docs/KARAKTER_PROFIL_VE_SES_REHBERI.md) · [Video Fabrikası](docs/PINSET_VIDEO_FABRIKASI_VE_TRENDLER.md) |
| Geçmiş sürümler ve tarihsel notlar | [Arşiv (`docs/arsiv/`)](docs/arsiv/PINSET_V1_5.md) |

## Hızlı doğrulama ve yerel çalıştırma

Godot 4.8 Standard ile `project.godot` dosyasını aç (`TitleScreen.tscn`). Komut satırından test etmek için:

```powershell
# İzole Godot TestRunner (PowerShell 5.1)
$godot = "$HOME\Desktop\Godot_v4.8-stable_win64.exe"
$old = $env:APPDATA
$tmp = Join-Path $env:TEMP ("pinset-test-" + [guid]::NewGuid())
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
  $env:APPDATA = $tmp
  & $godot --headless --path . --quit-after 300 res://scenes/TestRunner.tscn
} finally {
  $env:APPDATA = $old
  Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tmp
}

# Backend, Komuta Merkezi ve R2 katalog kontrolleri
node tests/panel.mjs; node tests/social.mjs; node tests/ads.mjs; node tests/hub.mjs; node tests/comments.mjs
node scripts/upload_social_r2.mjs --dry-run
```

Oyun yerel MP3 dosyalarını çalar; oyuncunun ses üretim anahtarına ihtiyacı yoktur. Üretim dağıtımı ve izole test komutları için [Test ve yayın](docs/TEST_VE_YAYIN.md) ve [Proje Ana Dokümantasyonu](docs/PROJE_ANA_DOKUMANTASYONU.md) dosyalarına bakın.

## Kanallar

- **Instagram:** [`@pinset.mantar`](https://www.instagram.com/pinset.mantar/)
- **TikTok:** [`@pinset.mantar`](https://www.tiktok.com/@pinset.mantar)
- **YouTube:** [`Pinset Mantar`](https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg)
