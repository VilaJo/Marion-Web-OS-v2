#!/bin/bash
# Met « La chochonade.app » dans un .dmg à envoyer à Marion.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="$ROOT/release/staging/La chochonade.app"
VERSION="$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$ROOT/package.json")"
DMG="$ROOT/release/LaChochonade-$VERSION.dmg"
DIR="$ROOT/release/dmg-root"

[ -d "$APP" ] || { echo "❌ Lance d'abord packaging/build_app_bundle.sh"; exit 1; }
rm -rf "$DIR" "$DMG"
mkdir -p "$DIR"
ditto "$APP" "$DIR/La chochonade.app"
cp "$ROOT/packaging/macos/LIRE EN PREMIER.txt" "$DIR/"
hdiutil create -volname "La chochonade" -srcfolder "$DIR" -ov -format ULMO "$DMG" >/dev/null
rm -rf "$DIR"
echo "✅ $DMG ($(du -h "$DMG" | cut -f1 | tr -d ' '))"
