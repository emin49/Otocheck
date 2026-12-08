# 18 — Sistem Mimarisi (Öneri)

> Sürüm: v0.1 · Tarih: 2026-12-07 · Durum: Öneri — Faz 2'de detaylandırılacak

## 1. Mimari stil
**Modüler monolit** (ADR-001): Tek NestJS uygulaması (API) + aynı kod tabanından ayrı başlatılan **worker** süreci (BullMQ işleri). Modüller kendi domain sınırlarına sahiptir; iletişim açık servis arayüzleri ve domain olayları üzerinden yapılır. Mikroservise geçiş yalnızca belgelenmiş ölçek/ekip gerekçesiyle.

## 2. Bağlam diyagramı (C4 — Seviye 1)

```mermaid
flowchart LR
    U1[Bireysel kullanıcı] --> WEB
    U2[Galeri kullanıcısı] --> WEB
    U3[Ekspertiz sağlayıcı] --> WEB
    U4[Admin / Destek] --> WEB
    MOB[Mobil uygulamalar - gelecek] -.-> API
    WEB[OTOCHECK Web - Next.js] --> API[OTOCHECK API - NestJS]
    API --> EMAIL[E-posta sağlayıcı]
    API --> SMS[SMS sağlayıcı - soyutlama]
    API --> AI[AI sağlayıcı - soyutlama, Faz 5]
    API --> S3[(S3 uyumlu depolama)]
    API -.-> PAY[Ödeme sağlayıcı - gelecek, lisanslı ortak]
    API -.-> GOV[Resmî sistemler - yalnızca yetkili erişimle, gelecek]
```

## 3. Konteyner diyagramı (C4 — Seviye 2)

```mermaid
flowchart TB
    subgraph Client
      B[Tarayıcı]
    end
    subgraph Platform
      W[apps/web<br/>Next.js App Router<br/>SSR + RSC]
      A[apps/api<br/>NestJS REST /api/v1<br/>OpenAPI]
      WK[apps/api worker modu<br/>BullMQ processors]
      PG[(PostgreSQL 16<br/>Prisma)]
      R[(Redis 7<br/>kuyruk, cache, rate limit)]
      S3[(Object storage<br/>public-media / private-documents)]
      AV[ClamAV<br/>dosya tarama]
    end
    B --> W
    B -->|XHR /api/v1, httpOnly cookie| A
    W -->|SSR veri çekme| A
    A --> PG
    A --> R
    A -->|imzalı URL| S3
    WK --> PG
    WK --> R
    WK --> S3
    WK --> AV
```

**Not:** Web ve API aynı üst alan adı altında (`otocheck.com.tr` ve `api.otocheck.com.tr` veya `/api` reverse proxy) çalışarak cookie tabanlı auth'u basitleştirir. [ÖNERİ: reverse proxy ile aynı origin]

## 4. Monorepo yapısı

```
otocheck/
├─ apps/
│  ├─ web/                 # Next.js (App Router), Tailwind, shadcn/ui
│  └─ api/                 # NestJS; main.ts (http) + worker.ts (queues)
├─ packages/
│  ├─ shared/              # Zod şemaları, enum'lar, durum geçiş haritaları, tipler, hata kodları
│  ├─ config/              # eslint, tsconfig, prettier, tailwind preset
│  └─ ui/                  # Paylaşılan React bileşenleri (shadcn tabanlı tasarım sistemi)
├─ infrastructure/
│  ├─ docker/              # Dockerfile'lar, docker-compose (pg, redis, minio, mailpit, clamav)
│  └─ database/            # Prisma şeması, migration'lar, seed (dev/demo)
├─ docs/
└─ .github/workflows/      # CI
```
Araçlar: **pnpm workspaces + Turborepo** (ADR-002).

> Talimattaki `docs/requirements`, `docs/analysis`… alt klasör önerisi yerine numaralı dosyalar `docs/` kökünde tutulmuştur (talimatın Bölüm 10 dosya listesiyle uyumlu). Alt klasör tercih edilirse Faz 2'de taşınabilir.

## 5. Backend modülleri

