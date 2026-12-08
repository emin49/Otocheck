# 22 — Test Stratejisi

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2

## 1. Amaç ve ilkeler
- Hiçbir özellik testsiz "tamamlandı" sayılmaz (çalışma kuralı 11, DoD).
- İş kuralları ve yetki, testlerin **birinci önceliğidir**: durum makineleri, politika kuralları ve tenant izolasyonu en yüksek kapsamla test edilir.
- Testler gerçek PostgreSQL ve Redis ile çalışır (Testcontainers / CI servisleri). Veritabanı mock'lanmaz; dış sağlayıcılar (e-posta, SMS, AI, ödeme) adaptör seviyesinde sahte uygulamayla değiştirilir.
- Test verisi factory'lerle üretilir; seed verisine bağımlı test yazılmaz.

## 2. Test piramidi ve araçlar

| Seviye | Kapsam | Araç | Konum | Hedef |
|---|---|---|---|---|
| Birim | Domain (durum makineleri, değerleme hesapları, ücret hesapları, politika kuralları), saf yardımcılar | Vitest | `apps/api/src/**/*.spec.ts`, `packages/shared/**/*.spec.ts` | Domain ≥ %90 satır; durum makinesi ve politikalarda %100 dal |
| Entegrasyon | Servis + Prisma + gerçek DB; kuyruk işleyicileri; RLS | Vitest + Docker Compose servisleri | `apps/api/test/integration` | Her use case'in ana ve istisna yolları |
| API (sözleşme) | HTTP katmanı: doğrulama, hata formatı, yetki, idempotency | Vitest + Supertest | `apps/api/test/e2e` | Her uç için ≥ 1 başarılı + yetkisiz + doğrulama hatası |
| Bileşen (UI) | Form doğrulama, durum bileşenleri | Vitest + React Testing Library | `apps/web/**/*.test.tsx`, `packages/ui` | Kritik bileşenler |
| Uçtan uca | Tarayıcıda kullanıcı akışları | Playwright | `apps/web/e2e` | Her MVP akışı ≥ 1 senaryo (NFR-072) |
| Erişilebilirlik | Sayfa taraması | @axe-core/playwright | E2E içinde | Kritik/ciddi ihlal = 0 (AC-X06) |
| Performans | Yük ve stres | k6 | `infrastructure/perf` | NFR-001–007 |
| Güvenlik | SAST, bağımlılık, gizli bilgi, DAST | Semgrep, pnpm audit, gitleaks, Trivy, OWASP ZAP | CI + staging | Kritik bulgu = 0 |

## 3. Test kimlikleri ve izlenebilirlik
- **AC-xxx ↔ TC-xxx:** Her kabul kriteri için aynı numaralı test senaryosu vardır (ör. AC-092 → TC-092). Test adı kimliği içerir: `it('TC-092 rejects transition not in map', ...)`.
- Çapraz kesen ve teknik testler önekli kimlik kullanır:

| Önek | Alan | Örnekler |
|---|---|---|
| TC-SEC-xxx | Güvenlik (auth, CSRF, XSS, başlıklar, rate limit) | TC-SEC-001 kaba kuvvet kilidi; TC-SEC-004 refresh yeniden kullanım; TC-SEC-005 CSRF token yok → 403; TC-SEC-006 ilan açıklamasında script çıktısı kaçışlı |
| TC-AUTHZ-xxx | Yetki matrisi | Otomatik üretilen matris testi (§4) |
| TC-TEN-xxx | Tenant izolasyonu | Her org-kapsamlı uç için A→B erişim denemesi |
| TC-TRX-xxx | İşlem durum makinesi | Tüm (durum × hedef) kombinasyonları |
| TC-OFR-xxx | Teklif değişmezliği ve eşzamanlılık | |
| TC-DOC-xxx | Belge güvenliği | Imzalı URL TTL, EICAR, MIME sahteciliği |
| TC-AUD-xxx | Audit | Kritik eylemlerde kayıt; UPDATE/DELETE reddi |
| TC-PERF-xxx | Performans | §6 |
| TC-A11Y-xxx | Erişilebilirlik | |

Tam eşleme: [26 — İzlenebilirlik Matrisi](26-traceability-matrix.md).

## 4. Yetki ve tenant testleri (otomatik matris)
- `packages/shared` içindeki **uç nokta → politika** kayıt defterinden (her controller metodunun `@RequirePolicy` meta verisi) test üretilir.
- Her uç için personalar: `anonymous, individualA, individualB, dealerA_admin, dealerA_employee(no perms), dealerB_admin, support, admin`.
- Beklenen sonuçlar yetki matrisinden ([06](06-functional-requirements.md) ve [20 §4](20-security-and-privacy.md)) tablo olarak tanımlanır; test her kombinasyonu çağırır ve HTTP durumunu doğrular.
- **Tenant izolasyonu (TC-TEN):** `dealerA` verisi oluşturulur; `dealerB` kullanıcısıyla liste/okuma/güncelleme/silme denemeleri **404/403** ve liste sonuçlarında **sıfır** sızıntı beklenir. Ayrıca RLS testleri: uygulama katmanı filtresi devre dışı bırakılmış özel bir test bağlantısıyla doğrudan SQL denemesi → 0 satır.

