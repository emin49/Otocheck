# 01 — Proje Tüzüğü (Project Charter)

> Sürüm: v0.1 · Tarih: 2026-12-07 · Durum: Taslak

## 1. Proje bilgileri

| Alan | Değer |
|---|---|
| Proje adı | OTOCHECK |
| Proje türü | Ticari SaaS — otomotiv pazar yeri ve araç işlem yönetimi platformu |
| Hedef pazar | Türkiye |
| İlk platform | Responsive web uygulaması |
| Gelecek platformlar | iOS ve Android (aynı REST API) |
| Proje sponsoru | [AÇIK SORU] — Ürün sahibi tarafından belirlenecek |
| Ürün sahibi | [AÇIK SORU] |
| Dokümantasyon dili | Türkçe (kod ve teknik tanımlayıcılar İngilizce) |

## 2. Amaç

İkinci el araç alım-satım sürecini — aracın keşfinden işlemin tamamlanmasına kadar — tek bir platformda, şeffaf, izlenebilir ve güvenli biçimde yönetmek.

**Değer önermesi:** *"Araç alım-satım sürecinin tamamını, aracı keşfetmekten işlemi tamamlamaya kadar tek platformdan yönetin."*

## 3. İş hedefleri

| Kod | Hedef | Ölçüt (öneri — onaylanmalı) |
|---|---|---|
| BO-001 | Alıcı ve satıcı için işlem sürecini şeffaflaştırmak | Tamamlanan işlemlerin ≥ %80'inde tüm kontrol listesi adımlarının platformda kayıtlı olması |
| BO-002 | Galerilere envanter, teklif ve satış süreçlerini yönetebilecekleri bir araç sunmak | Lansmandan 6 ay sonra ≥ 100 aktif galeri [VARSAYIM] |
| BO-003 | Güven ve dolandırıcılık riskini azaltmak | Doğrulanmış satıcı oranı; şikâyet/işlem oranı < %2 [VARSAYIM] |
| BO-004 | Kullanıcıya veri kaynağı ve güvenilirliği açık bir fiyat tahmini sunmak | Değerleme ekranlarında %100 veri kaynağı/güvenilirlik göstergesi |
| BO-005 | Mobil uygulamalara hazır, ölçeklenebilir bir backend kurmak | Tüm işlevlerin dokümante REST API üzerinden erişilebilir olması |
| BO-006 | Türkiye mevzuatına (KVKK, e-ticaret, ikinci el araç ticareti) uyumlu bir temel oluşturmak | Hukuki uyum kontrol listesinin hukukçu tarafından onaylanması |

## 4. Kapsam

### 4.1 Kapsam içi (tüm ürün)
12 modül: Kullanıcı Yönetimi, Araç Pazar Yeri, Arama ve Karşılaştırma, Değerleme Motoru, İşlem Yönetimi, Doküman Yönetimi, Ekspertiz Yönetimi, Galeri Yönetimi, AI Asistan, İşlem Maliyeti Hesaplayıcı, Bildirim Sistemi, Admin Yönetimi.

MVP kapsamı için bkz. [05 — PRD](05-product-requirements-document.md) ve [24 — Yol Haritası](24-product-roadmap.md).

### 4.2 Kapsam dışı (ilk sürüm)
- Platform üzerinden ödeme tahsilatı, emanet (escrow) veya para transferi.
- Noter satış işleminin platform tarafından yürütülmesi.
- Resmî kurumlarla (EİDS, e-Devlet, SBM/TRAMER, Noterlik sistemi, KPS) doğrudan entegrasyon — yetkili erişim olmadan yapılmaz.
- Başka sitelerden veri kazıma (scraping).
- Kredi/sigorta satışı (aracılık lisansı gerektirir).
- Native mobil uygulamalar (API hazır olacak, uygulamalar sonraki faz).
- Çok dilli içerik.

## 5. Paydaşlar

| Paydaş | İlgi alanı |
|---|---|
| Bireysel alıcılar | Güvenilir araç bulma, adil fiyat, güvenli süreç |
| Bireysel satıcılar | Hızlı ve güvenli satış, doğru fiyat |
| Galeriler (yönetici ve çalışanlar) | Envanter, müşteri, satış hattı yönetimi |
| Ekspertiz firmaları | Randevu ve rapor yönetimi, yeni müşteri |
| Servis sağlayıcılar | Talimatta anılmış, kapsamı belirsiz — [AÇIK SORU] OQ-013 |
| Platform yöneticileri ve destek ekibi | Moderasyon, güvenlik, şikâyet yönetimi |
| Hukuk/uyum danışmanı | KVKK, e-ticaret, ikinci el araç ticareti mevzuatı |
| Yatırımcılar / sponsor | Ticari sürdürülebilirlik |

## 6. Kısıtlar

- Resmî entegrasyon iddiası, yetkili erişim olmadan yapılamaz.
- Ücret/vergi değerleri sabit kodlanamaz; tarihli konfigürasyon gerekir.
- Hassas veriler (plaka, şasi, kimlik belgesi) herkese açık gösterilemez.
- Teknoloji yığını talimatla belirlenmiştir (bkz. [18](18-system-architecture.md)).
- Modüler monolit; mikroservis yalnızca belgelenmiş gerekçeyle.

## 7. Başarı kriterleri (proje seviyesi)

1. Keşif ve mimari dokümanlarının ürün sahibince onaylanması.
2. MVP kapsamındaki her özelliğin: çalışan frontend + backend uç noktası + veritabanı entegrasyonu + doğrulama + hata yönetimi + yetki kontrolü + testlerle teslim edilmesi.
3. Kritik akışlarda (kayıt, ilan, teklif, işlem durum geçişi, doküman erişimi) uçtan uca testlerin geçmesi.
4. Yetki ve tenant izolasyonu testlerinin %100 geçmesi.
5. Yayın öncesi güvenlik kontrol listesinin tamamlanması.

## 8. Faz planı (üst seviye)

| Faz | İçerik | Çıkış kriteri |
|---|---|---|
| 1 — Keşif | Bu doküman seti | Ürün sahibi onayı |
| 2 — Mimari | Use case, user story, AC, API spec, güvenlik, detaylı ER, test stratejisi, ADR'ler | Mimari onayı |
| 3 — Temel | Monorepo, Docker, DB, logging, hata yönetimi, test altyapısı, CI | Boş iskelet uçtan uca çalışır, CI yeşil |
| 4 — Çekirdek | Auth → … → Admin (13 adım) | MVP özellikleri test edilmiş |
| 5 — Gelişmiş | Ekspertiz, galeri paneli, bildirim, AI, maliyet, analitik | — |
| 6 — Test | Birim, entegrasyon, E2E, yetki, güvenlik, performans | Test raporları |
| 7 — Yayın hazırlığı | Prod konfigürasyon, yedekleme, izleme, CI/CD, kontrol listesi | Go-live onayı |

## 9. Üst seviye riskler
Bkz. [23 — Risk Kaydı](23-risk-register.md).

## 10. Onay

| Rol | Ad | Tarih | İmza/Onay |
|---|---|---|---|
| Ürün sahibi | | | |
| CTO | | | |
