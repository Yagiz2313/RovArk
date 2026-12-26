@echo off
setlocal
cd /d "%~dp0.."

if not exist "android\keystore.properties" (
    echo [HATA] mobile\android\keystore.properties bulunamadi.
    echo.
    echo 1. Once kendi release anahtarini olustur:
    echo    cd mobile\android
    echo    keytool -genkey -v -keystore rovark-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias rovark
    echo.
    echo 2. keystore.properties.example dosyasini keystore.properties olarak kopyalayip sifreni yaz.
    echo 3. Ardindan bu komutu tekrar calistir.
    pause
    exit /b 1
)

echo [1/2] Web dosyalari Android projesine senkronize ediliyor...
call npm run sync:android
if errorlevel 1 exit /b 1

echo [2/2] Google Play Store icin imzali release AAB derleniyor...
cd android
call gradlew.bat bundleRelease
if errorlevel 1 exit /b 1

echo.
echo [BASARILI] Play Store paketi hazir:
echo %cd%\app\build\outputs\bundle\release\app-release.aab
echo.
pause
