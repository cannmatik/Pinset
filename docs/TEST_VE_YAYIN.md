# Test, yayın ve geri alma

[Devir](README.md) · [Son doğrulama ve açık işler](DURUM.md) · [Video kaynakları](MEDYA.md)

## Tıklama, kaydırma ve uzun oyun testi

[18 Aralık bulguları ve beklenen hatalar](QA_DEVIR.md) · [Windows çalıştırıcısı](../tests/Run-UXAudit.ps1) · [Ölçümler](../tests/ui_audit.gd)

Kök klasördeki PowerShell’den aynı oturumda çalıştır. İlk örnek kişisel kayda dokunmadan yeni bir `.godot/ux-<kimlik>` klasörü açar. Başka bir Godot kurulumu için `-Engine` yolunu ver. `first` ve `reload` aynı profilin iki farklı sürecidir. `reload` tek başına başlatılmaz. Bir hata bulunursa betik diğer boyutları çalıştırdıktan sonra hata kodu verir. Otomatik çalıştırmada hatayı yutma. Her komutun çıktısının ilk satırındaki klasörü sakla.

```powershell
$sizes = '390x844','360x740','768x1024','844x390','1280x720','1920x1080'
& ./tests/Run-UXAudit.ps1 -Sizes $sizes
```

Aşağıdakiler bağımsız, hedefli koşulardır. `-Screenshots` görüntü üretebilen Godot sürücüsünü kullanır. Varsayılan başsız mod daha hızlıdır. Ayrı ekran görüntüsü koşusu için `layout` ve kampanyayı ayır.

```powershell
& ./tests/Run-UXAudit.ps1 -Sizes 390x844,360x740 -Phases anchor -Screenshots
& ./tests/Run-UXAudit.ps1 -Sizes 390x844,1280x720 -Phases layout -Screenshots
& ./tests/Run-UXAudit.ps1 -Sizes 390x844,360x740,768x1024 -Phases campaign -ProbeDelay -Screenshots
& ./tests/Run-UXAudit.ps1 -Sizes 390x844 -Phases campaign -ReopenBoard
& ./tests/Run-UXAudit.ps1 -Sizes 1280x720,1920x1080,844x390 -Phases campaign
& ./tests/Run-UXAudit.ps1 -Sizes 1280x720 -Phases soak,cycles
```

`node tests/report_ux.cjs ".godot/ux-<kimlik>"` ile ilgili dizindeki logları `summary.json` olarak özetle. Karşılaştırırken aynı boyut, aynı faz, aynı sürüm ve aynı başlangıç durumunu kullan. Raporlayan betik test çalıştırıcısının çıkış kodunun yerini tutmaz. `AUDIT_END` eksikse, `BLOCK`, `ERROR` veya `FINDING` varsa raporu incele.

| Kayıt | Nasıl yorumlanır? |
|---|---|
| `RACK` ve `SHOCK_RECT` | Aşama, yüzde, açık mı, diskte açık mı, rehber, duraklama, kasa, ustalık, açılan raflar ve kart etiketleri. Konum mantıksal birimdir. |
| `CLICK` | Başarılı hedef kontrolünden sonraki sıra, gün, düğüm yolu, metin, x, y. Dinamik düğüm numaraları kalıcı kimlik değildir. |
| `TARGET` | Ekran, etiket, en, boy, merkez ilk görünümde mi, kaydırınca hedef bulundu mu, yaklaşık ekran ölçüsü, son nokta ve üstteki kontrol. |
| `SCREEN` | Panel, kontrol sayısı, kaçırılan merkezler, en uzun kaydırma oranı ve panel dikdörtgeni. |
| `MISS` ve `AFTER_90` | Erişilemeyen düğme ve `-ProbeDelay` ile 90 kare sonraki konumu. `-ReopenBoard` farklı bir kullanım yoludur. |
| `SOAK` ve `CYCLES` | Hızlandırılmış model sınamaları. Birincisi zaman sınırını zorlar, ikincisi yapay stok ve tahsilatla borç ve yeniden açılışı sınar. |

