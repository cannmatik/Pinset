# Pinset Mantar web yayını · 19 Aralık 2026

[Site](https://pinsetmantar.com/) · [Günlük](https://pinsetmantar.com/gunluk/) · [Oyun](https://pinsetmantar.com/game/) · [Yönetim](https://pinsetmantar.com/admin/)

## İçerik yayımlama

Site sahibi Google hesabıyla yönetimde oturum açar. “Editör ekle” alanına editörün Google adresini girer veya listedeki erişimi kaldırır. İstatistik yöneticileri ile yazı editörleri ayrı yetkilerdir. Editör, “Yeni yazı” ile bölüm, başlık, metin ve fotoğrafları seçip önizlemeyi kontrol eder. Ürünler, tesis ve üretim bölümleri ilk yayınla birlikte menüde görünür. Fotoğraflar tarayıcıda WebP olarak hazırlanır. İçerik değişiklikleri için yeniden dağıtım gerekmez.

## Misafir geçişi

Eski cihazda ve eskiden kullanılan tarayıcıda [oyunu açın](https://pinset.netlify.app/game/). Eşitlemeyi bekleyip oyun sekmelerini kapatın. [Eski adreste](https://pinset.netlify.app/game/aktar/) kod oluşturun. [Yeni adreste](https://pinsetmantar.com/game/aktar/) kodu 10 dakika içinde girin ve gün ile tesis seviyesini karşılaştırın. Gelen kaydı onaylayınca yeni misafir kaydı değişir. Kaynak kopya eski adreste kalır. İki kopya bundan sonra ayrı ilerler. Google kullanıyorsanız yeni adreste aynı hesabı açıp Ayarlar üzerinden bulut kaydınızı yükleyin.

## İlk hafta

26 Aralık’ta yönetimde İndirmeler bölümünden sürüme göre CSV alın. Son yedi İstanbul takvim günü gösterilir. 19 Aralık kısmi yayın günü ve test indirmeleri böylece pencere dışında kalır. Tam gün karşılaştırması için önce 20–25 Aralık verilerine bakın ve 26 Aralık'ın gün içi verisini ayrıca belirtin.

- Önbellek dışı tamamlanan indirmeyi başlayan indirmeye bölün. Başlangıç yoksa oranı boş bırakın. Yarım kalanlar 30 dakika sonra sayılır. Sonradan tamamlananlar değişebilir.
- Önbellek açılışları, güncellemeler ve devam edilen indirmeleri ayrı değerlendirin. Sayılar oturumdur. Tamamen çevrimdışı başlatmalar ve ulaşmayan olaylar görünmez.
- Motor ve paket baytları önbellekte eksik olan açılmış dosyaları temsil eder. Gerçek aktarım miktarını ve harcanan krediyi aynı tarihler için Netlify kullanım dökümünden alın. Yayın maliyetini, istekleri ve ağ trafiğini ayrı karşılaştırın. Platform değişikliği ayrıca kararlaştırılacak.

## Canlı Dağıtım Geçmişi ve Güncel Mimari

Site kaynakları `site/`, tarayıcı oyun kabuğu ve yönetim `web/`, sunucu işlevleri `netlify/functions/` altındadır. Üretim geçişi `202612190004_site` (ve sosyal stüdyo için `202612190005_social`) uygulanmıştır. Yönetici adresi `PINSET_OWNER_EMAIL` ortam değişkeninde tutulur. Standart dışa aktarım sonrasında `ASSET_BASE_URL=https://cdn.pinsetmantar.com EXCLUDE_HEAVY_FROM_PUBLISH=1 node scripts/pack_web.cjs builds/web` ile `builds/web/publish` üretilir. Yayın girdisi sadece bu oluşturulan dizindir. Manuel önizlemede veritabanı bağlanmadıysa günlük `503` dönebilir; üretim yanıtını ayrıca kontrol edin.

| Tarih / Dağıtım | Netlify Deploy ID | Kapsam |
|---|---|---|
| **Güncel Canlı (`v4` OG & İkon Ayrımı)** | **`6b270d1699d64a2bd085b9da`** | Kurumsal vs oyun OG ve mobil paylaşım ikonu ayrımı (`?v=4`), 6/6 canlı HTTP 200 tam bayt doğrulaması |
| Önceki Üretim | `6b26ff5daa36a577ef92ce0c` | Hibrit R2 / Sosyal Stüdyo ara yayını |
| Önceki Üretim | `6b26fa820ea4ca6a857d6ca0` | Önceki üretim anlık görüntüsü |
| İlk Yayın (19 Aralık, oyun `1.5.3`) | `6b2697f93f6df8d6ed3dd4d9` | Yerel paket `.godot/marka-153/publish`; `node scripts/site_preview.cjs .godot/marka-153/publish` bellek içi günlük örneği açar |

## Kurumsal vs Oyun OG ve Mobil Paylaşım İkonu Ayrımı (`v4`)

WhatsApp ve mobil tarayıcı paylaşım sayfalarında kurumsal site bağlantısının sosyal medya rozetini çekmesini önlemek için kurumsal site (`/`, `/gunluk/`, `/gizlilik/`, vb.) ile oyun (`/game/`) paylaşım varlıkları tamamen ayrılmıştır:

- **Kurumsal OG görseli:** `site/pinset-mantar-paylasim.png` (`1200x630`, `140,995 B`, 256 renk `MEDIANCUT` + `FLOYDSTEINBERG`; logo WhatsApp `1:1` kırpma penceresi `x=285..915` içinde ortalı). `scripts/pack_web.cjs` bu dosyayı site köküne `/og-image.png` (`140,995 B`) olarak kopyalar.
- **Kurumsal mobil / favicon ikonu:** `site/pinset-kurumsal-ikon.png` (`512x512`, `75,224 B`, koyu yeşil `#0E2922`). Site kökündeki `apple-touch-icon.png`, `favicon.png`, `index.apple-touch-icon.png` ve `index.icon.png` kopyaları bu kurumsal ikondan üretilir.
- **Oyun OG görseli:** `/game/og-image.png` (`275,094 B`, `assets/ui/pinset_thumbnail_og.png` kaynağından 48 renk `MEDIANCUT`).
- **Doğrulama:** Hiçbir HTML `<head>` etiketinde `pinset-sosyal-rozet` yer almaz; tüm OG/ikon URL'leri `?v=4` önbellek kırıcısına sahiptir (`site/index.html`, `site/gizlilik.html`, `web/pinset_shell.html`). Canlıda **6/6 HTTP 200 tam bayt boyutu** kontrolü geçmiştir.

Bu varlıklar `scripts/render_site_og.cjs` ile yeniden üretilebilir (`NODE_PATH` için `.godot/webqa/node_modules` gerekir; ayrıntılar için [TEST_VE_YAYIN.md](TEST_VE_YAYIN.md)).

## Cloudflare R2 CDN ve Sosyal Stüdyo (`/admin/#social`)

- **Aktif CDN:** Ağır oyun parçaları (`.js`, `.wasm`, worklet, `4 MB` `.bin` chunk'lar), `extraMedia` (MP4/MP3) ve `social/*` medya/marka PNG'leri **`pinset-game-assets`** kovası üzerinden **`https://cdn.pinsetmantar.com`** özel alan adıyla servis edilir (`Cache-Control: public, max-age=31536000, immutable`). `*.r2.dev` Türkiye ISP engeli nedeniyle canlıda yasaktır ve kullanılmaz.
- **Yönetim Sosyal Stüdyosu (`/admin/#social`):** `web/admin/social-studio/` altındaki React + **MUI v9** uygulaması (`@mui/material` `^9.6.0`, `@mui/x-data-grid` `^9.20.0`) derlenerek `web/admin/studio-app.{js,css}` olarak paketlenir ve `scripts/pack_web.cjs` ile `builds/web/publish/admin/` altına kopyalanır. Yönetim oturumu `web/admin/panel.js` içinde önce `firebase.auth.Auth.Persistence.LOCAL` (yoksa `SESSION` yedeği) ile kalıcı tutulur.

## Kontroller

```powershell
node tests/panel.mjs
node tests/cloud/site.mjs
node tests/cloud/editor-browser.mjs .godot/marka-153/publish
$env:NODE_PATH=(Resolve-Path 'tests/cloud/node_modules').Path
node tests/web_release.cjs .godot/marka-153/publish --interrupt
```

Canlıda 390 px genişlikte günlük, tema ve menü kontrol edildi. Eski alan adından oyun indirildi. Başlama, tamamlanma ve oyuna giriş olaylarının üçü de HTTP 204 döndürdü. İki yeni misafir hesabı arasında 1. gün kaydı taşındı ve tekrar kullanım reddedildi. Canlı Google editörüyle fotoğraf yükleme ve fiziksel telefon testi yapılmadı. Test sırasında Godot konsolunda stream_peer_gzip uyarıları görüldü. Buluta yazma ve aktarım başarılı oldu. Bu uyarıları bir sonraki oyun derlemesinde ayrıca inceleyin.
