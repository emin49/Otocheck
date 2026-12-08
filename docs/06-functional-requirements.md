# 06 — Fonksiyonel Gereksinimler

> Sürüm: v0.1 · Tarih: 2026-12-07
> Öncelik: **M** = Must, **S** = Should, **C** = Could, **W** = Won't (bu sürümde). **Sürüm:** MVP / v1.1 / v2.
> İzlenebilirlik: Her FR bir BRQ'ya bağlıdır. US/AC/TC bağlantıları Faz 2'de eklenecektir.

## M1 — Kullanıcı Yönetimi (BRQ-001, BRQ-013, BRQ-014)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-001 | Ziyaretçi e-posta, şifre, ad-soyad, telefon ve hesap tipi (bireysel/kurumsal) ile kayıt olabilmelidir. KVKK aydınlatma metni onayı zorunlu; ticari ileti izni ayrı ve isteğe bağlıdır. | M | MVP |
| FR-002 | Sistem kayıt sonrası tek kullanımlık, süreli (ör. 24 saat) e-posta doğrulama bağlantısı göndermelidir. | M | MVP |
| FR-003 | Sistem telefon doğrulaması için 6 haneli, 5 dakika geçerli OTP göndermelidir (SMS soyutlaması; geliştirmede konsol sağlayıcı). Deneme sayısı sınırlı. | M | MVP |
| FR-004 | Kullanıcı e-posta + şifre ile giriş yapabilmeli; başarısız denemeler hız sınırına ve geçici kilitlenmeye tabi olmalıdır. | M | MVP |
| FR-005 | Kullanıcı çıkış yapabilmeli; çıkış ilgili refresh token'ı geçersiz kılmalıdır. | M | MVP |
| FR-006 | Kullanıcı şifre sıfırlama bağlantısı talep edebilmeli; yanıt, e-postanın kayıtlı olup olmadığını ifşa etmemelidir. | M | MVP |
| FR-007 | Kullanıcı aktif oturumlarını (cihaz, IP, son etkinlik) görebilmeli ve tek tek/hepsini sonlandırabilmelidir. | M | MVP |
| FR-008 | Kullanıcı profilini (ad, il/ilçe, profil fotoğrafı, iletişim tercihleri) güncelleyebilmelidir. E-posta/telefon değişikliği yeniden doğrulama gerektirir. | M | MVP |
| FR-009 | Kurumsal hesap tipiyle kayıt olan kullanıcı organizasyon oluşturma akışına yönlendirilmeli ve DEALER_ADMIN rolünü almalıdır. | M | MVP |
| FR-010 | Sistem rol ve izin tabanlı erişim kontrolü uygulamalıdır (bkz. §Yetki Matrisi). | M | MVP |
| FR-011 | Admin kullanıcıyı gerekçe ile askıya alabilmeli/yeniden etkinleştirebilmelidir; askıya alma tüm oturumları sonlandırır (BR-024). | M | MVP |
| FR-012 | Kullanıcı açık rıza ve ticari ileti izinlerini görüntüleyip geri çekebilmelidir; her değişiklik zaman damgasıyla saklanır. | M | MVP |
| FR-013 | Kullanıcı hesabını silme talebinde bulunabilmeli; talep BR-025'e göre işlenmelidir. | M | MVP |
| FR-014 | Kullanıcı KVKK kapsamında verilerinin bir kopyasını talep edebilmelidir (makine okunur dışa aktarım). | S | v1.1 |
| FR-015 | Kullanıcı TOTP tabanlı iki faktörlü doğrulama etkinleştirebilmelidir (admin ve galeri yöneticileri için zorunlu hale getirilebilir). | S | v1.1 |

