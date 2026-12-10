# 19 — API Spesifikasyonu

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2
> Bu doküman **sözleşme tasarımıdır**. Çalışan OpenAPI 3.1 belgesi Faz 3'ten itibaren koddan otomatik üretilir (`/api/docs`, yalnızca local/staging) ve bu dokümanla tutarlı tutulur. Uç nokta eklenip kaldırıldığında bu doküman aynı PR'da güncellenir.

## 1. Genel kurallar

| Konu | Kural |
|---|---|
| Taban yol | `/api/v1` |
| Biçim | JSON, UTF-8; `Content-Type: application/json` |
| Adlandırma | Yol: çoğul, kebab-case (`/saved-searches`). JSON alanları: camelCase. Enum değerleri: UPPER_SNAKE |
| Kimlik | UUID (v7) string |
| Zaman | ISO-8601 UTC (`2026-12-08T10:15:00.000Z`) |
| Para | `{ "amount": "1250000.00", "currency": "TRY" }` — amount **string** |
| Sayfalama | Cursor: `?limit=20&cursor=<opaque>` → `{ "data": [...], "nextCursor": "..." \| null }`; `limit` maks. 100 |
| Filtre | Sorgu parametreleri; çoklu değer virgülle (`fuelType=DIESEL,HYBRID`); aralık `priceMin`/`priceMax` |
| Sıralama | `sort=price` / `sort=-publishedAt` (eksi = azalan); izinli alanlar uç bazında |
| Durum değişikliği | Komut uçları: `POST /{resource}/{id}/transitions` veya fiil alt kaynağı (`/approve`). Durum alanı PATCH ile değiştirilemez |
| Kısmi güncelleme | `PATCH` (JSON merge semantiği), `If-Match: <version>` zorunlu olan kaynaklarda (listings, transactions) |
| İdempotency | Yazma komutlarında `Idempotency-Key` başlığı (UUID). Aynı anahtar + aynı gövde 24 saat içinde aynı yanıtı döner; farklı gövde → `409 IDEMPOTENCY_KEY_REUSED` |
| Korelasyon | Her yanıtta `X-Request-Id`; istemci gönderirse korunur |
| Sürümleme | URL'de majör sürüm; kırıcı değişiklik → `/api/v2`; eski sürüm ≥ 6 ay (NFR-092) |
| Dil | Hata mesajları `Accept-Language: tr-TR` (varsayılan). İstemci **`code`** alanına göre davranmalı, mesaja değil |

## 2. Kimlik doğrulama

| Akış | Uç | Not |
|---|---|---|
| Kayıt | `POST /auth/register` | 201; doğrulama e-postası ve OTP tetiklenir |
| Giriş | `POST /auth/login` | Web: `Set-Cookie: otc_at` (access, 15 dk) + `otc_rt` (refresh, 30 gün, `Path=/api/v1/auth`). Mobil: `X-Client: mobile` başlığıyla gövdede token döner |
| Yenileme | `POST /auth/refresh` | Refresh token rotasyonu; yeniden kullanım tespitinde tüm aile iptal → `401 SESSION_REVOKED` |
| Çıkış | `POST /auth/logout` | Mevcut oturum iptal |
| CSRF | Cookie ile gelen tüm durum değiştiren isteklerde `X-CSRF-Token` (double-submit; `otc_csrf` cookie) | Mobil (Bearer) muaf |

Kimliği doğrulanmamış istek, kimlik gerektiren uca → `401 UNAUTHENTICATED`. Yetkisiz → `403 FORBIDDEN`; varlığı ifşa edilmemesi gereken kaynaklarda (işlem, belge) → `404 NOT_FOUND`.

## 3. Hata formatı (RFC 9457)

