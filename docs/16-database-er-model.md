# 16 — Veritabanı ER Modeli (İlk Model)

> Sürüm: v1.0 · Tarih: 2026-12-08 · Durum: Faz 2 — fiziksel model [appendix/schema.prisma](appendix/schema.prisma) ile detaylandırıldı ve PostgreSQL 16 üzerinde doğrulandı (§10).

## 1. Genel kurallar

| Kural | Uygulama |
|---|---|
| Birincil anahtar | `id UUID` (uygulamada UUIDv7 — zaman sıralı, indeks dostu) |
| Zaman | `created_at`, `updated_at` → `timestamptz` (UTC) |
| Soft delete | `deleted_at timestamptz NULL` — kullanıcı, organizasyon, ilan, belge, araç; işlem ve teklifler **silinmez** |
| Para | `numeric(14,2)` + `currency char(3)` default `'TRY'` |
| Enum | PostgreSQL enum (Prisma enum) — durum alanları |
| Tenant | Galeri kapsamlı tablolarda `organization_id` + RLS politikası (ADR-004) |
| Hassas alan | `*_encrypted bytea` + `*_hash` (HMAC blind index) — plaka, VIN, telefon, vergi no |
| İsimlendirme | Tablolar `snake_case` çoğul; Prisma modelleri `PascalCase` tekil + `@@map` |
| Optimistic lock | Sık eşzamanlı güncellenen tablolarda `version int` (transactions, offers, listings) |
| Demo veri | Demo üretilen kayıtlarda `is_demo boolean` (listings, valuations, comparable data) |

## 2. Talimattaki tablo listesine göre önerilen değişiklikler

| Talimat | Öneri | Gerekçe |
|---|---|---|
| `offers` + `counteroffers` | Tek `offers` tablosu, `parent_offer_id` ile zincir, `kind` = INITIAL/COUNTER | Tek sorguyla tarihçe, tek durum makinesi (ADR-009) |
| — | `transaction_status_history` eklendi | BR-006 geçiş tarihçesi (olaylardan ayrı, sorgulanabilir) |
| — | `transaction_checklist_items`, `checklist_templates` eklendi | FR-086 |
| — | `transaction_invitations` eklendi | FR-081 |
| — | `vehicle_damages` eklendi | Parça bazında hasar beyanı (FR-022) |
| — | `user_sessions` (refresh token aileleri) eklendi | FR-007, NFR-032 |
| — | `consents`, `consent_documents` eklendi | KVKK, İYS (BRQ-013/014) |
| — | `fee_schedules`, `fee_items` eklendi | Tarihli tarife (BR-023) |
| — | `favorites`, `saved_searches` eklendi | M3 |
| — | `outbox_events` eklendi | Transactional outbox (ADR-010) |
| — | `data_subject_requests` eklendi | BP-09 |
| `organization_verifications` + `dealer_documents` | `organization_verifications` korunur; belgeler genel `documents` tablosuna `owner_type=ORGANIZATION` ile bağlanır | Tek belge altyapısı, tek erişim logu |
| `inspection_providers` | Organizasyonun bir tipi olarak modellenir (`organizations.type = INSPECTION_PROVIDER`) + `inspection_provider_profiles` | Üyelik/izin altyapısını yeniden kullanmak |

## 3. ER diyagramı — Kimlik ve organizasyon

