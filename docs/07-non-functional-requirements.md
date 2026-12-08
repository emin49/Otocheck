# 07 — Fonksiyonel Olmayan Gereksinimler

> Sürüm: v0.1 · Tarih: 2026-12-07
> Hedef değerler ilk sürüm için önerilir; Faz 2'de ölçüm yöntemi ve test senaryolarıyla (TC) bağlanacaktır.

## 1. Performans

| Kod | Gereksinim | Hedef |
|---|---|---|
| NFR-001 | API yanıt süresi (okuma uçları) | p95 < 300 ms, p99 < 800 ms (normal yük) |
| NFR-002 | API yanıt süresi (yazma uçları) | p95 < 500 ms |
| NFR-003 | Arama sonuç sayfası | p95 < 500 ms; 50.000 aktif ilanda (AS-007) |
| NFR-004 | Web ilk yükleme (herkese açık sayfalar, 4G mobil) | LCP < 2,5 sn, CLS < 0,1, INP < 200 ms |
| NFR-005 | Değerleme hesaplama | p95 < 2 sn |
| NFR-006 | Fotoğraf işleme (yeniden boyutlandırma) | Asenkron; yükleme sonrası 30 sn içinde hazır |
| NFR-007 | Eşzamanlı kullanıcı | 5.000 eşzamanlı oturumda NFR-001'i koruma (yük testiyle doğrulanır) |

## 2. Ölçeklenebilirlik

