# OTOCHECK

Türkiye için araç alım-satım pazar yeri ve işlem yönetimi platformu (monorepo).

> **Durum:** Faz 3 (Temel) — çalışan iskelet. Henüz kullanıcıya açık iş özelliği yoktur.
> Ürün ve mimari dokümanları: [`docs/`](docs/README.md) · Faz 3 raporu: [`docs/27-phase-3-report.md`](docs/27-phase-3-report.md)

## Gereksinimler

- Node.js **22.12+** (veya 24+) — `.nvmrc`
- pnpm **10.28** (`corepack enable`)
- Docker (Compose v2)

## Hızlı başlangıç

```bash
pnpm bootstrap   # .env oluşturur, bağımlılıkları kurar, Docker servislerini başlatır, migration + seed
pnpm dev         # Web http://localhost:3000 · API http://localhost:4000/api/v1
```

| Adres                                     | Açıklama                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| http://localhost:3000                     | Web (Next.js)                                          |
| http://localhost:3000/durum               | Sistem durumu (web → API → DB/Redis/S3)                |
| http://localhost:4000/api/v1/health/ready | API hazır olma kontrolü                                |
| http://localhost:4000/api/docs            | Swagger (yalnızca üretim dışı, `SWAGGER_ENABLED=true`) |
| http://localhost:8025                     | Mailpit (yerel e-posta kutusu)                         |

## Komutlar

| Komut                                                     | Ne yapar                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm bootstrap`                                          | İlk kurulum (idempotent; mevcut `.env`'e dokunmaz)                                  |
| `pnpm dev` / `pnpm dev:worker`                            | Web + API geliştirme sunucuları / arka plan worker'ı                                |
| `pnpm infra:up` · `infra:down` · `infra:reset`            | Docker servisleri (reset verileri siler)                                            |
| `pnpm db:migrate` · `db:seed` · `db:studio`               | Migration uygula · referans + DEMO veri · Prisma Studio                             |
| `pnpm lint` · `typecheck` · `format:check`                | Statik kontroller                                                                   |
| `pnpm test`                                               | Birim testleri                                                                      |
| `pnpm test:integration`                                   | Gerçek Postgres/Redis/S3 ile entegrasyon testleri (önce `infra:up`)                 |
| `pnpm test:e2e`                                           | Playwright uçtan uca testleri (derleme + `infra:up` + migration gerekir)            |
| `pnpm bench:rls`                                          | TC-PERF-006 RLS ek yükü ölçümü                                                      |
| `pnpm admin:role --email <e-posta> --role PLATFORM_ADMIN` | Personel rolü ata (`--revoke` ile kaldır); önce `pnpm --filter @otocheck/api build` |

## Yapı

```
apps/
  api/        NestJS 12 API + worker (aynı kod tabanı, iki giriş noktası)
  web/        Next.js 16 (App Router), Tailwind 4
packages/
  shared/     Hata kataloğu, durum makineleri, izin kataloğu, ortam şeması (Zod)
  ui/         Tasarım tokenları + shadcn/ui tabanlı bileşenler
  config/     Paylaşılan ESLint ve TypeScript yapılandırmaları
infrastructure/
  database/   Prisma şeması, migration'lar (kısıtlar, trigger'lar, RLS), seed, DB testleri
  docker/     Yerel servisler: PostgreSQL 16, Redis 7, SeaweedFS (S3), Mailpit, ClamAV
docs/         Keşif, analiz ve mimari dokümanları, ADR'ler
```

## Güvenlik ve veri notları

- `.env.example` içindeki değerler **yalnızca yerel Docker servisleri** içindir; gerçek ortamlarda gizli bilgi yöneticisi kullanılır. API, üretimde yerel kimlik bilgilerini ve açık Swagger'ı reddeder.
- Uygulama veritabanına RLS'ye tabi `otocheck_app` rolüyle bağlanır; migration'lar ayrı sahip rolüyle çalışır (ADR-004).
- Seed'deki katalog verileri **DEMO**'dur (`is_demo = true`, "Demo" önekli; gerçek marka/model değildir) ve üretimde yüklenmez.
- Herkese açık ilan yayını `PUBLIC_LISTINGS_ENABLED` bayrağıyla kapalıdır (ADR-015).
