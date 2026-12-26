# ROVARK — Google Play Store Yayınlama Rehberi ve Hazır Materyaller

Bu klasör (`docs/play-store/`), RovArk Android uygulamasını (`com.ra.rovark`, API 36 / Android 16) Google Play Console'a yüklerken gereken tüm görselleri, metinleri, politika cevaplarını ve release `.aab` imzalama adımlarını içerir.

---

## 1. Hazır Görsel Dosyalar (`docs/play-store/`)

| Play Console Alanı | Dosya | Ölçü |
| :--- | :--- | :--- |
| Uygulama Simgesi | `icon-512x512.png` | `512 × 512 px` (PNG) |
| Özellik Grafiği (Feature Graphic) | `feature-graphic-1024x500.png` | `1024 × 500 px` (PNG) |
| Telefon Ekran Görüntüsü 1 (Katalog) | `phone-01-katalog-acik.png` | `1080 × 1975 px` |
| Telefon Ekran Görüntüsü 2 (Koyu Tema) | `phone-02-katalog-koyu.png` | `1080 × 1975 px` |
| Telefon Ekran Görüntüsü 3 (Araç Bulucu) | `phone-03-arac-bulucu.png` | `1080 × 1975 px` |
| Telefon Ekran Görüntüsü 4 (Karşılaştırma) | `phone-04-karsilastirma.png` | `1080 × 1975 px` |
| Telefon Ekran Görüntüsü 5 (Hesaplayıcılar) | `phone-05-hesapla.png` | `1080 × 1975 px` |
| Telefon Ekran Görüntüsü 6 (Araç Detayı) | `phone-06-arac-detay.png` | `1080 × 1975 px` |

---

## 2. Gizlilik Politikası URL'sini Ücretsiz Aktif Et (GitHub Pages)

Gizlilik politikası sayfası `docs/privacy-policy.html` içinde Türkçe ve İngilizce olarak hazırdır.

1. GitHub'da **Yagiz2313/RovArk → Settings → Pages** sayfasına gir.
2. **Build and deployment → Source** altında **Deploy from a branch** seç.
3. Branch olarak **`main`**, klasör olarak **`/docs`** seç ve **Save** butonuna bas.
4. 1–2 dakika içinde gizlilik politikası adresin aktif olur:
   - **`https://yagiz2313.github.io/RovArk/privacy-policy.html`**
5. Bu bağlantıyı Google Play Console → **Uygulama İçeriği → Gizlilik Politikası** alanına yapıştır.

---

## 3. İmzalı Release `.aab` Dosyasını Oluşturma (Windows / macOS / Linux)

Play Store `.apk` değil, yalnızca senin gizli keystore anahtarınla imzalanmış **`.aab` (Android App Bundle)** dosyasını kabul eder.

### Adım A — Tek Seferlik İmza Anahtarı Oluştur (`.jks`)
> **ÖNEMLİ:** Oluşturduğun `rovark-release.jks` dosyasını ve şifresini güvenli bir yere yedekle (Google Drive / USB). Kaybedersen gelecekte güncelleme yayınlayamazsın. `.gitignore` bu dosyaları otomatik olarak GitHub'dan korur.

Terminal / PowerShell içinde `mobile/android` klasörüne girip çalıştır:
```bash
keytool -genkey -v -keystore rovark-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias rovark
```

### Adım B — `keystore.properties` Dosyasını Hazırla
`mobile/android/keystore.properties.example` dosyasını **`mobile/android/keystore.properties`** adıyla kopyala ve kendi şifreni yaz:
```properties
storeFile=rovark-release.jks
storePassword=SENIN_SIFREN
keyAlias=rovark
keyPassword=SENIN_SIFREN
```

### Adım C — İmzalı `.aab` Üret
- **Windows:** `mobile/scripts/build-release-aab.bat` dosyasına çift tıkla (veya terminalden `.\mobile\scripts\build-release-aab.bat`).
- **macOS / Linux:** `./mobile/scripts/build-release-aab.sh`
- **Android Studio (alternatif):** `mobile/android` klasörünü aç → **Build → Generate Signed App Bundle / APK → Android App Bundle**.

Oluşan dosya:
`mobile/android/app/build/outputs/bundle/release/app-release.aab`

Bu `.aab` dosyasını Play Console'a yükle.

---

## 4. Kopyala-Yapıştır Mağaza Metinleri (Play Console)

### Uygulama Adı (En fazla 30 karakter)
```text
ROVARK - Araç Karşılaştırma
```

### Kısa Açıklama (En fazla 80 karakter)
```text
237+ otomobilin teknik verisi, yan yana karşılaştırma, araç bulucu ve hesaplama.
```

