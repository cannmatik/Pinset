# PİNSET Marka ve Görsel Varlık Arşivi (`brand/`)

Bu klasör, **Pinset Mantar**'ın tüm kurumsal, sosyal medya, oyun ve karakter görsel varlıklarını **Ultra-HD (4K / 4096px)** çözünürlükte, **`.svg` + `.png` + `.webp`** üçlüsüyle tek ve düzenli bir yapıda toplar.

> **Önemli (`brand/.gdignore`):** Bu klasördeki `.gdignore` dosyası **asla silinmemelidir**. Yüksek çözünürlüklü marka dosyalarının Godot `index.pck` paketine girmesini engeller.

## Temel Kural: `Kurumsal ≠ Sosyal Medya ≠ Oyun`

| Katman | Klasör | Kullanım Alanı | Kimlik Notu |
| :--- | :--- | :--- | :--- |
| **Kurumsal** | `01-kurumsal-logo/` | Web başlığı, fatura, B2B teklif, koli etiketi, basın | Şeffaf zeminli tipografik logo (**3'lü yan-filizlenen botanik `İ` noktası**) + kurumsal salkım amblem. |
| **Sosyal Medya** | `02-sosyal-medya-logo/` | `@pinset.mantar` (Instagram, TikTok) ve `Pinset Mantar` (YouTube) | Onaylı **`Aday 02 — Balkon Tabela`** rozet, YouTube kanal banner'ı, filigran ve ekip banner'ı. |
| **Oyun** | `03-oyun-logo/` | `PİNSET — Mushroom Empire` (Web, Mobil, Steam, Reklamlar) | Salkım oyun logosu, piksel uygulama ikonu (`icon.png` nearest-neighbor 4K) ve `9:16` reklam kapağı. |
| **Karakterler** | `04-karakter-varyantlari/` | Oyun videoları, mini dizi, karusel ve kurgu | 6 karakter × (`1` adet `2×2` sheet + `4` adet tekil PNG poz) = **30 dosya**. Yeni yüz çizilmez. |

---

## 1. `01-kurumsal-logo/` — Şeffaf Kurumsal Logolar ve İkonlar

| Dosya Adı | Formatlar | Boyut (PNG/WebP) | Açıklama |
| :--- | :--- | :---: | :--- |
| `pinset-kurumsal-logo-koyu` | `.svg`, `.png`, `.webp` | `4096×1475` | Koyu zemin için şeffaf (`#FFF5DF` + `#F3BC74`, 3'lü botanik `İ`). |
| `pinset-kurumsal-logo-acik` | `.svg`, `.png`, `.webp` | `4096×1475` | Açık zemin için şeffaf (`#0E2922` + `#994C18`, 3'lü botanik `İ`). |
| `pinset-kurumsal-logo-beyaz` | `.svg`, `.png`, `.webp` | `4096×1475` | Tek renk beyaz şeffaf (`#FFFFFF`, 3'lü botanik `İ`). |
| `pinset-kurumsal-logo-siyah` | `.svg`, `.png`, `.webp` | `4096×1475` | Tek renk siyah şeffaf (`#111111`, 3'lü botanik `İ`). |
| `pinset-kurumsal-ikon-koyu` | `.svg`, `.png`, `.webp` | `4096×4096` | Koyu zemin için tekil 3'lü botanik `İ` amblemi (şeffaf). |
| `pinset-kurumsal-ikon-acik` | `.svg`, `.png`, `.webp` | `4096×4096` | Açık zemin için tekil 3'lü botanik `İ` amblemi (şeffaf). |
| `pinset-kurumsal-salkim-amblem` | `.svg`, `.png`, `.webp` | `4096×4096` | Kurumsal istiridye salkımı amblemi (koyu orman yeşili). |

---

## 2. `02-sosyal-medya-logo/` — Onaylı `@pinset.mantar` Kanal Paketi

| Dosya Adı | Formatlar | Boyut (PNG/WebP) | Açıklama |
| :--- | :--- | :---: | :--- |
| `pinset-sosyal-rozet` | `.svg`, `.png`, `.webp` | `4096×4096` | Onaylı `Aday 02 — Balkon Tabela` ana sosyal medya rozeti (saf vektör SVG + 4K). |
| `pinset-sosyal-profil-1024` | `.svg`, `.png`, `.webp` | `1024×1024` | Instagram / TikTok / YouTube doğrudan yükleme profil görseli (`R2`). |
| `pinset-youtube-banner` | `.svg`, `.png`, `.webp` | `4096×2304` | YouTube kanal banner'ı (4K yüksek çözünürlük). |
| `pinset-youtube-banner-2048x1152.png` | `.png` | `2048×1152` | YouTube Data API ve `R2` için birebir kanal banner'ı. |
| `pinset-youtube-filigran` | `.svg`, `.png`, `.webp` | `2048×2048` | Video köşe filigranı yüksek çözünürlüklü kaynak. |
| `pinset-youtube-filigran-150x150.png` | `.png` | `150×150` | YouTube Data API ve `R2` için birebir `150×150` filigran. |
| `pinset-ekip-banner-16x9` | `.svg`, `.png`, `.webp` | `3840×2160` | 4K `16:9` ekip sosyal medya / basın banner'ı. |

---

## 3. `03-oyun-logo/` — `PİNSET — Mushroom Empire`

| Dosya Adı | Formatlar | Boyut (PNG/WebP) | Açıklama |
| :--- | :--- | :---: | :--- |
| `pinset-oyun-salkim-logo` | `.svg`, `.png`, `.webp` | `4096×4096` | Oyun salkım logosu (eğlenceli piksel stil). |
| `pinset-oyun-ikon` | `.svg`, `.png`, `.webp` | `4096×4096` | Kök `icon.png` (`512×512`) üzerinden **nearest-neighbor** piksel 4K ölçekli ikon. |
| `pinset-oyun-reklam-kapak-9x16` | `.svg`, `.png`, `.webp` | `2160×3840` | Dikey `9:16` 4K Reels / TikTok / Shorts reklam kapağı. |

---

## 4. `04-karakter-varyantlari/` — Doğrulanmış Karakter Poz Paketi (30 Dosya)

Mevcut kadronun birebir benzerliğiyle üretilmiş `#24170E` temiz arka planlı `2×2` sheet (`.jpg`) ve kesilmiş tekil poz (`.png`) paketleri:

- **Can Matik:** `can_varyant_2x2.jpg` + `can_konusma.png`, `can_yurume.png`, `can_saskin.png`, `can_sevinc.png`
- **Doğaç Berk Erenoğlu:** `dogac_varyant_2x2.jpg` + `dogac_konusma.png`, `dogac_yurume.png`, `dogac_inceleme.png`, `dogac_sevinc.png`
- **Sude Erenoğlu:** `sude_varyant_2x2.jpg` + `sude_konusma.png`, `sude_yurume.png`, `sude_saskin.png`, `sude_sevinc.png`
- **Doğa Arda *(oyunda)*:** `doga_varyant_2x2.jpg` + `doga_konusma.png`, `doga_yurume.png`, `doga_not.png`, `doga_sevinc.png`
- **Raisa Hoca:** `raisa_hoca_varyant_2x2.jpg` + `raisa_hoca_konusma.png`, `raisa_hoca_yurume.png`, `raisa_hoca_uyari.png`, `raisa_hoca_gururlu.png`
- **Kral Rıfkı:** `kral_rifki_varyant_2x2.jpg` + `kral_rifki_alayci.png`, `kral_rifki_yurume.png`, `kral_rifki_ofkeli.png`, `kral_rifki_sok.png`

---

## İlgili Rehberler

- [docs/SOSYAL_LOGO_REHBERI.md](../docs/SOSYAL_LOGO_REHBERI.md) — Marka, sosyal logo ve çift kimlik karar rehberi
- [docs/KARAKTER_PROFIL_VE_SES_REHBERI.md](../docs/KARAKTER_PROFIL_VE_SES_REHBERI.md) — Tek kaynak karakter, ilişki ve TTS ses rehberi
- [scripts/upload_social_r2.mjs](../scripts/upload_social_r2.mjs) — Cloudflare R2 (`https://cdn.pinsetmantar.com`) sosyal & marka yükleme betiği
