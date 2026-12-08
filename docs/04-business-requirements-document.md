# 04 — İş Gereksinimleri Dokümanı (BRD)

> Sürüm: v0.1 · Tarih: 2026-12-07

## 1. Amaç
Bu doküman OTOCHECK'in iş ihtiyaçlarını, iş kurallarını ve kapsamını tanımlar. Ürün detayları için [05 — PRD](05-product-requirements-document.md), sistem davranışı için [06 — Fonksiyonel Gereksinimler](06-functional-requirements.md).

## 2. İş bağlamı
Bkz. [02 — Ürün Vizyonu](02-product-vision.md) ve [03 — Pazar Analizi](03-market-and-competitor-analysis.md).

## 3. İş gereksinimleri

| Kod | İş gereksinimi | Hedef | Öncelik | Etiket |
|---|---|---|---|---|
| BRQ-001 | Bireysel ve kurumsal kullanıcılar platforma kaydolup kimliklerini (e-posta, telefon) doğrulayabilmelidir. | BO-003 | Must | ONAYLI |
| BRQ-002 | Satıcılar (bireysel/galeri) zorunlu araç bilgileriyle ilan oluşturabilmeli; ilanlar yayın öncesi moderasyondan geçmelidir. | BO-002 | Must | ONAYLI |
| BRQ-003 | Alıcılar gelişmiş filtrelerle araç arayabilmeli, favorileyebilmeli ve karşılaştırabilmelidir. | BO-001 | Must | ONAYLI |
| BRQ-004 | Kullanıcılar veri kaynağı ve güvenilirliği belirtilmiş fiyat aralığı tahmini alabilmelidir. | BO-004 | Must | ONAYLI |
| BRQ-005 | Her alım-satım için katılımcıları, teklifleri, belgeleri, kontrol listesini ve zaman çizelgesini içeren bir işlem dosyası yönetilebilmelidir. | BO-001 | Must | ONAYLI |
| BRQ-006 | Hassas belgeler yalnızca yetkili taraflarca erişilebilir olmalı ve erişimler loglanmalıdır. | BO-006 | Must | ONAYLI |
| BRQ-007 | Ekspertiz firmaları randevu ve rapor süreçlerini platformda yönetebilmelidir. | BO-001 | Should (MVP-lite) | ONAYLI |
| BRQ-008 | Galeriler kendi organizasyonlarını, çalışanlarını, envanterlerini, müşterilerini ve satış hatlarını yönetebilmelidir; başka galerinin verisine erişememelidir. | BO-002 | Must | ONAYLI |
| BRQ-009 | Kullanıcılar AI asistandan araç, değerleme, ekspertiz raporu ve süreç hakkında açıklama alabilmelidir; asistan resmî kayıt uyduramaz. | BO-001 | Could (Faz 5) | ONAYLI |
| BRQ-010 | Kullanıcılar tahmini işlem masraflarını tarihli ve yapılandırılabilir tarifelerle hesaplayabilmelidir. | BO-001 | Should | ONAYLI |
| BRQ-011 | Kullanıcılar teklif, işlem durumu, randevu ve belge olaylarında bildirim almalıdır. | BO-001 | Must (in-app + e-posta) | ONAYLI |
| BRQ-012 | Platform yöneticileri kullanıcı, galeri, ilan, işlem, şikâyet, ekspertiz sağlayıcı ve sistem ayarlarını yönetebilmeli; tüm kritik işlemler denetim kaydına girmelidir. | BO-003, BO-006 | Must | ONAYLI |
| BRQ-013 | Platform KVKK kapsamında açık rıza, aydınlatma, saklama/imha ve veri sahibi başvurularını destekleyebilmelidir. | BO-006 | Must | ONAYLI |
| BRQ-014 | Ticari elektronik ileti onayları (pazarlama izni) ayrı ve kayıtlı alınmalıdır. | BO-006 | Must | ONAYLI |
| BRQ-015 | Kullanıcılar ilan/kullanıcı/işlem hakkında şikâyet oluşturabilmelidir. | BO-003 | Should | ÖNERİ |
| BRQ-016 | Galeriler abonelik planına bağlı olarak platformu kullanabilmelidir. | Gelir | Could (OQ-002) | VARSAYIM |

