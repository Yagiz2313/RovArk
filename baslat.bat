@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo ============================================
echo   RovArk - Arac Karsilastirma Uygulamasi
echo ============================================
echo.

where java >nul 2>nul
if errorlevel 1 (
    echo [HATA] Java 21 bulunamadi. Lutfen JDK 21 kurup tekrar deneyin.
    pause
    exit /b 1
)

set "PORT=8080"
set "LAN_IP="
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /i "IPv4"') do (
    if not defined LAN_IP (
        set "RAW_IP=%%A"
        set "RAW_IP=!RAW_IP: =!"
        if not "!RAW_IP!"=="127.0.0.1" set "LAN_IP=!RAW_IP!"
    )
)

echo Bilgisayar adresi : http://localhost:%PORT%
if defined LAN_IP (
    echo Telefon adresi    : http://!LAN_IP!:%PORT%  ^(ayni Wi-Fi aginda^)
)
echo.
echo Uygulama baslatiliyor... Durdurmak icin Ctrl+C tuslarina basin.
echo.

start "" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:%PORT%"

if exist "target\rovark.jar" (
    java -jar target\rovark.jar
) else (
    where mvn >nul 2>nul
    if errorlevel 1 (
        echo [HATA] Maven ^(mvn^) bulunamadi ve target\rovark.jar hazir degil.
        echo Maven kurduktan sonra tekrar calistirin veya GitHub Releases'tan hazir JAR indirin.
        pause
        exit /b 1
    )
    mvn spring-boot:run
)

endlocal