Her değişiklikte ilk raf ve panel testini, yeni içerik veya kayıt değişiminde tüm kampanya ile uzun dönem kontrollerini çalıştır. Kaynakta `rg -n '\.pressed\.connect\(' scripts autoload -g '*.gd'` ile yeni eylemleri tara. Her yeni ekrana `layout` durumu ve en az bir gerçek giriş yolu ekle. Kapalı, açık, elde yetersiz mal, kapatıp açma, ikinci basış ve süre geçişini düşünüp ilgili sonuçları kaydet. İşlemden sonraki bakiyeyi ve kayıt yüklemesini kontrol et. Tek bir yeşil kampanya tüm dalları temsil etmez.

### Chrome’da dışa aktarılmış oyunu deneme

`tests/web_ux.cjs` Chrome ve Playwright Core kullanır. Yerel dışa aktarım klasörü içinde `index.html`, JS, PCK ve WASM bulunmalı. Yerel sunucu yalnız 127.0.0.1’de ve geçici bir portta çalışır. Her senaryo yeni bağlam açar. Dış bağlantılar engellenir. Gerçek hesapla giriş yapılmaz.

```powershell
npm install --prefix .godot/webqa --no-save playwright-core@1.66.1
$before = $env:NODE_PATH
try {
    $env:NODE_PATH = "$PWD/.godot/webqa/node_modules"
    $web = "$HOME/Downloads/Pinset-v1.5.0-Ses2"
    node tests/web_ux.cjs $web --control
    node tests/web_ux.cjs $web --edge
    node tests/web_ux.cjs $web
} finally { $env:NODE_PATH = $before }
```

`--control` ilk açılıştaki alt hedefi dener. `--edge` aynı noktayı kapatıp açtıktan sonra, ardından yeni merkezi dener. Parametresiz koşu yeniden açılmış pencerenin merkezini kullanır. `.godot/web-ux-<zaman>` içindeki 03, 05, 06 ve 09 görsellerini karşılaştır. 09’da aynı rafta büyüme sürmeli. Bu adım sabit koordinatlı görsel kontroldür. Sıfır çıkış kodu tek başına görüntünün doğru olduğunu göstermez. CSS koordinatları 390×844 ve 1280×720 için seçildi. Görsel değişirse önce ekranları denetle, sonra gerekli koordinatı güncelle.

## Windows’ta yalıtılmış doğrulama

Godot 4.8 Standard, PowerShell 5.1 veya üstü ve proje kökü kullanılır. İlk içe aktarmayı [ana sayfadaki adımlarla](../README.md) tamamla. Düzenleyiciden kişisel kayıtla test betiklerini başlatma. `reset_save_for_debug` çağıran senaryolar kendi kullanıcı alanını sıfırlar. Her koşuya yeni `APPDATA` atanır. Aşağıdaki denetim hem çıkış koduna hem logdaki bitiş işaretine bakar.

```powershell
$godot = "$HOME/Desktop/Godot_v4.8-stable_win64.exe"
$original = $env:APPDATA
if (!(Test-Path -LiteralPath $godot) -or !(Test-Path -LiteralPath 'project.godot')) {
    throw 'Godot yolu veya proje dizini yanlış'
}
$cases = @(
    @{id='core'; args='--headless res://tests/TestRunner.tscn'; ok='PASSED=[1-9][0-9]* FAILED=0'},
    @{id='intro'; args='--resolution 1280x720 --script res://tests/intro_paths.gd'; ok='^CHECK_END 0$'},
    @{id='mentor-wide'; args='--resolution 1696x954 --script res://tests/mentor_paths.gd'; ok='^CHECK_MENTOR true$'},
    @{id='mentor-phone'; args='--resolution 390x844 --script res://tests/mentor_paths.gd'; ok='^CHECK_MENTOR true$'},
    @{id='guide'; args='--resolution 540x960 --script res://tests/guide_paths.gd'; ok='^CHECK_END [1-9][0-9]* failures 0$'},
    @{id='flow'; args='--resolution 540x960 --script res://tests/flow_paths.gd'; ok='^CHECK_END 0$'},
    @{id='campaign'; args='--headless --fixed-fps 60 --resolution 1280x720 --script res://tests/campaign_paths.gd'; ok='^CAMPAIGN_OK'}
)
$folder = '.godot/qa-' + [guid]::NewGuid()
try {
    foreach ($case in $cases) {
        $env:APPDATA = Join-Path $PWD "$folder/$($case.id)"
        New-Item -ItemType Directory -Force -Path $env:APPDATA | Out-Null
        $log = "$folder/$($case.id).log"
        $options = "--path . --log-file $log " + $case.args + " -- --isolated-test"
        $result = Start-Process -FilePath $godot -ArgumentList $options -WindowStyle Hidden -PassThru -Wait
        if ($result.ExitCode -or !(Test-Path -LiteralPath $log) -or
            !(Select-String -LiteralPath $log -Pattern $case.ok -Quiet) -or
            (Select-String -LiteralPath $log -Pattern '^(SCRIPT ERROR|ERROR|BLOCK)|^CHECK_.* false$' -Quiet)) {
            throw "Kontrol başarısız — $log"
        }
        Write-Output "Geçti — $log"
    }
} finally {
    $env:APPDATA = $original
}
```

