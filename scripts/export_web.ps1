# PINSET - Web build + marka dosyalari + "Godot-free" dogrulama betigi (Windows PowerShell 5.1 uyumlu)
# Kullanim:
#   powershell -ExecutionPolicy Bypass -File scripts\export_web.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\export_web.ps1 -SkipExport     (yalnizca kopyala + dogrula)
param(
	[string]$GodotExe = "$HOME\Desktop\Godot_v4.8-stable_win64.exe",
	[string]$PresetName = "Web (HTML5 Single-Thread WASM)",
	[string]$OutDir = "",
	[string]$IntroVideo = "",
	[string]$StoryVideo = "",
	[switch]$SkipExport
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$outDir = if ($OutDir -ne "") { $OutDir } else { Join-Path $root "builds\web" }
$outDir = [IO.Path]::GetFullPath($outDir)
$indexHtml = Join-Path $outDir "index.html"
$logFile = Join-Path $env:TEMP "pinset_web_export.log"

function Fail([string]$msg) {
	Write-Host ("HATA: " + $msg) -ForegroundColor Red
	exit 1
}

# 1) Godot headless web export
if (-not $SkipExport) {
	if (-not (Test-Path $GodotExe)) { Fail ("Godot bulunamadi: " + $GodotExe) }
	New-Item -ItemType Directory -Force -Path $outDir | Out-Null
	Write-Host "Web export basliyor..." -ForegroundColor Cyan
	$stage = Join-Path $root (".godot\web-source-" + [guid]::NewGuid())
	node (Join-Path $PSScriptRoot "prepare_web.cjs") $stage
	if ($LASTEXITCODE) { Fail "Web kopyasi olusturulamadi" }
	$prepare = Start-Process -FilePath $GodotExe -ArgumentList ('--headless --path "{0}" --import --log-file "{1}"' -f $stage, "$stage\import.log") -Wait -PassThru -WindowStyle Hidden
	if ($prepare.ExitCode -ne 0) { Fail "Import: $stage\import.log" }
	$argStr = ('--headless --path "{0}" --export-release "{1}" "{2}" --log-file "{3}"' -f $stage, $PresetName, $indexHtml, $logFile)
	$p = Start-Process -FilePath $GodotExe -ArgumentList $argStr -Wait -PassThru -WindowStyle Hidden
	if ($p.ExitCode -ne 0) { Fail ("Export basarisiz (EXIT=" + $p.ExitCode + "). Log: " + $logFile) }
	if (-not (Test-Path $indexHtml)) { Fail "builds\web\index.html olusmadi." }
	if (Select-String -Path $logFile -Pattern 'SCRIPT ERROR|^ERROR: (?!Window 0 spawned at invalid position:|Could not create child process:.*adb\.exe)' -Quiet) { Fail "Export hatasi: $logFile" }
	if ((Split-Path -Parent $stage) -eq (Join-Path $root ".godot") -and (Split-Path -Leaf $stage) -match '^web-source-[0-9a-f-]{36}$') {
		Remove-Item -LiteralPath $stage -Recurse -Force
	}
	Write-Host "Export tamam." -ForegroundColor Green
}

if (-not (Test-Path $indexHtml)) { Fail "builds\web\index.html yok (once export calistirin)." }

if ($IntroVideo -and $StoryVideo) {
	$introDir = Join-Path $outDir "intro"
	New-Item -ItemType Directory -Force -Path $introDir | Out-Null
	Copy-Item -LiteralPath (Join-Path $root "web\intro.html") -Destination (Join-Path $introDir "index.html") -Force
	Copy-Item -LiteralPath (Join-Path $root "assets\audio\voice\rifki_intro.mp3") -Destination (Join-Path $outDir "Rifki.mp3") -Force
	Copy-Item -LiteralPath $StoryVideo -Destination (Join-Path $outDir "Pinset-v1.5-Story.mp4") -Force
}
if ($IntroVideo) {
	Copy-Item -LiteralPath $IntroVideo -Destination (Join-Path $outDir "Pinset-v1.5-intro.mp4") -Force
	Copy-Item -LiteralPath (Join-Path $root "assets\audio\voice\narrator_0.mp3") -Destination (Join-Path $outDir "Pinset-acilis.mp3") -Force
}

# 2) Marka / ikon / splash / OG kopyalari
$iconSrc = Join-Path $root "icon.png"
$ogSrc = Join-Path $root "assets\ui\pinset_thumbnail_og.png"
$splashSrc = Join-Path $root "assets\ui\pinset_boot_splash.png"
$fontSrc = Join-Path $root "assets\fonts\Jersey20-Regular.ttf"

foreach ($f in @($iconSrc, $ogSrc, $splashSrc)) {
	if (-not (Test-Path $f)) { Fail ("Kaynak dosya eksik: " + $f) }
}

$ogDst = Join-Path $outDir "og-image.png"
Copy-Item -LiteralPath $ogSrc -Destination $ogDst -Force
$ogVersion = (Get-FileHash -LiteralPath $ogSrc -Algorithm SHA256).Hash.Substring(0,10).ToLowerInvariant()
Copy-Item $splashSrc (Join-Path $outDir "pinset-splash.png") -Force
Copy-Item $iconSrc (Join-Path $outDir "favicon.png") -Force
Copy-Item $iconSrc (Join-Path $outDir "apple-touch-icon.png") -Force
Copy-Item $iconSrc (Join-Path $outDir "index.icon.png") -Force
Copy-Item $iconSrc (Join-Path $outDir "index.apple-touch-icon.png") -Force
if (Test-Path (Join-Path $outDir "index.png")) {
	Copy-Item $splashSrc (Join-Path $outDir "index.png") -Force
}
if (Test-Path $fontSrc) {
	Copy-Item $fontSrc (Join-Path $outDir "pinset-font.ttf") -Force
}
Write-Host "Marka dosyalari kopyalandi (og-image, pinset-splash, favicon, apple-touch-icon, font)." -ForegroundColor Green

Add-Type -AssemblyName System.Drawing
$icon = [Drawing.Image]::FromFile($iconSrc)
$small = New-Object Drawing.Bitmap(192,192)
$gfx = [Drawing.Graphics]::FromImage($small)
try {
	$gfx.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
	$gfx.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
	$gfx.DrawImage($icon, 0, 0, 192, 192)
	$small.Save((Join-Path $outDir "icon-192.png"), [Drawing.Imaging.ImageFormat]::Png)
} finally { $gfx.Dispose(); $small.Dispose(); $icon.Dispose() }

# App icons, immutable runtime and verified game chunks.
node (Join-Path $PSScriptRoot "pack_web.cjs") $outDir
if ($LASTEXITCODE) { Fail "Web paketleme basarisiz" }

# 3) Godot-free dogrulama (gorunur metin, <title>, hata mesajlari)
$html = Get-Content -Raw -Encoding UTF8 $indexHtml

$titleMatch = [regex]::Match($html, "<title>(.*?)</title>", "Singleline")
if (-not $titleMatch.Success) { Fail "<title> bulunamadi." }
$title = $titleMatch.Groups[1].Value
if ($title -match "(?i)godot") { Fail ("<title> icinde Godot geciyor: " + $title) }

# script ve style bloklarini cikar, kalan isaretlemede (gorunur metin + meta + alt) Godot aranir
$markup = [regex]::Replace($html, "<script[\s\S]*?</script>", "")
$markup = [regex]::Replace($markup, "<style[\s\S]*?</style>", "")
$markup = [regex]::Replace($markup, "<link[^>]*id=""-gd-engine-icon""[^>]*>", "")
if ($markup -match "(?i)godot") {
	$hit = [regex]::Match($markup, "(?i).{0,40}godot.{0,40}").Value
	Fail ("Gorunur isaretlemede 'Godot' gecti: " + $hit)
}

# Hata / bildirim metinleri (script icinde kullaniciya gosterilen string'ler)
$scripts = [regex]::Matches($html, "<script>([\s\S]*?)</script>")
foreach ($m in $scripts) {
	$js = $m.Groups[1].Value
	$strings = [regex]::Matches($js, "'((?:[^'\\]|\\.)*)'")
	foreach ($s in $strings) {
		$val = $s.Groups[1].Value
		if ($val -match "(?i)godot" -and $val -match "\s") {
			Fail ("Kullaniciya gosterilebilecek metinde Godot gecti: " + $val)
		}
	}
}

foreach ($must in @(
	"og:url"" content=""https://pinsetmantar.com/game/""",
	"og:image"" content=""https://pinsetmantar.com/game/og-image.png?v=$ogVersion""",
	"og:image:width"" content=""1200""",
	"og:image:height"" content=""630""",
	"og:locale"" content=""tr_TR""",
	"twitter:card"" content=""summary_large_image""",
	"theme-color"" content=""#24170E""",
	"rel=""icon"" type=""image/png"" href=""/game/favicon.png?v=6""",
	"rel=""apple-touch-icon"" href=""/game/apple-touch-icon.png?v=6"""
)) {
	if ($html.IndexOf($must) -lt 0) { Fail ("Meta/etiket eksik: " + $must) }
}

$ogSize = (Get-Item (Join-Path $outDir "og-image.png")).Length
Write-Host ("OG gorseli: " + [math]::Round($ogSize / 1024) + " KB (1200x630)") -ForegroundColor Green
Write-Host ("<title>: " + $title) -ForegroundColor Green
Write-Host "GODOT_FREE_OK: gorunur metin, title ve hata mesajlarinda Godot yok; OG/Twitter/favicon etiketleri tam." -ForegroundColor Green
exit 0
