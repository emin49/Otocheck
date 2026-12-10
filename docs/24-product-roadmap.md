# 24 — Ürün Yol Haritası ve Önceliklendirilmiş Backlog

> Sürüm: v0.1 · Tarih: 2026-12-07
> Süreler ekip büyüklüğü bilinmediği için **göreli** verilmiştir (OQ-010). Referans varsayım: 2 full-stack + 1 frontend + 0,5 QA + 0,5 DevOps; 2 haftalık sprintler.

## 1. Stratejik senaryolar (OQ-001'e bağlı)

| Senaryo | Açıklama | Ne zaman |
|---|---|---|
| **A — Tam pazar yeri MVP** | Herkese açık ilan + işlem yönetimi | EİDS/hukuki yol netse |
| **B — İşlem öncelikli MVP (önerilen başlangıç)** | Galeri envanteri + kapalı beta ilan + "kendi anlaşmanı getir" işlem yönetimi; herkese açık ilan yayını hukuki onay sonrası açılır (özellik bayrağı) | EİDS süreci belirsizse |

İki senaryoda da kod tabanı aynıdır; fark `PUBLIC_LISTINGS_ENABLED` özellik bayrağı ve lansman planıdır.

## 2. Faz ve kilometre taşları

```mermaid
gantt
    title OTOCHECK yol haritası (göreli, sprint = 2 hafta)
    dateFormat  X
    axisFormat  S%s
    section Faz 1-2
    Keşif (bu çalışma)               :done, d1, 0, 1
    Mimari + detaylı analiz           :done, d2, 1, 2
    section Faz 3
    Temel (monorepo, CI, Docker, DB)  :done, f1, 2, 3
    section Faz 4 - MVP çekirdek
    Auth + Kullanıcı + Org            :c1, 3, 5
    Katalog + Araç + İlan + Moderasyon:c2, 5, 7
    Arama + Favori + Karşılaştırma    :c3, 7, 8
    Değerleme v1                      :c4, 8, 9
    İşlem + Teklif + Durum makinesi   :c5, 9, 11
    Doküman + Ekspertiz-lite + Maliyet:c6, 11, 12
    Bildirim + Admin                  :c7, 12, 13
    section Faz 6-7
    Sertleştirme, güvenlik, perf test :t1, 13, 14
    Yayın hazırlığı + pilot           :r1, 14, 15
    section v1.1
    Galeri CRM/pipeline/rapor, ekspertiz portalı, uyarılar :v1, 15, 18
    AI asistan (Faz 5)                :v2, 17, 19
```

