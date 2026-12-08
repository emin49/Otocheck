# 27 — Faz 3 (Temel) Raporu

> Tarih: 2026-12-08 · Durum: **Onaylandı** (2026-12-08; ADR-004 Seçenek 1) · Önceki: Faz 2 onayı (ADR-015…020 kabul)
> Amaç: Uygulama özelliği yazmadan, her şeyin üzerine kurulacağı çalışan iskeleti kurmak.

![Ana sayfa](assets/faz3-ana-sayfa.png)
![Sistem durumu](assets/faz3-sistem-durumu.png)

## 1. Çıkış kriterleri
| Kriter | Durum | Kanıt |
|---|---|---|
| Yerel ortam tek komutla ayağa kalkar | ✅ Uygulandı ve test edildi | `pnpm bootstrap` (altyapı + derleme + migration + seed), ardından `pnpm dev` |
| Sağlık kontrolü | ✅ | `/api/v1/health/live`, `/ready` (DB, Redis, S3), `/info`; 503 ve sızıntısızlık test edildi |
| Bir uçtan uca test geçer | ✅ | Playwright 4/4: web → API → DB/Redis/S3, aynı origin proxy, 404, güvenlik başlıkları, axe WCAG 2.2 AA |
| CI tanımı yeşil | ✅ | GitHub Actions `emin49/Otocheck` — 2026-12-08 koşusu 48160109598: kalite, entegrasyon, E2E ve güvenlik (gitleaks: sızıntı yok; audit: açık yok) işleri yeşil. İlk koşudaki format ve önbellek hataları `e8dc1f3` ile düzeltildi |

## 2. Tamamlanan işler
| # | İş | Durum |
|---|---|---|
| 1 | Monorepo: pnpm 10 workspaces + Turborepo; paylaşılan ESLint 10 / TS 6 yapılandırması (`packages/config`); Prettier | Uygulandı |
| 2 | Docker Compose: PostgreSQL 16.16, Redis 7.4, SeaweedFS 4.57 (S3), Mailpit, ClamAV (`scan` profili); sağlık kontrolleri; RLS'ye tabi `otocheck_app` rolü ve `otocheck_test` DB'si | Uygulandı (ClamAV yalnızca tanımlı, **başlatılıp test edilmedi**) |
| 3 | `@otocheck/database`: Prisma 7 şeması (68 tablo, 49 enum), 2 migration (şema + kısıt/trigger/rol/RLS), sapma kontrolü boş, idempotent seed (referans roller/izinler + DEMO katalog), `withTenantContext` | Uygulandı ve test edildi |
| 4 | `@otocheck/shared`: hata kataloğu (35 kod), ilan/işlem durum makineleri, izin/rol kataloğu, Zod ortam şeması | Uygulandı ve test edildi |
| 5 | API (NestJS 12): Zod env doğrulama, pino log (maskeleme, istek kimliği), RFC 9457 filtresi, `@Public`/`@RequirePolicy` + açılış denetimi (dekoratörsüz uç → uygulama başlamaz), helmet, throttler, Swagger (üretimde kapalı), Prisma/Redis/S3 servisleri, BullMQ worker | Uygulandı ve test edildi |
| 6 | Web (Next.js 16): Tailwind 4 tasarım tokenları, `packages/ui` (Button, Card, Badge, Alert, Skeleton), Türkçe metin sözlüğü, ana sayfa, sistem durumu (yükleniyor/hata/ulaşılamıyor durumları), 404/hata sayfaları, güvenlik başlıkları | Uygulandı ve test edildi |
| 7 | TC-PERF-006 RLS ölçümü | Ölçüldü — **kriter karşılanmadı, karar bekliyor** (§5) |
| 8 | CI, `pnpm bootstrap`, `.env.example`, kök README, ADR ve doküman güncellemeleri | Uygulandı (CI yalnızca yerelde doğrulandı) |

## 3. Test sonuçları (son koşu: 2026-12-08)
| Paket | Birim | Entegrasyon | E2E |
|---|---|---|---|
| shared | 22 ✅ (satır %100, dal %95.6) | — | — |
| database | 4 ✅ (Prisma enum ↔ shared eşleşmesi, demo seed koruması) | 32 ✅ (21 kısıt/trigger, 9 RLS/tenant, 2 ayrıcalık envanteri) | — |
| api | 12 ✅ (hata filtresi, istek kimliği, Zod pipe, politika denetimi) | 11 ✅ (health, 404/400 Problem Details, güvenlik başlıkları, Swagger kapalı, readiness 503, rate limit 429, worker kuyruğu) | — |
| web | 5 ✅ (durum istemcisi) | — | 4 ✅ (Playwright + axe) |
| **Toplam** | **43** | **43** | **4** — hepsi geçti |