| Betik | Kapsam ve sınırlar |
|---|---|
| [TestRunner](../tests/TestRunner.tscn) | Ekonomi, ekipman, eski kayıtlar, mahalle ve hikâye kuralları. [Harita kontrolleri](../tests/CheckNeighborhoods.gd) bu testlerden çağrılır. |
| [Açılış](../tests/intro_paths.gd) | İlk giriş, çift tıklama, yarıda kapatma, eski kayıt, ses sırası, tekrar izleme, yeni oyun koruması |
| [Raisa](../tests/mentor_paths.gd) | İkinci tesis kurulumu, İşçiler’den geçiş, resmin görünür alanda oluşu, beş görünüm, üç ses, sekme değişimi ve kapatma. Gizli test penceresine odak bildirimi verir. |
| [Rehber](../tests/guide_paths.gd) | Yanlış tıklamalar, karantina, sağlıklı komşu raf, borç teklifi, mentor panosu, oda kilitleri ve altı zeminde hareket |
| [Sahne akışı](../tests/flow_paths.gd) | Raf, iklim, depo, kamera, kilitler, hikâye, makine, veresiye, gecikme ve yeniden açma. Hedef durumu kurmak için oyun değerleri değiştirilir. |
| [Temiz kampanya](../tests/campaign_paths.gd) | Yeni kayıtla gerçek arayüz düğmelerine basma ve bırakma olayları gönderir. Beklerken olağan simülasyon güncellemelerini hızlandırır. Para, stok ve ilerleme eklemez. |

Kampanya mevcut kayıt veya atlanmış açılış bulursa durur. `STORY` satırında altı bölge de 5, toplam 100 olmalı. `CAMPAIGN_OK` satırı ve sıfır çıkış kodu gerekir. Tıklama ve gün sayısını sabit bir değere kilitleme. Bu koşu normal hızdaki oyun süresini ölçmez. `.godot/qa_shots` görüntüleri sonraki testlerde değişebilir.

## Yayın adayı

Godot sürümüyle eşleşen web dışa aktarma şablonlarını kur. Node.js ve Netlify CLI yalnızca ilgili kalite ve dağıtım araçları için gereklidir. Web önayarı `Web (HTML5 Single-Thread WASM)`. Yatay ve dikey **açılış** MP4’leri kullanılır. Bağımsız Reels kendi önizleme sayfasında kalır.

```powershell
$source = "$HOME/Downloads"
$wide = Join-Path $source 'Pinset-v1.5-intro-1080p.mp4'
$story = Join-Path $source 'Pinset-v1.5-Story.mp4'
$out = Join-Path $source ('Pinset-Web-' + [guid]::NewGuid())
foreach ($file in @($wide, $story)) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Video eksik — $file" }
}
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/export_web.ps1 -OutDir $out -IntroVideo $wide -StoryVideo $story
if ($LASTEXITCODE) { throw 'Dışa aktarma başarısız' }
$files = @('index.html','index.js','index.wasm','index.pck','intro/index.html',
    'Pinset-v1.5-intro.mp4','Pinset-v1.5-Story.mp4','Rifki.mp3','Pinset-acilis.mp3',
    'pinset-splash.png','pinset-font.ttf','og-image.png')
foreach ($file in $files) {
    $p = Join-Path $out $file
    if (!(Test-Path -LiteralPath $p -PathType Leaf) -or (Get-Item -LiteralPath $p).Length -eq 0) {
        throw "Paket eksik — $file"
    }
}
Get-FileHash -LiteralPath (Join-Path $out 'index.pck')
```

