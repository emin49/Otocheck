# 00 — Keşif Özeti, Varsayımlar ve Açık Sorular

> Sürüm: v1.0 · Tarih: 2026-12-08 · Durum: **Onaylandı** (ürün sahibi, 2026-12-08)

Bu doküman Faz 1 keşif çalışmasının yönetici özetidir. Detaylar ilgili dokümanlardadır.

## 1. Mevcut durum tespiti

- Proje dizini (`/home/user`) **boştur**; mevcut kod, git deposu veya doküman bulunmamaktadır.
- Bu nedenle tüm çıktılar sıfırdan hazırlanmıştır. Herhangi bir dosyanın üzerine yazılmamıştır.
- Not: Çalışma ortamı geçicidir (bulut konteyneri). Dokümanların kalıcı olması için bir git uzak deposuna (ör. GitHub) gönderilmesi gerekir — bkz. OQ-012.

## 2. Onaylı gereksinimler (talimattan doğrudan gelen)

| Kod | Gereksinim |
|---|---|
| C-01 | Ürün adı OTOCHECK; hedef pazar Türkiye; ilk platform responsive web. |
| C-02 | İleride iOS/Android aynı backend API'yi kullanacak → API-first tasarım. |
| C-03 | 12 modül: Kullanıcı, Pazar Yeri, Arama/Karşılaştırma, Değerleme, İşlem Yönetimi, Doküman, Ekspertiz, Galeri, AI Asistan, Maliyet Hesaplayıcı, Bildirim, Admin. |
| C-04 | 8 rol: VISITOR, INDIVIDUAL_BUYER, INDIVIDUAL_SELLER, DEALER_ADMIN, DEALER_EMPLOYEE, INSPECTION_PROVIDER, PLATFORM_ADMIN, SUPPORT_AGENT. |
| C-05 | İlan durumları: DRAFT, PENDING_APPROVAL, ACTIVE, RESERVED, SOLD, REJECTED, ARCHIVED. |
| C-06 | İşlem durumları: DRAFT, NEGOTIATION, INSPECTION, DOCUMENT_CHECK, PAYMENT_PENDING, NOTARY_PENDING, COMPLETED, CANCELLED; geçişler iş kuralıyla doğrulanır ve tarihçesi tutulur. |
| C-07 | Teknoloji: Next.js + React + TS + Tailwind + shadcn/ui; NestJS + REST + OpenAPI; PostgreSQL + Prisma; Redis + BullMQ; S3 uyumlu depolama; Docker; Jest/Supertest/Playwright (Faz 3: Jest yerine Vitest — ADR-022). |
| C-08 | Modüler monolit + monorepo; mikroservis yalnızca belgelenmiş teknik gerekçeyle. |
| C-09 | UUID PK, Decimal para, UTC zaman, soft delete, audit log, tenant izolasyonu. |
| C-10 | İlk sürümde ödeme ve noter adımları **rehberlik** düzeyinde; düzenlemeye tabi işlemler platform tarafından yürütülmez. |
| C-11 | Resmî entegrasyon, doğrulanmış veri veya hukuki uyum iddiası, dayanağı olmadan yapılmaz. Demo veri her zaman etiketlenir. |
| C-12 | Dokümantasyon Türkçe; kod ve tanımlayıcılar İngilizce. |
| C-13 | 12 iş kuralı (BR-001…BR-012) — bkz. [04](04-business-requirements-document.md). |

## 3. Tespit edilen eksik gereksinimler