```mermaid
erDiagram
    users ||--|| user_profiles : has
    users ||--o{ user_verifications : has
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : in
    users ||--o{ user_sessions : has
    users ||--o{ consents : gives
    consent_documents ||--o{ consents : versioned_by
    organizations ||--o{ organization_members : has
    users ||--o{ organization_members : member_of
    organization_members ||--o{ member_permissions : has
    organizations ||--o{ organization_verifications : reviewed_by
    organizations ||--o| inspection_provider_profiles : may_have

    users {
        uuid id PK
        citext email UK
        bytea phone_encrypted
        text phone_hash UK
        text password_hash
        enum account_type "INDIVIDUAL|CORPORATE"
        enum status "PENDING_VERIFICATION|ACTIVE|SUSPENDED|DELETED"
        timestamptz email_verified_at
        timestamptz phone_verified_at
        timestamptz deleted_at
    }
    user_profiles {
        uuid user_id PK,FK
        text first_name
        text last_name
        text city
        text district
        uuid avatar_document_id FK
    }
    user_verifications {
        uuid id PK
        uuid user_id FK
        enum type "EMAIL|PHONE|PASSWORD_RESET"
        text token_hash
        int attempts
        timestamptz expires_at
        timestamptz consumed_at
    }
    roles {
        uuid id PK
        text code UK "VISITOR..SUPPORT_AGENT"
    }
    permissions {
        uuid id PK
        text code UK "listing.create, transaction.read ..."
    }
    user_sessions {
        uuid id PK
        uuid user_id FK
        uuid family_id
        text refresh_token_hash
        text user_agent
        inet ip
        timestamptz expires_at
        timestamptz revoked_at
    }
    consents {
        uuid id PK
        uuid user_id FK
        uuid consent_document_id FK
        enum type "KVKK_NOTICE|EXPLICIT_CONSENT|COMMERCIAL_MESSAGE|COOKIE"
        boolean granted
        timestamptz decided_at
        inet ip
    }
    organizations {
        uuid id PK
        enum type "DEALER|INSPECTION_PROVIDER"
        text legal_name
        text slug UK
        bytea tax_number_encrypted
        text tax_number_hash UK
        enum verification_status "PENDING|VERIFIED|REJECTED|SUSPENDED"
        timestamptz deleted_at
    }
    organization_members {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        enum member_role "ADMIN|EMPLOYEE"
        enum status "INVITED|ACTIVE|REMOVED"
    }
```

## 4. ER diyagramı — Katalog, araç ve pazar yeri

```mermaid
erDiagram
    brands ||--o{ models : has
    models ||--o{ trims : has
    trims ||--o{ vehicles : specifies
    vehicles ||--o{ vehicle_features : has
    features ||--o{ vehicle_features : used_in
    vehicles ||--o{ vehicle_damages : has
    vehicles ||--o{ listings : listed_as
    listings ||--o{ listing_images : has
    listings ||--o{ listing_documents : has
    listings ||--o{ listing_status_history : logs
    listings ||--o{ listing_price_history : logs
    users ||--o{ listings : owns
    organizations ||--o{ listings : owns
    users ||--o{ favorites : has
    listings ||--o{ favorites : in
    users ||--o{ saved_searches : has

    brands {
        uuid id PK
        text name UK
        text slug UK
    }
    models {
        uuid id PK
        uuid brand_id FK
        text name
        enum body_type
    }
    trims {
        uuid id PK
        uuid model_id FK
        text name
        int year_from
        int year_to
        enum fuel_type
        enum transmission
        int engine_cc
        int power_hp
    }
    vehicles {
        uuid id PK
        uuid trim_id FK
        int model_year
        int mileage_km
        enum fuel_type
        enum transmission
        enum body_type
        text color
        bytea vin_encrypted
        text vin_hash
        bytea plate_encrypted
        text plate_hash
        enum condition
        numeric declared_damage_record_amount "kullanıcı beyanı"
    }
    vehicle_damages {
        uuid id PK
        uuid vehicle_id FK
        enum part "HOOD|ROOF|FRONT_LEFT_DOOR..."
        enum state "ORIGINAL|PAINTED|LOCAL_PAINT|REPLACED"
        text note
        enum source "SELLER_DECLARED|INSPECTION_REPORT"
    }
    listings {
        uuid id PK
        uuid vehicle_id FK
        uuid owner_user_id FK
        uuid organization_id FK "nullable - galeri ilanı"
        uuid assigned_member_id FK
        enum status "DRAFT..ARCHIVED"
        numeric price
        char currency
        text city
        text district
        text title
        text description
        boolean is_demo
        int version
        timestamptz published_at
        timestamptz deleted_at
    }
    listing_status_history {
        uuid id PK
        uuid listing_id FK
        enum from_status
        enum to_status
        uuid actor_user_id FK
        text reason
        timestamptz created_at
    }
    saved_searches {
        uuid id PK
        uuid user_id FK
        text name
        jsonb filters
        boolean alerts_enabled
    }
```

## 5. ER diyagramı — Değerleme

```mermaid
erDiagram
    valuations ||--o{ comparable_listings : uses
    valuations ||--o{ valuation_factors : explains
    listings ||--o{ comparable_listings : referenced
    users ||--o{ valuations : requests

    valuations {
        uuid id PK
        uuid user_id FK "nullable - ziyaretçi"
        jsonb input
        numeric estimated_min
        numeric estimated_avg
        numeric estimated_max
        enum data_quality "LOW|MEDIUM|HIGH|INSUFFICIENT"
        int sample_size
        jsonb source_breakdown "LISTING_PRICE|DECLARED_TRANSACTION|DEMO adet"
        text algorithm_version
        boolean is_demo
        timestamptz valued_at
    }
    comparable_listings {
        uuid id PK
        uuid valuation_id FK
        uuid listing_id FK "nullable - snapshot"
        jsonb snapshot
        enum price_type "LISTING_PRICE|DECLARED_TRANSACTION|DEMO"
        numeric similarity_score
    }
    valuation_factors {
        uuid id PK
        uuid valuation_id FK
        text factor_code "MILEAGE|DAMAGE|AGE|EQUIPMENT..."
        numeric impact_percent
        text explanation
    }
```