| Kod | Gereksinim |
|---|---|
| NFR-010 | API durumsuz (stateless) olmalı; yatay ölçeklenebilmelidir (oturum durumu DB/Redis'te). |
| NFR-011 | Ağır işler (e-posta, görsel işleme, değerleme yeniden hesaplama, bildirim) BullMQ kuyruklarında, ayrı worker sürecinde çalışmalıdır. |
| NFR-012 | Modüller arası bağımlılık yalnızca açık servis arayüzleri ve domain olaylarıyla olmalıdır; bir modülün başka modülün tablolarına doğrudan sorgu atması yasaktır (modüler monolit sınırları — ADR-001). |
| NFR-013 | Veritabanı okuma replikası eklenebilir yapıda olmalıdır (okuma/yazma ayrımına hazır repository katmanı). |

## 3. Kullanılabilirlik ve süreklilik

| Kod | Gereksinim | Hedef |
|---|---|---|
| NFR-020 | Erişilebilirlik (uptime) | Aylık ≥ %99,5 (MVP), ≥ %99,9 (v2) |
| NFR-021 | Yedekleme | Günlük tam + sürekli WAL arşivi; PITR 7 gün (öneri: 30 gün) |
| NFR-022 | RPO / RTO | RPO ≤ 15 dk, RTO ≤ 4 saat |
| NFR-023 | Object storage | Sürümleme açık; hassas bucket için silme koruması |
| NFR-024 | Sağlık kontrolleri | `/health/live`, `/health/ready` (DB, Redis, storage) |
| NFR-025 | Planlı bakım | Sıfır kesintili dağıtım (rolling); geriye uyumlu migration (expand/contract) |

## 4. Güvenlik

| Kod | Gereksinim |
|---|---|
| NFR-030 | OWASP ASVS Seviye 2 hedeflenir; OWASP Top 10 riskleri için kontrol listesi. |
| NFR-031 | Şifreler Argon2id ile hash'lenir; minimum 10 karakter, sızdırılmış şifre kontrolü (k-anonymity, opsiyonel). |
| NFR-032 | Access token kısa ömürlü (≤ 15 dk); refresh token rotasyonlu, httpOnly + Secure + SameSite cookie, yeniden kullanım tespiti ile tüm aile iptali. |
| NFR-033 | Tüm trafik TLS 1.2+; HSTS; güvenli başlıklar (CSP, X-Content-Type-Options, Referrer-Policy, frame-ancestors). |
| NFR-034 | Yetkilendirme her backend uç noktasında (guard + policy) zorunludur; frontend kontrolleri yalnızca UX içindir. Varsayılan "deny". |
| NFR-035 | Tenant izolasyonu: uygulama katmanı kapsamı + PostgreSQL RLS; her tenant-kapsamlı uç nokta için otomatik çapraz tenant erişim testi. |
| NFR-036 | Hassas alanlar (plaka, VIN, telefon, vergi no) uygulama düzeyinde alan şifreleme (AES-256-GCM, anahtar KMS/secret manager'da) ve arama için HMAC blind index. |
| NFR-037 | Hassas belgeler özel bucket'ta, sunucu tarafı şifrelemeli; erişim yalnızca kısa ömürlü imzalı URL. |
| NFR-038 | Yüklenen dosyalar: içerikten MIME doğrulama, boyut limiti, antivirüs taraması (ClamAV), görsellerde EXIF temizleme. |
| NFR-039 | Hız sınırlama: auth uçları (IP + hesap bazlı), OTP, değerleme (ziyaretçi), teklif oluşturma. |
| NFR-040 | Gizli bilgiler (API anahtarları, DB şifresi) kaynak kodda bulunamaz; `.env` dosyaları repoya girmez; CI'da gizli tarama (gitleaks). |
| NFR-041 | Bağımlılık güvenlik taraması (npm audit/Dependabot/Snyk) CI'da zorunlu; kritik açıklar build'i durdurur. |
| NFR-042 | Denetim logları append-only; uygulama kullanıcısının UPDATE/DELETE yetkisi yok; saklama ≥ 2 yıl [hukukçu onayı]. |
| NFR-043 | CSRF koruması (cookie tabanlı auth nedeniyle) — double-submit token veya SameSite=strict + origin kontrolü. |
| NFR-044 | Admin paneli için zorunlu 2FA (v1.1) ve IP izin listesi opsiyonu. |

## 5. Gizlilik (KVKK)

| Kod | Gereksinim |
|---|---|
| NFR-050 | Veri minimizasyonu: MVP'de TCKN toplanmaz (OQ-007). |
| NFR-051 | Aydınlatma metni ve açık rıza sürümlenir; kullanıcının hangi sürümü ne zaman onayladığı saklanır. |
| NFR-052 | Saklama ve imha politikası: veri kategorisi bazında süre, otomatik imha/anonimleştirme işi (scheduled job). |
| NFR-053 | Loglarda kişisel veri maskeleme (e-posta, telefon, plaka, VIN, token). |
| NFR-054 | Yurt dışı aktarım (barındırma, e-posta, AI sağlayıcısı) KVKK m.9 kapsamında değerlendirilmeden yapılmaz (OQ-005, OQ-008). |
| NFR-055 | Veri sahibi başvuruları için admin iş akışı (talep kaydı, 30 gün yanıt süresi takibi). |

## 6. Kullanılabilirlik ve erişilebilirlik

| Kod | Gereksinim |
|---|---|
| NFR-060 | WCAG 2.2 AA hedefi (kontrast, klavye navigasyonu, odak durumları, form etiketleri, aria). |
| NFR-061 | Responsive: 360 px'ten 1920 px'e; mobil öncelikli tasarım. |
| NFR-062 | Tüm metinler i18n anahtarlarıyla (tr-TR); tarih/para/sayı formatı Türkçe yerel ayarla (`1.250.000 ₺`). |
| NFR-063 | Her veri ekranında yükleniyor, boş, hata, başarı durumu tasarlanmış olmalıdır. |
| NFR-064 | Form hataları alan bazında, anlaşılır Türkçe; sunucu doğrulama hataları alanlara eşlenir. |
| NFR-065 | Desteklenen tarayıcılar: son 2 sürüm Chrome, Safari (iOS dahil), Firefox, Edge. |

## 7. Bakım yapılabilirlik ve kalite

| Kod | Gereksinim |
|---|---|
| NFR-070 | TypeScript `strict` mod; ESLint + Prettier; CI'da tip kontrolü ve lint zorunlu. |
| NFR-071 | Test kapsamı: domain/servis katmanı ≥ %80 satır; durum makineleri ve yetki politikaları %100 dal kapsamı. |
| NFR-072 | Her MVP akışı için en az bir Playwright E2E testi. |
| NFR-073 | API sözleşmesi OpenAPI ile otomatik üretilir; paylaşılan DTO/şemalar (Zod) `packages/shared` içinde. |
| NFR-074 | Veritabanı değişiklikleri yalnızca Prisma migration ile; elle prod DB değişikliği yasak. |
| NFR-075 | Konvansiyonel commit mesajları; PR başına CI (lint, typecheck, test, build). |
| NFR-076 | ADR'ler her önemli mimari karar için güncellenir. |

## 8. Gözlemlenebilirlik

| Kod | Gereksinim |
|---|---|
| NFR-080 | Yapılandırılmış JSON log (pino), korelasyon ID (istek başına, kuyruk işlerine taşınır). |
| NFR-081 | Hata izleme (ör. Sentry veya self-hosted eşdeğeri) — kişisel veri filtrelemesiyle. |
| NFR-082 | Metrikler: istek oranı/hata/gecikme (RED), kuyruk derinliği, DB bağlantı havuzu; OpenTelemetry uyumlu. |
| NFR-083 | Uyarılar: 5xx oranı, p95 gecikme, kuyruk birikmesi, yedekleme hatası. |

## 9. Uyumluluk ve taşınabilirlik

| Kod | Gereksinim |
|---|---|
| NFR-090 | Tüm servisler Docker imajı olarak çalışır; yerel geliştirme `docker compose` ile tek komut. |
| NFR-091 | Bulut sağlayıcıdan bağımsız: S3 uyumlu API, standart PostgreSQL, standart Redis (OQ-005 kararına hazırlık). |
| NFR-092 | API sürümlemesi: `/api/v1`; kırıcı değişiklikler yeni sürümle. Mobil istemcilerin geriye uyumluluğu için en az 6 ay eski sürüm desteği. |
| NFR-093 | Zaman: DB'de UTC (`timestamptz`), gösterimde Europe/Istanbul. |
| NFR-094 | Para: `Decimal(14,2)` + `currency` (varsayılan TRY); kayan nokta kullanılmaz. |
