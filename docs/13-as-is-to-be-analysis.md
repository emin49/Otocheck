# 13 — As-Is / To-Be Analizi

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2
> As-Is tespitleri ekip gözlemi ve sektör bilgisine dayanır; kullanıcı mülakatlarıyla doğrulanmalıdır ([03 §6 M-05](03-market-and-competitor-analysis.md)).

## 1. Bireyler arası alım-satım

### As-Is
```mermaid
flowchart LR
    A[İlan sitesinde arama] --> B[Telefon / mesajlaşma ile iletişim]
    B --> C[Sözlü pazarlık - kayıt yok]
    C --> D{Kapora?}
    D -- Evet --> E[Kapora havalesi - risk]
    D -- Hayır --> F[Ekspertiz firmasını alıcı ayrıca bulur]
    E --> F
    F --> G[Rapor PDF/kâğıt, WhatsApp ile paylaşım]
    G --> H[Belgeler fotoğrafla gönderilir]
    H --> I[Noter randevusu, masraflar notere gidince öğrenilir]
    I --> J[Satış]
```

### To-Be
```mermaid
flowchart LR
    A[OTOCHECK arama + değerleme] --> B[Teklif → işlem dosyası]
    B --> C[Kayıtlı pazarlık zinciri]
    C --> D[Ekspertiz kaydı + rapor dosyada]
    D --> E[Belgeler yetkili paylaşım + erişim logu]
    E --> F[Masraf hesabı önceden]
    F --> G[Ödeme/noter rehberi + beyan]
    G --> H[Çift onayla kapanış, ilan SOLD]
```

## 2. Boşluk analizi

| # | Alan | As-Is | To-Be | Kapanış yolu | Gereksinim |
|---|---|---|---|---|---|
| GAP-01 | Pazarlık kaydı | Sözlü, kanıtsız | Değiştirilemez teklif zinciri | Teklif modülü | FR-083, BR-005 |
| GAP-02 | Fiyat bilgisi | İlan fiyatlarına bakılarak sezgisel | Kaynak ve güvenilirliği açık aralık | Değerleme | FR-060–065 |
| GAP-03 | Süreç görünürlüğü | Taraflar hangi aşamada olduklarını bilmiyor | Durum makinesi + kontrol listesi + zaman çizelgesi | İşlem modülü | FR-085–087 |
| GAP-04 | Belge paylaşımı | Mesajlaşma uygulamaları, kalıcı ve kontrolsüz | Yetkili, süreli, loglu erişim | Doküman modülü | FR-100–107 |
| GAP-05 | Ekspertiz | Kopuk, rapor kaybolabilir | İşlem dosyasında, kaynak etiketli | Ekspertiz-lite | FR-121–123 |
| GAP-06 | Masraflar | Sürpriz | Tarihli tarifeyle tahmini döküm | Maliyet modülü | FR-180–183 |
| GAP-07 | Dolandırıcılık | Kapora ve sahte ilan riski | Doğrulanmış telefon, uyarılar, moderasyon, şikâyet | Çapraz | RSK-002 |
| GAP-08 | Galeri operasyonu | Tablo/defter, teklif takibi yok | Envanter, teklif kutusu, işlem listesi, ekip izinleri | Galeri paneli | FR-140–148 |
| GAP-09 | Ödeme güvencesi | Taraflar arası güven | **MVP'de kapanmaz**: rehberlik + beyan; ileride lisanslı ortak | Kapsam dışı (OQ-003) | C-10 |
| GAP-10 | Resmî kayıt doğrulama (EİDS, hasar kaydı) | Kullanıcı kendi sorgular | **MVP'de kapanmaz**: kullanıcı beyanı + yükleme, açık etiketleme | Kapsam dışı (OQ-001) | AS-002 |

## 3. Galeri satış süreci

| Adım | As-Is | To-Be |
|---|---|---|
| Stok girişi | Birden çok ilan sitesine ayrı ayrı | OTOCHECK envanteri (çoklu platform yayını kapsam dışı) |
| Teklif takibi | Telefon notları | Teklif kutusu + sorumlu ataması |
| Ekip yönetimi | Ortak hesap şifreleri | Bireysel hesaplar + izin setleri + audit |
| Satış takibi | Defter | İşlem listesi (MVP), satış hattı kanban (v1.1) |
| Raporlama | Elle | v1.1 raporlar |

## 4. Değişim etkisi ve benimseme riskleri

| Paydaş | Değişim | Direnç noktası | Önlem |
|---|---|---|---|
| Bireysel satıcı | Pazarlığın platformda yapılması | "Telefonla daha hızlı" | Mobil öncelikli, tek dokunuşla teklif yanıtı, bildirimler |
| Alıcı | Kayıt + telefon doğrulama | Sürtünme | Kayıtsız arama/değerleme/karşılaştırma; doğrulama yalnızca teklif anında |
| Galeri | Ekibin sisteme alışması | Ek iş yükü | Basit envanter, hızlı ilan sihirbazı, ücretsiz pilot |
| Ekspertiz firması | MVP'de sistem kullanıcısı değil | — | v1.1 portal; önce rapor PDF kabulü |