## M2 — Araç Pazar Yeri (BRQ-002)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-020 | Satıcı adım adım sihirbazla ilan oluşturabilmelidir: araç kimliği → teknik bilgiler → donanım → hasar/durum → fotoğraflar → fiyat/konum → önizleme. Her adım taslak olarak kaydedilir (DRAFT). | M | MVP |
| FR-021 | Marka → model → donanım (trim) seçimi katalogdan yapılmalıdır; katalogda olmayan araç için "katalogda yok" talebi admin'e iletilebilir. | M | MVP |
| FR-022 | İlan alanları: model yılı, km, yakıt, vites, motor hacmi/gücü, kasa tipi, renk, çekiş, donanımlar, araç durumu, hasar bilgisi (parça bazında: orijinal/boyalı/lokal boyalı/değişen + açıklama), tramer/hasar kaydı tutarı **kullanıcı beyanı** olarak, fiyat (TRY), il/ilçe, açıklama. | M | MVP |
| FR-023 | Satıcı 3–30 fotoğraf yükleyebilmeli (JPEG/PNG/WebP/HEIC, maks. 15 MB); sistem görselleri yeniden boyutlandırıp EXIF/konum verisini temizlemelidir; sıralama ve kapak fotoğrafı seçilebilir. | M | MVP |
| FR-024 | Satıcı ilana destekleyici belge ekleyebilmelidir (ör. ekspertiz, servis kaydı); belge görünürlüğü "herkese açık" veya "yalnızca işlem katılımcıları" olarak seçilir. Kimlik/ruhsat gibi hassas kategoriler herkese açık yapılamaz. | M | MVP |
| FR-025 | Plaka ve şasi numarası satıcıdan alınır ancak ilanda gösterilmez (BR-020); sistem şasi no format kontrolü (17 karakter, I/O/Q hariç) yapar. | M | MVP |
| FR-026 | Satıcı ilanı onaya gönderdiğinde (DRAFT→PENDING_APPROVAL) BR-001 zorunlu alan doğrulaması yapılmalıdır. | M | MVP |
| FR-027 | Moderatör ilanı onaylayabilmeli (→ACTIVE) veya gerekçeyle reddedebilmelidir (→REJECTED). Reddedilen ilan düzenlenip yeniden gönderilebilir. | M | MVP |
| FR-028 | ACTIVE ilanın fiyat dışındaki kritik alanları (marka/model/yıl/km/hasar) düzenlenirse ilan yeniden PENDING_APPROVAL'a düşer; fiyat değişikliği doğrudan uygulanır ve fiyat geçmişine yazılır. | M | MVP |
| FR-029 | Satıcı ilanı arşivleyebilmelidir (→ARCHIVED). Açık işlemi olan ilan arşivlenemez. Kalıcı silme yoktur (soft delete; yalnızca DRAFT kalıcı silinebilir). | M | MVP |
| FR-030 | Her ilan durum değişikliği `listing_status_history`'ye (önceki, yeni, aktör, zaman, gerekçe) yazılmalıdır. | M | MVP |
| FR-031 | Sistem ilan görüntülenme ve favori sayılarını tutmalı ve satıcıya göstermelidir. | S | MVP |
| FR-032 | İlan geçerlilik süresi (ör. 60 gün, yapılandırılabilir) sonunda satıcıya bildirim gönderilmeli ve yenilenmezse ilan ARCHIVED olmalıdır. | S | v1.1 |
| FR-033 | Galeri ilanları organizasyon adına oluşturulur; oluşturan çalışan ve sorumlu çalışan kaydedilir. | M | MVP |

### İlan durum geçiş haritası

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> PENDING_APPROVAL: submit (BR-001)
    PENDING_APPROVAL --> ACTIVE: approve (moderatör)
    PENDING_APPROVAL --> REJECTED: reject (gerekçe)
    PENDING_APPROVAL --> DRAFT: withdraw (satıcı)
    REJECTED --> DRAFT: edit
    ACTIVE --> PENDING_APPROVAL: kritik alan düzenleme
    ACTIVE --> RESERVED: işlem PAYMENT_PENDING'e girdi (BR-014)
    RESERVED --> ACTIVE: işlem iptal (BR-015)
    RESERVED --> SOLD: işlem COMPLETED (BR-015)
    ACTIVE --> SOLD: platform dışı satış beyanı
    ACTIVE --> ARCHIVED: satıcı arşivler / süre doldu
    REJECTED --> ARCHIVED
    DRAFT --> ARCHIVED
    ARCHIVED --> DRAFT: yeniden yayınla
    SOLD --> [*]
