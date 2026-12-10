# 20 — Güvenlik ve Gizlilik Mimarisi

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2
> KVKK ile ilgili bölümler hukuki görüş değildir; [21](21-legal-compliance-analysis.md)'deki hukukçu onayı gerektirir.

## 1. Güvenlik hedefleri
1. Hassas kişisel veri ve belgelerin gizliliği (KVKK, RSK-004).
2. Galeri verisinin tenant izolasyonu (BR-008, RSK-005).
3. İşlem ve teklif kayıtlarının bütünlüğü ve inkâr edilemezliği (audit).
4. Dolandırıcılığa karşı direnç (RSK-002).
5. Hizmet sürekliliği (NFR-020–025).

## 2. Tehdit modeli (STRIDE — kritik varlıklar)

| Varlık | Tehdit | STRIDE | Kontrol | Test |
|---|---|---|---|---|
| Hesap | Kimlik bilgisi doldurma / kaba kuvvet | S | Rate limit, hesap kilidi, Argon2id, sızdırılmış şifre kontrolü (opsiyonel), 2FA (v1.1) | TC-SEC-001..003 |
| Oturum | Refresh token hırsızlığı | S | Rotasyon + yeniden kullanım tespiti → aile iptali; httpOnly/Secure/SameSite=Lax; oturum listesi | TC-SEC-004 |
| Web | CSRF | T | Double-submit token + `Origin` kontrolü | TC-SEC-005 |
| Web | XSS (ilan açıklaması, notlar) | T/I | React çıktı kaçışı; zengin metin yok (düz metin); sıkı CSP (nonce); `dangerouslySetInnerHTML` lint yasağı | TC-SEC-006 |
| İşlem | Yetkisiz okuma (IDOR) | I | Politika katmanı; tahmin edilemez UUID **tek başına güvenlik değildir**; 404 yanıtı | TC-AUTHZ-* |
| İşlem | Geçersiz durum geçişi / yarış | T | Durum makinesi + `version` iyimser kilit + DB kısıtları | TC-TRX-* |
| Teklif | Teklif tutarının sonradan değiştirilmesi | T/R | Değiştirilemez kayıt; DB'de UPDATE yalnızca `status/respondedAt` alanlarına (trigger) | TC-OFR-* |
| Galeri verisi | Çapraz tenant erişim | I | Prisma extension + RLS; çapraz tenant test süiti | TC-TEN-* |
| Belge | Doğrudan URL tahmini / paylaşım | I | Özel bucket, public erişim kapalı, 5 dk imzalı URL, `Content-Disposition: attachment` | TC-DOC-* |
| Belge | Zararlı dosya yükleme | T/E | İçerikten MIME (magic bytes), boyut, ClamAV, PDF'de aktif içerik uyarısı; tarama tamamlanmadan indirme yok | TC-DOC-* |
| Görsel | EXIF ile konum sızıntısı | I | sharp ile metadata temizleme | TC-MKT-* |
| Admin | Yetki suistimali | E/R | En az yetki, break-glass gerekçesi, audit, 2FA (v1.1) | TC-ADM-* |
| API | Kaynak tüketimi | D | Rate limit, sayfa limiti (≤ 100), gövde limiti (1 MB JSON), sorgu zaman aşımı (`statement_timeout`) | TC-PERF-* |
| Audit log | Kayıt silme/değiştirme | R/T | Ayrı DB rolü: INSERT/SELECT; aylık bölümleme; hash zinciri (v1.1 opsiyon) | TC-AUD-* |
| Gizli bilgiler | Repoya sızma | I | gitleaks CI, `.env` gitignore, secret manager | CI |
| Bağımlılıklar | Tedarik zinciri | T | Lockfile, `pnpm audit`, Dependabot/Renovate, sürüm sabitleme | CI |

## 3. Kimlik doğrulama tasarımı

| Öğe | Karar |
|---|---|
| Şifre hash | Argon2id (`m=19456 KiB, t=2, p=1` — OWASP önerisi; ölçüm sonrası ayarlanır) |
| Şifre politikası | ≥ 10 karakter, maks. 128; kompozisyon kuralı yok; yaygın şifre listesi reddi |
| Access token | JWT (EdDSA/Ed25519), 15 dk, claim'ler: `sub, sid, roles, ver` — izinler token'a **gömülmez**, her istekte önbellekli olarak yüklenir (rol değişikliğinin anında etkisi için) |
| Refresh token | 256-bit rastgele opak, DB'de SHA-256 hash, 30 gün (kayan), `familyId` |
| Doğrulama token'ları | 256-bit rastgele, hash'li saklama, tek kullanım, süreli |
| OTP | 6 hane, 5 dk, 5 deneme, hash'li |
| Hesap kilidi | 10 başarısız deneme → 15 dk (kademeli artan) |
| Askıya alma | Tüm oturum aileleri iptal; access token `ver` uyuşmazlığıyla ≤ 15 dk içinde değil **anında** reddedilir (kullanıcı `tokenVersion` önbelleği) |