```json
{
  "type": "https://docs.otocheck.example/errors/transaction-invalid-transition",
  "title": "Geçersiz durum geçişi",
  "status": 409,
  "code": "TRANSACTION_INVALID_TRANSITION",
  "detail": "NEGOTIATION durumundan PAYMENT_PENDING durumuna geçilemez.",
  "instance": "/api/v1/transactions/0193.../transitions",
  "requestId": "f2c1...",
  "errors": [ { "field": "to", "code": "NOT_ALLOWED", "message": "İzin verilen: INSPECTION, DOCUMENT_CHECK, CANCELLED" } ]
}
```

`type` alanındaki alan adı yer tutucudur; prod alan adı belirlenince güncellenecek.

### 3.1 Hata kodu kataloğu (ilk sürüm)

| HTTP | code | Kullanım |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Şema doğrulama; `errors[]` alan bazlı |
| 401 | `UNAUTHENTICATED`, `TOKEN_EXPIRED`, `SESSION_REVOKED`, `INVALID_CREDENTIALS` | |
| 403 | `FORBIDDEN`, `ACCOUNT_NOT_VERIFIED`, `ACCOUNT_SUSPENDED`, `ORGANIZATION_NOT_VERIFIED`, `CSRF_INVALID` | |
| 404 | `NOT_FOUND` | Yetkisiz gizli kaynak dahil |
| 409 | `VERSION_CONFLICT` | `If-Match` uyuşmazlığı |
| 409 | `LISTING_INVALID_TRANSITION`, `LISTING_INCOMPLETE` (BR-001), `LISTING_NOT_EDITABLE` (FR-028; yalnızca DRAFT/ACTIVE düzenlenir — ADR-025), `LISTING_HAS_OPEN_TRANSACTION`, `LISTING_NOT_ACCEPTING_OFFERS` (BR-002/016) | |
| 409 | `TRANSACTION_INVALID_TRANSITION`, `TRANSACTION_CHECKLIST_INCOMPLETE`, `TRANSACTION_TERMINAL`, `TRANSACTION_ALREADY_OPEN` (BR-013) | |
| 409 | `OFFER_NOT_PENDING`, `OFFER_PENDING_EXISTS` (BR-019), `OFFER_SELF_NOT_ALLOWED` (BR-017), `OFFER_EXPIRED` | |
| 409 | `DOCUMENT_NOT_CLEAN`, `DOCUMENT_SENSITIVE_PUBLIC` | |
| 409 | `IDEMPOTENCY_KEY_REUSED`, `EMAIL_ALREADY_REGISTERED` | Kayıtta e-posta ifşasını azaltmak için yanıt genel tutulur (bkz. §5.1) |
| 413 | `FILE_TOO_LARGE` | |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | |
| 422 | `VALUATION_INSUFFICIENT_DATA` | |
| 429 | `RATE_LIMITED` | `Retry-After` başlığı |
| 500 | `INTERNAL_ERROR` | Ayrıntı yok; `requestId` ile izlenir |
| 503 | `FEATURE_DISABLED` | Ör. `PUBLIC_LISTINGS_ENABLED=false` |

## 4. Rate limit (başlangıç değerleri — yapılandırılabilir)

| Uç grubu | Limit |
|---|---|
| `POST /auth/login` | 5 / dk / IP+e-posta; 10 başarısız denemede 15 dk hesap kilidi |
| `POST /auth/otp/*` | 3 / 10 dk / kullanıcı; günlük 10 |
| `POST /auth/password/forgot` | 3 / saat / e-posta |
| `POST /valuations` (ziyaretçi) | 5 / gün / IP |
| `POST .../offers` | 20 / saat / kullanıcı |
| Genel kimlikli | 300 / dk / kullanıcı |
| Genel anonim | 120 / dk / IP |

## 5. Uç nokta kataloğu

Sütunlar: **Yetki** = gerekli izin kodu ve/veya politika (izin kodları: [20 §4](20-security-and-privacy.md)). 🌐 = anonim erişilebilir. **FR** = izlenebilirlik.