## 6. ER diyagramı — İşlem, teklif, ekspertiz, belge

```mermaid
erDiagram
    listings ||--o{ transactions : subject_of
    vehicles ||--o{ transactions : subject_of
    transactions ||--o{ transaction_participants : has
    users ||--o{ transaction_participants : is
    organizations ||--o{ transaction_participants : represents
    transactions ||--o{ transaction_invitations : has
    transactions ||--o{ offers : has
    offers ||--o{ offers : countered_by
    transactions ||--o{ transaction_events : logs
    transactions ||--o{ transaction_status_history : logs
    transactions ||--o{ transaction_checklist_items : has
    transactions ||--o{ transaction_notes : has
    transactions ||--o{ inspection_appointments : has
    organizations ||--o{ inspection_appointments : performs
    inspection_appointments ||--o| inspection_reports : produces
    inspection_reports ||--o{ inspection_items : contains
    transactions ||--o{ transaction_costs : estimates
    fee_schedules ||--o{ fee_items : has
    transactions ||--o{ payment_records : has
    documents ||--o{ document_versions : has
    document_versions ||--o{ document_access_logs : accessed

    transactions {
        uuid id PK
        text reference_code UK "OTC-2026-000123"
        uuid listing_id FK "nullable - ilansız işlem"
        uuid vehicle_id FK
        enum status "DRAFT..CANCELLED"
        numeric agreed_price
        char currency
        uuid accepted_offer_id FK
        boolean inspection_waived
        int version
        timestamptz completed_at
        timestamptz cancelled_at
        text cancel_reason
    }
    transaction_participants {
        uuid id PK
        uuid transaction_id FK
        uuid user_id FK
        uuid organization_id FK "nullable"
        enum role "BUYER|SELLER|DEALER_REPRESENTATIVE|INSPECTOR|OBSERVER"
        enum side "BUY_SIDE|SELL_SIDE|NEUTRAL"
        timestamptz completion_confirmed_at
    }
    offers {
        uuid id PK
        uuid transaction_id FK
        uuid parent_offer_id FK "nullable"
        enum kind "INITIAL|COUNTER"
        uuid made_by_user_id FK
        enum made_by_side
        numeric amount
        char currency
        enum status "PENDING|ACCEPTED|REJECTED|COUNTERED|WITHDRAWN|EXPIRED"
        text message
        timestamptz expires_at
        timestamptz responded_at
        int version
    }
    transaction_status_history {
        uuid id PK
        uuid transaction_id FK
        enum from_status
        enum to_status
        uuid actor_user_id FK
        text reason
        uuid event_id FK
        timestamptz created_at
    }
    transaction_events {
        uuid id PK
        uuid transaction_id FK
        text type "OFFER_CREATED, STATUS_CHANGED, DOCUMENT_ADDED..."
        uuid actor_user_id FK
        jsonb payload
        enum visibility "ALL|BUY_SIDE|SELL_SIDE|INTERNAL"
        timestamptz created_at
    }
    transaction_checklist_items {
        uuid id PK
        uuid transaction_id FK
        enum stage
        text code
        boolean required
        uuid completed_by FK
        timestamptz completed_at
    }
    inspection_appointments {
        uuid id PK
        uuid transaction_id FK
        uuid provider_organization_id FK "nullable"
        text provider_name_free_text
        timestamptz scheduled_at
        enum status "REQUESTED|SCHEDULED|COMPLETED|CANCELLED|NO_SHOW"
    }
    inspection_reports {
        uuid id PK
        uuid appointment_id FK
        uuid document_id FK
        enum overall_result "PASS|PASS_WITH_NOTES|FAIL"
        enum source "PROVIDER_UPLOADED|USER_UPLOADED"
        uuid uploaded_by FK
    }
    inspection_items {
        uuid id PK
        uuid report_id FK
        enum category "BODY|ENGINE|TRANSMISSION|CHASSIS|BRAKES|ELECTRICAL|INTERIOR|TIRES|OBD|TEST_DRIVE"
        text item_code
        enum result
        text note
    }
    fee_schedules {
        uuid id PK
        text code
        date valid_from
        date valid_to
        text source_reference
    }
    fee_items {
        uuid id PK
        uuid fee_schedule_id FK
        enum calc_type "FIXED|PERCENT|TIERED"
        jsonb parameters
    }
    transaction_costs {
        uuid id PK
        uuid transaction_id FK
        uuid fee_schedule_id FK
        jsonb breakdown
        numeric total_estimated
        timestamptz calculated_at
    }
    payment_records {
        uuid id PK
        uuid transaction_id FK
        numeric amount
        enum method "BANK_TRANSFER|SECURE_PAYMENT_AT_NOTARY|OTHER"
        enum verification_source "USER_DECLARED|PROVIDER_CONFIRMED"
        uuid declared_by FK
        text provider_reference
        timestamptz declared_at
    }
    documents {
        uuid id PK
        enum owner_type "USER|ORGANIZATION|LISTING|TRANSACTION|INSPECTION"
        uuid owner_id
        uuid uploaded_by FK
        enum category
        enum sensitivity "PUBLIC|RESTRICTED|SENSITIVE"
        enum verification_status
        date expires_at
        uuid current_version_id FK
        timestamptz deleted_at
    }
    document_versions {
        uuid id PK
        uuid document_id FK
        int version_no
        text storage_key
        text mime_type
        bigint size_bytes
        text sha256
        enum scan_status "PENDING|CLEAN|INFECTED"
    }
    document_access_logs {
        uuid id PK
        uuid document_version_id FK
        uuid user_id FK
        enum action "VIEW|DOWNLOAD"
        text justification "break-glass"
        inet ip
        timestamptz created_at
    }
```