Ayrıca: `pnpm lint`, `typecheck`, `format:check`, `build` temiz; `pnpm audit --prod` → bilinen açık yok (Prisma'nın sabitlediği `effect` paketi override ile yamalı sürüme yükseltildi); kaynakta gizli bilgi deseni taraması temiz.

## 4. Alınan kararlar
| Karar | Kayıt |
|---|---|
| ADR-015…020 kabul edildi | 25 |
| Yerel S3 için MinIO yerine SeaweedFS | **ADR-021** (yeni) |
| Tüm paketler ESM; Jest yerine **Vitest**; ESLint 10; TS 6 `nodenext`. Gerekçe: NestJS 12 yalnızca ESM dağıtılıyor | **ADR-022** (yeni) — araç kararı; 22/18/00'daki Jest ifadeleri güncellendi |
| Testcontainers yerine Docker Compose servisleri (yerelde ve CI'da) | ADR-022 |
| Next `rewrites` yalnızca geliştirme/E2E için; hedef derleme anında sabitlenir, üretimde ters proxy | ADR-020 notu |
| Yerel `pnpm setup` yerine `pnpm bootstrap` (pnpm'in yerleşik `setup` komutuyla çakışma) | README |
| DEMO katalog kurgusal ("Demo Marka …", `is_demo=true`), üretimde yüklenmez; gerçek marka verisi eklenmedi | seed |
| Renk tokenları WCAG AA için koyulaştırıldı (success, warning, turquoise-700; axe bulgusu üzerine) | `packages/ui/src/styles.css` |

## 5. Onayınızı bekleyen karar — ADR-004 / TC-PERF-006
Ayrıntı: [Ek D](appendix/rls-benchmark.md).

- **Toplam ek yük:** RLS'li üretim yolunun p95'i, RLS'siz temele göre **%104** (+5.7 ms).
- **Belgelenen kriter:** < %15 olduğu için test **kaldı**.
- **Maliyetin kaynağı:** RLS politikasının kendisi %13–22. Asıl maliyet, her sorgunun interactive transaction içinde çalışmasından geliyor.
- **Mutlak değer:** p95 11 ms; NFR-001 hedefi 300 ms.

**Önerim:** Seçenek 1.

- RLS tüm tenant tablolarında kalsın.
- Kriter mutlak eşiğe çevrilsin: "p95 artışı ≤ 10 ms ve NFR-001 korunur".
- Bağlam istek başına tek transaction'da kurulsun.

Alternatifler ve sonuçları Ek D §5'te. Kod şu anda Seçenek 1 ile uyumlu.

## 6. Bilinen sorunlar / sınırlamalar
1. **CI GitHub'da koşmadı.** Git deposu yerel; remote yok (OQ-012) ve henüz commit atılmadı.
2. **gitleaks yerelde çalıştırılamadı.** Bu ortamın ağ politikası imajı engelledi. Yerine basit bir desen taraması yapıldı.
3. **Rate limit sayacı bellek içinde.** Birden çok API örneğinde limitler örnek başına sayılır. Redis depolamaya geçiş E-01 kapsamında.
4. **Web CSP'si `'unsafe-inline'` içeriyor** (Next satır içi betikleri). Nonce tabanlı CSP planlandı.
5. **Kimlik doğrulama yok (Faz 4).** `@RequirePolicy` uçları güvenli varsayılan olarak her zaman 401 döner. Henüz böyle bir uç yok.
6. **ClamAV, presigned yükleme ve karantina akışı uygulanmadı.** ClamAV yalnızca compose'da tanımlı (E-07).
7. **Outbox yayıncısı uygulanmadı (ADR-010).** Worker yalnızca `heartbeat` işini çalıştırıyor.
8. **Prisma tenant extension'ı uygulanmadı.** Otomatik `organizationId` filtresi henüz yok; şu an yalnızca RLS ve `withTenantContext` var.
9. **Üretim ters proxy ve dağıtım yapılandırması yok (Faz 7).** API ve web için Dockerfile'lar da henüz yazılmadı.
10. **Peer uyarısı:** `eslint-plugin-react`, ESLint 10'u peer olarak listelemiyor. Çalıştığı doğrulandı; izin verildi.
11. **SET LOCAL sızıntı testinin sınırı:** Aynı havuz bağlantısının yeniden kullanılacağını garanti etmiyor. Asıl güvence `set_config(..., true)` semantiği.
12. **Geliştirme bandı derleme anında belirleniyor.** "Geliştirme aşamasında" bandı statik ana sayfada `next build` sırasındaki `APP_ENV` değerine göre gösteriliyor.

## 7. Kalan işler (Faz 3 dışı, kayıt altında)
- **ADR-004 kararı** (§5).
- **OQ-012:** git remote ve ilk commit/push (sizin onayınızla).
- **Konteyner imajları:** API, worker ve web için Dockerfile'lar (Faz 7 öncesi, E-00).
- **Prisma tenant extension:** request-scoped `RequestContext` ile birlikte (Faz 4, E-01).

## 8. Sonraki faz — Faz 4 (MVP çekirdek), ilk dilim E-01 Kimlik ve Organizasyon
- **Kimlik doğrulama:**
  - Kayıt ve giriş.
  - E-posta doğrulama (Mailpit) ve telefon OTP arayüzü (sağlayıcı soyutlaması).
  - Argon2id, EdDSA access token ve rotasyonlu refresh token (ADR-005, ADR-019).
  - CSRF.
- **Yetkilendirme:** `PolicyGuard`'ın gerçek izin kontrolü ve CASL kaynak politikaları.
- **Organizasyon:** Organizasyon oluşturma, üye davetleri ve çalışan izinleri.
- **Testler:** Yetki matrisi testleri (AC-xxx ↔ TC-xxx).
