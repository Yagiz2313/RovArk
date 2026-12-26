# RovArk

Otomobil teknik özelliklerini, yakıt tüketimlerini, elektrikli menzil değerlerini ve referans fiyat kaynaklarını yan yana karşılaştırmak için hazırlanmış **Java 21 + Spring Boot 4** web, PWA ve Android/iOS mobil uygulaması.

Kullanıcı hesabı, ilan girişi veya satıcı/alıcı akışı yoktur; uygulama yalnızca araç verilerini katalogdan ve harici açık kaynaklardan toplayıp arama, filtreleme ve 4 araca kadar yan yana karşılaştırma sunar.

## Ekran ve Menü Görüntüleri

### Araç Kataloğu ve Sol Filtre Menüsü
![RovArk Araç Kataloğu](docs/screenshots/01-katalog-masaustu.png)

### Araç Detayı ve Fiyat Kaynakları
![RovArk Araç Detayı](docs/screenshots/02-arac-detay.png)

### Yan Yana Araç Karşılaştırma Menüsü
![RovArk Araç Karşılaştırma](docs/screenshots/03-karsilastirma.png)

### Veri Kaynakları ve Canlı API Senkronizasyonu
![RovArk Veri Kaynakları](docs/screenshots/04-veri-kaynaklari.png)

### Telefonda Aç (QR Kod ve PWA Kurulum Menüsü)
![RovArk Telefonda Aç QR Menüsü](docs/screenshots/05-telefonda-ac-qr.png)

### Mobil Görünüm ve Mobil Filtre Menüsü

| Mobil Katalog ve Alt Menü | Mobil Filtre Menüsü |
| :---: | :---: |
| <img src="docs/screenshots/06-mobil-gorunum.png" alt="RovArk Mobil Görünüm" width="320"> | <img src="docs/screenshots/07-mobil-filtre-menusu.png" alt="RovArk Mobil Filtre Menüsü" width="320"> |

## Özellikler

- **39 marka, 237 başlangıç modeli**: Sedan, Hatchback, SUV, Crossover, Station Wagon, Coupe, MPV ve Pick-up; Benzin, Dizel, Hibrit, Plug-in Hibrit, Elektrik ve LPG.
- **Canlı harici veri çekme**: OpenDataSoft EPA (47.500+ araç) üzerinden marka bazlı veya son model araç çekip veritabanına ekleme ve NHTSA vPIC üzerinden resmi model dizini sorgulama.
- **Çoklu filtreleme ve sıralama**: Marka, kasa tipi, yakıt, şanzıman, çekiş, fiyat aralığı, model yılı, minimum motor gücü ve anlık arama önerileri.
- **4 araca kadar karşılaştırma**: En düşük fiyat, en yüksek güç, en düşük tüketim, en uzun menzil ve en geniş bagaj vurgusu + "Sadece farkları göster" filtresi.
- **Bilgisayar + Telefon erişimi**: Tek tıkla yerel başlatma, aynı Wi-Fi'de QR kodla telefonda açma, ana ekrana kurulabilir PWA ve doğrudan kurulabilir Android APK (`mobile/`).

## 1. Bilgisayarda (Local) Çalıştırma

Varsayılan profilde gömülü H2 (MySQL uyumluluk modu, `./data/rovark`) ve Flyway kullanılır; ekstra veritabanı kurmadan çalışır.

### Windows
Kök dizindeki `baslat.bat` dosyasına çift tıkla (veya terminalden `mvn spring-boot:run`).

### macOS / Linux
```bash
./baslat.sh
```

Uygulama açıldığında:
- Bilgisayar: `http://localhost:8080`
- Swagger / OpenAPI: `http://localhost:8080/swagger-ui.html`
- Sağlık kontrolü: `http://localhost:8080/actuator/health`

## 2. Telefonda Açma ve Kurma

### Yöntem A — Aynı Wi-Fi'de QR Kod + PWA (Android ve iPhone)
1. Bilgisayarında `baslat.bat` veya `./baslat.sh` ile uygulamayı başlat.
2. Üst menüdeki **Telefonda Aç** butonuna tıkla.
3. Ekrandaki QR kodu telefon kamerasıyla okut (bilgisayar ve telefon aynı Wi-Fi ağında olmalı).
4. **Uygulama olarak ana ekrana ekle:**
   - **Android (Chrome):** Menü → *Uygulamayı yükle / Ana ekrana ekle*
   - **iPhone (Safari):** Paylaş → *Ana Ekrana Ekle*

### Yöntem B — Doğrudan Android Uygulaması (APK)
- Hazır derlenmiş imzalı APK dosyasını doğrudan indirip Android telefonuna kurabilirsin: [`downloads/RovArk-android.apk`](https://github.com/Yagiz2313/RovArk/raw/main/downloads/RovArk-android.apk)
- Uygulama, 237 araçlık tüm kataloğu ve görselleri içinde taşır; internet veya bilgisayarın açık olması gerekmeden çevrimdışı çalışır.
- Canlı EPA/NHTSA senkronizasyonu için uygulama içindeki **Veri Kaynakları → Mobil Uygulama Sunucu Bağlantısı** alanına bilgisayarının Wi-Fi adresini (`http://192.168.x.x:8080`) veya yayınladığın sunucu adresini yazabilirsin.

### Android / iOS Paketini Kendin Derlemek İçin (`mobile/`)
```bash
cd mobile
npm install
npm run build:apk
```
Üretilen APK dosyası `mobile/android/app/build/outputs/apk/debug/app-debug.apk` altında oluşur. iOS için macOS üzerinde Xcode ile `npx cap add ios && npm run sync:ios && npx cap open ios` çalıştırılabilir.

## 3. MySQL ve Docker ile Çalıştırma

```bash
cp .env.example .env
docker compose up --build
```

Yerel MySQL kullanmak için:
```bash
export DB_URL="jdbc:mysql://localhost:3306/rovark?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Europe/Istanbul"
export DB_USERNAME="rovark"
export DB_PASSWORD="guclu-bir-parola"

mvn spring-boot:run -Dspring-boot.run.profiles=mysql
```

## Temel API Uç Noktaları

| Yöntem | Yol | Açıklama |
| :--- | :--- | :--- |
| `GET` | `/api/cars` | Çoklu filtreli ve sayfalı araç araması |
| `GET` | `/api/cars/{id}` | Araç detayı, fiyat kaynakları ve benzer modeller |
| `GET` | `/api/cars/slug/{slug}` | Slug ile araç detayı |
| `GET` | `/api/cars/filters` | Marka, kasa, yakıt, vites, çekiş sayıları ve fiyat/yıl sınırları |
| `GET` | `/api/cars/suggest?q=...` | Anlık arama önerileri |
| `GET` | `/api/cars/export/csv` | Kataloğu UTF-8 CSV olarak indirir |
| `GET` | `/api/compare?ids=1,2,3` | 4 araca kadar teknik karşılaştırma ve en iyi değerler |
| `GET` | `/api/market/status` | Katalog özet sayıları ve son senkronizasyon geçmişi |
| `POST` | `/api/market/sync?make=BMW&limit=20` | OpenDataSoft EPA üzerinden canlı araç verisi çeker |
| `GET` | `/api/market/nhtsa-models?make=Toyota` | NHTSA vPIC resmi model listesini getirir |
| `GET` | `/api/system/access-info` | Bilgisayar ve yerel Wi-Fi telefon erişim adreslerini döner |

## Testler

```bash
mvn test
```
