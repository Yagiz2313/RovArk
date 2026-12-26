#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f "android/keystore.properties" ] && [ -z "${ROVARK_STORE_FILE:-}" ]; then
  echo "HATA: mobile/android/keystore.properties bulunamadi."
  echo ""
  echo "1. Release anahtarini olustur:"
  echo "   cd mobile/android && keytool -genkey -v -keystore rovark-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias rovark"
  echo "2. keystore.properties.example dosyasini keystore.properties olarak kopyalayip sifreni yaz."
  exit 1
fi

echo "[1/2] Web dosyalari Android projesine senkronize ediliyor..."
npm run sync:android

echo "[2/2] Google Play Store icin imzali release AAB derleniyor..."
cd android
./gradlew bundleRelease

echo ""
echo "BASARILI: $(pwd)/app/build/outputs/bundle/release/app-release.aab"
