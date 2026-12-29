#!/bin/bash
# Construit « La chochonade.app » : autonome (Python inclus), puces Apple et Intel.
# Prérequis : bun, uv, clang (xcode-select --install), .dist à jour.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="La chochonade"
APP="$ROOT/release/staging/$APP_NAME.app"
RES="$APP/Contents/Resources"
CACHE="$ROOT/release/cache"
VERSION="$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$ROOT/package.json")"

PY_TAG=20261215
PY_VERSION=3.12.16
PY_SHA_arm64=608715a9847420a9928bdf8d2fb8138b85fdd688880a5f957c25513160597255
PY_SHA_x86_64=c6383b7e07bfda82bde259e716b1a66b57e794601bc883c4a60a14d5685fa995

echo "📦 $APP_NAME v$VERSION"
[ -f "$ROOT/.dist/index.html" ] || { echo "❌ .dist absent — lance : npm run build"; exit 1; }
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$RES/app/static" "$CACHE"

# --- Programme (jamais de données ni de fichiers .env) ---
for d in api database services .dist; do
    rsync -a --exclude __pycache__ --exclude '*.pyc' --exclude '*.db' --exclude '.env*' "$ROOT/$d" "$RES/app/"
done
cp "$ROOT"/static/logo_marion*.png "$RES/app/static/"
cp "$ROOT"/{franck_server.py,config.py,crypto_utils.py,BUILD_STAMP.json,CHANGELOG.md} "$RES/app/"
[ ! -f "$ROOT/perso.json" ] || cp "$ROOT/perso.json" "$RES/app/"

# --- Python autonome, un par type de puce ---
add_python() {
    local arch="$1" triple="$2" sha="$3" file="$CACHE/python-$PY_VERSION-$1.tar.gz" dest="$RES/python-$1"
    [ -f "$file" ] || curl -fsSL -o "$file" \
        "https://github.com/astral-sh/python-build-standalone/releases/download/$PY_TAG/cpython-$PY_VERSION%2B$PY_TAG-$triple-apple-darwin-install_only_stripped.tar.gz"
    echo "$sha  $file" | shasum -a 256 -c - >/dev/null || { echo "❌ Python $arch : somme de contrôle invalide"; return 1; }
    mkdir -p "$dest"
    tar -xzf "$file" -C "$dest" --strip-components 1
    uv pip install -q --target "$dest/lib/python3.12/site-packages" --python-version 3.12 \
        --python-platform "$triple-apple-darwin" --only-binary :all: -r "$ROOT/packaging/macos/requirements.lock"
    rm -rf "$dest"/{include,share} "$dest"/lib/{tcl*,tk*,itcl*,thread*,libtcl*,libtk*} \
        "$dest"/lib/python3.12/{idlelib,tkinter,turtledemo,ensurepip,test} "$dest"/lib/python3.12/lib-dynload/_tkinter*
    find "$dest" -name __pycache__ -type d -prune -exec rm -rf {} +
}
add_python arm64 aarch64 "$PY_SHA_arm64" & P1=$!
add_python x86_64 x86_64 "$PY_SHA_x86_64" & P2=$!
wait "$P1"; wait "$P2"

# --- La cuisine (service local en TypeScript, compilé) ---
(cd "$ROOT/cuisine" && bun install --frozen-lockfile >/dev/null)
for pair in arm64:arm64 x86_64:x64-baseline; do
    bun build "$ROOT/cuisine/server.ts" --compile --minify --target="bun-darwin-${pair#*:}" --outfile "$RES/cuisine-${pair%%:*}" >/dev/null
    codesign --force --sign "${SIGN_ID:--}" "$RES/cuisine-${pair%%:*}"
done

# --- Lanceur ---
clang -fobjc-arc -Wall -O2 -arch arm64 -arch x86_64 -mmacosx-version-min=13.0 -framework Cocoa \
    "$ROOT/packaging/macos/main.m" -o "$APP/Contents/MacOS/Chochonade"
cp "$ROOT/packaging/macos/setup.sh" "$RES/"
cp "$ROOT/public/icons/AppIcon.icns" "$RES/"
echo "$VERSION-$(date +%Y%m%d%H%M%S)" > "$RES/build-id"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key><string>Chochonade</string>
    <key>CFBundleIdentifier</key><string>ch.jvautomation.eonora-tech-os.app</string>
    <key>CFBundleName</key><string>$APP_NAME</string>
    <key>CFBundleDisplayName</key><string>$APP_NAME</string>
    <key>CFBundleVersion</key><string>$VERSION</string>
    <key>CFBundleShortVersionString</key><string>$VERSION</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleIconFile</key><string>AppIcon</string>
    <key>CFBundleDevelopmentRegion</key><string>fr</string>
    <key>LSMinimumSystemVersion</key><string>13.0</string>
    <key>NSHighResolutionCapable</key><true/>
    <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
    <key>NSDesktopFolderUsageDescription</key><string>Tes dossiers clients se trouvent sur le Bureau.</string>
    <key>NSDocumentsFolderUsageDescription</key><string>Pour ouvrir tes dossiers clients.</string>
    <key>NSDownloadsFolderUsageDescription</key><string>Pour retrouver les réglages de ton ancienne version.</string>
</dict>
</plist>
PLIST

# --- Signature locale (ad hoc). Avec un certificat Apple : SIGN_ID="Developer ID Application: …" ---
codesign --force --deep --sign "${SIGN_ID:--}" "$APP"
codesign --verify --deep --strict "$APP"
echo "✅ $APP"