| Kilometre taşı | Çıkış kriteri |
|---|---|
| M0 — Keşif onayı ✅ 2026-12-08 | Bu doküman seti onaylandı (OQ'lar varsayılanlarla — [00 §9](00-discovery-summary.md)) |
| M1 — Mimari onayı ✅ 2026-12-08 | 10–13, 15, 17, 19, 20, 22, 26 dokümanları ✅; Prisma şema taslağı ✅; ADR-015…020 kabul edildi |
| M2 — Yürüyen iskelet ✅ 2026-12-08 | Web + API + DB + kuyruk + storage yerelde çalışıyor; health check; E2E (4 test); CI GitHub Actions'ta yeşil (`emin49/Otocheck`); ADR-004 Seçenek 1 ([27](27-phase-3-report.md)) |
| M3 — Kimlik ve organizasyon 🟡 | Kayıt/giriş/doğrulama/oturum/RBAC/org/çalışan; yetki testleri — Dilim 1–2 tamam (auth API + web, galeri/ekip); OTP ve galeri doğrulama kaldı ([28](28-phase-4-progress.md)) |
| M4 — Pazar yeri 🟡 | İlan sihirbazı, moderasyon, arama, favori, karşılaştırma — Dilim 3–5 tamam (katalog, ilan taslağı + sihirbaz, fotoğraf yükleme/tarama/işleme, moderasyon); herkese açık ilan sayfası, arama, favori, karşılaştırma kaldı ([28](28-phase-4-progress.md)) |
| M5 — İşlem çekirdeği | Teklif zinciri, işlem durum makinesi, kontrol listesi, zaman çizelgesi, belgeler |
| M6 — MVP tamam | Değerleme, maliyet, ekspertiz-lite, bildirim, admin; E2E + güvenlik testleri |
| M7 — Pilot lansman | Pilot şehir, sınırlı galeri; izleme ve geri bildirim |

## 3. Önceliklendirilmiş MVP backlog (epik seviyesi)

Öncelik sırası = geliştirme sırası (talimattaki Faz 4 sırası korunarak). Her epik "dikey dilim" olarak teslim edilir: UI + API + DB + doğrulama + yetki + test.

| # | Epik | Kapsanan FR | Bağımlılık | Tahmini büyüklük |
|---|---|---|---|---|
| E-00 | Temel altyapı (monorepo, Docker, Prisma, config, logger, hata filtresi, test altyapısı, CI, tasarım sistemi temeli) | NFR-070–076, 080, 090 | — | L |
| E-01 | Kimlik doğrulama | FR-001–007 | E-00 | L |
| E-02 | Kullanıcı yönetimi ve rıza | FR-008, FR-010–013 | E-01 | M |
| E-03 | Organizasyonlar ve çalışanlar | FR-009, FR-140–142, FR-221 | E-02, E-12a | L |
| E-04 | Araç kataloğu | FR-021, FR-225 | E-00 | M |
| E-05 | İlanlar ve moderasyon | FR-020, FR-022–031, FR-033, FR-222 | E-04, E-12a | XL |
| E-06 | Arama | FR-040–044 | E-05 | M |
| E-07 | Favoriler ve kayıtlı aramalar | FR-045, FR-046 | E-06 | S |
| E-08 | Karşılaştırma | FR-047 | E-06 | S |
| E-09 | Değerleme v1 | FR-060–067 | E-05 | L |
| E-10 | İşlem dosyası ve durum makinesi | FR-080–082, FR-085–092 | E-05 | XL |
| E-11 | Teklif zinciri | FR-083, FR-084 | E-10 | L |
| E-12a | Doküman altyapısı (storage, tarama, imzalı URL) | FR-100–102 | E-00 | M |
| E-12b | Doküman yönetimi (sürüm, doğrulama, paylaşım, log UI) | FR-103–107 | E-12a, E-10 | M |
| E-13 | Admin paneli | FR-220, FR-223, FR-224, FR-226, FR-227 | E-01…E-11 | L |
| E-14 | Ekspertiz-lite | FR-120–123, FR-125 | E-10, E-12a | M |
| E-15 | Maliyet hesaplayıcı | FR-180–183 | E-10 | M |
| E-16 | Bildirimler (in-app + e-posta) | FR-200–204 | E-00 (altyapı erken, olaylar modüllerle birlikte) | M |
| E-17 | Galeri paneli (MVP: panel, envanter, gelen teklif, işlemler, galeri dizini) | FR-143, FR-144, FR-148 | E-03, E-05, E-11 | M |

> Not: Doküman altyapısı (E-12a) ve bildirim altyapısı (E-16 temel) kayıt/ilan modülleri bunlara ihtiyaç duyduğu için erkene çekilmiştir; talimattaki sıralamadan tek sapma budur ve bilinçli bir karardır.

## 4. v1.1 backlog

| Epik | FR |
|---|---|
| Galeri CRM, satış hattı, raporlar | FR-145–147 |
| Ekspertiz sağlayıcı portalı | FR-124, FR-126 |
| Kayıtlı arama ve fiyat alarmı bildirimleri | FR-048, FR-049 |
| 2FA, veri dışa aktarım | FR-014, FR-015 |
| İlan süresi, hareketsiz işlem hatırlatmaları | FR-032, FR-093 |
| SMS sağlayıcı canlı entegrasyon, İYS | FR-202, LC-C03 |
| Beyan edilen işlem fiyatlarının değerlemeye katılması | FR-068 |
| Admin analitik ve şablon yönetimi | FR-228, FR-229 |
| AI asistan | FR-160–163 |

## 5. v2 ve sonrası (hedef, taahhüt değil)
- Mobil uygulamalar (iOS/Android).
- Lisanslı ortakla güvenli ödeme/escrow.
- Yetkili erişim sağlanırsa resmî sistem entegrasyonları (EİDS vb.).
- Dijital sözleşme/imza.
- ML tabanlı değerleme.
- Abonelik ve e-fatura otomasyonu.