> `documents.owner_type/owner_id` polimorfik ilişkidir; FK bütünlüğü uygulama katmanında ve tetikleyici (trigger) ile korunur. Alternatif (her sahip için ayrı ilişki tablosu) Faz 2'de ADR ile değerlendirilecek.

## 7. ER diyagramı — İletişim ve platform

```mermaid
erDiagram
    users ||--o{ notifications : receives
    users ||--o{ notification_preferences : sets
    conversations ||--o{ messages : has
    transactions ||--o| conversations : may_have
    users ||--o{ complaints : files
    users ||--o{ audit_logs : performs
    organizations ||--o{ subscriptions : has
    subscriptions ||--o{ invoices : bills

    notifications {
        uuid id PK
        uuid user_id FK
        text type
        jsonb payload
        timestamptz read_at
    }
    complaints {
        uuid id PK
        uuid reporter_user_id FK
        enum target_type "USER|LISTING|TRANSACTION|ORGANIZATION"
        uuid target_id
        enum status "OPEN|IN_PROGRESS|RESOLVED|REJECTED"
        uuid assigned_to FK
    }
    audit_logs {
        uuid id PK
        uuid actor_user_id FK
        text action
        text target_type
        uuid target_id
        jsonb before
        jsonb after
        inet ip
        text correlation_id
        timestamptz created_at
    }
    outbox_events {
        uuid id PK
        text aggregate_type
        uuid aggregate_id
        text event_type
        jsonb payload
        timestamptz processed_at
    }
    system_settings {
        text key PK
        jsonb value
        uuid updated_by FK
    }
    integration_logs {
        uuid id PK
        text provider
        text operation
        int status_code
        jsonb request_meta
        timestamptz created_at
    }
```

`subscriptions` ve `invoices` tabloları OQ-002 kararına kadar şema olarak tutulur, MVP'de UI yoktur.

## 8. Önemli kısıtlar ve indeksler (ilk liste)

| Tablo | Kısıt / indeks | Amaç |
|---|---|---|
| users | `UNIQUE (lower(email)) WHERE deleted_at IS NULL` | Tekil e-posta |
| listings | `INDEX (status, published_at DESC)`, `INDEX (status, price)`, `INDEX (city, status)` | Arama |
| listings | `GIN (title gin_trgm_ops)` | Türkçe duyarsız metin arama (unaccent + trigram) |
| vehicles | `INDEX (vin_hash)` | Yinelenen VIN tespiti |
| transactions | `UNIQUE (listing_id, buyer_user_id) WHERE status NOT IN ('COMPLETED','CANCELLED')` — partial unique (buyer bilgisinin denormalize edilmesiyle) | BR-013 |
| offers | `UNIQUE (transaction_id) WHERE status = 'PENDING'` | BR-019 |
| transaction_participants | `UNIQUE (transaction_id, role) WHERE role IN ('BUYER','SELLER')` | FR-082 |
| organization_members | `UNIQUE (organization_id, user_id)` | |
| favorites | `PRIMARY KEY (user_id, listing_id)` | |
| fee_schedules | `EXCLUDE USING gist (code WITH =, daterange(valid_from, valid_to) WITH &&)` | Çakışan tarife dönemi olmaması |
| offers, transactions | `CHECK (amount > 0)` | BR-018 |
| audit_logs | Uygulama DB rolüne yalnızca INSERT/SELECT | NFR-042 |