### 5.1 Auth & hesap (`auth`, `users`)

| Yöntem | Yol | Yetki | Açıklama | FR |
|---|---|---|---|---|
| POST | `/auth/register` | 🌐 | Kayıt (bireysel/kurumsal), rıza kayıtları | FR-001 |
| POST | `/auth/email/verify` | 🌐 | `{token}` | FR-002 |
| POST | `/auth/email/resend` | oturum | | FR-002 |
| POST | `/auth/otp/send` | oturum | Telefon OTP | FR-003 |
| POST | `/auth/otp/verify` | oturum | `{code}` | FR-003 |
| POST | `/auth/login` | 🌐 | | FR-004 |
| POST | `/auth/refresh` | refresh cookie | | NFR-032 |
| POST | `/auth/logout` | oturum | | FR-005 |
| POST | `/auth/password/forgot` | 🌐 | Her zaman 202 | FR-006 |
| POST | `/auth/password/reset` | 🌐 | `{token, newPassword}`; tüm oturumları iptal eder | FR-006 |
| POST | `/auth/password/change` | oturum | | FR-008 |
| GET | `/me` | oturum | Profil + roller + izinler + org üyelikleri | FR-008 |
| PATCH | `/me/profile` | oturum | | FR-008 |
| POST | `/me/email-change` / `/me/phone-change` | oturum | Yeniden doğrulama başlatır | FR-008 |
| GET | `/me/sessions` | oturum | | FR-007 |
| DELETE | `/me/sessions/{id}` | oturum (sahip) | | FR-007 |
| DELETE | `/me/sessions` | oturum | Diğer tüm oturumlar | FR-007 |
| GET / PUT | `/me/consents` | oturum | Rıza görüntüleme/güncelleme | FR-012 |
| GET / PUT | `/me/notification-preferences` | oturum | | FR-204 |
| POST | `/me/deletion-request` | oturum | | FR-013 |
| GET | `/legal/documents/{type}/current` | 🌐 | Güncel aydınlatma/rıza metni | NFR-051 |

### 5.2 Organizasyonlar (`organizations`)

| Yöntem | Yol | Yetki | Açıklama | FR |
|---|---|---|---|---|
| POST | `/organizations` | CORPORATE hesap | Galeri oluştur; oluşturan ADMIN üye | FR-009, FR-140 |
| GET | `/organizations/{id}` | üye veya `organization.read.any` | | FR-140 |
| PATCH | `/organizations/{id}` | org ADMIN | | FR-140 |
| POST | `/organizations/{id}/verification-requests` | org ADMIN | Belgeler yüklendikten sonra incelemeye gönder | FR-141 |
| GET | `/organizations/{id}/members` | org üye + `org.members.read` | | FR-142 |
| POST | `/organizations/{id}/invitations` | org ADMIN | `{email, permissions[]}` | FR-142 |
| POST | `/organization-invitations/{token}/accept` | oturum | | FR-142 |
| PATCH | `/organizations/{id}/members/{memberId}` | org ADMIN | İzin seti | FR-142 |
| DELETE | `/organizations/{id}/members/{memberId}` | org ADMIN | INV-O01 | FR-142 |
| GET | `/dealers` | 🌐 | Doğrulanmış galeri dizini | FR-148 |
| GET | `/dealers/{slug}` | 🌐 | Profil + aktif ilan sayısı | FR-148 |

### 5.3 Katalog (`catalog`)

| Yöntem | Yol | Yetki | FR |
|---|---|---|---|
| GET | `/catalog/brands` | 🌐 | FR-021 |
| GET | `/catalog/brands/{id}/models` | 🌐 | FR-021 |
| GET | `/catalog/models/{id}/trims?year=` | 🌐 | FR-021 |
| GET | `/catalog/features` | 🌐 | FR-022 |
| POST | `/catalog/requests` | oturum | "Katalogda yok" talebi | FR-021 |
| POST/PATCH/DELETE | `/admin/catalog/{brands\|models\|trims\|features}[/{id}]` | `catalog.manage` | FR-225 |

