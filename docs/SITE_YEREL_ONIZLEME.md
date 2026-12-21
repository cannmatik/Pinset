# Pinset Mantar sitesini yerelde inceleme

Proje kökünde `node scripts/preview_local.mjs 4176 --site-only` komutunu çalıştırın. Bu kip yalnızca 127.0.0.1 üzerinde dinler. Yönetim paneli ve haricî gönderimler kapalıdır. Anket için yerel bir uç nokta çalışır. Çalışan sunucu dosyaları her istekte yeniden okur.

- [Ana sayfa](http://127.0.0.1:4176/) doğrudan `site/index.html` dosyasını kullanır. Markayı keşfet menüsü 12 bağlantı sunar.
- [Oyun ve Dizi](http://127.0.0.1:4176/#oyun) bölümünde bir kareyi açın. Ekranı çevirdiğinizde aynı sahnenin yatay veya dikey görüntüsü seçilir. Oklar, klavye ve parmakla kaydırma çalışır.
- [Tüm içerikler](http://127.0.0.1:4176/icerikler/) ve [günlük](http://127.0.0.1:4176/gunluk/) için kaynak `site/icerikler.html` dosyasıdır. Günlük önizlemesi örnek veri kullanır.
- İletişim formu yerelde taslak gösterir. Site sayfalarında Google Analytics yerelde kapalıdır. Yayın paketinde ziyaretçinin çerez tercihiyle açılır. Oyunun kendi ölçüm kodu bu ayardan bağımsızdır.
- `/game/` ve `/intro/` eldeki web derlemesini kullanır. Oyun dosyaları için CDN bağlantısı gerekebilir.

## Ortak navigasyon

Üst menü ve Keşfet penceresi için tek şablon `site/navigation.html` dosyasıdır. Ana sayfa, bağlantılar, tüm içerikler, günlük ve gizlilik sayfalarında bu şablon kullanılır. `node scripts/site_navigation.cjs` ile HTML sayfalarına işleyin. `--check` ve paketleme sırasında eski kopyalar tespit edilir. Paylaşılan görünüm `site/navigation.css`, tema ve menü davranışı `site/tercihler.js` içindedir. Ekran başlığında tek satır ince PİNSET, baskılarda tam ad yer alır.

Eski önizleme sunucuları `/gunluk/` için ana sayfayı döndürüyorsa yerel menü `/site/icerikler.html` yolunu kullanır. Anket ve normal bölüm adresleri için güncel önizleme sunucusunu kullanın.

## Açılış görseli

Can, Sude, Doğa ve Doğaç için `scenes/TitleScreen.tscn` sahnesinin kullandığı `assets/nano_banana_3/{can,sude,doga,dogac}_chibi_sprite_hd.png` dosyaları kullanılır. Bunların birebir kopyaları `site/kadro-{can,sude,doga,dogac}.png` adlarıyla paketlenir. Beşiktaş Meydanı ve dört karakter CSS ile birlikte konumlandırılır. Diğer üç slaytta dükkân, prototip ürünler ve amblem yer alır.

## Dükkân ve ambalajlar

- [Dükkân](http://127.0.0.1:4176/#hedeflerimiz) bölümünde vitrin üstünde kabartma PİNSET harfleri, iç mekân ve yuvarlak tabela yer alır. Büyüteç hem yazıyı hem de amblemi gösterir. [Prototiplerde](http://127.0.0.1:4176/#prototipler) altı tasarımı kaydırıp büyütebilirsiniz. [Logo ve baskı rehberi](SOSYAL_LOGO_REHBERI.md) kaynak dosyaları açıklar.
- Cephe yazısı için `node scripts/shop_wordmark.mjs` komutu yazısız kaynak fotoğrafın özgün boyuttaki bölümüne ince PİNSET vektörünü yerleştirip maske hazırlar. `python scripts/render_shop_nb3.py cephe` bu bölümü düzenlemek için ücretli bir Gemini çağrısı yapar. Var olan sonuç korunur. `node scripts/shop_wordmark.mjs --finish` ile düzenlemeyi ana fotoğrafa geri taşıyın. Harfleri ve gölgeyi kontrol ettikten sonra `node scripts/brand_print.mjs --accept-facade` ile yalnızca cepheyi ve iki görsel bağlantısının sürümünü güncelleyin.
- [Beşiktaş gezintisinde](http://127.0.0.1:4176/#besiktas-explorer) sahneyi yatay sürükleyin. [Oyun galerisinde](http://127.0.0.1:4176/icerikler/#oyun) küçük resimleri ve büyütülmüş kareleri kontrol edin.

## A/B anketi

[Ana sayfa](http://127.0.0.1:4176/#anket) ve [tüm içerikler](http://127.0.0.1:4176/icerikler/#anket) ortak anketi kullanır. Sorulardan birini veya birkaçını yanıtlayıp örnek bir e-posta adresi girin. Her soru için kendi seçiminiz ve toplam dağılım görünür. Aynı tarayıcı ve adresle tekrar giriş, önceki oyu günceller. Başka bir tarayıcıdaki kişi yalnızca adresi bilerek kişisel yanıtlara erişemez. E-posta doğrulaması ve e-posta gönderimi yoktur.

Yerel oylar bu bilgisayarda `.godot/local-poll-4176.json` dosyasındadır. Adresler sunucuda düz metin olarak saklanmaz. Bu dosya paketlenmez. Yerel sonuçları canlı sonuçlar olarak yorumlamayın.

Yayın öncesi `netlify/database/migrations/202612210004_poll/migration.sql` uygulanmalı ve işlev ortamında en az 32 karakterli, gizli ve sabit bir `PINSET_POLL_SECRET` tanımlanmalıdır. Bu değeri değiştirmek eski seçmen eşleştirmelerini bozar.

Galeride fotoğrafa dokunmak veya büyüteç düğmesini kullanmak yakınlaştırır. İki parmak, fare tekerleği veya artı ve eksi tuşlarıyla ölçeği değiştirin. Büyüyen görseli sürükleyin. Sıfır tuşu ilk boyuta döner. Normal boyutta yana kaydırarak slayt değiştirin. Tema düğmesi, hareket azaltma tercihi kapalıyken dairesel geçişi başlatır.

## Oyun görüntüleri

Godot 4.8 ile ana sahne temiz ve izole bir deneme profilinde açıldı. Balkon için iki raf ürünle dolduruldu. Beşiktaş için oyun haritası açıldı. Sera için dördüncü tesis seviyesindeki üretim odası kullanıldı. Bu kareler oynanış testi sonucu veya oyuncunun kendi kaydı değildir.

`site/oyun-{balkon,harita,sera}.webp` dosyaları 1280 × 720, `-dikey.webp` sürümleri 540 × 960 boyutundadır. Her yön için oyun yeniden çizildi. Görüntüler `RenderingServer.frame_post_draw` sonrasında doğrudan ana ekrandan WebP olarak kaydedildi. Eski üç sahne çizimi paket listesine dahil edilmez.

## Kontroller

Sunucu açıkken PowerShell üzerinden çalıştırın. Aşağıdaki yollar bu çalışma alanındaki Playwright kurulumunu kullanır.

```powershell
$env:NODE_PATH = "$PWD\.godot\webqa\node_modules"
$env:PLAYWRIGHT_BROWSERS_PATH = "$PWD\.godot\webqa\browsers"
node scripts/site_navigation.cjs --check
node tests/site_links.cjs 4176 --webkit
node tests/site_navigation.cjs 4176
node tests/site_gallery.cjs 4176 --webkit
node tests/site_poll.cjs
node tests/social.mjs
```

Galeri testi tüm dış istekleri engeller. Chromium ve WebKit ile yön değişikliği, galeri, ürün penceresi, eski marka bölümleri, UTM aktarımı ve form önizlemesi denetlenir. Gerçek cihaz kontrolü ayrıca yapılmalıdır.