## 4. İş kuralları

### 4.1 Talimattan gelen iş kuralları

| Kod | İş kuralı | Uygulama notu |
|---|---|---|
| BR-001 | Zorunlu araç bilgileri olmadan ilan ACTIVE olamaz. | Zorunlu alan listesi: marka, model, model yılı, kilometre, yakıt, vites, kasa tipi, fiyat, il/ilçe, en az 3 fotoğraf [ÖNERİ], hasar beyanı. Hem DRAFT→PENDING_APPROVAL hem PENDING_APPROVAL→ACTIVE geçişinde backend doğrular. |
| BR-002 | SOLD durumundaki ilan yeni teklif kabul edemez. | Ayrıca RESERVED, ARCHIVED, REJECTED, DRAFT, PENDING_APPROVAL durumlarında da yeni teklif kabul edilmez (öneri — bkz. BR-016). |
| BR-003 | Yalnızca yetkili katılımcılar işleme erişebilir. | `transaction_participants` kaydı + rol; galeri çalışanları için organizasyon üyeliği ve izin; admin/destek erişimi gerekçeli ve loglu. |
| BR-004 | Her teklif geçerli bir işleme veya ilana ait olmalıdır. | ADR-008: Teklif her zaman bir işleme bağlıdır; ilana verilen ilk teklif işlemi otomatik oluşturur. `listing_id` işlem üzerinden izlenir. |
| BR-005 | Karşı teklifler pazarlık tarihçesini korumalıdır. | Teklifler değiştirilemez (immutable); her karşı teklif `parent_offer_id` ile öncekine bağlanır. |
| BR-006 | İşlem durum değişiklikleri onaylı geçiş haritasına uymalıdır. | Geçiş haritası: [14](14-business-processes.md) §BP-05. Her geçiş `transaction_events` + `transaction_status_history` kaydı üretir. |
| BR-007 | Hassas belgeler yetkilendirme gerektirir. | Özel bucket; kısa ömürlü imzalı URL; her indirme `document_access_logs`'a yazılır. |
| BR-008 | Galeri kullanıcıları başka galerinin kayıtlarına erişemez. | Uygulama katmanı kapsamı + PostgreSQL RLS (ADR-004); otomatik tenant izolasyon testleri. |
| BR-009 | Değerleme sonuçları veri kaynağını ve güvenilirliği göstermelidir. | `data_quality` (LOW/MEDIUM/HIGH), `sample_size`, `source_breakdown`. |
| BR-010 | Demo veri hiçbir zaman doğrulanmış gerçek veri olarak sunulamaz. | `is_demo` bayrağı; UI'da kalıcı "Demo veri" rozeti; prod ortamında demo seed çalıştırılamaz. |
| BR-011 | Ödeme durumu, ilgili ödeme sağlayıcısının teyidi olmadan başarılı işaretlenemez. | `payment_records.verification_source` ∈ {USER_DECLARED, PROVIDER_CONFIRMED}. Yalnızca PROVIDER_CONFIRMED "ödendi" sayılır; kullanıcı beyanı "beyan edildi" olarak gösterilir. |
| BR-012 | Her önemli yönetim işlemi loglanmalıdır. | `audit_logs`: aktör, eylem, hedef, önceki/sonraki değer (hassas alanlar maskeli), IP, user-agent, korelasyon ID. Append-only. |

### 4.2 Ekip tarafından önerilen ek iş kuralları [ÖNERİ — onay bekliyor]