### 5.4 İlanlar (`listings`)

| Yöntem | Yol | Yetki | Açıklama | FR |
|---|---|---|---|---|
| POST | `/listings` | `listing.create` (bireysel) veya org üye + `org.listings.manage` | DRAFT oluştur (`organizationId` opsiyonel) | FR-020, FR-033 |
| GET | `/listings/{id}` | 🌐 (ACTIVE/RESERVED/SOLD) · sahip/org (diğer) | Hassas alanlar asla dönmez | FR-040 |
| PATCH | `/listings/{id}` | sahip/org; `If-Match` | Kritik alan → yeniden onay | FR-028 |
| DELETE | `/listings/{id}` | sahip; yalnızca DRAFT | | FR-029 |
| PUT | `/listings/{id}/vehicle` | sahip/org | Araç bilgileri + VIN/plaka (yalnızca yazma) | FR-022, FR-025 |
| PUT | `/listings/{id}/damages` | sahip/org | Parça bazında hasar beyanı | FR-022 |
| PUT | `/listings/{id}/features` | sahip/org | | FR-022 |
| POST | `/listings/{id}/images/upload-url` | sahip/org | Presigned PUT URL (ADR-017) | FR-023 |
| POST | `/listings/{id}/images` | sahip/org | Yüklenen dosyayı kaydet → işleme kuyruğu | FR-023 |
| PATCH | `/listings/{id}/images/order` | sahip/org | Sıra + kapak | FR-023 |
| DELETE | `/listings/{id}/images/{imageId}` | sahip/org | | FR-023 |
| GET | `/listings/{id}/images/{imageId}/{thumb\|card\|large}` | herkese açık ilan: herkes; diğer: sahip/org | İşlenmiş WebP görsel (bucket doğrudan sunulmaz) | FR-023 |
| POST | `/listings/{id}/transitions` | haritaya göre | `{to, reason?}` — submit, withdraw, archive, republish, markSoldExternally | FR-026, FR-029 |
| GET | `/listings/{id}/status-history` | sahip/org/moderatör | | FR-030 |
| GET | `/me/listings` | oturum | | — |
| GET | `/organizations/{id}/listings` | org üye | Envanter, ek filtreler (stokta gün) | FR-143 |
| GET | `/listings/{id}/stats` | sahip/org | Görüntülenme, favori | FR-031 |

### 5.5 Arama ve keşif (`search`)

| Yöntem | Yol | Yetki | Açıklama | FR |
|---|---|---|---|---|
| GET | `/search/listings` | 🌐 | Filtreler: `q, brandId, modelId, trimId, priceMin, priceMax, kmMin, kmMax, yearMin, yearMax, fuelType, transmission, bodyType, city, district, sellerType, featureIds, noDamageRecord, color, includeReserved`; sort: `-publishedAt, price, -price, mileageKm, -modelYear` | FR-040–044 |
| GET | `/search/facets` | 🌐 | Aynı filtrelerle facet sayıları (önbellekli) | FR-041 |
| GET | `/compare?ids=a,b,c` | 🌐 | 2–4 ilan, normalize karşılaştırma modeli | FR-047 |
| GET/PUT/DELETE | `/me/favorites[/{listingId}]` | oturum | | FR-045 |
| GET/POST | `/me/saved-searches` | oturum | | FR-046 |
| PATCH/DELETE | `/me/saved-searches/{id}` | sahip | | FR-046 |

### 5.6 Değerleme (`valuation`)

| Yöntem | Yol | Yetki | FR |
|---|---|---|---|
| POST | `/valuations` | 🌐 (limitli) | FR-060–065 |
| GET | `/valuations/{id}` | sahip (anonimse oluşturma yanıtındaki erişim belirteci) | FR-066 |
| GET | `/me/valuations` | oturum | FR-066 |
| GET | `/listings/{id}/valuation-position` | 🌐 | FR-067 |