## 4. Yetkilendirme modeli

### 4.1 Katmanlar
1. **Kimlik:** `AuthGuard` — oturum ve hesap durumu (`ACTIVE`, doğrulama gereksinimi).
2. **RBAC:** Rol → izin kodları (DB'de, önbellekli).
3. **Organizasyon:** Üyelik + üye izin seti (`org.*` izinleri org bağlamında).
4. **Kaynak politikası (CASL):** Sahiplik, katılımcılık, durum koşulları.
5. **Veritabanı:** RLS (tenant tabloları) — son savunma hattı.

Her controller metodu bir `@RequirePolicy(...)` dekoratörü taşımak **zorundadır**; dekoratörsüz uç noktayı yakalayan bir başlangıç kontrolü (bootstrap assertion) ve lint kuralı vardır. Herkese açık uçlar açıkça `@Public()` ile işaretlenir.

### 4.2 İzin kataloğu (ilk sürüm)

| İzin kodu | Açıklama | Varsayılan roller |
|---|---|---|
| `listing.create` | Kendi adına ilan | INDIVIDUAL_SELLER |
| `offer.create` | Teklif verme | INDIVIDUAL_BUYER |
| `transaction.create` | İlansız işlem | INDIVIDUAL_BUYER, INDIVIDUAL_SELLER |
| `valuation.create` | Değerleme | Tümü (VISITOR limitli) |
| `complaint.create` | Şikâyet | Kimlikli tüm roller |
| `org.listings.manage` | Org ilanları | DEALER_ADMIN; DEALER_EMPLOYEE (atanabilir) |
| `org.offers.respond` | Org adına teklif yanıtı / verme | DEALER_ADMIN; DEALER_EMPLOYEE (atanabilir) |
| `org.transactions.manage` | Org işlemleri | DEALER_ADMIN; DEALER_EMPLOYEE (atanabilir) |
| `org.price.change` | Fiyat değiştirme | DEALER_ADMIN; DEALER_EMPLOYEE (atanabilir) |
| `org.members.read` / `org.members.manage` | Ekip | DEALER_ADMIN |
| `org.reports.read` | Raporlar (v1.1) | DEALER_ADMIN; atanabilir |
| `org.settings.manage` | Profil, belgeler | DEALER_ADMIN |
| `inspection.report.submit` | Atanmış randevuya rapor | INSPECTION_PROVIDER |
| `listing.moderate` | Moderasyon | PLATFORM_ADMIN |
| `organization.read.any` / `organization.verify` | Org inceleme | PLATFORM_ADMIN (read: SUPPORT_AGENT) |
| `user.read.any` | Kullanıcı görüntüleme | PLATFORM_ADMIN, SUPPORT_AGENT |
| `user.suspend` / `user.roles.manage` | | PLATFORM_ADMIN |
| `transaction.read.any` | Break-glass ile işlem erişimi | PLATFORM_ADMIN, SUPPORT_AGENT |
| `transaction.cancel.any` | Zorla iptal | PLATFORM_ADMIN |
| `document.verify` | Belge platform doğrulaması | PLATFORM_ADMIN |
| `complaint.manage` | Şikâyet yönetimi | PLATFORM_ADMIN, SUPPORT_AGENT |
| `catalog.manage`, `fee.manage`, `settings.manage`, `inspection_provider.manage` | Platform yönetimi | PLATFORM_ADMIN |
| `audit.read` | Denetim logu | PLATFORM_ADMIN (SUPPORT_AGENT: kısıtlı alanlar) |
| `dsr.manage` | KVKK başvuruları | PLATFORM_ADMIN |
| `admin.dashboard.read` | Admin paneli | PLATFORM_ADMIN, SUPPORT_AGENT |

### 4.3 Kaynak politikaları (özet)

| Kaynak | Eylem | Kural |
|---|---|---|
| Listing | read | `status ∈ {ACTIVE, RESERVED, SOLD}` ve görünür, **veya** sahip, **veya** org üyesi, **veya** `listing.moderate` |
| Listing | update | (sahip ∧ `listing.create`) ∨ (org üyesi ∧ `org.listings.manage`); fiyat alanı için org'da ek `org.price.change` |
| Transaction | read | Katılımcı kullanıcı ∨ (org katılımcı ∧ üye ∧ `org.transactions.manage`) ∨ aktif break-glass izni |
| Transaction | transition | read ∧ geçiş haritasındaki aktör tarafı ∧ guard'lar |
| Offer | accept/reject/counter | read ∧ teklif karşı taraftan ∧ `status=PENDING` |
| Offer | withdraw | teklifi veren ∧ `status=PENDING` |
| Document | download | sahip ∨ (işlem belgesi ∧ paylaşılan katılımcı) ∨ (listing belgesi ∧ PUBLIC ∧ ilan görünür) ∨ (org belgesi ∧ org üye `org.settings.manage`) ∨ (`organization.verify` ∧ doğrulama bağlamı) ∨ break-glass (gerekçe) |
| InspectionReport | submit as PROVIDER | `inspection.report.submit` ∧ randevunun sağlayıcı org'unun üyesi |

### 4.4 Tenant izolasyonu uygulaması
- `RequestContext` (AsyncLocalStorage): `userId`, `orgIds[]`, `roles`, `requestId`.
- Prisma client extension: tenant modellerinde `findMany/findFirst/update/delete` çağrılarına `organizationId IN ctx.orgIds` filtresi ekler; filtresiz sorgu için açık `unscoped()` gerekir ve kod incelemesinde işaretlenir.
- RLS: tenant tablolarında `USING (organization_id = ANY (current_setting('app.org_ids')::uuid[]) OR current_setting('app.bypass_tenant', true) = 'admin')` — admin bypass yalnızca admin modülü servis rolünde ve audit'le.
- Faz 3'te prototip: RLS + Prisma interactive transaction gecikme ölçümü (ADR-004 karar noktası).

## 5. Veri sınıflandırması

| Sınıf | Örnek | Saklama/koruma | Gösterim |
|---|---|---|---|
| **S3 — Hassas** | Kimlik görüntüsü, ruhsat, imza sirküleri, vergi levhası | Özel bucket, SSE + alan/zarf şifreleme anahtarları, imzalı URL, erişim logu | Yalnızca yetkili, gerekçeli erişim |
| **S2 — Kişisel/gizli** | Ad-soyad, telefon, e-posta, VIN, plaka, vergi no, işlem tutarları | DB alan şifreleme (telefon, VIN, plaka, vergi no); diğerleri DB şifreleme (at-rest) | Maskeli (`+90 5** *** **12`, `34 *** 12`) |
| **S1 — İç** | İlan istatistikleri, audit meta, ayarlar | Standart | Personel |
| **S0 — Genel** | ACTIVE ilan içeriği, galeri profili, katalog | Standart; CDN | Herkese açık |

## 6. Şifreleme
- Aktarımda: TLS 1.2+ (tercihen 1.3), HSTS preload hedefi.
- Durağanda: Yönetilen DB/disk şifreleme + uygulama düzeyi alan şifreleme (ADR-012).
- Anahtarlar: `DATA_KEK` secret manager/KMS'te; veri anahtarları (DEK) şifrelenmiş halde; anahtar sürümü şifreli değerin önekinde (`v1:`), rotasyon için yeniden şifreleme işi.
- Blind index: HMAC-SHA256, ayrı `INDEX_KEY`; normalize edilmiş değer (büyük harf, boşluksuz).

## 7. KVKK veri envanteri (taslak)

| Veri kategorisi | Örnek alanlar | Amaç | Hukuki dayanak (taslak — hukukçu onayı) | Saklama (taslak) |
|---|---|---|---|---|
| Kimlik | Ad, soyad | Hesap, işlem tarafı | Sözleşmenin ifası | Hesap süresince + yasal süre |
| İletişim | E-posta, telefon | Hesap, bildirim, doğrulama | Sözleşmenin ifası | Hesap süresince |
| Müşteri işlem | Teklif, işlem, ödeme beyanı | İşlem dosyası | Sözleşmenin ifası, meşru menfaat | Yasal saklama süresi [LQ-06] |
| Araç | VIN, plaka, hasar | İlan, işlem | Sözleşmenin ifası | İlan/işlem kaydıyla |
| Belge | Ruhsat, kimlik görüntüsü | İşlem doğrulama | Açık rıza / sözleşme [LQ-06] | İşlem tamamlanınca + X gün [hukuk] |
| İşlem güvenliği | IP, user-agent, oturum, log | Güvenlik, 5651 | Hukuki yükümlülük, meşru menfaat | 5651 ve iç politika [DOĞRULANMALI] |
| Pazarlama | İYS izni | Ticari ileti | Açık onay | İzin geri çekilene kadar + ispat süresi |

Silme talebi işleme kuralı (BR-025): Yasal saklama gerektiren kayıtlarda kişi alanları anonimleştirilir (`Silinmiş Kullanıcı #hash`), belgeler saklama süresi bitince imha edilir; imha işi aylık çalışır ve imha tutanağı (audit) üretir.

## 8. Loglama ve izleme kuralları
- Loglarda yasak alanlar: şifre, token, OTP, belge içeriği, tam telefon/VIN/plaka, vergi no. pino `redact` yolları + test.
- Audit (kalıcı, iş kaydı) ≠ uygulama logu (operasyonel, 30–90 gün).
- Audit kapsamı: tüm admin uçları, rol/izin değişiklikleri, askıya alma, moderasyon kararları, doğrulama kararları, break-glass erişimleri, işlem durum geçişleri, belge doğrulama, ayar/tarife değişiklikleri, KVKK talepleri, giriş başarısızlık serileri.

## 9. Dosya yükleme güvenliği (ADR-017)
1. İstemci meta veriyi bildirir → API izin ve limit kontrolü → presigned PUT (`quarantine/` öneki, 5 dk, `Content-Length` sınırlı).
2. İstemci yükler → API'ye `uploadId` ile kayıt.
3. Worker: dosyayı okur, magic-byte MIME doğrulaması, ClamAV, görselse sharp ile yeniden kodlama + metadata temizleme, `clean/` önekine taşır, `scanStatus=CLEAN`.
4. Başarısızlıkta `INFECTED/REJECTED`, dosya silinir, kullanıcı bilgilendirilir.

**Uygulama durumu (Faz 4, Dilim 4 — ilan fotoğrafları):** adım 1–4 uygulandı. Ayrıntılar:
- Yükleme niyeti Redis'te tek kullanımlıktır (15 dk); kayıtta nesnenin varlığı ve bildirilen boyutla eşleşmesi `HEAD` ile doğrulanır. İmzalı adres yalnızca bildirilen `Content-Length` ve `Content-Type` ile çalışır.
- Worker: 15 MB okuma sınırı, sharp ile biçim tespiti (yalnızca JPEG/PNG/WebP; 50 MP piksel sınırı), ClamAV `INSTREAM` taraması, EXIF yönüne göre döndürme ve WebP olarak yeniden kodlama (thumb 320, card 800, large 1600 px). Çıktıya hiçbir metadata (EXIF, GPS, XMP) yazılmaz. Varyantlar `media/` önekine yazılır, karantina nesnesi silinir.
- Reddedilen dosya `FAILED` olur, nedeni (`not_an_image`, `infected` vb.) kullanıcıya gösterilir, dosya silinir. Zararlı yazılım bulgusu denetim kaydına (`media.infected`) yazılır.
- Görseller bucket'tan doğrudan sunulmaz. API, ilan görünürlüğüne göre sunar: yayındaki ilan herkese, diğer durumlar yalnızca sahibine veya galeri üyesine.
- `MALWARE_SCANNER=disabled` yalnızca yerel/test ortamında geçerlidir; üretimde ortam doğrulaması `clamav` ister. Tarayıcıya ulaşılamazsa iş yeniden denenir, dosya hiçbir koşulda "temiz" sayılmaz.
- **Açık:** fotoğraflardaki plaka ve yüzlerin otomatik bulanıklaştırılması yok; kullanıcı arayüzde uyarılıyor ve moderasyon (E-05) kontrol edecek. Yarım kalan karantina yüklemelerini silen 24 saatlik temizlik işi henüz yok.

## 10. Güvenli yazılım geliştirme yaşam döngüsü
- PR şablonunda güvenlik kontrol maddeleri (yetki dekoratörü, tenant kapsamı, log redaksiyonu, girdi doğrulama).
- CI: lint (güvenlik kuralları), typecheck, test, `pnpm audit --prod`, gitleaks, Trivy (imaj tarama), Semgrep (SAST, opsiyonel).
- Yayın öncesi: OWASP ZAP baseline taraması (staging), bağımsız penetrasyon testi (lansman öncesi önerilir).
- Olay müdahale planı: KVKK ihlal bildirimi süreci (72 saat — [DOĞRULANMALI]), sorumlu kişi, iletişim şablonu — Faz 7'de.

## 11. Güvenlik başlıkları (web)
`Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-…'; img-src 'self' data: blob: https://<media-cdn>; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` · `Strict-Transport-Security: max-age=63072000; includeSubDomains` · `X-Content-Type-Options: nosniff` · `Referrer-Policy: strict-origin-when-cross-origin` · `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
