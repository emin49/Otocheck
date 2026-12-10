# 25 — Mimari Karar Kayıtları (ADR)

> Sürüm: v1.0 · Tarih: 2026-12-08
> Durumlar: Önerildi → Kabul edildi / Reddedildi / Yerini aldı.
> **Karar kaydı:** ADR-001…014, Faz 1 keşif çıktılarıyla birlikte ürün sahibi tarafından 2026-12-08'de onaylanmıştır. ADR-015…020 Faz 2'de eklenmiş olup bu fazın onayıyla kabul edilecektir.

---

## ADR-001 — Modüler monolit
- **Durum:** Kabul edildi (2026-12-08)
- **Bağlam:** Ekip küçük, domain henüz oturmamış, işlem bütünlüğü (teklif + işlem + ilan durumu) çoklu tabloda atomik olmalı.
- **Karar:** Tek NestJS uygulaması; modül sınırları klasör ve NestJS modülü ile; modüller arası erişim yalnızca dışa açılan servisler ve domain olayları üzerinden. Aynı imajdan `api` ve `worker` süreçleri.
- **Sonuçlar:** (+) Basit dağıtım, ACID transaction, düşük işletim maliyeti. (−) Modül sınır disiplini gerekir → ESLint `no-restricted-imports` / dependency-cruiser kuralları ile zorlanacak.
- **Alternatifler:** Mikroservis (reddedildi: erken karmaşıklık, dağıtık transaction ihtiyacı).

## ADR-002 — pnpm workspaces + Turborepo monorepo
- **Durum:** Kabul edildi (2026-12-08)
- **Karar:** `apps/web`, `apps/api`, `packages/{shared,config,ui}`; pnpm (hızlı, katı bağımlılık), Turborepo (görev önbelleği).
- **Alternatifler:** Nx (daha güçlü ama daha ağır), npm workspaces (önbellek yok).

## ADR-003 — Yetkilendirme: RBAC + organizasyon kapsamı + CASL politikaları
- **Durum:** Kabul edildi (2026-12-08)
- **Bağlam:** Roller tek başına yetmez; işlem erişimi katılımcılığa, ilan düzenleme sahipliğe, galeri erişimi üyeliğe ve izin setine bağlı.
- **Karar:** İzin kodları DB'de (`permissions`), roller izin setleri; kaynak bazlı kurallar CASL `AbilityFactory` ile kod olarak; NestJS `PoliciesGuard` + servis içinde `ForbiddenError.from(ability).throwUnlessCan(...)`. Kurallar `packages/shared`'da tanımlanıp frontend'de UX için de kullanılabilir.
- **Sonuçlar:** Tek bir yetki kaynağı; politika birim testleri zorunlu.

## ADR-004 — Tenant izolasyonu: uygulama kapsamı + PostgreSQL RLS
- **Durum:** Kabul edildi (2026-12-08). Faz 3 ölçümü sonrası ürün sahibi **Seçenek 1**'i onayladı: RLS tüm tenant tablolarında kalır; TC-PERF-006 kriteri "p95 artışı ≤ 10 ms ve NFR-001 korunur" olarak güncellendi (ölçüm: +5.7 ms → geçer). Tenant bağlamı istek başına tek transaction'da kurulur. Ayrıntı: [Ek D](appendix/rls-benchmark.md).
- **Bağlam:** BR-008; tenant sızıntısı yüksek etkili risk (RSK-005).
- **Karar:** (1) Repository katmanında zorunlu `organizationId` filtresi (Prisma client extension). (2) Derinlemesine savunma olarak tenant-kapsamlı tablolarda RLS; her istekte transaction içinde `SET LOCAL app.user_id / app.org_ids`. Uygulama DB rolü `BYPASSRLS` değildir; migration rolü ayrıdır.
- **Sonuçlar:** (+) Kod hatasında bile veritabanı ikinci bariyer. (−) Prisma ile RLS kullanımı her sorgunun interactive transaction içinde çalışmasını gerektirir → performans etkisi ölçülecek. Faz 3'te prototip ve benchmark; sonuç kabul edilmezse RLS yalnızca en hassas tablolarda uygulanır (ADR güncellenir).
- **Alternatifler:** Tenant başına şema/DB (reddedildi: işlemler çok taraflı, galeriler arası ortak veri var).