Örnek yanıt:
```json
{
  "id": "0193b1...",
  "valuedAt": "2026-12-08T09:00:00Z",
  "estimate": { "min": "812000.00", "avg": "865000.00", "max": "921000.00", "currency": "TRY" },
  "dataQuality": "MEDIUM",
  "sampleSize": 18,
  "sourceBreakdown": { "LISTING_PRICE": 18, "DECLARED_TRANSACTION": 0, "DEMO": 0 },
  "factors": [
    { "code": "MILEAGE", "impactPercent": "-4.20", "explanation": "Benzer araçların ortalamasından %25 fazla kilometre" },
    { "code": "DAMAGE", "impactPercent": "-3.10", "explanation": "2 boyalı parça beyanı" }
  ],
  "comparables": [ { "listingId": "...", "priceType": "LISTING_PRICE", "price": { "amount": "879000.00", "currency": "TRY" }, "similarity": "0.91", "modelYear": 2020, "mileageKm": 74000 } ],
  "algorithmVersion": "rb-comparable-1.0.0",
  "disclaimer": "Bu bir tahmindir; resmî veya garantili piyasa değeri değildir. İlan fiyatları gerçekleşmiş satış fiyatlarını yansıtmayabilir."
}
```

### 5.7 İşlemler ve teklifler (`transactions`, `offers`)

| Yöntem | Yol | Yetki | Açıklama | FR |
|---|---|---|---|---|
| POST | `/listings/{id}/offers` | `offer.create`; BR-013/016/017 | İlk teklif → işlem açılır. Yanıt: `{transactionId, offerId}` | FR-080 |
| POST | `/transactions` | `transaction.create` | İlansız DRAFT işlem (`side`, araç bilgisi) | FR-081 |
| GET | `/transactions` | oturum | Katılımcı olunan işlemler; `?status=&role=&organizationId=` | FR-087 |
| GET | `/transactions/{id}` | katılımcı / break-glass | Özet + katılımcılar + aktif teklif + kontrol listesi | FR-087 |
| GET | `/transactions/{id}/timeline` | katılımcı | Görünürlük filtresiyle olaylar | FR-087 |
| POST | `/transactions/{id}/invitations` | başlatan taraf | `{email \| phone, role}` | FR-081 |
| POST | `/transaction-invitations/{token}/accept` | oturum | | FR-081 |
| GET | `/transactions/{id}/offers` | katılımcı | Tüm zincir | FR-083 |
| POST | `/transactions/{id}/offers` | katılımcı taraf | Yeni teklif (PENDING yoksa) | FR-083 |
| POST | `/transactions/{id}/offers/{offerId}/counter` | karşı taraf | `{amount, message?}` | FR-083 |
| POST | `/transactions/{id}/offers/{offerId}/accept` | karşı taraf | Fiyat kilidi | FR-084 |
| POST | `/transactions/{id}/offers/{offerId}/reject` | karşı taraf | | FR-083 |
| POST | `/transactions/{id}/offers/{offerId}/withdraw` | teklifi veren | | FR-083 |
| GET | `/transactions/{id}/allowed-transitions` | katılımcı | Mevcut kullanıcı için mümkün geçişler + eksik ön koşullar | FR-085 |
| POST | `/transactions/{id}/transitions` | haritaya göre | `{to, reason?, inspectionWaived?}`; `If-Match` | FR-085 |
| GET | `/transactions/{id}/checklist` | katılımcı | | FR-086 |
| POST | `/transactions/{id}/checklist/{itemId}/complete` | katılımcı (madde tarafı) | | FR-086 |
| POST | `/transactions/{id}/checklist/{itemId}/reopen` | tamamlayan | Durum aşılmadıysa | FR-086 |
| GET/POST | `/transactions/{id}/notes` | katılımcı | `visibility: ALL \| MY_SIDE` | FR-088 |
| POST | `/transactions/{id}/cancel` | taraf / `transaction.cancel.any` | `{reason}` zorunlu | FR-089, FR-223 |
| POST | `/transactions/{id}/completion-confirmations` | BUYER/SELLER | | FR-090 |
| GET/POST | `/transactions/{id}/payment-records` | katılımcı | Yalnızca `USER_DECLARED` oluşturulabilir | FR-092 |
| GET | `/transactions/{id}/guides/{step}` | katılımcı | `payment`, `notary` rehber içeriği (yapılandırılabilir) | FR-091 |
| GET | `/organizations/{id}/offers` | org üye + `org.offers.respond` | Gelen teklifler kutusu | FR-144 |
| PATCH | `/transactions/{id}/assignee` | org ADMIN | Sorumlu çalışan | FR-144 |