| NestJS modülü | Sorumluluk | Bağımlılık |
|---|---|---|
| `auth` | Kayıt, giriş, token, oturum, doğrulama, şifre sıfırlama | users, notifications |
| `users` | Profil, roller, askıya alma, rıza | — |
| `organizations` | Galeri/ekspertiz org, üyelik, izinler, doğrulama | users, documents |
| `catalog` | Marka/model/donanım/özellik | — |
| `vehicles` | Araç kaydı, hasar, hassas alan şifreleme | catalog |
| `listings` | İlan yaşam döngüsü, görseller, moderasyon | vehicles, documents |
| `search` | Arama sorguları, favoriler, kayıtlı aramalar, karşılaştırma | listings |
| `valuation` | Değerleme motoru (strateji deseni: `RuleBasedComparableStrategy`) | listings, catalog |
| `transactions` | İşlem dosyası, durum makinesi, katılımcılar, davet, kontrol listesi, notlar | listings, vehicles |
| `offers` | Teklif zinciri | transactions |
| `documents` | Yükleme, sürüm, erişim, imzalı URL, tarama | storage |
| `inspections` | Sağlayıcı, randevu, rapor | transactions, documents |
| `costs` | Tarife ve hesaplama | — |
| `notifications` | In-app, e-posta, SMS kanalları, tercihler, şablonlar | — |
| `complaints` | Şikâyetler | — |
| `admin` | Admin uçları (diğer modül servislerini kullanır) | hepsi |
| `audit` | Audit log yazımı (interceptor + açık çağrı) | — |
| `ai-assistant` | Faz 5; `AiProvider` arayüzü | search, valuation, inspections |
| `common/infra` | Prisma, Redis, kuyruk, storage, config, logger, hata filtresi | — |

## 6. Katmanlar (her modülde)
`controller` (HTTP, DTO doğrulama) → `application service` (use case, transaction sınırı, yetki politikası) → `domain` (durum makineleri, iş kuralları — framework bağımsız, saf TS, %100 test) → `repository` (Prisma). Kural: domain katmanı Prisma veya NestJS import etmez.

## 7. API standartları (özet — detay Faz 2, doküman 19)
- Temel yol: `/api/v1`; kaynak adları çoğul, kebab-case: `/api/v1/transactions/{id}/offers`.
- Durum geçişleri **komut uçlarıyla**: `POST /api/v1/transactions/{id}/transitions` `{ "to": "INSPECTION", "reason": "..." }` — PATCH ile durum alanı güncellenmez.
- Hata formatı: RFC 9457 Problem Details + uygulama hata kodu (`code: "TRANSACTION_INVALID_TRANSITION"`), alan hataları `errors[]`.
- Sayfalama: cursor tabanlı (`?cursor=&limit=`), yanıt `{ data, nextCursor }`.
- İdempotency: teklif/durum geçişi gibi yazma uçlarında `Idempotency-Key` başlığı desteği.
- Eşzamanlılık: `If-Match`/`version` ile iyimser kilit.
- OpenAPI otomatik üretim (`@nestjs/swagger`); paylaşılan Zod şemaları.
- Tarih ISO-8601 UTC; para string olarak (`"1250000.00"`) taşınır (kayan nokta hatası önlenir).