## ADR-005 — Kendi kimlik doğrulama modülümüz
- **Durum:** Kabul edildi (2026-12-08)
- **Bağlam:** Mobil istemci, Türkçe e-posta/SMS akışları, telefon OTP, veri yerelliği (KVKK).
- **Karar:** NestJS içinde: Argon2id, kısa ömürlü JWT access token, rotasyonlu opak refresh token (DB'de hash, aile bazlı yeniden kullanım tespiti), httpOnly cookie (web), güvenli depolama (mobil).
- **Alternatifler:** Auth0/Clerk/Cognito (yurt dışı aktarım ve maliyet; Türkiye'ye özgü OTP akışı esnekliği), Keycloak (işletim yükü). Kurumsal SSO ihtiyacı doğarsa yeniden değerlendirilir.

## ADR-006 — Arama MVP'de PostgreSQL ile
- **Durum:** Kabul edildi (2026-12-08)
- **Karar:** B-tree + kompozit indeksler, `pg_trgm` + `unaccent` (Türkçe karakter duyarsız), facet sayıları için Redis önbelleği. `SearchService` arayüzü arkasında; ileride OpenSearch/Meilisearch adaptörü eklenebilir.
- **Tetikleyici:** p95 arama > 500 ms (NFR-003) veya ilan sayısı > 250.000 olduğunda yeniden değerlendirme.

## ADR-007 — Bireysel hesapta alıcı/satıcı rolleri birlikte
- **Durum:** Kabul edildi (2026-12-08)
- **Bağlam:** Talimatta INDIVIDUAL_BUYER ve INDIVIDUAL_SELLER ayrı roller; gerçekte aynı kişi hem alır hem satar.
- **Karar:** Roller ve izin kodları korunur; bireysel kayıtta her iki rol atanır, tek panel (`/app`). Bir işlemdeki alıcı/satıcı konumu `transaction_participants.role` ile belirlenir. Admin gerekirse bir rolü geri alabilir (ör. satış yasağı).
- **Sonuç:** Basit UX, talimattaki rol listesiyle uyum.

## ADR-008 — Teklifler her zaman bir işlem dosyasına bağlıdır
- **Durum:** Kabul edildi (2026-12-08)
- **Bağlam:** BR-004 "işlem veya ilan" diyor; iki ayrı teklif bağlamı iki ayrı durum makinesi ve tarihçe demek.
- **Karar:** İlana verilen ilk teklif atomik olarak NEGOTIATION durumunda işlem oluşturur. Satıcı "Gelen teklifler" ekranında bunları ilan bazında görür.
- **Sonuçlar:** (+) Tek pazarlık tarihçesi, BR-005 kolay. (−) Çok sayıda reddedilen teklif = çok sayıda CANCELLED işlem → listelerde "yalnızca pazarlık aşamasında kapanmış" filtreleri; raporlamada ayrım.

## ADR-009 — Tek `offers` tablosu (counteroffers ayrı tablo değil)
- **Durum:** Kabul edildi (2026-12-08)
- **Karar:** `offers.kind` (INITIAL/COUNTER) + `parent_offer_id`. Kayıtlar değiştirilemez; durum alanı dışında güncelleme yok.
- **Alternatif:** Ayrı `counteroffers` tablosu (reddedildi: aynı alanlar, tarihçe birleştirme karmaşıklığı).

## ADR-010 — Transactional outbox ile domain olayları
- **Durum:** Kabul edildi (2026-12-08)
- **Bağlam:** Durum değişikliği gerçekleşip bildirim kaybolması veya tersi (bildirim gidip DB rollback) kabul edilemez.
- **Karar:** Domain değişikliği + `outbox_events` aynı DB transaction'ı; worker periyodik/LISTEN-NOTIFY ile okuyup BullMQ'ya aktarır, `processed_at` işaretler. Tüketiciler idempotent.

## ADR-011 — Paylaşılan Zod şemaları ve durum geçiş haritaları
- **Durum:** Kabul edildi (2026-12-08)
- **Karar:** DTO şemaları, enum'lar, `LISTING_TRANSITIONS`, `TRANSACTION_TRANSITIONS`, hata kodları `packages/shared`'da. Backend doğrulamanın tek otoritesidir; frontend aynı şemaları form doğrulaması için kullanır.

## ADR-012 — Hassas alanlar için uygulama düzeyi şifreleme + blind index
- **Durum:** Kabul edildi (2026-12-08)
- **Karar:** Plaka, VIN, telefon, vergi no: AES-256-GCM (zarf şifreleme, anahtar KMS/secret manager), eşitlik araması için HMAC-SHA256 blind index. Loglarda maskeleme.
- **Sonuç:** (−) Bu alanlarda kısmi/LIKE arama yapılamaz; admin aramaları tam eşleşme ile.

## ADR-013 — Para ve zaman temsili
- **Durum:** Kabul edildi (2026-12-08)
- **Karar:** DB `numeric(14,2)`; TS tarafında `decimal.js` (Prisma Decimal); API'de string. Tüm zaman `timestamptz` UTC; gösterim Europe/Istanbul.

## ADR-014 — UUIDv7 birincil anahtarlar
- **Durum:** Kabul edildi (2026-12-08)
- **Karar:** Talimattaki UUID gereksinimi UUIDv7 ile karşılanır (zaman sıralı → daha iyi indeks yerelliği). Uygulamada üretilir. Kullanıcıya gösterilen işlem referansı ayrı (`OTC-2026-000123`).

---

## ADR-015 — Herkese açık ilan yayını özellik bayrağı arkasında (Senaryo B)
- **Durum:** Kabul edildi (2026-12-08, Faz 2 onayı)
- **Bağlam:** OQ-001 (EİDS) yanıtlanmadı; RSK-001 kritik.
- **Karar:** `PUBLIC_LISTINGS_ENABLED` bayrağı (`system_settings`). `false` iken arama ve ilan detayı yalnızca kimliği doğrulanmış pilot kullanıcılara/galerilere açıktır; galeri envanteri ve ilansız işlem akışı tam çalışır. Prod varsayılanı `false`; hukuki onayla açılır. Yerel/staging varsayılanı `true`.
- **Sonuç:** Kod tabanı tek; lansman kararı koddan bağımsız.

## ADR-016 — Hata formatı RFC 9457 + uygulama hata kodları
- **Durum:** Kabul edildi (2026-12-08, Faz 2 onayı)
- **Karar:** Tüm hata yanıtları Problem Details; istemciler `code` alanına göre davranır; kod kataloğu `packages/shared/errors` içinde tek kaynak ([19 §3](19-api-specification.md)).

## ADR-017 — Dosyaların doğrudan object storage'a presigned URL ile yüklenmesi
- **Durum:** Kabul edildi (2026-12-08, Faz 2 onayı)
- **Bağlam:** Büyük dosyaların API sürecinden geçmesi bellek ve bant genişliği maliyeti doğurur.
- **Karar:** API izin/limit kontrolü sonrası 5 dk geçerli presigned PUT (karantina öneki); worker tarama sonrası temiz öneke taşır ([20 §9](20-security-and-privacy.md)).
- **Sonuç:** (−) İstemci iki adımlı akış yönetir; yarım kalan yüklemeler için 24 saatlik temizlik işi gerekir.
- **Uygulama notu (2026-12-10, Faz 4 Dilim 4):** İlan fotoğrafları için uygulandı. Temiz önek adı `media/` oldu. Tarayıcı imzalı adrese doğrudan yüklediği için depolama origin'i web CSP `connect-src` listesine ve bucket CORS kuralına eklendi. AWS SDK v3'ün varsayılan sağlama toplamı imzası tarayıcı yüklemesini bozduğundan `requestChecksumCalculation: 'WHEN_REQUIRED'` kullanılıyor.

## ADR-018 — Belgeler için polimorfik sahiplik + DB trigger bütünlüğü
- **Durum:** Kabul edildi (2026-12-08, Faz 2 onayı)
- **Alternatifler:** Her sahip tipi için ayrı ilişki tablosu (`user_documents`, `listing_documents`…) — tam FK, ama erişim politikası ve log altyapısı beş kez tekrarlanır.
- **Karar:** `documents(owner_type, owner_id)` + ekleme/güncellemede sahibin varlığını doğrulayan trigger ([appendix/raw-sql-constraints.sql](appendix/raw-sql-constraints.sql)); sahip kaydı soft delete olduğundan sarkan referans oluşmaz. İlan belgesinin görünürlüğü için ayrıca `listing_documents` bağlantı tablosu.
- **Doğrulama:** Faz 2 DB testi "olmayan sahibe belge bağlanamaz" geçti.

## ADR-019 — İzinler access token'a gömülmez
- **Durum:** Kabul edildi (2026-12-08, Faz 2 onayı)
- **Karar:** JWT yalnızca `sub, sid, ver` taşır; rol/izinler istek başına Redis önbelleğinden (TTL 60 sn, değişiklikte anında invalidation) yüklenir. Askıya alma `tokenVersion` artışıyla anında etkili olur.
- **Sonuç:** (+) Rol geri alma/askıya alma beklemesiz (AC-025, AC-152). (−) Her istekte önbellek okuması.

## ADR-020 — Web ve API aynı origin (reverse proxy)
- **Durum:** Kabul edildi (2026-12-08, Faz 2 onayı)
- **Faz 3 notu:** Next.js `rewrites` ile `/api/v1/*` yönlendirmesi yalnızca geliştirme/E2E kolaylığıdır; hedef adres `next build` anında sabitlenir. Üretimde yönlendirmeyi ters proxy yapar (yapılandırması Faz 7).
- **Karar:** `https://<alan-adı>/` → Next.js, `https://<alan-adı>/api/` → NestJS. Cookie'ler `SameSite=Lax`, CORS gereksiz; mobil istemciler Bearer token ile aynı API'yi kullanır.
- **Alternatif:** `api.` alt alan adı (CORS + cookie domain yönetimi gerekir).

## ADR-021 — Yerel S3 uyumlu depolama: SeaweedFS (MinIO yerine)
- **Durum:** Kabul edildi (2026-12-08, Faz 3) — yalnızca yerel geliştirme/CI
- **Bağlam:** MinIO topluluk imajları artık genel kayıtlardan güncel olarak dağıtılmıyor; Faz 3 ortamında çekilemedi.
- **Karar:** Yerel/CI'da `chrislusf/seaweedfs:4.57` (`-s3`, kimlik doğrulamalı). Uygulama yalnızca S3 API'sini kullanır (`@aws-sdk/client-s3`, path-style); üretim sağlayıcısı ADR-011/OQ-005 kapsamında ayrıca seçilir.
- **Sonuçlar:** (+) Lisans ve dağıtım riski yok; anonim erişim 403 (doğrulandı). (−) Bazı S3 özellikleri (nesne kilidi, yaşam döngüsü) yerelde birebir test edilemez; bunlar sağlayıcı seçiminde doğrulanır.

## ADR-022 — Modül sistemi ESM, test çalıştırıcısı Vitest; araç sürümleri
- **Durum:** Kabul edildi (2026-12-08, Faz 3) — araç kararı, mimariyi değiştirmez
- **Bağlam:** NestJS 12 yalnızca ESM olarak dağıtılıyor; resmî şablonu Vitest kullanıyor. Jest'in CommonJS modunda ESM yüklemesi Node 24.9+ ve deneysel yollar gerektiriyor. TypeScript 6 `node10` çözümlemesini kullanımdan kaldırdı.
- **Karar:** Tüm TypeScript paketleri `"type": "module"`, `module/moduleResolution: nodenext` (göreli importlarda `.js` uzantısı). Testler **Vitest 5** (API'de decorator metadata için `unplugin-swc`); HTTP testleri Supertest, E2E Playwright (değişmedi). Prisma istemcisi `prisma-client` üreticisiyle ESM olarak üretilir. ESLint 10 (flat config); `eslint-plugin-react` henüz ESLint 10'u peer olarak listelemiyor, çalıştığı doğrulandı ve `peerDependencyRules` ile izin verildi.
- **Sonuçlar:** (+) Çerçevenin desteklediği yol; tek test çalıştırıcısı. (−) Doküman 22'deki "Jest" ifadeleri Vitest olarak güncellendi; Testcontainers yerine Faz 3'te Docker Compose servisleri kullanılıyor (CI'da da).


## ADR-023 — Oturum taşıma: httpOnly cookie + CSRF double-submit
- **Durum:** Kabul edildi (2026-12-08, Faz 4 / Dilim 1) — docs/20 §3 ve AC-011'in uygulama ayrıntısı; mimariyi değiştirmez
- **Bağlam:** AC-011 access ve refresh token'ın httpOnly cookie ile taşınmasını istiyor. Web, API'ye aynı origin üzerinden erişiyor (ADR-020); cookie tabanlı kimlik doğrulama CSRF koruması gerektirir.
- **Karar:**
  - `otc_at` (access JWT, EdDSA, 15 dk, `Path=/`), `otc_rt` (opak refresh, 30 gün, `Path=/api/v1/auth`), ikisi de `HttpOnly; SameSite=Lax`, üretimde `Secure` (env şeması zorunlu kılar).
  - CSRF: okunabilir `otc_csrf` cookie'si + `x-csrf-token` başlığı eşleşmeli; GET/HEAD/OPTIONS dışındaki tüm oturumlu isteklerde ve `/auth/refresh`, `/auth/logout`'ta denetlenir.
  - Oturum kimliği = refresh **aile** kimliği (`sid`); rotasyonda değişmez. Çıkış/oturum sonlandırmada aile Redis'te 16 dk "iptal" işaretlenir → access token da anında reddedilir.
  - Kullanılmış (rotasyona uğramış) refresh tekrar gelirse aile tamamen iptal edilir (AC-019).
  - Kayıtta roller: INDIVIDUAL → INDIVIDUAL_BUYER + INDIVIDUAL_SELLER; CORPORATE → INDIVIDUAL_BUYER (galeri oluşturunca org üyeliği, Dilim 2).
  - `JWT_PRIVATE_KEY` yerel/testte boşsa süreç başında geçici anahtar üretilir; üretimde zorunlu.
- **Sonuçlar:** (+) Token'lar JS'e açık değil (XSS ile çalınamaz); tek origin sayesinde CORS gerekmez. (−) Tüm durum değiştiren istemci çağrıları CSRF başlığı eklemeli; mobil istemci (v2) için Bearer desteği ayrıca değerlendirilecek.

## ADR-024 — Organizasyon izinleri ve davet kabulünde RLS
- **Durum:** Kabul edildi (2026-12-08, Faz 4 / Dilim 2) — docs/20 §4.1 katman 3'ün uygulama ayrıntısı
- **Bağlam:** `org.*` izinleri yalnızca ilgili organizasyonda geçerli olmalı. Ayrıca davetli kişi henüz üye olmadığı için, `organization_invitations` üzerindeki RLS daveti ona göstermez.
- **Karar:**
  - Platform izin kümesi (rollerden gelen) org kapsamlı izinleri **içermez**. Org izinleri yetki önbelleğinde üyelik başına tutulur:
    - ADMIN üye galeri yöneticisinin tüm org izinlerini alır;
    - EMPLOYEE yalnızca atananları alır (`ASSIGNABLE_MEMBER_PERMISSIONS`).
  - `@RequireOrgPolicy({ param, permissions, readAnyPermission? })`:
    - üye olmayan kullanıcı → **404** (kaynağın varlığı sızmaz);
    - üye ama izni eksik → 403.
  - Üyelik veya izin değişikliğinde hedef kullanıcının yetki önbelleği silinir; değişiklik anında etkili olur (AC-036).
  - Davet kabulü: `app_invitation_org(token_hash)` adlı SECURITY DEFINER fonksiyonu. Yalnızca gizli token'ın hash'ini bilen çağırana organizasyon kimliğini döner; sonrası normal RLS bağlamında yürür. Token, docs/19'daki yol parametresi yerine istek gövdesinde gelir (`POST /organization-invitations/accept`), çünkü yol parametreleri erişim loglarına düşer.
  - Vergi numarası:
    - AES-256-GCM ile şifrelenir;
    - tekillik HMAC blind index ile sağlanır (INV-O02);
    - anahtarlar `FIELD_ENCRYPTION_KEY`'den HKDF ile türetilir;
    - yanıtlarda maskelenir (son 2 hane).
- **Sonuçlar:** (+) Org izinleri hiçbir uçta global olarak geçmez; davet akışı için admin bypass gerekmez. (−) Anahtar rotasyonu ve KMS henüz yok; şifreli değerdeki sürüm baytı bunun için ayrıldı.

## ADR-025 — İlan erişim, düzenleme ve görünürlük kuralları
- **Durum:** Kabul edildi (2026-12-09, Faz 4 / Dilim 3) — FR-020…033, BR-001, BR-020 uygulama ayrıntısı
- **Bağlam:** Aynı ilan herkese açık (yayında) veya yalnızca sahibine/galeriye görünür (taslak, onay bekleyen, reddedilen, arşiv) olabilir. Şasi no ve plaka hiçbir yanıtta yer almamalı. Durum geçmişi append-only tutulur (`listing_status_history` üzerinde DELETE yetkisi yok).
- **Karar:**
  - **Tek detay ucu, iki görünüm:** `GET /listings/{id}` `@PublicWithOptionalUser` ile işaretlenir. Geçerli oturum varsa kullanıcı tanınır, yoksa anonim devam edilir; hata verilmez.
    - Yöneten kişi (bireysel ilanda sahip, galeri ilanında üye) yönetim görünümünü alır: sürüm, eksik alanlar, izin verilen geçişler, VIN/plaka *var/yok* bilgisi.
    - Diğerleri yalnızca yayındaki ilanın herkese açık görünümünü alır; sahip kimliği ve iç alanlar dönmez.
    - Yayında olmayan ilan yönetemeyen kişiye 404 döner; görünür ama yönetilemeyen ilanda yazma denemesi 403 döner.
  - **Galeri ilanı:** üye okuyabilir; yazmak için `org.listings.manage` gerekir. Fiyat girmek veya değiştirmek ayrıca `org.price.change` ister. Oluşturan ve sorumlu üye kaydedilir; sorumlu kişi aynı galerinin aktif üyesi olmalıdır. Doğrulanmamış galeri ilanı onaya gönderemez (AC-030).
  - **VIN/plaka (BR-020):** yalnızca yazılır. Alan gönderilmezse mevcut değer korunur, `null` gönderilirse silinir. Değer AES-256-GCM ile şifrelenir ve yinelenen VIN kontrolü için HMAC kör indeksi tutulur. Denetim kaydına yalnızca "değişti" bilgisi yazılır.
  - **Düzenlenebilir durumlar:** DRAFT ve ACTIVE (`409 LISTING_NOT_EDITABLE`). Onay bekleyen ilan önce geri çekilir; reddedilen veya arşivlenen ilan önce taslağa alınır. Eşzamanlı düzenleme isteğe bağlı `If-Match` ile korunur (`409 VERSION_CONFLICT`).
  - **FR-028:** ACTIVE ilanda kritik alan (katalog donanımı, model yılı, km, hasar beyanı) değişirse ilan SYSTEM aktörüyle PENDING_APPROVAL'a döner. Fiyat değişikliği doğrudan uygulanır ve `listing_price_history`'ye yazılır.
  - **BR-001 tek kaynak:** `listingMissingFields` saf fonksiyonu shared pakettedir. API (onaya gönderim) ve web (eksik listesi) aynı fonksiyonu kullanır. Hasar beyanı 13 parçanın tamamını ister (orijinal dahil); fotoğraf için en az 3 işlenmiş (READY) görsel gerekir.
  - **Taslak silme:** FR-029 "yalnızca DRAFT kalıcı silinebilir" der; ancak durum geçmişi append-only olduğundan satır fiziksel silinmez. `deleted_at` ile tüm görünüm ve listelerden kaldırılır (yumuşak silme).
- **Sonuçlar:**
  - (+) Görünürlük kararı servis katmanında ve RLS'de iki kat uygulanır.
  - (+) Hassas alanlar API sözleşmesinde hiç yer almaz.
  - (−) Fotoğraf altyapısı (E-12a) gelene kadar hiçbir ilan BR-001'i karşılayamaz, dolayısıyla onaya gönderilemez. Bu bilinçli bir durumdur: kural gevşetilmedi.
  - (−) Silinen taslakların satırları veritabanında kalır. KVKK saklama süresi işiyle temizlenecek (planlı).

## ADR-026 — İlan moderasyonu: personel bağlamı, yayından kaldırma ve ilk personel ataması
- **Durum:** Kabul edildi (2026-12-10, Faz 4 / Dilim 5) — FR-027, FR-222, AC-049–051 uygulama ayrıntısı
- **Bağlam:** Moderatör hiçbir tenant'ın üyesi değildir; RLS onun onay bekleyen ilanları görmesini engeller. Yayındaki ilanı kaldırma (FR-222) durum haritasında tanımlı değildi. Admin kullanıcı yönetimi ekranı (FR-220) henüz yok, ama ilk moderatörün atanması gerekiyor.
- **Karar:**
  - **Personel bağlamı:** `/admin/listings/*` uçları `listing.moderate` ister. Bu uçlar veritabanına `bypassTenant` ile erişir (ADR-004'teki admin istisnası). Her karar durum geçmişine (aktör: moderatör) ve denetim kaydına (`listing.moderation.approve|reject|takedown`) yazılır.
  - **Çıkar çatışması:** moderatör kendi ilanını veya üyesi olduğu galerinin ilanını modere edemez (403).
  - **Onayda yeniden denetim:** BR-001 ve galeri doğrulaması onay anında tekrar kontrol edilir. İstemci gördüğü sürümü `If-Match` ile gönderir; arada değişiklik olduysa `409 VERSION_CONFLICT`. İlk yayın tarihi korunur, FR-028 sonrası yeniden onay ilanı listede öne almaz.
  - **Ret gerekçesi:** sabit şablon kodu ve isteğe bağlı not (`OTHER` için not zorunlu). Satıcıya şablon metni ile not birlikte gösterilir ve e-postayla gönderilir.
  - **Yayından kaldırma:** yeni geçiş `ACTIVE → REJECTED` (yalnızca MODERATOR, gerekçe zorunlu, açık işlem yoksa). Ayrı bir "kaldırıldı" durumu eklenmedi: satıcı aynı yolla (taslağa al → düzelt → yeniden gönder) ilanı düzeltebilir.
  - **Yinelenen VIN (AC-051):** VIN kör indeksiyle onay bekleyen/yayında/rezerve diğer ilanlar bulunur. Moderatöre yalnızca bayrak ve çakışan ilanın bağlantısı gösterilir; VIN değeri moderatöre de gösterilmez.
  - **Satıcı bilgisi:** moderatör satıcının adını ve soyadının baş harfini, üyelik tarihini ve galeri doğrulama durumunu görür; e-posta ve telefon gösterilmez (veri minimizasyonu).
  - **İlk personel ataması:** `pnpm admin:role` komutu yalnızca sunucuya erişimi olan operatör tarafından çalıştırılır. Yalnızca `PLATFORM_ADMIN` ve `SUPPORT_AGENT` atanabilir; hesap etkin ve e-postası doğrulanmış olmalıdır. Atama denetim kaydına yazılır ve kullanıcının yetki önbelleği silinir; değişiklik anında geçerli olur. Varsayılan admin hesabı veya parolası yoktur.
- **Sonuçlar:**
  - (+) Moderasyon RLS'yi delmeden değil, açık ve denetlenen bir istisnayla yapılır.
  - (+) Kişisel veri ve VIN moderatöre gereğinden fazla açılmaz.
  - (−) Satıcı bildirimi şimdilik doğrudan e-posta; gönderim hatasında yeniden deneme yok (outbox planlı).
  - (−) Moderasyon kararları için ayrı bir rapor/istatistik ekranı yok.