**Örnek: durum geçişi**
```http
POST /api/v1/transactions/0193.../transitions
If-Match: 7
Idempotency-Key: 6c0d...
Content-Type: application/json

{ "to": "DOCUMENT_CHECK", "reason": "Ekspertiz tamamlandı, devam ediyoruz." }
```
```json
200 OK
{ "id": "0193...", "status": "DOCUMENT_CHECK", "version": 8,
  "statusChange": { "from": "INSPECTION", "to": "DOCUMENT_CHECK", "actorUserId": "...", "at": "2026-12-08T10:00:00Z", "reason": "..." } }
```

### 5.8 Belgeler (`documents`)

| Yöntem | Yol | Yetki | Açıklama | FR |
|---|---|---|---|---|
| POST | `/documents/upload-url` | bağlama göre yazma yetkisi | `{ownerType, ownerId, category, fileName, mimeType, sizeBytes}` → presigned PUT (5 dk) + `uploadId` | FR-100 |
| POST | `/documents` | aynı | `{uploadId, expiresAt?, visibility?}` → tarama kuyruğu, `scanStatus: PENDING` | FR-100 |
| POST | `/documents/{id}/versions` | sahip | Yeni sürüm | FR-105 |
| GET | `/documents/{id}` | politika | Meta veri + sürümler | FR-105 |
| POST | `/documents/{id}/download-url` | politika; break-glass için `{justification}` | `{url, expiresAt}` (5 dk); erişim logu | FR-102 |
| PUT | `/documents/{id}/shares` | sahip | Paylaşılan katılımcılar | FR-106 |
| GET | `/documents/{id}/access-logs` | sahip / admin | | FR-107 |
| POST | `/documents/{id}/verification` | `document.verify` | `{status: VERIFIED_BY_PLATFORM \| REJECTED, note}` | FR-103 |
| GET | `/me/documents` | oturum | | — |

### 5.9 Ekspertiz (`inspections`)

| Yöntem | Yol | Yetki | FR |
|---|---|---|---|
| GET | `/inspection-providers?city=` | 🌐 | FR-120 |
| POST | `/transactions/{id}/inspection-appointments` | katılımcı | FR-121 |
| PATCH | `/inspection-appointments/{id}` | katılımcı / atanmış sağlayıcı | FR-121 |
| POST | `/inspection-appointments/{id}/transitions` | aynı | FR-121 |
| POST | `/inspection-appointments/{id}/report` | katılımcı (USER_UPLOADED) / sağlayıcı (PROVIDER_UPLOADED) | FR-122, BR-022 |
| GET | `/inspection-reports/{id}` | katılımcı | FR-122 |
| GET | `/me/inspections` | oturum | — |

### 5.10 Maliyet (`costs`)

| Yöntem | Yol | Yetki | FR |
|---|---|---|---|
| POST | `/cost-estimates` | 🌐 | Bağımsız hesap (kaydedilmez) — FR-181 |
| POST | `/transactions/{id}/cost-estimates` | katılımcı | Kaydedilir, tarife sürümüyle — FR-183 |
| GET | `/transactions/{id}/cost-estimates` | katılımcı | |
| CRUD | `/admin/fee-schedules[/{id}]` | `fee.manage` | FR-180 |

