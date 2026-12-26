<p align="center">
  <img src="docs/screenshots/00-rovark-marka-afisi.jpg" alt="ROVARK Marka Afişi" width="100%">
</p>

# ROVARK

Otomobil teknik özelliklerini, yakıt/elektrik maliyetlerini, menzil değerlerini ve referans fiyat kaynaklarını yan yana karşılaştırmak için hazırlanmış **Java 21 + Spring Boot 4** web, PWA ve Android/iOS mobil uygulaması.

Kullanıcı hesabı, ilan girişi veya satıcı/alıcı akışı yoktur; uygulama yalnızca araç verilerini katalogdan ve harici açık kaynaklardan toplayıp arama, filtreleme, puanlı araç bulma, maliyet hesaplama ve 4 araca kadar yan yana karşılaştırma sunar.

## Ekran ve Menü Görüntüleri

### Araç Kataloğu, Hızlı Kısayollar ve Favoriler (Açık Tema)
![RovArk Araç Kataloğu](docs/screenshots/01-katalog-masaustu.png)

### Petrol Koyu Tema (Dark Mode)
![RovArk Petrol Koyu Tema](docs/screenshots/02-katalog-koyu-tema.png)

### Bütçe ve Kullanıma Göre Araç Bulucu
![RovArk Araç Bulucu](docs/screenshots/03-arac-bulucu.png)

### Yan Yana Araç Karşılaştırma ve Performans Grafikleri
![RovArk Araç Karşılaştırma](docs/screenshots/04-karsilastirma.png)

### Taşıt Kredisi ve 5 Yıllık Yakıt / EV Amorti Hesaplayıcısı
![RovArk Maliyet Hesaplayıcıları](docs/screenshots/05-hesaplayicilar.png)

### Araç Detayı ve Referans Fiyat Kaynakları
![RovArk Araç Detayı](docs/screenshots/06-arac-detay.png)

### Veri Kaynakları ve Canlı API Senkronizasyonu
![RovArk Veri Kaynakları](docs/screenshots/07-veri-kaynaklari.png)

### Telefonda Aç (QR Kod) ve Mobil Görünüm

| Telefonda Aç (QR & PWA) | Mobil Uygulama Görünümü |
| :---: | :---: |
| <img src="docs/screenshots/08-telefonda-ac-qr.png" alt="RovArk Telefonda Aç QR Menüsü" width="460"> | <img src="docs/screenshots/09-mobil-gorunum.png" alt="RovArk Mobil Görünüm" width="260"> |

## Özellikler

- **39 marka, 237 başlangıç modeli (gerçek model fotoğraflarıyla)**: Sedan, Hatchback, SUV, Crossover, Station Wagon, Coupe, MPV ve Pick-up; Benzin, Dizel, Hibrit, Plug-in Hibrit, Elektrik ve LPG.
- **Petrol mavisi RV kurumsal kimlik ve Açık / Koyu Tema**: Üst çubuktan tek tıkla geçiş yapılabilen ve tercihi tarayıcıda saklayan açık / koyu petrol teması.
- **Bütçe ve Kullanıma Göre Araç Bulucu**: Bütçe, kullanım önceliği (ekonomi, aile & uzun yol, elektrikli menzil, performans, 4x4), kasa ve şanzıman tercihlerine göre tüm kataloğu puanlayıp en uyumlu ilk 6 modeli çıkarır ve tek tıkla ilk 3 öneriyi karşılaştırmaya gönderir.
- **Taşıt Kredisi ve 5 Yıllık Yakıt / EV Maliyet Hesaplayıcısı**: Katalogdan herhangi bir araç için KKDF (%15) + BSMV (%15) dahil/hariç aylık taksit hesabı ile iki aracın yıllık enerji gideri ve 5 yıllık toplam sahip olma maliyeti (amorti süresi) kıyaslaması.
- **4 araca kadar görsel grafikli karşılaştırma**: Fiyat, motor gücü, bagaj hacmi ve 0–100 km/s karşılaştırma çubuk grafikleri, en iyi değer vurgusu, "Sadece farkları göster", paylaşılabilir karşılaştırma bağlantısı kopyalama ve Yazdır / PDF desteği.
- **Favorilerim, Son İncelenenler ve Hızlı Filtre Kısayolları**: Tek tıkla Elektrikli, Hibrit, SUV, 1.5M Altı, 4x4, 200+ HP ve Favorilerim filtreleri; favori araçları doğrudan karşılaştırmaya aktarma.
- **Canlı harici veri çekme**: OpenDataSoft EPA (47.500+ araç) üzerinden marka bazlı veya son model araç çekip veritabanına ekleme ve NHTSA vPIC üzerinden resmi model dizini sorgulama.
- **Bilgisayar + Telefon erişimi**: Tek tıkla yerel başlatma, aynı Wi-Fi'de QR kodla telefonda açma, ana ekrana kurulabilir PWA ve doğrudan kurulabilir Android APK (`v1.2.0`).

## 1. Bilgisayarda (Local) Çalıştırma

Varsayılan profilde gömülü H2 (MySQL uyumluluk modu, `./data/rovark`) ve Flyway kullanılır; ekstra veritabanı kurmadan çalışır.

### Windows
Kök dizindeki `baslat.bat` dosyasına çift tıkla (veya terminalden `mvn spring-boot:run`).

### macOS / Linux
```bash
./baslat.sh
```

Uygulama açıldığında:
- Bilgisayar: `http://localhost:8080` *(8080 doluysa `mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8081` ile farklı portta açılabilir)*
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

### Yöntem B — Doğrudan Android Uygulaması (APK v1.2.1 — API 36)
- Hazır derlenmiş imzalı APK dosyasını doğrudan indirip Android telefonuna kurabilirsin (önceki sürümün üzerine doğrudan güncelleme olarak kurulur): [`downloads/RovArk-android.apk`](https://github.com/Yagiz2313/RovArk/raw/main/downloads/RovArk-android.apk)
- Uygulama, 237 araçlık tüm kataloğu ve gerçek araç görsellerini içinde taşır; internet veya bilgisayarın açık olması gerekmeden çevrimdışı çalışır.
- Canlı EPA/NHTSA senkronizasyonu için uygulama içindeki **Veri → Mobil Uygulama Sunucu Bağlantısı** alanına bilgisayarının Wi-Fi adresini (`http://192.168.x.x:8080`) veya yayınladığın sunucu adresini yazabilirsin.
- **Google Play Store'a yüklemek için:** Hazır mağaza görselleri, gizlilik politikası ve imzalı `.aab` üretim rehberi [`docs/play-store/PLAY_STORE_REHBERI.md`](docs/play-store/PLAY_STORE_REHBERI.md) içinde bulunur.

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