`GODOT_FREE_OK` başlık ve görünür web metninin denetimidir. Konsol, ses ve oynanış için tarayıcı testi gerekir. `$env:TEMP/pinset_web_export.log` dosyasında betik hatalarını ara. `-SkipExport` yalnızca önceden doğru üretilmiş paketin marka dosyaları ve HTML denetimi için uygundur. `netlify.toml` varsayılanı `builds/web/publish` olduğu için aday dizinini her komutta açıkça seç.

## Önizleme ve elle kabul

Önce yetkili Netlify hesabında `netlify status` ile proje adının `pinset` olduğunu doğrula. Son başarılı üretim dağıtımının kimliğini kaydet.

```powershell
$site = '879834e3-ea68-499a-9ff6-697d64cac387'
$path = New-Item -ItemType Directory -Force .netlify/internal/db/migrations
Copy-Item -Path netlify/database/migrations/* -Destination $path.FullName -Recurse -Force
node tests/panel.mjs
node tests/web_release.cjs "$out/publish" --interrupt
node tests/web_handoff.cjs "$out/publish"
netlify deploy --no-build --dir="$out/publish" --functions=netlify/functions --site $site --message "PİNSET web önizleme"
```

1. Önizleme URL’sini temiz profilde aç. Başlık, simge, kapak, dosya boyutu, ağ yanıtları, JavaScript ve motor hata kayıtlarına bak. Boş önbellekle ve ikinci açılışta dene.
2. Telefonda ilk ekranda bir süre bekle. **Oyuna başla** görünüyorsa dokun. İlk sahne aynı kalmalı, anlatıcı baştan başlamalı. Ekranı kilitleyip dön, başka sekmeye geçip gel. Tekrar dinle, ikinci sahnede Raisa devrini ve müzik seviyesini kontrol et.
3. Yeni ve eski kayıtta devam et. İlk hasat, satış, haritaya dönüş, Sude takibi, Defter, Karakterler → İşçiler → Raisa geçişini dene. Yatay ve dikeyde portre, alt düğmeler ve kaydırma alanları görünür olsun.
4. Kişisel hesap kullanmadan test hesabıyla bulut geri yükleme, çakışma ve ağ kesintisini ayrı sınamak gerekir. İki hesaba ait kayıtların birbirine geçmemesini kontrol et.
5. `/intro/` sayfasında iki video ve ses bağlantılarını kontrol et. Telefonun indirdiği dosya MP4 olmalı. Web çalışma dizininde test, log, .env, ham ses, dahili hikâye belgesi veya yerel kullanıcı verisi bulunmamalı.

## Canlıya alma ve geri dönüş (Güncel R2 Hibrit + Sosyal Stüdyo Hattı)

Üretim paketlemesi her zaman **`https://cdn.pinsetmantar.com`** (`pinset-game-assets`) hibrit CDN yapısıyla yapılır. `*.r2.dev` Türkiye ISP engeli nedeniyle canlıda kesinlikle kullanılmaz. API anahtarı, OAuth token'ı veya R2 gizli anahtarları HTML'e, Git'e veya dokümanlara yazılmaz (yalnızca ortam değişkenleri / yerel `.env` kullanılır).

### 1. Paylaşım kartları

`sharp` modülünü `.godot/webqa/node_modules` altından kullanan üretici, web ve oyun kartlarını aynı logo çiziminden hazırlar. Kaynakları değiştirdikten sonra paketlemeden önce aşağıdaki komutları çalıştırın.

```powershell
node scripts/render_site_og.cjs
node scripts/render_site_og.cjs --check
python -X utf8 scripts/brand_catalog.py
python -X utf8 scripts/brand_catalog.py --check
```

Web paketini hazırladıktan sonra `node tests/site_og.cjs`, yayından sonra `node tests/site_og.cjs https://pinsetmantar.com` çalıştırın. Test HTML içindeki Open Graph ve X etiketlerini, PNG boyutlarını ve sunulan dosyaları denetler. Yönetim paneli ve kayıt aktarımı paylaşım kartı içermez.

### 2. Sosyal Stüdyo (`/admin/#social`) Derleme ve Yayın Senkronizasyonu

```powershell
Push-Location web/admin/social-studio
npm run build
Pop-Location
Copy-Item -Force web/admin/studio-app.js, web/admin/studio-app.css builds/web/publish/admin/
```

*(Not: `scripts/pack_web.cjs` çalıştırıldığında `web/admin/studio-app.js` ve `studio-app.css` otomatik olarak `builds/web/publish/admin/` altına kopyalanır.)*

### 3. Hibrit Web Paketleme ve Cloudflare R2 Yükleme

