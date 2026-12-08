# 17 — Domain Modeli

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2

## 1. Bounded context'ler

OTOCHECK modüler monolitinde her NestJS modülü bir bounded context'e (veya alt context'e) karşılık gelir. Context'ler birbirinin tablolarına doğrudan erişmez (NFR-012); iletişim **public servis arayüzü** (senkron) veya **domain olayı** (asenkron, outbox) üzerinden yapılır.

| Context | Tür | Sorumluluk | Sahip olduğu aggregate'ler |
|---|---|---|---|
| Identity & Access | Generic/Supporting | Kimlik, oturum, doğrulama, rol/izin, rıza | `User`, `Session`, `Consent` |
| Organizations | Supporting | Galeri ve ekspertiz organizasyonları, üyelik, doğrulama | `Organization`, `Membership` |
| Catalog | Supporting | Marka/model/donanım/özellik referans verisi | `Brand` (Model, Trim alt varlık) |
| Inventory (Vehicles) | Core | Fiziksel araç ve hasar bilgisi, hassas kimlik alanları | `Vehicle` |
| Marketplace | Core | İlan yaşam döngüsü, görseller, moderasyon | `Listing` |
| Discovery | Supporting | Arama, favori, kayıtlı arama, karşılaştırma (okuma modeli) | `SavedSearch`, `Favorite` |
| Valuation | Core | Tahmini fiyat aralığı | `Valuation` |
| Deal (Transactions) | **Core — ana farklılaştırıcı** | İşlem dosyası, katılımcılar, teklif zinciri, durum makinesi, kontrol listesi | `Transaction` (Offer, Participant, ChecklistItem alt varlıklar) |
| Documents | Supporting | Belge, sürüm, erişim kontrolü ve logu | `Document` |
| Inspection | Supporting | Ekspertiz randevusu ve raporu | `InspectionAppointment` (Report alt varlık) |
| Costs | Supporting | Tarihli tarifeler ve masraf hesabı | `FeeSchedule`, `CostEstimate` |
| Notifications | Generic | Kanal bağımsız bildirim | `Notification` |
| Trust & Safety | Supporting | Şikâyet, moderasyon kayıtları | `Complaint` |
| Platform | Generic | Ayarlar, audit, outbox, entegrasyon logu | `SystemSetting`, `AuditLog` |

## 2. Context haritası

```mermaid
flowchart LR
    IAM[Identity & Access]
    ORG[Organizations]
    CAT[Catalog]
    VEH[Inventory / Vehicles]
    MKT[Marketplace]
    DSC[Discovery]
    VAL[Valuation]
    DEAL[Deal / Transactions]
    DOC[Documents]
    INS[Inspection]
    CST[Costs]
    NTF[Notifications]
    TS[Trust & Safety]
    PLT[Platform / Audit]

    ORG -->|kullanıcı kimliği| IAM
    VEH -->|trim referansı| CAT
    MKT -->|araç oluştur/oku| VEH
    MKT -->|org doğrulama durumu| ORG
    DSC -->|okuma modeli| MKT
    VAL -->|karşılaştırılabilir ilan sorgusu| MKT
    DEAL -->|ilan durumu komutları: reserve/sell/release| MKT
    DEAL -->|katılımcı org yetkisi| ORG
    INS -->|işlem bağlamı| DEAL
    INS -->|rapor belgesi| DOC
    DOC -->|erişim politikası sorgusu| DEAL
    CST -->|işlem fiyatı| DEAL
    DEAL -. olaylar .-> NTF
    MKT -. olaylar .-> NTF
    ORG -. olaylar .-> NTF
    DEAL -. olaylar .-> PLT
    TS -->|askıya alma komutu| IAM
```

