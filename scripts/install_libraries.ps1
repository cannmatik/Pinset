$ErrorActionPreference = "Stop"
Write-Host "=== PINSET Tam Cross-Platform Proje — MCP ve Godot 4.8 Eklenti Kurulumu ===" -ForegroundColor Yellow
Write-Host "Not: Tum 40 karakter/harita gorseli, 27 piksel UI dokusu, Turkce piksel fontlar ve 28 ekipmanlik arastirma verisi projeye DAHILDIR!"

if (Get-Command uv -ErrorAction SilentlyContinue) {
    Write-Host "[1/2] godot-ai MCP (v4.6.2+) kuruluyor..."
    uv tool install --upgrade "godot-ai>=4.6.2"
} else {
    Write-Warning "uv bulunamadi. PowerShell icinde irm https://astral.sh/uv/install.ps1 | iex calistirabilirsiniz."
}

New-Item -ItemType Directory -Force -Path "addons" | Out-Null
$addons = @(
    @{ Name = "godot_ai"; Repo = "https://github.com/hi-godot/godot-ai.git"; Sub = "addons/godot_ai" },
    @{ Name = "pandora"; Repo = "https://github.com/bitbrain/pandora.git"; Sub = "addons/pandora" },
    @{ Name = "controller_icons"; Repo = "https://github.com/rsubtil/controller_icons.git"; Sub = "addons/controller_icons" },
    @{ Name = "phantom_camera"; Repo = "https://github.com/ramokz/phantom-camera.git"; Sub = "addons/phantom_camera" },
    @{ Name = "godot_state_charts"; Repo = "https://github.com/derkork/godot-statecharts.git"; Sub = "addons/godot_state_charts" },
    @{ Name = "AsepriteWizard"; Repo = "https://github.com/viniciusgerevini/godot-aseprite-wizard.git"; Sub = "addons/AsepriteWizard" },
    @{ Name = "gut"; Repo = "https://github.com/bitwes/Gut.git"; Sub = "addons/gut" }
)

Write-Host "[2/2] Godot 4.8 eklentileri indiriliyor..."
foreach ($a in $addons) {
    $dest = Join-Path "addons" $a.Name
    if (Test-Path $dest) { continue }
    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("pinset_" + [System.Guid]::NewGuid().ToString())
    git clone --depth 1 $a.Repo $tmp 2>$null
    $srcSub = Join-Path $tmp $a.Sub
    if (Test-Path $srcSub) {
        Copy-Item -Recurse -Force $srcSub $dest
        Write-Host "  + addons/$($a.Name) kuruldu."
    }
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
Write-Host "=== Hazir! Klasoru dogrudan Godot 4.8 ve Google Antigravity ile acabilirsiniz. ===" -ForegroundColor Green