## 5. Durum makinesi testleri
- `TRANSACTION_TRANSITIONS` ve `LISTING_TRANSITIONS` için **tam kombinasyon testi**: 8 × 8 işlem durumu çifti ve her aktör tarafı; haritada olmayan her çift için ret, olanlar için guard'ların tek tek ihlali.
- Özellik tabanlı test (fast-check): rastgele geçerli komut dizilerinde değişmezlerin (INV-T01…T08) korunması.
- Eşzamanlılık: aynı işlem/teklif için paralel istekler (Promise.all) → tek başarı, tutarlı son durum.

## 6. Performans testleri (k6)

| TC | Senaryo | Veri | Hedef |
|---|---|---|---|
| TC-PERF-001 | Arama karışık filtreler | 50.000 ACTIVE demo ilan | p95 < 500 ms @ 200 RPS |
| TC-PERF-002 | İlan detay | aynı | p95 < 300 ms @ 300 RPS |
| TC-PERF-003 | Teklif oluşturma | 5.000 kullanıcı | p95 < 500 ms @ 50 RPS, hata < %0,1 |
| TC-PERF-004 | Değerleme | 50.000 ilan | p95 < 2 sn @ 20 RPS |
| TC-PERF-005 | Soak (2 saat) | karma | Bellek sızıntısı yok, hata oranı sabit |
| TC-PERF-006 | RLS ek yükü (ADR-004 karar testi) | org ilanları | RLS'li yolun p95 artışı ≤ 10 ms **ve** NFR-001 korunur (2026-12-08'de %15 göreli eşikten değiştirildi — Ek D) |

## 7. Ortamlar ve veri

| Ortam | Kullanım | Veri |
|---|---|---|
| Yerel | Geliştirici testleri | Factory + Testcontainers |
| CI | Tüm otomatik testler | Geçici konteynerler, her koşuda temiz |
| Staging | E2E smoke, ZAP, k6, kabul testi | Demo seed (`is_demo=true`) + sentetik veri; gerçek kişisel veri **yok** |
| Prod | Yalnızca sentetik izleme (health, smoke okuma) | — |

## 8. CI kalite kapıları (PR başına)
1. Lint + typecheck + format.
2. Birim + entegrasyon + API testleri (paralel; DB konteyneri).
3. Kapsam eşikleri (domain %90, genel %80) — düşüşte build kırılır.
4. Yetki matrisi + tenant testleri.
5. Build (web + api), Prisma migration dry-run.
6. Güvenlik: `pnpm audit --prod` (kritik), gitleaks, Semgrep.
7. Playwright smoke (kritik 5 akış) — ana dala birleştirmede tam E2E.

## 9. Kritik E2E senaryoları (Playwright)

| TC | Akış | Kapsanan AC |
|---|---|---|
| TC-E2E-001 | Kayıt → e-posta (Mailpit) → OTP (konsol adaptörü) → panel | AC-001, AC-006, AC-008 |
| TC-E2E-002 | Satıcı ilan sihirbazı → onaya gönder → moderatör onayı → aramada görünür | AC-040, AC-048, AC-049, AC-061 |
| TC-E2E-003 | Alıcı arama → karşılaştırma → değerleme konumu → teklif | AC-061, AC-069, AC-076, AC-077 |
| TC-E2E-004 | Pazarlık → kabul → ekspertiz kaydı → rapor → belge paylaşımı → kontrol listesi → ödeme beyanı → çift onay → SOLD | AC-085–105, AC-107, AC-110, AC-123 |
| TC-E2E-005 | Galeri onboarding → admin doğrulama → çalışan daveti → galeri adına ilan | AC-027, AC-031, AC-033, AC-058 |
| TC-E2E-006 | İlansız işlem + davet kabulü | AC-082, AC-083 |
| TC-E2E-007 | İptal → ilan yeniden ACTIVE | AC-102 |
| TC-E2E-008 | Admin askıya alma → kullanıcı oturumu düşer, ilanlar gizlenir | AC-025 |

Her E2E senaryosu masaüstü (1280px) ve mobil (Pixel 7 emülasyonu) profillerinde koşar.

## 10. Hata yönetimi ve raporlama
- Başarısız E2E için trace yalnızca yeniden denemede (`--trace on-first-retry`), ekran görüntüsü ve video CI artefaktı.
- Kararsız (flaky) test politikası: karantinaya alınır, 5 iş günü içinde düzeltilir; karantina listesi izlenir.
- Faz sonu test raporu: koşulan test sayısı, kapsam, açık hatalar, bilinen sorunlar.