| # | Eksik konu | Etki | Öneri |
|---|---|---|---|
| G-01 | **Gelir modeli** tanımlı değil (abonelik, ilan ücreti, işlem komisyonu, ekspertiz komisyonu?). | `subscriptions`, `invoices` kapsamı, fiyatlandırma ekranları | OQ-002 |
| G-02 | **Alıcı/satıcı rolü ayrımı**: Bir bireysel kullanıcı aynı anda hem alıcı hem satıcı olabilir. Ayrı rol olarak modellemek UX'i zorlaştırır. | Yetki modeli | Tek `INDIVIDUAL` hesap tipi + bağlamsal yetenek (ilan sahibi = satıcı, işlem katılımcısı = alıcı). Roller teknik olarak korunur, kayıtta ikisi birden atanır. ADR-007 |
| G-03 | **Platformda kullanıcılar arası mesajlaşma** modül listesinde yok, veri modelinde (`conversations`, `messages`) var. | Kapsam | MVP'de işlem dosyası içinde "işlem notları/mesajları"; genel mesajlaşma v1.1. OQ-009 |
| G-04 | **EİDS** kapsamında ilan yayınlama kuralları (mülkiyet doğrulaması) ilan modülüyle doğrudan çakışıyor. | Hukuki engel olabilir | OQ-001; [21](21-legal-compliance-analysis.md) |
| G-05 | **Kimlik doğrulama seviyesi** (TCKN, e-Devlet, KPS) tanımlı değil. | Güven, KVKK yükü | MVP: e-posta + telefon OTP; TCKN toplanmaz. OQ-007 |
| G-06 | **Araç katalog verisi kaynağı** (marka/model/donanım) tanımlı değil. | Değerleme ve arama kalitesi | Lisanslı veri seti veya manuel/admin tarafından yönetilen katalog. OQ-006 |
| G-07 | **İşlem akışında opsiyonel adımlar**: Ekspertiz zorunlu mu? Bireysel-bireysel satışta noter öncesi ödeme sırası nedir? | Durum geçiş haritası | Bkz. [14](14-business-processes.md) önerilen geçiş haritası; OQ-004 |
| G-08 | **Teklif bağlamı**: Teklif ilana mı, işleme mi verilir? (BR-004 ikisini de kabul ediyor.) | Veri modeli | Teklif her zaman bir işlem dosyası içinde yaşar; ilana verilen ilk teklif otomatik olarak NEGOTIATION durumunda bir işlem açar. ADR-008 |
| G-09 | **Şikâyet/uyuşmazlık süreci** detayları (SLA, kategoriler). | Admin modülü | MVP'de basit şikâyet kaydı + destek ataması |
| G-10 | **Veri saklama süreleri** (ilan, işlem, doküman, log). | KVKK | Saklama/imha politikası taslağı Faz 2; hukukçu onayı gerekli |
| G-11 | **Galeri doğrulama kriterleri** (yetki belgesi, vergi levhası, ticaret sicil). | Onboarding | Belge yükleme + admin manuel doğrulama; "doğrulandı" rozeti yalnızca admin onayıyla |
| G-12 | **Çoklu dil/para birimi**: Yalnızca TR ve TRY varsayıldı. | i18n altyapısı | Altyapı i18n'e hazır, içerik yalnızca Türkçe. AS-004 |
| G-13 | **Ekip, bütçe ve takvim** bilgisi yok. | Yol haritası | OQ-010 |
| G-14 | **Barındırma lokasyonu** (yurt içi/yurt dışı) — KVKK yurt dışı aktarım kuralları. | Altyapı ve hukuk | OQ-005 |

## 4. Varsayımlar

| Kod | Varsayım | Doğrulama |
|---|---|---|
| AS-001 | Platform MVP'de herhangi bir ödeme almaz/aktarmaz; yalnızca kullanıcı beyanı ve (ileride) sağlayıcı onaylı ödeme kayıtlarını tutar. | Onay bekleniyor |
| AS-002 | MVP'de resmî kurum entegrasyonu (EİDS, e-Devlet, TRAMER/SBM, Noter, KPS) yoktur; bu adımlar rehberlik ve kullanıcı belge yükleme ile desteklenir. | OQ-001 |
| AS-003 | Ekspertiz raporları MVP'de PDF olarak yüklenir ve "doğrulanmamış" etiketiyle gösterilir; yapılandırılmış rapor girişi ekspertiz sağlayıcı portalıyla v1.1'de gelir. | OQ-004 |
| AS-004 | Tek dil (tr-TR), tek para birimi (TRY), tek zaman dilimi gösterimi (Europe/Istanbul), saklama UTC. | — |
| AS-005 | Değerleme motoru MVP'de kural tabanlı + karşılaştırılabilir ilan istatistiğidir; gerçek işlem fiyatı verisi yoktur ve bu açıkça gösterilir. | — |
| AS-006 | AI asistan MVP sonrası (Faz 5) gelir; sağlayıcı soyutlaması ile. | OQ-008 |
| AS-007 | Başlangıç ölçeği: ~50.000 aktif ilan, ~5.000 eşzamanlı kullanıcı hedefiyle tasarım; ilk yıl tek bölge. | OQ-010 |
| AS-008 | Kimlik doğrulama (auth) kendi NestJS modülümüzle yapılır (harici IdP değil). | ADR-005 |
| AS-009 | Arama MVP'de PostgreSQL (indeksler + `pg_trgm`) ile yapılır; ayrı arama motoru (OpenSearch/Meilisearch) ihtiyaç doğarsa eklenir. | ADR-006 |

## 5. Ürün sahibine en önemli açık sorular

Aşağıdaki sorular mimari ve kapsam kararlarını doğrudan etkiler. Diğer açık sorular ilgili dokümanlarda listelenmiştir.