İlişki tipleri: Marketplace ↔ Deal **customer/supplier** (Deal, ilan durumunu yalnızca Marketplace'in açık komutlarıyla değiştirir: `reserveForTransaction`, `markSold`, `releaseReservation`). Catalog → diğerleri **conformist** (paylaşılan referans).

## 3. Aggregate'ler ve değişmezler (invariants)

### 3.1 `Transaction` (Deal context)

| Öğe | Açıklama |
|---|---|
| Kök | `Transaction` |
| Alt varlıklar | `Participant`, `Offer`, `ChecklistItem`, `Note`, `Invitation`, `StatusChange` |
| Değer nesneleri | `Money(amount: Decimal, currency: 'TRY')`, `TransactionStatus`, `ReferenceCode` |
| Kimlik | UUIDv7 + insan okur referans `OTC-YYYY-NNNNNN` |

**Değişmezler:**
- INV-T01: Tam olarak bir BUYER ve bir SELLER katılımcı (DRAFT'ta karşı taraf davet bekleyebilir).
- INV-T02: Durum değişikliği yalnızca `TRANSACTION_TRANSITIONS` haritasıyla (BR-006).
- INV-T03: Aynı anda en fazla bir PENDING teklif (BR-019).
- INV-T04: `agreedPrice` yalnızca ACCEPTED bir teklif varsa doludur ve `acceptedOfferId` ile tutarlıdır.
- INV-T05: Terminal durumlar (COMPLETED, CANCELLED) değiştirilemez; terminal işlemde yeni teklif/not/belge eklenemez (belge görüntüleme serbest).
- INV-T06: COMPLETED için iki tarafın `completionConfirmedAt` değeri dolu olmalı.
- INV-T07: Geçiş ön koşulu olan zorunlu kontrol listesi maddeleri tamamlanmış olmalı (FR-086).
- INV-T08: Teklif tutarı > 0 ve kayıt sonrası değiştirilemez (BR-005, BR-018).

**Komutlar → olaylar:**

| Komut | Yetkili | Olay(lar) |
|---|---|---|
| `openFromListing(listing, buyer, amount)` | Alıcı | `TransactionOpened`, `OfferMade` |
| `createDraft(vehicleInfo, initiatorSide)` | Alıcı/satıcı | `TransactionDrafted` |
| `inviteCounterparty(contact)` | Başlatan | `ParticipantInvited` |
| `acceptInvitation(token)` | Davetli | `ParticipantJoined`, `TransactionStatusChanged(DRAFT→NEGOTIATION)` |
| `makeOffer / counter(offerId, amount)` | Taraflar | `OfferMade` / `OfferCountered` |
| `acceptOffer(offerId)` | Teklifi almayan taraf | `OfferAccepted` |
| `rejectOffer / withdrawOffer` | Alan / veren taraf | `OfferRejected` / `OfferWithdrawn` |
| `expireOffers(now)` | Sistem | `OfferExpired` |
| `transition(to, reason)` | Haritaya göre | `TransactionStatusChanged` (+ `ListingReservationRequested` vb.) |
| `completeChecklistItem(code)` | Katılımcı | `ChecklistItemCompleted` |
| `confirmCompletion()` | Her iki taraf | `CompletionConfirmed`, son onayda `TransactionCompleted` |
| `cancel(reason)` | Taraflar / admin | `TransactionCancelled` |

### 3.2 `Listing` (Marketplace)
- INV-L01: ACTIVE'e geçiş için zorunlu alanlar ve ≥ 3 işlenmiş fotoğraf (BR-001).
- INV-L02: Galeri ilanı için organizasyon VERIFIED olmalı (FR-141).
- INV-L03: Açık işlemi olan ilan ARCHIVED olamaz (FR-029).
- INV-L04: RESERVED → yalnızca rezervasyon sahibi işlemden SOLD/ACTIVE (BR-014/015).
- INV-L05: Kritik alan değişikliği ACTIVE ilanı PENDING_APPROVAL'a düşürür (FR-028).
- Olaylar: `ListingSubmitted`, `ListingApproved`, `ListingRejected`, `ListingPriceChanged`, `ListingReserved`, `ListingReleased`, `ListingSold`, `ListingArchived`.

### 3.3 `Vehicle` (Inventory)
- VIN 17 karakter, I/O/Q içermez; şifreli saklanır, blind index ile aranır.
- Plaka Türkiye formatı (il kodu 01–81 + harf + rakam) doğrulaması; şifreli.
- Hasar kayıtları kaynağıyla (SELLER_DECLARED / INSPECTION_REPORT) tutulur; kaynaklar birbirinin üzerine yazmaz.

### 3.4 `Document`
- INV-D01: SENSITIVE kategoriler (KIMLIK, RUHSAT, YETKI_BELGESI, VERGI_LEVHASI) PUBLIC görünürlüğe alınamaz.
- INV-D02: `scanStatus != CLEAN` olan sürüm indirilemez.
- INV-D03: Sürümler değiştirilemez; yeni dosya = yeni sürüm.
- INV-D04: `VERIFIED_BY_PLATFORM` yalnızca `document.verify` izni olan personel tarafından.

### 3.5 `Organization`
- INV-O01: En az bir ACTIVE ADMIN üye; son admin üyeliği sonlandırılamaz.
- INV-O02: Vergi no organizasyonlar arasında tekil (blind index).
- INV-O03: SUSPENDED organizasyonun ilanları aramada görünmez; açık işlemler admin incelemesine düşer.

### 3.6 `Valuation`
- Oluşturulduktan sonra değiştirilemez (snapshot): girdi, algoritma sürümü, katsayı seti sürümü, karşılaştırmalı listesi.
- `dataQuality = INSUFFICIENT` ise min/avg/max boş döner (FR-065).

## 4. Domain olay kataloğu

| Olay | Üreten | Tüketiciler |
|---|---|---|
| `UserRegistered` | IAM | Notifications (doğrulama e-postası) |
| `UserSuspended` | IAM | Marketplace (ilanları gizle), Deal (açık işlemleri işaretle), Notifications |
| `OrganizationVerified` / `Rejected` | Organizations | Notifications, Marketplace |
| `ListingSubmitted` | Marketplace | Trust & Safety (otomatik kontroller) |
| `ListingApproved` / `Rejected` | Marketplace | Notifications, Discovery (cache) |
| `ListingPriceChanged` | Marketplace | Discovery (fiyat alarmı — v1.1) |
| `TransactionOpened` | Deal | Notifications |
| `OfferMade` / `Countered` / `Accepted` / `Rejected` / `Expired` | Deal | Notifications |
| `TransactionStatusChanged` | Deal | Notifications, Marketplace (reserve/release — senkron komutla), Audit |
| `TransactionCompleted` | Deal | Marketplace (`markSold`), Valuation (v1.1 beyan fiyat) |
| `TransactionCancelled` | Deal | Marketplace (`releaseReservation`), Notifications |
| `DocumentUploaded` | Documents | Worker (tarama), Notifications |
| `DocumentScanned` | Worker | Documents |
| `DocumentExpiring` | Scheduler | Notifications |
| `InspectionScheduled` / `Completed` | Inspection | Notifications, Deal (kontrol listesi) |

> **Tutarlılık kuralı:** İşlem ve ilan durumunu birlikte değiştiren akışlar (rezerv, satış, serbest bırakma) **aynı DB transaction'ında senkron servis çağrısı** ile yapılır; olaylar yalnızca yan etkiler (bildirim, cache, analitik) içindir. Bu, "işlem COMPLETED ama ilan ACTIVE" gibi tutarsızlıkları önler.

## 5. Ubiquitous language (Türkçe ↔ kod sözlüğü)

| Türkçe terim | Kod terimi | Not |
|---|---|---|
| İşlem dosyası | `Transaction` | Ödeme işlemi ile karıştırılmamalı; ödeme = `PaymentRecord` |
| Teklif / karşı teklif | `Offer` (`kind: INITIAL/COUNTER`) | |
| Anlaşılan fiyat | `agreedPrice` | |
| Katılımcı | `Participant` | |
| Taraf | `side: BUY_SIDE / SELL_SIDE / NEUTRAL` | |
| İlan | `Listing` | |
| Araç | `Vehicle` | |
| Donanım paketi | `Trim` | |
| Donanım özelliği | `Feature` | |
| Hasar beyanı | `VehicleDamage(source=SELLER_DECLARED)` | |
| Ekspertiz | `Inspection` | |
| Belge | `Document` | |
| Tarife | `FeeSchedule` | |
| Galeri | `Organization(type=DEALER)` | |
| Ekspertiz firması | `Organization(type=INSPECTION_PROVIDER)` | |
| Kontrol listesi | `ChecklistItem` | |
| Zaman çizelgesi | `TransactionEvent` listesi | |
| Moderasyon | `ListingModeration` (status history + reason) | |
| Şikâyet | `Complaint` | |
| Gerekçeli erişim | `BreakGlassAccess` | `document_access_logs.justification`, `audit_logs` |
