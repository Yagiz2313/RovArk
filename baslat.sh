#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-8080}"

if ! command -v java >/dev/null 2>&1; then
  echo "Hata: Java 21 bulunamadi. Lutfen JDK 21 kurup tekrar deneyin."
  exit 1
fi

LAN_IP=""
if command -v hostname >/dev/null 2>&1; then
  LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
fi
if [ -z "$LAN_IP" ] && command -v ipconfig >/dev/null 2>&1; then
  LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
fi

echo ""
echo "============================================"
echo "  RovArk - Arac Karsilastirma Uygulamasi"
echo "============================================"
echo "  Bilgisayar : http://localhost:${PORT}"
if [ -n "$LAN_IP" ]; then
  echo "  Telefon    : http://${LAN_IP}:${PORT} (ayni Wi-Fi agi)"
fi
echo ""

(
  sleep 4
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://localhost:${PORT}" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "http://localhost:${PORT}" >/dev/null 2>&1 || true
  fi
) &

if [ -f "target/rovark.jar" ]; then
  exec java -jar target/rovark.jar
elif command -v mvn >/dev/null 2>&1; then
  exec mvn spring-boot:run
else
  echo "Hata: Maven (mvn) bulunamadi ve target/rovark.jar mevcut degil."
  exit 1
fi