### Tam Açıklama (Türkçe)
```text
ROVARK; 39 marka ve 237'den fazla otomobil modelinin teknik verilerini, gerçek model görsellerini, referans fiyat kaynaklarını ve kullanım maliyetlerini tek ekranda incelemeniz ve yan yana karşılaştırmanız için hazırlanmış bağımsız bir otomotiv analiz uygulamasıdır.

Üyelik, hesap girişi, reklam veya ilan karmaşası olmadan doğrudan araç verilerine odaklanır ve dahili kataloğu sayesinde internet bağlantısı olmadan da hızlıca çalışır.

ÖNE ÇIKAN ÖZELLİKLER

• 39 Marka ve 237+ Güncel Model
Sedan, Hatchback, SUV, Crossover, Station Wagon, Coupe, MPV ve Pick-up kasalarında Benzin, Dizel, Hibrit, Plug-in Hibrit, Elektrik ve LPG motor seçenekleri.

• 4 Araca Kadar Görsel Grafikli Karşılaştırma
Seçtiğiniz araçları en düşük fiyat, motor gücü, 0-100 km/s hızlanma, yakıt/elektrik tüketimi, WLTP menzili, bagaj hacmi ve Euro NCAP güvenliği dahil 25+ teknik kriterde yan yana kıyaslayın. En iyi değerler otomatik vurgulanır, "Sadece farkları göster" filtresiyle ayrışan noktaları anında görebilirsiniz.

• Bütçe ve Kullanıma Göre Araç Bulucu
Maksimum bütçenizi, kullanım önceliğinizi (ekonomi, aile ve uzun yol, elektrikli menzil, performans veya 4x4), kasa ve şanzıman tercihinizi seçin; ROVARK tüm kataloğu teknik verilerle puanlayıp size en uyumlu ilk 6 modeli çıkarsın.

• Taşıt Kredisi ve 5 Yıllık Yakıt / EV Amorti Hesaplayıcısı
Katalogdan seçtiğiniz herhangi bir araç için KKDF (%15) ve BSMV (%15) dahil/hariç aylık taksit tutarını hesaplayın. İki farklı aracı (örneğin Benzinli ve Elektrikli) yıllık kilometrenize ve güncel yakıt/kWh fiyatlarına göre 5 yıllık toplam sahip olma maliyetiyle karşılaştırın.

• Favoriler, Son İncelenenler ve Petrol Koyu Tema
Beğendiğiniz araçları favorilere ekleyin, tek tıkla favorilerinizi karşılaştırın ve göz yormayan Açık / Petrol Koyu Tema arasında anında geçiş yapın.

Not: Uygulamadaki fiyat ve teknik veriler bilgilendirme ve karşılaştırma amaçlıdır; satış veya ilan aracılığı yapılmaz.
```

### Kategori ve Etiketler
- **Uygulama / Oyun:** Uygulama
- **Ücretsiz / Ücretli:** Ücretsiz
- **Kategori:** Otomobil ve Araçlar (Auto & Vehicles)

---

## 5. Play Console Politika Formu Cevapları

### Veri Güvenliği (Data Safety)
- Uygulamanız gerekli kullanıcı veri türlerinden herhangi birini topluyor veya paylaşıyor mu? → **Hayır**

### Uygulama Erişimi (App Access)
- Uygulamanın bazı bölümlerine erişim kısıtlı mı? → **Tüm işlevlere özel erişim gerekmeden ulaşılabilir**

### Reklamlar (Ads)
- Uygulamam reklam içeriyor mu? → **Hayır, uygulamam reklam içermiyor**

### İçerik Derecelendirme (IARC)
- Kategori: **Yardımcı Program, Üretkenlik, İletişim veya Diğer**
- Şiddet / Cinsellik / Küfür / Kumar / Kullanıcılar arası etkileşim / Konum paylaşımı / Dijital ürün satışı → Hepsi **Hayır** (sonuç: **PEGI 3 / Herkes**)

### Hedef Kitle (Target Audience)
- **13–15, 16–17, 18 ve üzeri** seçilebilir (çocuklara özel uygulama değildir → "Çocukların ilgisini çekebilir mi?" sorusuna **Hayır**).

---

## 6. Kişisel Hesaplarda Kapalı Test (12 Test Kullanıcısı / 14 Gün)

Yeni bir kişisel Play Console hesabı kullanıyorsan:
1. **Test → Kapalı Test (Closed Testing)** kanalına `app-release.aab` dosyasını yükle ve incelemeye gönder.
2. En az **12** (garanti olması için 15–16) kişinin Gmail adresini test listesine ekle.
3. Google'ın verdiği test katılım bağlantısını bu kişilere gönder; herkesin teste katılıp uygulamayı yüklemesi ve **14 gün kesintisiz** testten çıkmaması gerekir.
4. 14 gün sonunda Play Console ana ekranındaki **Üretim Erişimine Başvur** formunu doldurup gönder; onaylanınca sürümü **Üretim (Production)** kanalına yayınla.