```powershell
$env:ASSET_BASE_URL = 'https://cdn.pinsetmantar.com'
$env:EXCLUDE_HEAVY_FROM_PUBLISH = '1'
node scripts/pack_web.cjs builds/web

# R2 oyun parçaları (SHA-256 doğrulama + kuru prova, ardından gerçek yükleme)
node scripts/upload_r2.mjs builds/web/r2-upload-manifest.json --dry-run
node scripts/upload_r2.mjs builds/web/r2-upload-manifest.json

# R2 sosyal medya / marka görselleri (--only-branding, --force, --dry-run bayrakları)
node scripts/upload_social_r2.mjs --dry-run
node scripts/upload_social_r2.mjs --only-branding --dry-run
node scripts/upload_social_r2.mjs --only-branding --force
node scripts/upload_social_r2.mjs
```

### 4. Yerel Önizleme (`http://127.0.0.1:4175/`)

```powershell
node scripts/preview_local.mjs 4175
# Varsayılan port 4173; bu komut http://127.0.0.1:4175/ üzerinde site, /game/, /intro/, /admin/ ve mock API önizler.
```

### 5. Web / Node ve İzole Godot Doğrulama Komutları

```powershell
# Node / Backend / Paket Kontrolleri
node tests/social.mjs
node tests/panel.mjs
node tests/web_handoff.cjs builds/web/publish

# İzole APPDATA ile Godot Kontrolleri
$godot = "$HOME/Desktop/Godot_v4.8-stable_win64.exe"
$old = $env:APPDATA
$tmp = Join-Path $env:TEMP ("pinset-test-" + [guid]::NewGuid())
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
    $env:APPDATA = $tmp
    & $godot --headless --path . --quit-after 300 res://scenes/TestRunner.tscn
    & $godot --headless --path . -s tests/guide_paths.gd -- --isolated-test
    & $godot --headless --path . -s tests/flow_paths.gd -- --isolated-test
    & $godot --headless --path . -s tests/campaign_paths.gd -- --isolated-test
} finally {
    $env:APPDATA = $old
    Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $tmp
}

# UX Düzen ve Dokunmatik Hedef Denetimi
.\scripts\Run-UXAudit.ps1 -Sizes 360x740,390x844,1280x720 -Phases layout
```

### 6. Netlify Üretim Dağıtımı (`--skip-functions-cache`)

Yetkili yayın adımında önizlemeyi geçen **aynı** `builds/web/publish` klasörünü kullan. Netlify CLI'da fonksiyon önbelleği kaynaklı **`422 no records matched`** hatasını önlemek için `--skip-functions-cache` bayrağı eklenir:

```powershell
npx.cmd netlify deploy --prod --dir=builds/web/publish --skip-functions-cache
if ($LASTEXITCODE) { throw 'Yayın başarısız' }
curl.exe -fsSI https://pinsetmantar.com/
curl.exe -fsSI https://pinsetmantar.com/game/
curl.exe -fsSI https://pinsetmantar.com/admin/
curl.exe -fsSI https://pinsetmantar.com/intro/
```

*(Önceki doğrudan dağıtım örneği, tarihsel kayıt: `netlify deploy --prod --no-build --dir="$out/publish" --functions=netlify/functions --site $site --message "PİNSET web sürümü"`.)*

Netlify’da dağıtımın hazır olduğunu doğrula. PCK parçalı sunulur. Canlı `index.html` içindeki `release.chunks` sırasıyla parçaları birleştirip SHA-256 değerini yerel adayla karşılaştır. [Son yayın ve Firebase kontrollerini](PINSET_FIREBASE_QA.md) tekrarla. Sürüm defterine tarih, kimlik, test sonucu ve açık riski ekle.

Kritik hata varsa yeni yayımlamayı durdur. Netlify’da **Deploys** içinden son doğrulanmış tam oyun dağıtımını seç ve önce kalıcı önizleme adresini kontrol et. **Publish deploy** ile o sürüme dön. Yalnız video içeren dağıtımı seçme. Üretim alan adında oyunu, kayıt uyumunu ve intro bağlantılarını yeniden sına. Dağıtımı geri almak oyuncu kayıtlarını veya Firestore kurallarını geri almaz. Eski sürüm yeni kayıt alanlarını koruyamıyorsa geri dönüş öncesi kayıt yazma riskini değerlendir.
