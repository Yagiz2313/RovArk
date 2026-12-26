# RovArk

Otomobil teknik özelliklerini, yakıt tüketimlerini, elektrikli menzil değerlerini ve referans fiyat kaynaklarını yan yana karşılaştırmak için hazırlanmış **Java 21 + Spring Boot 4** web ve PWA uygulaması.

Kullanıcı hesabı, ilan girişi veya satıcı/alıcı akışı yoktur; uygulama yalnızca araç verilerini harici açık kaynaklardan ve katalog dosyasından toplayıp arama, filtreleme ve 4 araca kadar yan yana karşılaştırma sunar.

## Özellikler

- **39 marka, 237 başlangıç modeli**: Sedan, Hatchback, SUV, Crossover, Station Wagon, Coupe, MPV ve Pick-up; Benzin, Dizel, Hibrit, Plug-in Hibrit, Elektrik ve LPG.
- **Canlı harici veri çekme**: OpenDataSoft EPA (47.500+ araç) üzerinden marka bazlı veya son model araç çekip veritabanına ekleme ve NHTSA vPIC üzerinden resmi model dizini sorgulama.
- **Çoklu filtreleme ve sıralama**: Marka, kasa tipi, yakıt, şanzıman, çekiş, fiyat aralığı, model yılı, minimum motor gücü ve anlık otomatik tamamlama araması.
- **4 araca kadar karşılaştırma**: En düşük fiyat, en yüksek güç, en düşük tüketim, en uzun menzil ve en geniş bagaj vurgusu + "Sadece farkları göster" filtresi.
- **Fiyat kaynakları görünümü**: Her model için referans fiyat kaynakları tablosu ve benzer araçlarla tek tıkla kıyaslama.
- **PWA desteği ve CSV dışa aktarma**: Mobil uyumlu arayüz, service worker önbellekleme ve tüm kataloğu CSV olarak indirme.

## Hızlı Başlangıç (Sıfır Kurulum — H2)

Varsayılan profilde gömülü H2 (MySQL uyumluluk modu, `./data/rovark`) ve Flyway kullanılır; ekstra veritabanı kurmadan doğrudan çalışır:

```bash
mvn spring-boot:run
```

Uygulama açıldığında:
- Web arayüzü: `http://localhost:8080`
- Swagger / OpenAPI: `http://localhost:8080/swagger-ui.html`
- Sağlık kontrolü: `http://localhost:8080/actuator/health`

## MySQL ile Çalıştırma

### Yerel MySQL

`.env.example` dosyasını `.env` olarak kopyalayıp bağlantı bilgilerini doldurun, ardından `mysql` profiliyle başlatın:

```bash
export DB_URL="jdbc:mysql://localhost:3306/rovark?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Europe/Istanbul"
export DB_USERNAME="rovark"
export DB_PASSWORD="guclu-bir-parola"

mvn spring-boot:run -Dspring-boot.run.profiles=mysql
```

### Docker Compose (Uygulama + MySQL 8.4)

```bash
cp .env.example .env
docker compose up --build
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

## Testler

```bash
mvn test
```