| Kod | Soru | Neden kritik |
|---|---|---|
| **OQ-001** | MVP'de **herkese açık ilan yayını** yapılacak mı? Yapılacaksa, Ticaret Bakanlığı'nın **EİDS** (Elektronik İlan Doğrulama Sistemi) gereklilikleri kapsamında ilan platformu olarak entegrasyon/yetkilendirme süreci başlatıldı mı? Alternatif: MVP'yi "işlem yönetimi + galeri envanteri + kapalı beta" olarak başlatmak. | Pazar yeri modülünün yasal olarak yayına alınabilirliği. En yüksek risk (RSK-001). |
| **OQ-002** | **Gelir modeli** nedir? (Galeri aboneliği / ilan başı ücret / işlem başı hizmet bedeli / ekspertiz yönlendirme komisyonu / freemium) | Abonelik ve fatura modülünün MVP'ye girip girmeyeceği; e-fatura/e-arşiv ihtiyacı. |
| **OQ-003** | İleride **güvenli ödeme (escrow)** hedefleniyor mu? Hedefleniyorsa lisanslı bir ödeme kuruluşu/banka ortaklığı planı var mı? | Ödeme modülünün soyutlama düzeyi ve veri modeli. |
| **OQ-004** | Lansmanda **anlaşmalı ekspertiz firmaları** olacak mı? Raporu platform içinde yapılandırılmış olarak mı girecekler, PDF mi yükleyecekler? İşlemde ekspertiz adımı **zorunlu mu, opsiyonel mi**? | Ekspertiz modülü kapsamı ve işlem durum makinesi. |
| **OQ-005** | Barındırma tercihi: **Türkiye'de** bir bulut/veri merkezi mi, yoksa yurt dışı (AWS/GCP/Azure AB bölgesi) mi? | KVKK yurt dışı aktarım yükümlülükleri, maliyet, servis seçenekleri. |
| **OQ-006** | Marka/model/donanım **katalog verisi** için lisanslı bir veri sağlayıcısı kullanılacak mı, yoksa katalog admin tarafından mı oluşturulacak? | Değerleme ve arama kalitesi, maliyet. |
| **OQ-007** | Kullanıcı kimliği için **TCKN/e-Devlet doğrulaması** gerekli mi, yoksa MVP'de e-posta + telefon doğrulaması yeterli mi? | KVKK yükü, güven seviyesi, entegrasyon maliyeti. |
| **OQ-008** | AI asistan için tercih edilen **sağlayıcı** ve veri işleme kısıtları (yurt dışına kişisel veri aktarılmaması vb.) nelerdir? | AI modülünün mimarisi; KVKK. |
| **OQ-009** | Alıcı-satıcı arasında **serbest mesajlaşma** MVP'de olmalı mı, yoksa yalnızca işlem dosyası içi yazışma yeterli mi? | Moderasyon yükü, dolandırıcılık riski. |
| **OQ-010** | **Ekip büyüklüğü, hedef lansman tarihi ve bütçe** nedir? | MVP kapsamının daraltılması/genişletilmesi. |
| OQ-011 | Lansman şehirleri sınırlı mı (ör. İstanbul pilot) yoksa Türkiye geneli mi? | Ekspertiz ağı, pazarlama, veri yoğunluğu. |
| OQ-012 | Kod ve dokümanlar hangi **git deposuna** gönderilecek? | Kalıcılık (ortam geçicidir). |

## 6. Ekip önerileri (özet)

1. **MVP'yi işlem yönetimi etrafında konumlandırın.** Rakiplerden farklılaşma "ilan" değil "işlem dosyası"dır. İlan modülü, EİDS netleşene kadar galeri envanteri + kapalı beta ile başlatılabilir (bkz. [24](24-product-roadmap.md) Senaryo A/B).
2. **Teklifleri işlem dosyasına bağlayın** (ADR-008): Tek bir doğruluk kaynağı, temiz pazarlık tarihçesi.
3. **`offers` + `counteroffers` yerine tek `offers` tablosu** (`parent_offer_id` ile zincir) (ADR-009). Talimattaki `counteroffers` alanı mantıksal olarak korunur.
4. **Tenant izolasyonu iki katmanlı**: Uygulama katmanında zorunlu `organizationId` kapsamı + PostgreSQL Row Level Security (derinlemesine savunma) (ADR-004).
5. **Durum makineleri kod olarak tek yerde** (`packages/shared` içinde geçiş haritası), hem backend doğrulamasında hem frontend'de buton görünürlüğünde kullanılır; kaynak backend'dir.
6. **Hassas alanların (plaka, şasi no) ayrı saklanması**: `vehicles` tablosunda maskeli/şifreli alanlar; ilan API'si bu alanları asla döndürmez.
7. **Ücret/vergi değerleri tarihli konfigürasyon** (`fee_schedules` geçerlilik aralıklı) — hesaplamalar hangi tarifenin kullanıldığını saklar.