## 8. Kimlik doğrulama ve yetkilendirme
- **AuthN:** Kendi auth modülü (ADR-005). Access token (JWT, 15 dk, bellek/cookie) + refresh token (opak, DB'de hash, rotasyonlu, httpOnly cookie). Mobil istemciler için aynı akış, token'lar güvenli depolamada.
- **AuthZ:** Üç katman:
  1. **RBAC** — rol → izin (`listing.create`, `transaction.transition` …).
  2. **Organizasyon kapsamı** — üyelik + üye izin seti.
  3. **Kaynak bazlı politika (ABAC)** — sahiplik, işlem katılımcılığı, durum. **CASL** ile politika tanımı (ADR-003), NestJS guard + servis içi kontrol.
- Varsayılan deny; yetkisiz kaynak erişiminde (ifşa riski varsa) 404.
- Frontend: Next.js middleware ile rota koruması (UX), gerçek kontrol API'de.

## 9. Veri ve depolama
- PostgreSQL 16, Prisma ORM; RLS politikaları migration'larda SQL olarak.
- Redis: BullMQ kuyrukları, rate limit, kısa süreli cache (katalog, arama facet sayıları).
- Object storage: `public-media` (işlenmiş ilan fotoğrafları, CDN arkası) ve `private-documents` (yalnızca imzalı URL). Yerelde MinIO.
- Görsel işleme: `sharp` (worker), EXIF temizleme, WebP/AVIF varyantlar.

## 10. Asenkron işleme ve olaylar
- **Transactional outbox** (ADR-010): Domain değişikliği ile `outbox_events` aynı DB transaction'ında yazılır; worker yayınlar → bildirim, audit zenginleştirme, arama cache invalidation.
- Kuyruklar: `email`, `sms`, `notifications`, `media`, `document-scan`, `valuation`, `scheduled` (teklif süresi dolumu, ilan süresi, hatırlatmalar, KVKK imha).

## 11. Değerleme motoru (MVP algoritması)
1. Girdiye göre karşılaştırılabilir kümeyi bul: aynı model (+ donanım varsa), model yılı ±2, km ±%30, aktif + son 90 günde arşivlenmiş/satılmış ilanlar.
2. Her karşılaştırmalı için benzerlik skoru (yıl, km, donanım, hasar, şehir ağırlıklı).
3. Ayarlamalar: km farkı, yaş farkı, hasar durumu için yapılandırılabilir katsayılarla fiyat normalizasyonu (katsayılar `system_settings`'te, sürümlü).
4. Ağırlıklı yüzdelik dilimler: P20 = min, P50 = ortalama (medyan), P80 = max.
5. Veri kalitesi: örneklem büyüklüğü ve dağılıma göre (ör. n ≥ 30 ve düşük varyans → HIGH; n < 5 → INSUFFICIENT).
6. Çıktıda kaynak dağılımı (ilan fiyatı / beyan edilen işlem fiyatı / demo) ayrı gösterilir.
> Katsayılar ve eşikler başlangıçta **varsayımdır**, gerçek veriyle kalibre edilmelidir.

## 12. AI asistan (Faz 5 — taslak)
- `AiProvider` arayüzü (`chat`, `stream`); adaptörler yapılandırmayla seçilir; anahtarlar secret manager'da.
- **Grounding:** Asistan yalnızca araç çağrılarıyla (tool use) platform verisini alır: `getListing`, `compareListings`, `explainValuation`, `getInspectionReport` — kullanıcının yetkisi kapsamında.
- Sistem talimatında: resmî kayıt/hasar/doğrulama bilgisi üretmeme kuralı; yanıtlar "AI tarafından üretildi" etiketi.
- PII maskeleme, konuşma saklama süresi, KVKK yurt dışı aktarım değerlendirmesi (OQ-008).

## 13. Güvenlik mimarisi (özet — detay doküman 20, Faz 2)
- Bkz. NFR-030 … NFR-044.
- Gizli yönetim: ortam değişkenleri yalnızca yerelde; prod'da bulut secret manager.
- Alan şifreleme anahtarları için zarf şifreleme (KMS) ve anahtar rotasyonu.
- Audit: NestJS interceptor ile admin uçları otomatik; domain servislerinde kritik eylemler açık çağrı.

## 14. Ortamlar ve dağıtım (öneri)
| Ortam | Amaç | Veri |
|---|---|---|
| local | Geliştirme (`docker compose`) | Demo seed (`is_demo=true`) |
| test/CI | Otomatik testler | Testcontainers / CI servis konteynerleri |
| staging | Kabul testi | Demo + anonim veri |
| production | Canlı | Gerçek veri; demo seed çalıştırılması engellenir |

Barındırma: OQ-005 kararına bağlı. Mimari bulut-bağımsızdır (konteyner + yönetilen PostgreSQL + yönetilen Redis + S3 uyumlu depolama).

## 15. Teknoloji seçimleri özeti
| Alan | Seçim | Not |
|---|---|---|
| Paket yöneticisi | pnpm + Turborepo | ADR-002 |
| Validasyon | Zod (shared) + `nestjs-zod` | Tek şema, iki taraf |
| Yetki | CASL | ADR-003 |
| Frontend veri | TanStack Query (client), RSC fetch (server) | |
| Formlar | React Hook Form + Zod | |
| Log | pino (nestjs-pino) | |
| Test | Vitest, Supertest, Playwright, Docker Compose (ADR-022) | |
| Görsel | sharp | |
| E-posta geliştirme | Mailpit | |
