# 09 — Kullanıcı Yolculukları

> Sürüm: v0.1 · Tarih: 2026-12-07

## UJ-01 — Alıcı: Keşiften işlemin tamamlanmasına (PER-01)

```mermaid
journey
    title Elif ilk aracını alıyor
    section Keşif
      Ana sayfada arama yapar: 4: Elif
      Filtreler ve sıralar: 4: Elif
      3 aracı favoriler ve karşılaştırır: 5: Elif
    section Değerlendirme
      Değerleme aralığını görür (veri kalitesi: ORTA): 4: Elif
      Hasar beyanını inceler: 3: Elif
    section Pazarlık
      Kayıt olur ve telefonunu doğrular: 3: Elif
      Teklif verir (işlem dosyası açılır): 4: Elif
      Karşı teklif alır ve kabul eder: 4: Elif, Satıcı
    section Ekspertiz
      Randevu kaydı oluşturur: 3: Elif
      Ekspertiz raporu yüklenir: 4: Elif
    section Belgeler ve masraf
      Ruhsat ve belge paylaşımı: 3: Elif, Satıcı
      Masraf hesaplayıcıyı kullanır: 5: Elif
    section Kapanış
      Ödeme ve noter rehberini izler: 4: Elif
      Ödemeyi beyan eder, işlemi tamamlandı olarak onaylar: 5: Elif, Satıcı
```

| Adım | Ekran | Sistem davranışı | Gereksinim |
|---|---|---|---|
| 1 | `/vehicles` | Filtreli arama, URL'de durum | FR-040–044 |
| 2 | `/vehicles/[id]` | Fotoğraflar, teknik bilgi, hasar beyanı ("kullanıcı beyanı" etiketiyle), değerleme konumu | FR-067 |
| 3 | `/compare` | 2–4 araç yan yana | FR-047 |
| 4 | `/register` | KVKK onayı, e-posta + telefon doğrulama | FR-001–003 |
| 5 | Teklif modalı | İşlem dosyası otomatik oluşur (NEGOTIATION), satıcıya bildirim | FR-080, FR-203 |
| 6 | `/app/transactions/[id]` | Teklif zinciri, kabul → fiyat kilidi | FR-083, FR-084 |
| 7 | İşlem → Ekspertiz sekmesi | Randevu kaydı, hatırlatma, rapor yükleme | FR-121–125 |
| 8 | İşlem → Belgeler | Yetkili paylaşım, erişim logu | FR-100–107 |
| 9 | İşlem → Masraflar | Tarihli tarife ile tahmini döküm | FR-181 |
| 10 | İşlem → Ödeme/Noter rehberi | Adımlar, uyarılar; beyan kaydı | FR-091, FR-092 |
| 11 | Tamamlama | İki taraf onayı → COMPLETED, ilan SOLD | FR-090, BR-015 |

**Hata/istisna yolları:** Satıcı teklifi reddeder (alıcı yeni teklif verebilir); teklif süresi dolar (EXPIRED); ekspertiz kötü çıkar → alıcı gerekçe ile iptal eder; ilan başka işlem nedeniyle RESERVED olur → alıcı bilgilendirilir.

## UJ-02 — Bireysel satıcı: İlan oluşturmadan satışa (PER-02)

| Adım | Ekran | Sistem davranışı | Gereksinim |
|---|---|---|---|
| 1 | `/valuation` | Aracının tahmini aralığını görür | FR-060–066 |
| 2 | `/app/listings/new` | Sihirbaz; her adım taslak kaydı | FR-020–025 |
| 3 | Önizleme → Onaya gönder | Zorunlu alan kontrolü (BR-001) → PENDING_APPROVAL | FR-026 |
| 4 | Bildirim | Moderatör onayı → ACTIVE (veya ret gerekçesi) | FR-027 |
| 5 | `/app/offers` | Gelen teklifleri görür, karşı teklif verir | FR-083 |
| 6 | İşlem detay | Durumu ilerletir; kontrol listesi | FR-085, FR-086 |
| 7 | Kapanış | Tamamlandı onayı → ilan SOLD | FR-090 |

## UJ-03 — Galeri: Onboarding ve günlük operasyon (PER-03, PER-04)

```mermaid
flowchart LR
    A[Kurumsal kayıt] --> B[Organizasyon profili]
    B --> C[Yetki belgesi, vergi levhası yükleme]
    C --> D{Admin incelemesi}
    D -- Onay --> E[VERIFIED rozeti]
    D -- Ret --> C
    E --> F[Çalışan davet + izin]
    F --> G[Envantere ilan ekleme]
    G --> H[Moderasyon]
    H --> I[Gelen teklifler kutusu]
    I --> J[Sorumlu çalışan ataması]
    J --> K[İşlem yönetimi]
    K --> L[Satış tamamlandı / stok raporu]
```

## UJ-04 — "Kendi anlaşmanı getir" (ilansız işlem)

1. Satıcı ve alıcı platform dışında anlaşmıştır.
2. Satıcı `/app/transactions/new` ile araç bilgilerini girip DRAFT işlem açar.
3. Alıcıyı e-posta/telefonla davet eder (FR-081).
4. Alıcı daveti kabul eder → işlem NEGOTIATION'a geçer (anlaşılan fiyat teklif olarak girilir, alıcı kabul eder).
5. Akış UJ-01 adım 7'den devam eder.

> Bu yolculuk, ilan hacmine ve EİDS sürecine bağımlı olmadan değer üretir (bkz. [03 §4](03-market-and-competitor-analysis.md)).

## UJ-05 — Admin: Moderasyon ve doğrulama (PER-06)

1. Panelde bekleyen ilan ve organizasyon doğrulama sayıları.
2. İlan kuyruğu: fotoğraf, alan tutarlılığı, fiyat anomalisi işareti (değerleme aralığının çok altı → dolandırıcılık şüphesi bayrağı [ÖNERİ]).
3. Onay/ret (şablon gerekçe) → satıcıya bildirim, audit log.
4. Organizasyon doğrulama: belgeler indirilir (erişim logu), onay/ret.

## UJ-06 — Destek: Şikâyet çözümü (PER-07)

1. Kullanıcı ilan/işlem/kullanıcı hakkında şikâyet oluşturur.
2. Şikâyet SUPPORT_AGENT'a atanır.
3. Temsilci gerekçe girerek işlem detayını görüntüler (break-glass, BR-026).
4. Çözüm notu, gerekirse admin'e eskalasyon (askıya alma, ilan kaldırma).
5. Kullanıcıya sonuç bildirimi.