```

> [AÇIK SORU] RESERVED tetikleyicisi: Öneri, işlem PAYMENT_PENDING'e geçtiğinde otomatik rezerv. Alternatif: satıcının manuel rezerv etmesi.

## M3 — Arama ve Karşılaştırma (BRQ-003)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-040 | Ziyaretçi yalnızca ACTIVE (ve isteğe bağlı RESERVED, "rezerve" rozetiyle) ilanları arayabilmelidir. | M | MVP |
| FR-041 | Filtreler: marka, model, donanım, fiyat aralığı, km aralığı, model yılı aralığı, yakıt, vites, kasa tipi, il/ilçe, satıcı tipi (bireysel/galeri), donanım özellikleri, hasar kaydı yok/var, renk. | M | MVP |
| FR-042 | Serbest metin arama (marka/model/başlık) Türkçe karakter duyarsız çalışmalıdır. | M | MVP |
| FR-043 | Sıralama: en yeni, fiyat artan/azalan, km artan, model yılı azalan. | M | MVP |
| FR-044 | Sonuçlar sayfalanmalı (cursor tabanlı) ve filtre durumu URL'de saklanmalıdır (paylaşılabilir). | M | MVP |
| FR-045 | Giriş yapmış kullanıcı ilanı favorilere ekleyip çıkarabilmelidir. | M | MVP |
| FR-046 | Kullanıcı mevcut filtre setini isimlendirilmiş kayıtlı arama olarak saklayabilmelidir. | M | MVP |
| FR-047 | Kullanıcı 2–4 ilanı yan yana karşılaştırabilmelidir (teknik, donanım, hasar beyanı, fiyat, değerleme aralığına göre konum). Farklı alanlar vurgulanır. | M | MVP |
| FR-048 | Kayıtlı aramaya yeni eşleşen ilan geldiğinde bildirim (günlük özet). | S | v1.1 |
| FR-049 | Favori ilanın fiyatı düştüğünde bildirim (fiyat alarmı). | S | v1.1 |

## M4 — Değerleme Motoru (BRQ-004)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-060 | Kullanıcı marka/model/donanım/yıl/km/yakıt/vites/durum/hasar bilgisi girerek değerleme talep edebilmelidir (ziyaretçi için günlük limitli). | M | MVP |
| FR-061 | Sistem tahmini min/ortalama/maks fiyat, değerleme tarihi, örneklem büyüklüğü ve veri kalitesi göstergesi (LOW/MEDIUM/HIGH) üretmelidir. | M | MVP |
| FR-062 | Sistem karşılaştırılabilir ilanları (benzerlik skoruyla) ve fiyatı etkileyen faktörleri (ör. km etkisi −%x, hasar etkisi −%y) listelemelidir. | M | MVP |
| FR-063 | Değerleme ekranı, kullanılan verinin **ilan fiyatı mı, gerçekleşmiş işlem fiyatı mı, demo veri mi** olduğunu ayrı ayrı göstermelidir (BR-009, BR-010). | M | MVP |
| FR-064 | Her değerleme sonucu kalıcı uyarı içermelidir: "Bu bir tahmindir; resmî veya garantili piyasa değeri değildir." | M | MVP |
| FR-065 | Yeterli veri yoksa (eşik altı örneklem) sistem aralık genişletir, veri kalitesini LOW gösterir veya "yeterli veri yok" yanıtı verir; uydurma sayı üretmez. | M | MVP |
| FR-066 | Değerleme sonuçları saklanmalı (girdi, algoritma sürümü, kullanılan veri seti), kullanıcı geçmiş değerlemelerini görebilmelidir. | M | MVP |
| FR-067 | İlan detay sayfasında ilan fiyatının tahmini aralık içindeki konumu gösterilebilir ("aralığın altında/içinde/üstünde"). | S | MVP |
| FR-068 | COMPLETED işlemlerin anlaşılan fiyatı (taraf beyanı) anonim ve toplu biçimde değerleme verisine "beyan edilen işlem fiyatı" olarak katılabilir (açık rıza/aydınlatma kapsamında). | C | v1.1 |

## M5 — İşlem Yönetimi (BRQ-005)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-080 | Alıcı ACTIVE bir ilana ilk teklifini verdiğinde sistem NEGOTIATION durumunda bir işlem dosyası oluşturmalıdır (ADR-008). | M | MVP |
| FR-081 | Satıcı veya alıcı ilansız işlem dosyası (DRAFT) oluşturup karşı tarafı e-posta/telefon ile davet edebilmelidir ("kendi anlaşmanı getir"). Davet bağlantısı tek kullanımlık ve süreli. | M | MVP |
| FR-082 | Katılımcı rolleri: BUYER, SELLER, DEALER_REPRESENTATIVE, INSPECTOR, OBSERVER (ör. destek). Her işlemde tam olarak bir BUYER ve bir SELLER tarafı bulunur. | M | MVP |
| FR-083 | Taraflar teklif, karşı teklif, kabul, ret ve geri çekme yapabilmelidir; tüm zincir zaman damgalı olarak görüntülenir (BR-005, BR-018, BR-019). | M | MVP |
| FR-084 | Teklif kabul edildiğinde işlemin anlaşılan fiyatı kilitlenir; fiyat değişikliği yalnızca iki tarafın onayıyla yeni teklif turuyla yapılabilir. | M | MVP |
| FR-085 | İşlem durum geçişleri yalnızca geçiş haritasına göre ve yetkili tarafça yapılabilir; her geçiş önceki/yeni durum, aktör, zaman, açıklama ve ilgili olayı saklar (BR-006). | M | MVP |
| FR-086 | Her durum için yapılandırılabilir kontrol listesi bulunur (ör. DOCUMENT_CHECK: ruhsat görüldü, kimlik görüldü, borç/rehin sorgusu yapıldı [kullanıcı beyanı]). Zorunlu maddeler tamamlanmadan sonraki duruma geçilemez. | M | MVP |
| FR-087 | İşlem zaman çizelgesi tüm olayları (teklif, durum, belge, not, ekspertiz, katılımcı değişikliği) kronolojik gösterir. | M | MVP |
| FR-088 | Katılımcılar işleme not ekleyebilir; not görünürlüğü "tüm katılımcılar" veya "yalnızca benim tarafım" (ör. galeri içi not) olabilir. | M | MVP |
| FR-089 | Taraflardan biri terminal olmayan durumdaki işlemi gerekçe ile iptal edebilir (→CANCELLED). İptal karşı tarafa bildirilir. | M | MVP |
| FR-090 | İşlemin COMPLETED olması için her iki tarafın "işlem tamamlandı" onayı gerekir (öneri); bu onay ilanı SOLD yapar (BR-015). | M | MVP |
| FR-091 | Ödeme ve noter adımları rehberlik ekranı içerir: adım açıklamaları, gerekli belgeler, tahmini masraflar, güvenlik uyarıları. Platform ödeme yürütmez (C-10). | M | MVP |
| FR-092 | Ödeme kaydı yalnızca beyan olarak girilebilir ("Alıcı ödemeyi yaptığını beyan etti"); sağlayıcı teyidi gelene kadar "ödendi" gösterilmez (BR-011). | M | MVP |
| FR-093 | Hareketsiz işlemler (ör. 14 gün) için taraflara hatırlatma; 30 gün sonra otomatik iptal önerisi (yapılandırılabilir). | S | v1.1 |

## M6 — Doküman Yönetimi (BRQ-006)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-100 | Yetkili kullanıcı belge yükleyebilmelidir (PDF/JPEG/PNG, maks. 20 MB); MIME türü içerikten doğrulanır, kötü amaçlı yazılım taraması yapılır. | M | MVP |
| FR-101 | Belge kategorileri yapılandırılabilir: RUHSAT, KIMLIK, EKSPERTIZ_RAPORU, HASAR_KAYDI, SERVIS_KAYDI, SATIS_SOZLESMESI, YETKI_BELGESI, VERGI_LEVHASI, DIGER. Her kategorinin hassasiyet seviyesi vardır. | M | MVP |
| FR-102 | Belge indirme yalnızca yetki kontrolünden sonra, kısa ömürlü (ör. 5 dk) imzalı URL ile yapılır; her görüntüleme/indirme loglanır. | M | MVP |
| FR-103 | Belge doğrulama durumu: UPLOADED, UNDER_REVIEW, VERIFIED_BY_PLATFORM, REJECTED, EXPIRED. "VERIFIED_BY_PLATFORM" yalnızca yetkili personel incelemesiyle atanır ve "resmî doğrulama" anlamına gelmediği UI'da belirtilir. | M | MVP |
| FR-104 | Belgenin son geçerlilik tarihi girilebilir; süresi dolan belge EXPIRED olur ve sahibine bildirim gider. | S | MVP |
| FR-105 | Aynı belgenin yeni sürümü yüklenebilir; önceki sürümler saklanır ve yetkili kullanıcıya gösterilir. | M | MVP |
| FR-106 | Belge sahibi, işlem bağlamındaki belge için hangi katılımcıların erişebileceğini seçebilir (varsayılan: karşı taraf). | M | MVP |
| FR-107 | Kullanıcı belge erişim geçmişini (kim, ne zaman) görebilir. | S | MVP |

## M7 — Ekspertiz Yönetimi (BRQ-007)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-120 | Admin ekspertiz sağlayıcısı kaydı oluşturabilir (firma bilgileri, şubeler, belgeler, durum). | M | MVP |
| FR-121 | İşlem katılımcısı işlem içinde ekspertiz randevusu kaydı oluşturabilir (sağlayıcı seçimi veya serbest firma adı, şube, tarih/saat). Durumlar: REQUESTED, SCHEDULED, COMPLETED, CANCELLED, NO_SHOW. | M | MVP |
| FR-122 | Ekspertiz raporu PDF olarak yüklenebilir ve yapılandırılmış özet (genel sonuç, parça bazında durum, tespit edilen kusurlar) girilebilir. Yükleyen kaynağa göre etiketlenir (BR-022). | M | MVP |
| FR-123 | Standart rapor yapısı: kaporta (parça bazında), motor, şanzıman, alt takım, fren, elektrik, iç donanım, lastik, OBD arıza kodları, test sürüşü notları. | M | MVP (veri modeli) |
| FR-124 | INSPECTION_PROVIDER kullanıcısı kendisine atanmış randevuları görebilir, durum güncelleyebilir ve raporu yapılandırılmış biçimde girebilir. | S | v1.1 |
| FR-125 | Randevudan 24 saat ve 2 saat önce hatırlatma bildirimi. | S | MVP |
| FR-126 | Bir aracın (VIN bazında) platformdaki geçmiş ekspertizleri, yetkili taraflarca görüntülenebilir. | C | v1.1 |

## M8 — Galeri Yönetimi (BRQ-008)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-140 | DEALER_ADMIN organizasyon profili oluşturur: ticari unvan, vergi no, vergi dairesi, MERSİS no (opsiyonel), adres, telefon, logo, çalışma saatleri, açıklama. | M | MVP |
| FR-141 | Galeri yetki belgesi, vergi levhası ve imza sirküleri yükler; admin inceleyip organizasyonu VERIFIED/REJECTED yapar (BR-021). Doğrulanmamış galeri ilanı yayına alınamaz [ÖNERİ]. | M | MVP |
| FR-142 | DEALER_ADMIN çalışanları e-posta ile davet eder, izin seti atar (ilan yönetimi, teklif yanıtlama, işlem yönetimi, raporlar, çalışan yönetimi) ve üyeliği sonlandırır. | M | MVP |
| FR-143 | Envanter: organizasyonun tüm ilanları, durum filtreleri, toplu durum güncelleme (arşivle), stokta kalma süresi. | M | MVP |
| FR-144 | Gelen teklifler kutusu: tüm galeri ilanlarına gelen teklifler, sorumlu çalışan ataması. | M | MVP |
| FR-145 | Müşteri yönetimi: galeriyle etkileşime giren kullanıcıların (teklif/işlem) listesi, notlar, etiketler — KVKK kapsamında yalnızca işlem ilişkisi olan müşteriler. | S | v1.1 |
| FR-146 | Satış hattı: işlemlerin aşamalara göre kanban görünümü. | S | v1.1 |
| FR-147 | Raporlar: performans (çalışan bazında), gelir (anlaşılan fiyat toplamı — beyan), stok (yaş, adet, ortalama fiyat). | S | v1.1 |
| FR-148 | Galeri dizini: doğrulanmış galerilerin herkese açık profili ve aktif ilanları. | M | MVP |

## M9 — AI Araç Asistanı (BRQ-009) — Faz 5

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-160 | Asistan araç özelliklerini açıklayabilir, 2+ aracı karşılaştırabilir, değerleme sonucunu ve ekspertiz raporunu sade dille açıklayabilir, işlem adımlarını anlatabilir. | C | v1.1 |
| FR-161 | Asistan yalnızca platformdaki yetkili veriye (kullanıcının görebildiği) erişir; araç geçmişi, hasar kaydı, resmî doğrulama **uyduramaz**; bilinmeyen bilgide "bu bilgiye sahip değilim" der. | M (AI açılırsa) | v1.1 |
| FR-162 | Sağlayıcı soyutlama katmanı; API anahtarları gizli yönetimde; kişisel veriler (plaka, VIN, ad) modele gönderilmeden önce maskelenir. | M (AI açılırsa) | v1.1 |
| FR-163 | Her yanıtta "AI tarafından üretilmiştir, hata içerebilir" ibaresi; kullanıcı geri bildirimi (faydalı/değil). | M (AI açılırsa) | v1.1 |

## M10 — İşlem Maliyeti Hesaplayıcı (BRQ-010)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-180 | Admin ücret/vergi kalemlerini geçerlilik başlangıç–bitiş tarihleriyle tanımlar (sabit tutar, oran, kademeli tablo). | M | MVP |
| FR-181 | Kullanıcı (bağımsız veya işlem içinde) araç fiyatı, araç tipi ve işlem tipine göre tahmini masraf dökümü alır; her kalem için kaynak/tarife tarihi gösterilir. | M | MVP |
| FR-182 | Hesaplama "tahmini" ibaresi taşır; tarife bilgisi girilmemiş kalemler "bilgi yok" olarak gösterilir (uydurma değer yok). | M | MVP |
| FR-183 | İşlem içindeki hesaplama, kullanılan tarife sürümüyle saklanır (BR-023). | M | MVP |

## M11 — Bildirim Sistemi (BRQ-011)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-200 | In-app bildirim merkezi: okunmamış sayacı, okundu işaretleme, tümünü okundu yap. | M | MVP |
| FR-201 | E-posta bildirimleri kuyruk (BullMQ) üzerinden, yeniden denemeli gönderilir; şablonlar Türkçe. | M | MVP |
| FR-202 | SMS sağlayıcı soyutlaması (OTP ve kritik bildirimler); geliştirmede konsol adaptörü. | M | MVP (soyutlama) |
| FR-203 | Olay türleri: OFFER_RECEIVED, OFFER_COUNTERED, OFFER_ACCEPTED, OFFER_REJECTED, OFFER_EXPIRED, TRANSACTION_STATUS_CHANGED, PARTICIPANT_INVITED, DOCUMENT_UPLOADED, DOCUMENT_EXPIRING, INSPECTION_REMINDER, LISTING_APPROVED, LISTING_REJECTED, ORGANIZATION_VERIFIED. | M | MVP |
| FR-204 | Kullanıcı olay türü × kanal bazında tercih belirleyebilir; işlemsel (transactional) bildirimler kapatılamaz, pazarlama iletileri yalnızca izinle gönderilir (BRQ-014). | M | MVP |

## M12 — Admin Yönetimi (BRQ-012)

| Kod | Gereksinim | Öncelik | Sürüm |
|---|---|---|---|
| FR-220 | Kullanıcı arama/listeleme, detay, askıya alma, rol atama (yalnızca PLATFORM_ADMIN). | M | MVP |
| FR-221 | Organizasyon doğrulama kuyruğu: belge inceleme, onay/ret gerekçesi. | M | MVP |
| FR-222 | İlan moderasyon kuyruğu: onay/ret, ret gerekçe şablonları, ilanı yayından kaldırma. | M | MVP |
| FR-223 | İşlem izleme: liste, filtre, detay (break-glass gerekçesiyle — BR-026), zorla iptal (gerekçeli). | M | MVP |
| FR-224 | Şikâyet yönetimi: kayıt, kategori, atama (SUPPORT_AGENT), durum (OPEN, IN_PROGRESS, RESOLVED, REJECTED), çözüm notu. | M | MVP |
| FR-225 | Katalog yönetimi: marka/model/donanım/özellik CRUD. | M | MVP |
| FR-226 | Sistem ayarları: teklif geçerlilik süresi, ilan süresi, zorunlu alanlar, fotoğraf limitleri, kontrol listesi şablonları — değişiklikler auditlenir. | M | MVP |
| FR-227 | Denetim logu görüntüleyici: aktör, eylem, hedef, tarih aralığı filtresi; dışa aktarım. | M | MVP |
| FR-228 | Analitik panosu (kullanıcı, ilan, işlem hunisi). | S | v1.1 |
| FR-229 | Bildirim şablon yönetimi ve toplu duyuru. | C | v1.1 |

## Yetki matrisi (özet, ilk sürüm)

> Ayrıntılı izin kataloğu ve kaynak politikaları: [20 — Güvenlik §4](20-security-and-privacy.md). ✅ = izinli, 🔶 = koşullu (sahiplik/katılım/organizasyon), ❌ = yasak.

| Yetenek | VISITOR | INDIVIDUAL (buyer/seller) | DEALER_EMPLOYEE | DEALER_ADMIN | INSPECTION_PROVIDER | SUPPORT_AGENT | PLATFORM_ADMIN |
|---|---|---|---|---|---|---|---|
| İlan arama/görüntüleme | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Değerleme | ✅ (limitli) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| İlan oluşturma/düzenleme | ❌ | 🔶 kendi | 🔶 org + izin | 🔶 org | ❌ | ❌ | 🔶 moderasyon |
| Teklif verme | ❌ | 🔶 kendi ilanı değil | 🔶 org adına + izin | 🔶 org adına | ❌ | ❌ | ❌ |
| İşlem görüntüleme | ❌ | 🔶 katılımcı | 🔶 org katılımcı + izin | 🔶 org katılımcı | 🔶 atanmış | 🔶 break-glass | 🔶 break-glass |
| İşlem durum geçişi | ❌ | 🔶 geçiş haritasındaki aktör | 🔶 | 🔶 | ❌ | ❌ | 🔶 yalnızca iptal |
| Hassas belge indirme | ❌ | 🔶 sahibi/paylaşılan | 🔶 | 🔶 | 🔶 atanmış | 🔶 gerekçeli | 🔶 gerekçeli |
| Çalışan yönetimi | ❌ | ❌ | ❌ | 🔶 kendi org | ❌ | ❌ | ✅ |
| Ekspertiz raporu girme | ❌ | 🔶 kendi işlemi (doğrulanmamış) | 🔶 | 🔶 | 🔶 atanmış | ❌ | ❌ |
| Kullanıcı askıya alma | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Şikâyet yönetimi | ❌ | 🔶 kendi şikâyeti | 🔶 | 🔶 | ❌ | ✅ | ✅ |
| Sistem ayarları/tarifeler | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Denetim logu | ❌ | ❌ | ❌ | 🔶 kendi org (v1.1) | ❌ | 🔶 okuma | ✅ |