| Kod | İş kuralı |
|---|---|
| BR-013 | Bir ilan için aynı alıcının aynı anda yalnızca bir açık (non-terminal) işlemi olabilir. |
| BR-014 | Bir ilan RESERVED olduğunda yalnızca rezervasyonu tetikleyen işlem devam eder; diğer açık işlemler bilgilendirilir ve yeni teklif alınmaz. |
| BR-015 | İşlem COMPLETED olduğunda ilgili ilan otomatik olarak SOLD olur; işlem CANCELLED olduğunda ve ilan RESERVED ise ilan ACTIVE'e döner. |
| BR-016 | Yalnızca ACTIVE ilanlara teklif verilebilir. |
| BR-017 | Kullanıcı kendi ilanına teklif veremez; aynı organizasyonun üyesi kendi galerisinin ilanına alıcı olarak teklif veremez. |
| BR-018 | Teklif tutarı > 0 olmalı ve TRY cinsinden, 2 ondalık basamakla saklanmalıdır. Tekliflerin geçerlilik süresi vardır (varsayılan 72 saat, yapılandırılabilir); süresi dolan teklif EXPIRED olur. |
| BR-019 | Bir pazarlık zincirinde aynı anda yalnızca bir PENDING teklif bulunabilir; yeni karşı teklif öncekini COUNTERED durumuna getirir. |
| BR-020 | Plaka ve şasi numarası (VIN) hiçbir genel API yanıtında dönmez; işlem katılımcılarına yalnızca DOCUMENT_CHECK ve sonrası aşamalarda gösterilir (öneri). |
| BR-021 | "Doğrulanmış galeri" rozeti yalnızca admin tarafından yetki belgesi ve vergi levhası incelenip onaylandıktan sonra verilir. |
| BR-022 | Ekspertiz raporu yalnızca kayıtlı ve onaylı bir INSPECTION_PROVIDER tarafından yüklenirse "Ekspertiz firması tarafından yüklendi" olarak gösterilir; kullanıcı yüklemeleri "Kullanıcı tarafından yüklendi — doğrulanmamış" etiketi taşır. Hiçbir rapor "resmî olarak doğrulandı" ibaresi taşımaz. |
| BR-023 | Ücret ve vergi hesaplamaları, hesaplama anında geçerli tarifenin sürümünü saklar; tarife değişse de geçmiş hesaplama değişmez. |
| BR-024 | Askıya alınmış kullanıcı giriş yapamaz; aktif ilanları otomatik olarak yayından kaldırılır (ARCHIVED değil, `suspended_hidden` görünürlük bayrağı) ve açık işlemleri admin incelemesine düşer. |
| BR-025 | Kişisel veriler silme talebinde, yasal saklama yükümlülüğü olan kayıtlar (ör. işlem kayıtları) anonimleştirilir; diğerleri silinir. Süreler hukukçu onayıyla belirlenir. |
| BR-026 | Admin/destek personelinin bir işlem dosyasını görüntülemesi gerekçe girişi gerektirir ve loglanır ("break-glass" erişim). |

## 5. Kapsam dışı
Bkz. [01 — Proje Tüzüğü §4.2](01-project-charter.md).

## 6. Bağımlılıklar
- Hukuki görüş: EİDS, ikinci el ticaret yönetmeliği, e-ticaret, KVKK (bkz. [21](21-legal-compliance-analysis.md)).
- E-posta ve SMS sağlayıcı seçimi.
- Object storage ve barındırma seçimi (OQ-005).
- Araç katalog verisi (OQ-006).

## 7. Açık sorular
OQ-001 … OQ-012 için bkz. [00](00-discovery-summary.md). Ek:
- **OQ-013:** Talimatta anılan "otomotiv servis sağlayıcıları" (oto yıkama, bakım, sigorta, çekici?) hangi rol ve özelliklerle platformda yer alacak? Rol listesinde karşılığı yok.
- **OQ-014:** Kapora (ön ödeme) akışı ürün tarafından desteklenecek mi? (Öneri: MVP'de hayır; kullanıcıya kapora riskleri hakkında uyarı gösterilir.)
