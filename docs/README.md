# OTOCHECK — Dokümantasyon Dizini

> Aşama: **FAZ 4 — MVP ÇEKİRDEK** · Durum: **Devam ediyor** (ilk dilim: E-01 Kimlik ve Organizasyon)
> Faz 1, 2 ve 3 ürün sahibi tarafından 2026-12-08'de onaylandı.
> Son güncelleme: 2026-12-08
> Faz 3 (Temel) iskeleti kuruldu: kod depo kökünde (`apps/`, `packages/`, `infrastructure/`). `appendix/` altındaki şema ve SQL dosyaları Faz 2 taslaklarıdır; güncel kaynak `infrastructure/database/` (Prisma şeması ve migration'lar). Faz 3 raporu: [27-phase-3-report.md](27-phase-3-report.md).

## Doküman durumu

| # | Doküman | Durum | Faz |
|---|---|---|---|
| 00 | [Keşif Özeti, Açık Sorular, Onay Kaydı](00-discovery-summary.md) | ✅ v1.0 onaylandı | Faz 1 |
| 01 | [Proje Tüzüğü](01-project-charter.md) | ✅ v0.1 onaylandı | Faz 1 |
| 02 | [Ürün Vizyonu](02-product-vision.md) | ✅ v0.1 onaylandı | Faz 1 |
| 03 | [Pazar ve Rakip Analizi](03-market-and-competitor-analysis.md) | 🟡 Ön analiz (doğrulanmamış veriler) | Faz 1 |
| 04 | [İş Gereksinimleri Dokümanı (BRD)](04-business-requirements-document.md) | ✅ v0.1 onaylandı | Faz 1 |
| 05 | [Ürün Gereksinimleri Dokümanı (PRD)](05-product-requirements-document.md) | ✅ v0.1 onaylandı | Faz 1 |
| 06 | [Fonksiyonel Gereksinimler](06-functional-requirements.md) | ✅ v0.1 onaylandı | Faz 1 |
| 07 | [Fonksiyonel Olmayan Gereksinimler](07-non-functional-requirements.md) | ✅ v0.1 onaylandı | Faz 1 |
| 08 | [Kullanıcı Personaları](08-user-personas.md) | ✅ v0.1 onaylandı | Faz 1 |
| 09 | [Kullanıcı Yolculukları](09-user-journeys.md) | ✅ v0.1 onaylandı | Faz 1 |
| 10 | [Use Case'ler](10-use-cases.md) | 🆕 v1.0 inceleme | Faz 2 |
| 11 | [Kullanıcı Hikâyeleri](11-user-stories.md) | 🆕 v1.0 inceleme | Faz 2 |
| 12 | [Kabul Kriterleri](12-acceptance-criteria.md) | 🆕 v1.0 inceleme | Faz 2 |
| 13 | [As-Is / To-Be Analizi](13-as-is-to-be-analysis.md) | 🆕 v1.0 inceleme | Faz 2 |
| 14 | [İş Süreçleri](14-business-processes.md) | ✅ v0.1 onaylandı | Faz 1 |
| 15 | [BPMN Süreç Modelleri](15-bpmn-process-models.md) | 🆕 v1.0 inceleme | Faz 2 |
| 16 | [Veritabanı ER Modeli](16-database-er-model.md) | 🆕 v1.0 — fiziksel model DB'de doğrulandı | Faz 1–2 |
| 17 | [Domain Modeli](17-domain-model.md) | 🆕 v1.0 inceleme | Faz 2 |
| 18 | [Sistem Mimarisi](18-system-architecture.md) | ✅ v0.1 onaylandı | Faz 1 |
| 19 | [API Spesifikasyonu](19-api-specification.md) | 🆕 v1.0 inceleme | Faz 2 |
| 20 | [Güvenlik ve Gizlilik](20-security-and-privacy.md) | 🆕 v1.0 inceleme | Faz 2 |
| 21 | [Hukuki Uyum Analizi](21-legal-compliance-analysis.md) | 🟡 Ön analiz (hukukçu onayı gerekli) | Faz 1 |
| 22 | [Test Stratejisi](22-test-strategy.md) | 🆕 v1.0 inceleme | Faz 2 |
| 23 | [Risk Kaydı](23-risk-register.md) | ✅ v0.1 onaylandı | Faz 1 |
| 24 | [Ürün Yol Haritası ve MVP Backlog](24-product-roadmap.md) | ✅ M0 tamam, M1 inceleme | Faz 1–2 |
| 25 | [Mimari Karar Kayıtları (ADR)](25-architecture-decision-records.md) | ✅ ADR-001…014 kabul · 🆕 ADR-015…020 inceleme | Faz 1–2 |
| 26 | [İzlenebilirlik Matrisi](26-traceability-matrix.md) | 🆕 Betikle üretilir (`tools/gen_traceability.py`) | Faz 2 |
| 27 | [Faz 3 Raporu](27-phase-3-report.md) | ✅ Onaylandı | Faz 3 |
| 28 | [Faz 4 İlerleme Raporu](28-phase-4-progress.md) | 🟡 Sürüyor | Faz 4 |

### Ekler (`appendix/`)
| Dosya | İçerik |
|---|---|
| [schema.prisma](appendix/schema.prisma) | Prisma şema taslağı — `prisma validate` geçerli |
| [raw-sql-constraints.sql](appendix/raw-sql-constraints.sql) | Partial unique, CHECK, EXCLUDE, trigger, RLS, DB rolleri |
| [constraint-tests.sql](appendix/constraint-tests.sql) | DB kısıt testleri — PostgreSQL 16'da 27/27 PASS (Faz 3'te Vitest entegrasyon testlerine taşındı) |
| [rls-benchmark.md](appendix/rls-benchmark.md) | TC-PERF-006 RLS ek yükü ölçümü — karar bekliyor |

## Kimlik (ID) şeması

| Önek | Anlamı | Doküman |
|---|---|---|
| BO-xxx | İş hedefi (Business Objective) | 01, 04 |
| BR-xxx | İş kuralı (Business Rule) | 04 |
| BRQ-xxx | İş gereksinimi (Business Requirement) | 04 |
| FR-xxx | Fonksiyonel gereksinim | 06 |
| NFR-xxx | Fonksiyonel olmayan gereksinim | 07 |
| PER-xx | Persona | 08 |
| UJ-xx | Kullanıcı yolculuğu | 09 |
| UC-xxx | Use case | 10 |
| US-xxx | Kullanıcı hikâyesi | 11 |
| AC-xxx | Kabul kriteri | 12 |
| TC-xxx | Test senaryosu | 22 |
| BP-xx | İş süreci | 14 |
| RSK-xxx | Risk | 23 |
| ADR-xxx | Mimari karar | 25 |
| OQ-xxx | Açık soru | 00 |
| AS-xxx | Varsayım | 00 |
| LC-xxx | Hukuki gereksinim/kontrol | 21 |

İzlenebilirlik zinciri: **BO → BRQ/BR → FR/NFR → US → AC → TC**. Matris: [26](26-traceability-matrix.md).

## Etiket sözlüğü

- **[ONAYLI]**: Proje talimatında açıkça istenmiş gereksinim.
- **[VARSAYIM]**: Ekibin varsaydığı, onay bekleyen konu.
- **[ÖNERİ]**: Ekip tavsiyesi.
- **[AÇIK SORU]**: Ürün sahibinin yanıtlaması gereken konu.
- **[DOĞRULANMALI]**: Dış kaynak/hukukçu tarafından teyit edilmesi gereken bilgi.