## 9. Tenant izolasyonu (özet)
- Tenant-kapsamlı tablolar: `listings` (organization_id dolu olanlar), `organization_members`, `member_permissions`, galeri müşteri tabloları (v1.1), organizasyon belgeleri.
- `transactions` çok taraflıdır: erişim **katılımcılık** üzerinden belirlenir (tenant'a değil). Galeri çalışanı, organizasyonu katılımcı olan işlemlere izin setiyle erişir.
- RLS: Her istekte `SET LOCAL app.current_user_id`, `app.current_org_ids` ayarlanır; politikalar bu değişkenleri kullanır. Ayrıntı: ADR-004.

## 10. Faz 2 — Fiziksel model ve doğrulama

**Kaynak dosyalar (Faz 3'te `infrastructure/database/` altına taşınacak):**

| Dosya | İçerik |
|---|---|
| [appendix/schema.prisma](appendix/schema.prisma) | 68 tablo, 49 enum; tüm FK, indeks ve tekil kısıtlar |
| [appendix/raw-sql-constraints.sql](appendix/raw-sql-constraints.sql) | Prisma'nın ifade edemedikleri: partial unique (BR-013, BR-019, INV-T01), CHECK'ler, EXCLUDE (tarife çakışması), trigram arama indeksi, değiştirilemezlik trigger'ları, polimorfik sahiplik trigger'ı, DB rolleri, RLS politikaları |
| [appendix/constraint-tests.sql](appendix/constraint-tests.sql) | Kısıt/trigger/RLS duman testleri |

**Faz 1 ER modeline göre eklenenler:** `organization_invitations`, `member_permissions`, `inspection_provider_profiles`, `catalog_requests`, `listing_documents` (ilan belgesi görünürlüğü), `document_shares` (işlem belgesi paylaşımı), `checklist_templates`, `break_glass_grants` (BR-026), `idempotency_keys`, `notification_preferences`, `subscriptions`/`invoices` (yalnızca şema). `models` tablosunun Prisma model adı `VehicleModel`'dır.

**Doğrulama sonuçları (2026-12-08):**
1. `prisma validate` (Prisma 6.19) — geçerli.
2. `prisma migrate diff --from-empty` ile üretilen SQL + `raw-sql-constraints.sql`, boş bir PostgreSQL 16 veritabanına hatasız uygulandı.
3. `constraint-tests.sql`: **27/27 PASS** — teklif tutarı/değiştirilemezlik/tek PENDING, BR-013 açık işlem tekilliği, INV-T04/T05, iptal gerekçesi, hassas belge görünürlüğü, polimorfik sahip bütünlüğü, tarife çakışması, değerleme aralığı, BR-011, e-posta tekilliği, RLS (çapraz galeri okuma/yazma engeli), audit log'un uygulama rolüyle değiştirilememesi.
   - Testler bir hata yakaladı ve düzeltildi: iptal gerekçesi CHECK'i `cancel_reason` NULL iken SQL üç değerli mantığı nedeniyle devreye girmiyordu; `coalesce` ile düzeltildi.

**Bilinçli sınırlar / Faz 3'e kalanlar:**
- `id` varsayılanı `uuid(7)` Prisma istemcisinde üretilir; DB tarafında varsayılan yoktur (ham SQL ile eklenen kayıtlar id vermelidir).
- RLS şu an `listings`, `organization_members`, `organization_invitations` üzerinde; galeri müşteri tabloları v1.1'de eklenecek. İşlemler katılımcılık tabanlı olduğundan uygulama politikasıyla korunur (ADR-004 performans ölçümü sonrası genişletme kararı).
- Audit log aylık bölümleme (partitioning) Faz 7'de.
- KVKK imha işinin değiştirilemezlik trigger'larıyla etkileşimi (bakım rolü) Faz 3 tasarımı.