### 5.11 Bildirimler (`notifications`)

| Yöntem | Yol | Yetki | FR |
|---|---|---|---|
| GET | `/me/notifications?unreadOnly=` | oturum | FR-200 |
| GET | `/me/notifications/unread-count` | oturum | FR-200 |
| POST | `/me/notifications/{id}/read` | sahip | FR-200 |
| POST | `/me/notifications/read-all` | oturum | FR-200 |

> Gerçek zamanlı güncelleme MVP'de 30 sn polling (unread-count); SSE/WebSocket v1.1.

### 5.12 Şikâyetler (`complaints`)

| Yöntem | Yol | Yetki | FR |
|---|---|---|---|
| POST | `/complaints` | oturum | FR-224 |
| GET | `/me/complaints` | oturum | FR-224 |

### 5.13 Admin (`admin`)

| Yöntem | Yol | Yetki | FR |
|---|---|---|---|
| GET | `/admin/dashboard` | `admin.dashboard.read` | — |
| GET | `/admin/users`, `/admin/users/{id}` | `user.read.any` | FR-220 |
| POST | `/admin/users/{id}/suspend` · `/reactivate` | `user.suspend` | FR-011 |
| PUT | `/admin/users/{id}/roles` | `user.roles.manage` | FR-220 |
| GET | `/admin/organizations?verificationStatus=` | `organization.read.any` | FR-221 |
| POST | `/admin/organizations/{id}/verification` | `organization.verify` | FR-221 |
| GET | `/admin/listings/moderation-queue` | `listing.moderate` | FR-222 |
| GET | `/admin/listings/{id}` | `listing.moderate` | FR-222 (moderasyon görünümü; VIN değeri yok, yinelenen VIN bayrağı — ADR-026) |
| POST | `/admin/listings/{id}/approve` · `/reject` · `/takedown` | `listing.moderate` | FR-027, FR-222 (ret/kaldırma: `{reasonCode, note?}`; `If-Match` desteklenir) |
| GET | `/admin/transactions` | `transaction.read.any` (liste: yalnız meta) | FR-223 |
| POST | `/admin/transactions/{id}/access` | `transaction.read.any` + `{justification}` → 30 dk erişim izni (break-glass) | BR-026 |
| GET/PATCH | `/admin/complaints[/{id}]` | `complaint.manage` | FR-224 |
| CRUD | `/admin/inspection-providers` | `inspection_provider.manage` | FR-120 |
| GET/PUT | `/admin/settings[/{key}]` | `settings.manage` | FR-226 |
| GET | `/admin/audit-logs` | `audit.read` | FR-227 |
| GET/PATCH | `/admin/data-subject-requests` | `dsr.manage` | BP-09 |

### 5.14 Sistem

| Yöntem | Yol | Not |
|---|---|---|
| GET | `/health/live` | Süreç ayakta |
| GET | `/health/ready` | DB, Redis, storage |
| GET | `/api/docs` | Swagger UI — yalnızca local/staging |

## 6. Web BFF yaklaşımı
Next.js sunucu bileşenleri API'yi doğrudan (iç ağ) çağırır ve kullanıcının cookie'sini iletir. Next.js'te ayrı bir iş mantığı katmanı **yoktur**; tüm iş kuralları ve yetki API'dedir.

## 7. Webhook / dış entegrasyon (gelecek)
Ödeme sağlayıcısı teyidi `POST /integrations/payments/{provider}/webhooks` (imza doğrulamalı) ile gelecek ve `PaymentRecord.verificationSource = PROVIDER_CONFIRMED` yalnızca bu yoldan atanabilecektir (BR-011). MVP'de uç yoktur.