## 7. Öne çıkan riskler (detay: [23](23-risk-register.md))

| Kod | Risk | Seviye |
|---|---|---|
| RSK-001 | EİDS ve ikinci el ticaret mevzuatına uyumsuz ilan yayını | Kritik |
| RSK-002 | Dolandırıcılık (sahte ilan, kapora dolandırıcılığı) | Yüksek |
| RSK-003 | Değerleme sonucunun "resmî değer" gibi algılanması | Yüksek |
| RSK-004 | KVKK ihlali (hassas belge sızıntısı) | Yüksek |
| RSK-005 | Tenant izolasyonu hatası (galeri verisinin sızması) | Yüksek |
| RSK-006 | Pazar verisinin yetersizliği (soğuk başlangıç) | Yüksek |
| RSK-007 | MVP kapsamının çok geniş olması | Yüksek |

## 8. Sonraki adım

Ürün sahibinden beklenenler:
1. Bölüm 5'teki OQ-001 … OQ-010 sorularının yanıtlanması.
2. [24 — MVP kapsamı](24-product-roadmap.md) ve [25 — ADR önerileri](25-architecture-decision-records.md) için onay/itiraz.
3. Onay sonrası **Faz 2 — Mimari** başlatılacaktır (use case, user story, kabul kriterleri, API spesifikasyonu, güvenlik mimarisi, detaylı ER, test stratejisi).

## 9. Onay kaydı ve Faz 2 çalışma varsayımları

| Tarih | Karar | Kapsam |
|---|---|---|
| 2026-12-08 | Ürün sahibi keşif çıktılarını onayladı ve Faz 2'ye geçiş talimatı verdi | 00–25 dokümanları, MVP kapsamı, ADR-001…014 |
| 2026-12-08 | Ürün sahibi Faz 2 çıktılarını onayladı, Faz 3'e geçiş | 10–13, 15, 17, 19, 20, 22, 26; ADR-015…020 |
| 2026-12-08 | Ürün sahibi Faz 3'ü onayladı; ADR-004 için **Seçenek 1** (RLS tüm tenant tablolarında, TC-PERF-006 mutlak eşik) seçildi; Faz 4'e geçiş | 27, Ek D, ADR-004, ADR-021, ADR-022 |

Açık sorular (OQ) onay sırasında yanıtlanmadı. Faz 2, ekibin önerdiği varsayılanlarla ilerlemiştir; yanıt geldiğinde ilgili dokümanlar güncellenecektir:

| OQ | Faz 2 çalışma varsayımı | Etkilenen yer |
|---|---|---|
| OQ-001 | **Senaryo B**: herkese açık ilan yayını `PUBLIC_LISTINGS_ENABLED` bayrağının arkasında, prod varsayılanı kapalı | ADR-015, [24](24-product-roadmap.md) |
| OQ-002 | Abonelik/fatura yalnızca şema; MVP'de UI ve faturalama yok | [16](16-database-er-model.md) |
| OQ-003 | Escrow yok; ödeme yalnızca beyan, sağlayıcı teyidi için webhook ucu ayrılmış (uygulanmıyor) | [19 §7](19-api-specification.md) |
| OQ-004 | Ekspertiz opsiyonel (atlama beyanla); MVP-lite (PDF + yapılandırılmış özet) | [14](14-business-processes.md), US-050–051 |
| OQ-005 | Bulut-bağımsız mimari; barındırma kararı Faz 7 öncesi zorunlu | [18](18-system-architecture.md) |
| OQ-006 | Katalog admin tarafından yönetilir; geliştirme için "Demo veri" etiketli küçük katalog seed'i | US-017 |
| OQ-007 | TCKN/e-Devlet doğrulaması yok; e-posta + telefon OTP | US-002–003 |
| OQ-008 | AI asistan MVP dışında | [24](24-product-roadmap.md) |
| OQ-009 | Serbest mesajlaşma yok; işlem notları var | US-041 |
| OQ-010 | Referans ekip varsayımı (2+1 geliştirici, 0,5 QA, 0,5 DevOps) | [24](24-product-roadmap.md) |
| OQ-011 | Veri modeli Türkiye geneli; pilot şehir bir pazarlama kararı | — |
| OQ-012 | **Kapandı (2026-12-08)** — depo: `github.com/emin49/Otocheck` (`main`) | — |
