#!/usr/bin/env bash
set -euo pipefail

echo "=== PİNSET Tam Cross-Platform Proje — MCP ve Godot 4.8 Eklenti Kurulumu ==="
echo "Not: Tüm 40 Nano Banana 3 görseli, 27 piksel UI dokusu, Türkçe piksel fontlar ve araştırma veri tabanları projeye ZATEN DAHİLDİR!"

if command -v uv >/dev/null 2>&1; then
  echo "[1/2] godot-ai MCP (v4.6.2+) kuruluyor..."
  uv tool install --upgrade "godot-ai>=4.6.2"
else
  echo "[UYARI] 'uv' bulunamadı. Kurmak için: curl -LsSf https://astral.sh/uv/install.sh | sh"
fi

mkdir -p addons
echo "[2/2] Önerilen Godot 4.8 eklentileri (Pandora, Controller Icons, PhantomCamera, StateCharts, AsepriteWizard, GUT) indiriliyor..."

clone_addon() {
  local repo_url="$1"
  local branch="$2"
  local subpath="$3"
  local target_name="$4"
  if [ -d "addons/$target_name" ]; then
    echo "  -> addons/$target_name zaten mevcut."
    return
  fi
  local tmp_dir
  tmp_dir="$(mktemp -d)"
  if git clone --depth 1 --branch "$branch" "$repo_url" "$tmp_dir" >/dev/null 2>&1 || git clone --depth 1 "$repo_url" "$tmp_dir" >/dev/null 2>&1; then
    if [ -d "$tmp_dir/$subpath" ]; then
      cp -R "$tmp_dir/$subpath" "addons/$target_name"
      echo "  ✓ addons/$target_name kuruldu."
    fi
  fi
  rm -rf "$tmp_dir"
}

clone_addon "https://github.com/bitbrain/pandora.git" "godot-4" "addons/pandora" "pandora"
clone_addon "https://github.com/rsubtil/controller_icons.git" "master" "addons/controller_icons" "controller_icons"
clone_addon "https://github.com/ramokz/phantom-camera.git" "main" "addons/phantom_camera" "phantom_camera"
clone_addon "https://github.com/derkork/godot-statecharts.git" "main" "addons/godot_state_charts" "godot_state_charts"
clone_addon "https://github.com/viniciusgerevini/godot-aseprite-wizard.git" "master" "addons/AsepriteWizard" "AsepriteWizard"
clone_addon "https://github.com/bitwes/Gut.git" "main" "addons/gut" "gut"

echo "Steam yayını için Godot Editör -> AssetLib içinden 'GodotSteam' GDExtension paketini indirebilirsiniz."
echo "=== Hazır! Bu klasörü doğrudan Godot 4.8 ve Google Antigravity ile açın. ==="
