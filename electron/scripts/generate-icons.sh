#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
SOURCE_PNG="$ROOT_DIR/AppIcon.icon/Assets/ClickLight-icon.png"
ASSET_DIR="$ROOT_DIR/electron/assets"
WORK_DIR="$(mktemp -d)"
ICONSET_DIR="$WORK_DIR/icon.iconset"
ICO_WORK_DIR="$WORK_DIR/ico"

trap 'rm -rf "$WORK_DIR"' EXIT

if [[ ! -f "$SOURCE_PNG" ]]; then
    echo "Missing source icon: $SOURCE_PNG" >&2
    exit 1
fi

mkdir -p "$ASSET_DIR" "$ICONSET_DIR" "$ICO_WORK_DIR"

sips -z 16 16 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_16x16.png" >/dev/null
sips -z 32 32 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_16x16@2x.png" >/dev/null
sips -z 32 32 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_32x32.png" >/dev/null
sips -z 64 64 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_32x32@2x.png" >/dev/null
sips -z 128 128 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_128x128.png" >/dev/null
sips -z 256 256 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_128x128@2x.png" >/dev/null
sips -z 256 256 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_256x256.png" >/dev/null
sips -z 512 512 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_256x256@2x.png" >/dev/null
sips -z 512 512 "$SOURCE_PNG" --out "$ICONSET_DIR/icon_512x512.png" >/dev/null
cp "$SOURCE_PNG" "$ICONSET_DIR/icon_512x512@2x.png"
iconutil -c icns "$ICONSET_DIR" -o "$ASSET_DIR/icon.icns"

for size in 16 24 32 48 64 128 256; do
    sips -z "$size" "$size" "$SOURCE_PNG" --out "$ICO_WORK_DIR/icon-${size}.png" >/dev/null
done

node "$ROOT_DIR/electron/scripts/pngs-to-ico.js" \
    "$ASSET_DIR/icon.ico" \
    "$ICO_WORK_DIR/icon-16.png" \
    "$ICO_WORK_DIR/icon-24.png" \
    "$ICO_WORK_DIR/icon-32.png" \
    "$ICO_WORK_DIR/icon-48.png" \
    "$ICO_WORK_DIR/icon-64.png" \
    "$ICO_WORK_DIR/icon-128.png" \
    "$ICO_WORK_DIR/icon-256.png"
