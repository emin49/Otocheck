# 12 — Kabul Kriterleri

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2
> Biçim: **Verilen** (ön koşul) · **Ne zaman** (eylem) · **O zaman** (beklenen sonuç).
> Kural: Her AC en az bir otomatik test ile karşılanır. Test kimliği AC numarasını taşır: **AC-xxx ↔ TC-xxx** (bkz. [22](22-test-strategy.md)).

## E-01 Kimlik doğrulama

| AC | US | Kriter |
|---|---|---|
| AC-001 | US-001 | **Verilen** geçerli form ve KVKK onayı, **ne zaman** kayıt gönderilirse, **o zaman** kullanıcı `PENDING_VERIFICATION` oluşturulur, rıza kayıtları belge sürümüyle saklanır, doğrulama e-postası kuyruğa girer. |
| AC-002 | US-001 | **Verilen** KVKK onayı işaretlenmemiş, **ne zaman** gönderilirse, **o zaman** `400 VALIDATION_FAILED` ve kullanıcı oluşturulmaz. |
| AC-003 | US-001 | **Verilen** e-posta zaten kayıtlı, **ne zaman** kayıt denenirse, **o zaman** yanıt yeni kayıttan ayırt edilemez ve hesap sahibine bilgilendirme e-postası gider. |
| AC-004 | US-001 | **Verilen** ticari ileti kutusu işaretsiz, **ne zaman** kayıt olunursa, **o zaman** `COMMERCIAL_MESSAGE` rızası `granted=false` kaydedilir. |
| AC-005 | US-001 | **Verilen** kurumsal hesap tipi, **ne zaman** kayıt tamamlanırsa, **o zaman** kullanıcı org oluşturma sihirbazına yönlenir. |
| AC-006 | US-002 | **Verilen** geçerli ve süresi dolmamış token, **ne zaman** doğrulanırsa, **o zaman** `emailVerifiedAt` set edilir ve token tekrar kullanılamaz. |
| AC-007 | US-002 | **Verilen** süresi dolmuş token, **ne zaman** kullanılırsa, **o zaman** hata ve "yeni bağlantı gönder" seçeneği gösterilir. |
| AC-008 | US-003 | **Verilen** doğru OTP 5 dk içinde, **ne zaman** girilirse, **o zaman** `phoneVerifiedAt` set edilir. |
| AC-009 | US-003 | **Verilen** 5 hatalı deneme, **ne zaman** 6. deneme yapılırsa, **o zaman** kod geçersiz sayılır ve yeni kod istenir. |
| AC-010 | US-003 | **Verilen** telefonu doğrulanmamış kullanıcı, **ne zaman** teklif vermeye çalışırsa, **o zaman** `403 ACCOUNT_NOT_VERIFIED` döner ve UI doğrulama adımına yönlendirir. |
| AC-011 | US-004 | **Verilen** doğru kimlik bilgileri, **ne zaman** giriş yapılırsa, **o zaman** httpOnly access/refresh cookie'leri set edilir ve kullanıcı `returnTo` adresine döner. |
| AC-012 | US-004 | **Verilen** yanlış şifre veya olmayan e-posta, **ne zaman** giriş denenirse, **o zaman** aynı genel hata mesajı döner. |
| AC-013 | US-004 | **Verilen** 10 ardışık başarısız deneme, **ne zaman** 11. deneme yapılırsa, **o zaman** hesap 15 dk kilitlenir ve audit kaydı oluşur. |
| AC-014 | US-004 | **Verilen** askıdaki hesap, **ne zaman** giriş denenirse, **o zaman** `403 ACCOUNT_SUSPENDED` döner. |
| AC-015 | US-005 | **Verilen** oturum, **ne zaman** çıkış yapılırsa, **o zaman** refresh token iptal edilir ve sonraki `refresh` çağrısı 401 döner. |
| AC-016 | US-006 | **Verilen** herhangi bir e-posta, **ne zaman** sıfırlama istenirse, **o zaman** her zaman 202 döner; kayıtlıysa bağlantı gönderilir. |
| AC-017 | US-006 | **Verilen** geçerli sıfırlama token'ı, **ne zaman** yeni şifre belirlenirse, **o zaman** tüm oturumlar iptal edilir. |
| AC-018 | US-007 | **Verilen** iki aktif oturum, **ne zaman** biri sonlandırılırsa, **o zaman** o oturumun refresh'i 401 döner, diğeri çalışmaya devam eder. |
| AC-019 | US-007 | **Verilen** kullanılmış (rotasyona uğramış) refresh token, **ne zaman** tekrar kullanılırsa, **o zaman** tüm oturum ailesi iptal edilir (`SESSION_REVOKED`). |

## E-02 Kullanıcı yönetimi ve rıza

| AC | US | Kriter |
|---|---|---|
| AC-020 | US-008 | **Verilen** geçerli profil verisi, **ne zaman** kaydedilirse, **o zaman** profil güncellenir ve başarı mesajı gösterilir. |
| AC-021 | US-008 | **Verilen** e-posta değişikliği, **ne zaman** talep edilirse, **o zaman** yeni adres doğrulanana kadar eski adres geçerli kalır. |
| AC-022 | US-009 | **Verilen** verilmiş ticari ileti izni, **ne zaman** geri çekilirse, **o zaman** yeni rıza kaydı (`granted=false`, zaman, IP) eklenir; eski kayıt silinmez. |
| AC-023 | US-010 | **Verilen** silme talebi, **ne zaman** oluşturulursa, **o zaman** `data_subject_requests` kaydı ve yasal süre sayacı oluşur, kullanıcıya teyit e-postası gider. |
| AC-024 | US-010 | **Verilen** onaylanmış silme talebi ve tamamlanmış işlem kayıtları, **ne zaman** işlenirse, **o zaman** işlem kayıtları anonimleştirilir, diğer kişisel veriler silinir (BR-025). |
| AC-025 | US-011 | **Verilen** `user.suspend` izni, **ne zaman** gerekçeyle askıya alınırsa, **o zaman** tüm oturumlar anında geçersiz olur, ACTIVE ilanlar aramadan kalkar, açık işlemler admin incelemesi bayrağı alır, audit kaydı oluşur. |
| AC-152 | US-011 | **Verilen** `user.roles.manage` izni, **ne zaman** kullanıcıya rol atanır/geri alınırsa, **o zaman** değişiklik sonraki istekte etkili olur (izinler token'a gömülü değildir) ve audit kaydı oluşur. |
| AC-026 | US-011 | **Verilen** SUPPORT_AGENT, **ne zaman** askıya alma denenirse, **o zaman** 403 döner. |

## E-03 Organizasyonlar

| AC | US | Kriter |
|---|---|---|
| AC-027 | US-012 | **Verilen** kurumsal kullanıcı, **ne zaman** zorunlu alanlarla org oluşturulursa, **o zaman** org `PENDING` doğrulama durumunda oluşur ve kullanıcı ADMIN üye olur. |
| AC-028 | US-012 | **Verilen** başka org'da kayıtlı vergi no, **ne zaman** kullanılırsa, **o zaman** hata döner (INV-O02). |
| AC-029 | US-013 | **Verilen** yetki belgesi ve vergi levhası yüklenmemiş, **ne zaman** incelemeye gönderilirse, **o zaman** eksik belgeler listelenir. |
| AC-030 | US-013 | **Verilen** VERIFIED olmayan org, **ne zaman** org ilanı onaya gönderilirse, **o zaman** `403 ORGANIZATION_NOT_VERIFIED`. |
| AC-031 | US-014 | **Verilen** inceleme kuyruğundaki org, **ne zaman** admin onaylarsa, **o zaman** org VERIFIED olur, rozet görünür, bildirim ve audit oluşur. |
| AC-032 | US-014 | **Verilen** ret, **ne zaman** gerekçesiz gönderilirse, **o zaman** doğrulama hatası döner. |
| AC-033 | US-015 | **Verilen** DEALER_ADMIN, **ne zaman** izin setiyle davet gönderirse, **o zaman** davet e-postası gider; kabulde üyelik ACTIVE ve izinler atanmış olur. |
| AC-034 | US-015 | **Verilen** `org.price.change` izni olmayan çalışan, **ne zaman** org ilanının fiyatını değiştirirse, **o zaman** 403 döner. |
| AC-035 | US-015 | **Verilen** org'un tek ADMIN'i, **ne zaman** kendi üyeliğini sonlandırırsa, **o zaman** işlem reddedilir (INV-O01). |
| AC-036 | US-015 | **Verilen** üyeliği sonlandırılmış çalışan, **ne zaman** org kaynağına erişirse, **o zaman** 404/403 döner (anında etkili). |

## E-04 Katalog

| AC | US | Kriter |
|---|---|---|
| AC-037 | US-016 | **Verilen** marka seçimi, **ne zaman** model listesi istenirse, **o zaman** yalnızca o markanın aktif modelleri döner; donanımlar seçilen yıla göre filtrelenir. |
| AC-038 | US-016 | **Verilen** katalogda olmayan araç, **ne zaman** "katalogda yok" talebi gönderilirse, **o zaman** talep admin kuyruğuna düşer ve ilan taslakta kalır. |
| AC-039 | US-017 | **Verilen** ilanlarda kullanılan donanım, **ne zaman** silinmek istenirse, **o zaman** silinmez, yalnızca pasifleştirilebilir. |

## E-05 İlanlar

| AC | US | Kriter |
|---|---|---|
| AC-040 | US-018 | **Verilen** sihirbazın herhangi bir adımı, **ne zaman** "devam" veya "kaydet" denirse, **o zaman** veri DRAFT ilana kaydedilir; sayfa yenilendiğinde kaldığı adımdan devam eder. |
| AC-041 | US-018 | **Verilen** geçersiz değer (ör. km < 0, model yılı > gelecek yıl), **ne zaman** kaydedilirse, **o zaman** alan bazlı hata gösterilir. |
| AC-153 | US-018 | **Verilen** ilana eklenen destekleyici belge, **ne zaman** görünürlük "yalnızca işlem katılımcıları" seçilirse, **o zaman** belge ilan sayfasında listelenmez ve yalnızca ilgili işlem katılımcılarına açılır; hassas kategoriler herkese açık yapılamaz. |
| AC-042 | US-019 | **Verilen** 15 MB'tan büyük veya desteklenmeyen dosya, **ne zaman** yüklenirse, **o zaman** reddedilir ve neden gösterilir. |
| AC-043 | US-019 | **Verilen** konum EXIF'i içeren fotoğraf, **ne zaman** işlendiğinde, **o zaman** yayınlanan görselde EXIF/GPS bulunmaz. |
| AC-044 | US-019 | **Verilen** 30 fotoğraflı ilan, **ne zaman** 31. yüklenirse, **o zaman** reddedilir. |
| AC-045 | US-020 | **Verilen** VIN/plakalı ilan, **ne zaman** herhangi bir genel uç (ilan detay, arama, karşılaştırma) çağrılırsa, **o zaman** yanıtta VIN/plaka alanı bulunmaz. |
| AC-046 | US-020 | **Verilen** I/O/Q içeren veya 17 karakter olmayan VIN, **ne zaman** kaydedilirse, **o zaman** doğrulama hatası döner. |
| AC-047 | US-021 | **Verilen** zorunlu alanları eksik ilan, **ne zaman** onaya gönderilirse, **o zaman** `409 LISTING_INCOMPLETE` ve eksik alan listesi döner; durum DRAFT kalır. |
| AC-048 | US-021 | **Verilen** tam ilan, **ne zaman** onaya gönderilirse, **o zaman** durum PENDING_APPROVAL olur ve durum geçmişine kayıt eklenir. |
| AC-049 | US-022 | **Verilen** PENDING_APPROVAL ilan, **ne zaman** moderatör onaylarsa, **o zaman** ilan ACTIVE olur, `publishedAt` set edilir, aramada görünür, satıcıya bildirim gider. |
| AC-050 | US-022 | **Verilen** ret, **ne zaman** gerekçeyle verilirse, **o zaman** REJECTED olur ve gerekçe satıcıya gösterilir. |
| AC-051 | US-022 | **Verilen** aynı VIN ile başka ACTIVE ilan, **ne zaman** moderasyon kuyruğu açılırsa, **o zaman** ilan "yinelenen VIN" bayrağıyla gösterilir. |
| AC-052 | US-023 | **Verilen** ACTIVE ilan, **ne zaman** yalnızca fiyat değiştirilirse, **o zaman** ilan ACTIVE kalır ve fiyat geçmişine kayıt eklenir. |
| AC-053 | US-023 | **Verilen** ACTIVE ilan, **ne zaman** km/hasar/model değiştirilirse, **o zaman** ilan PENDING_APPROVAL'a döner. |
| AC-054 | US-023 | **Verilen** eski `version`, **ne zaman** PATCH gönderilirse, **o zaman** `409 VERSION_CONFLICT`. |
| AC-055 | US-024 | **Verilen** açık işlemi olan ilan, **ne zaman** arşivlenmek istenirse, **o zaman** `409 LISTING_HAS_OPEN_TRANSACTION`. |
| AC-056 | US-024 | **Verilen** ARCHIVED ilan, **ne zaman** "yeniden yayınla" seçilirse, **o zaman** DRAFT olur ve tekrar onay gerekir. |
| AC-057 | US-025 | **Verilen** ilan, **ne zaman** durum geçmişi açılırsa, **o zaman** her geçiş için önceki/yeni durum, aktör, zaman ve gerekçe listelenir. |
| AC-058 | US-026 | **Verilen** galeri üyesi, **ne zaman** "galeri adına" ilan oluşturursa, **o zaman** ilan `organizationId` ile kaydedilir, oluşturan ve sorumlu çalışan tutulur. |
| AC-059 | US-026 | **Verilen** A galerisinin üyesi, **ne zaman** B galerisinin DRAFT ilanını okumak/düzenlemek isterse, **o zaman** 404 döner. |
| AC-060 | US-027 | **Verilen** ilan detayı ziyareti, **ne zaman** gerçekleşirse, **o zaman** görüntülenme sayacı (aynı ziyaretçi için 30 dk'da bir) artar ve yalnızca sahibine gösterilir. |

## E-06–E-08 Keşif

| AC | US | Kriter |
|---|---|---|
| AC-061 | US-028 | **Verilen** filtreler, **ne zaman** arama yapılırsa, **o zaman** yalnızca ACTIVE (isteğe bağlı RESERVED) ve askıda olmayan satıcıların ilanları döner. |
| AC-062 | US-028 | **Verilen** "sahibinden"/"şahin" gibi Türkçe karakterli veya karaktersiz yazım, **ne zaman** aranırsa, **o zaman** sonuçlar karakter duyarsız eşleşir. |
| AC-063 | US-028 | **Verilen** filtre seti, **ne zaman** URL paylaşılırsa, **o zaman** aynı filtreler ve sıralama yeniden uygulanır. |
| AC-064 | US-028 | **Verilen** sonuçsuz arama, **ne zaman** gösterilirse, **o zaman** boş durum ve filtreleri gevşetme önerisi gösterilir. |
| AC-065 | US-029 | **Verilen** oturumsuz kullanıcı, **ne zaman** favoriye eklemek isterse, **o zaman** girişe yönlenir ve girişten sonra favori eklenmiş olur. |
| AC-066 | US-029 | **Verilen** favorideki ilan SOLD/ARCHIVED olursa, **ne zaman** favoriler açılırsa, **o zaman** ilan durum rozetiyle gösterilir. |
| AC-067 | US-030 | **Verilen** aktif filtreler, **ne zaman** isimle kaydedilirse, **o zaman** listede görünür ve tıklanınca aynı arama açılır. |
| AC-068 | US-031 | **Verilen** 4 ilan karşılaştırmada, **ne zaman** 5. eklenirse, **o zaman** reddedilir ve bilgi verilir. |
| AC-069 | US-031 | **Verilen** karşılaştırma tablosu, **ne zaman** görüntülenirse, **o zaman** farklı değerler vurgulanır ve hasar bilgisi "satıcı beyanı" etiketiyle gösterilir. |

## E-09 Değerleme

| AC | US | Kriter |
|---|---|---|
| AC-070 | US-032 | **Verilen** yeterli karşılaştırmalı (n ≥ 5), **ne zaman** değerleme istenirse, **o zaman** min ≤ avg ≤ max, `dataQuality`, `sampleSize`, `sourceBreakdown`, faktörler, karşılaştırmalılar ve tarih döner. |
| AC-071 | US-032 | **Verilen** n < 5, **ne zaman** değerleme istenirse, **o zaman** `dataQuality=INSUFFICIENT` ve fiyat aralığı boş döner; UI uydurma sayı göstermez. |
| AC-072 | US-032 | **Verilen** herhangi bir değerleme sonucu, **ne zaman** gösterilirse, **o zaman** "tahmindir, resmî/garantili değer değildir" uyarısı görünür. |
| AC-073 | US-032 | **Verilen** karşılaştırmalıların bir kısmı demo veri, **ne zaman** sonuç gösterilirse, **o zaman** "Demo veri" rozeti ve kaynak dağılımında DEMO adedi görünür. |
| AC-074 | US-032 | **Verilen** ziyaretçi günlük 5 değerlemeyi aşmış, **ne zaman** 6. istenirse, **o zaman** `429 RATE_LIMITED` ve giriş önerisi. |
| AC-075 | US-033 | **Verilen** önceki değerleme, **ne zaman** algoritma sürümü değişse bile görüntülenirse, **o zaman** orijinal sonuç ve sürüm aynen gösterilir. |
| AC-076 | US-034 | **Verilen** ilan, **ne zaman** detay açılırsa, **o zaman** fiyatın aralığa göre konumu (altında/içinde/üstünde) veya "yeterli veri yok" gösterilir. |

## E-10/E-11 İşlem ve teklif

| AC | US | Kriter |
|---|---|---|
| AC-077 | US-035 | **Verilen** ACTIVE ilan ve doğrulanmış alıcı, **ne zaman** teklif verilirse, **o zaman** tek DB transaction'ında NEGOTIATION işlem, iki katılımcı, PENDING teklif ve zaman çizelgesi olayı oluşur; satıcıya bildirim gider. |
| AC-154 | US-035 | **Verilen** açılan işlem, **ne zaman** katılımcılar listelenirse, **o zaman** tam olarak bir BUYER ve bir SELLER bulunur; galeri ilanında SELLER tarafında organizasyon ve sorumlu çalışan DEALER_REPRESENTATIVE olarak görünür. |
| AC-078 | US-035 | **Verilen** ilan SOLD/RESERVED/ARCHIVED/DRAFT/PENDING_APPROVAL/REJECTED, **ne zaman** teklif verilirse, **o zaman** `409 LISTING_NOT_ACCEPTING_OFFERS`. |
| AC-079 | US-035 | **Verilen** alıcının bu ilanda açık işlemi var, **ne zaman** yeni teklif verilirse, **o zaman** `409 TRANSACTION_ALREADY_OPEN` ve mevcut işlemin bağlantısı döner. |
| AC-080 | US-035 | **Verilen** satıcının kendisi veya aynı galerinin üyesi, **ne zaman** teklif verirse, **o zaman** `409 OFFER_SELF_NOT_ALLOWED`. |
| AC-081 | US-035 | **Verilen** tutar ≤ 0 veya 2'den fazla ondalık, **ne zaman** gönderilirse, **o zaman** `400 VALIDATION_FAILED`. |
| AC-082 | US-036 | **Verilen** ilansız DRAFT işlem, **ne zaman** karşı taraf davet edilirse, **o zaman** tek kullanımlık, 7 gün geçerli davet bağlantısı gönderilir. |
| AC-083 | US-036 | **Verilen** geçerli davet, **ne zaman** kabul edilirse, **o zaman** davetli katılımcı olur ve işlem NEGOTIATION'a geçer. |
| AC-084 | US-036 | **Verilen** kullanılmış veya süresi dolmuş davet, **ne zaman** açılırsa, **o zaman** hata gösterilir, katılımcı eklenmez. |
| AC-085 | US-037 | **Verilen** karşı taraftan PENDING teklif, **ne zaman** karşı teklif verilirse, **o zaman** eski teklif COUNTERED, yeni teklif PENDING ve `parentOfferId` eskisini gösterir. |
| AC-086 | US-037 | **Verilen** PENDING teklif, **ne zaman** karşı taraf kabul ederse, **o zaman** teklif ACCEPTED, işlemde `agreedPrice` ve `acceptedOfferId` set edilir. |
| AC-087 | US-037 | **Verilen** kullanıcı kendi verdiği teklifi, **ne zaman** kabul etmeye çalışırsa, **o zaman** 403. |
| AC-088 | US-037 | **Verilen** aynı teklif için eşzamanlı kabul ve karşı teklif, **ne zaman** işlenirse, **o zaman** yalnızca biri başarılı olur, diğeri `OFFER_NOT_PENDING` alır. |
| AC-089 | US-037 | **Verilen** `expiresAt` geçmiş PENDING teklif, **ne zaman** zamanlayıcı çalışırsa, **o zaman** teklif EXPIRED olur ve iki tarafa bildirim gider. |
| AC-090 | US-037 | **Verilen** herhangi bir teklif, **ne zaman** tutarı güncellenmeye çalışılırsa (API veya DB), **o zaman** reddedilir (değiştirilemezlik). |
| AC-091 | US-038 | **Verilen** işlem, **ne zaman** `allowed-transitions` çağrılırsa, **o zaman** yalnızca kullanıcının yapabileceği geçişler ve her biri için eksik ön koşullar döner. |
| AC-092 | US-038 | **Verilen** geçiş haritasında olmayan hedef, **ne zaman** istenirse, **o zaman** `409 TRANSACTION_INVALID_TRANSITION` ve durum değişmez. |
| AC-093 | US-038 | **Verilen** geçerli geçiş, **ne zaman** yapılırsa, **o zaman** `transaction_status_history` (önceki, yeni, aktör, zaman, açıklama, olay) kaydı oluşur ve katılımcılara bildirim gider. |
| AC-094 | US-038 | **Verilen** NEGOTIATION'da ACCEPTED teklif yok, **ne zaman** INSPECTION/DOCUMENT_CHECK'e geçilmek istenirse, **o zaman** reddedilir. |
| AC-095 | US-038 | **Verilen** NEGOTIATION → DOCUMENT_CHECK (ekspertiz atlama), **ne zaman** alıcı beyanı ve satıcı onayı yoksa, **o zaman** reddedilir; varsa `inspectionWaived=true` ve uyarı olayı yazılır. |
| AC-096 | US-038 | **Verilen** DOCUMENT_CHECK → PAYMENT_PENDING, **ne zaman** başarılı olursa, **o zaman** ilgili ilan aynı transaction'da RESERVED olur ve diğer açık işlemlerin taraflarına bilgi verilir. |
| AC-097 | US-038 | **Verilen** eski `version` ile geçiş, **ne zaman** gönderilirse, **o zaman** `409 VERSION_CONFLICT`. |
| AC-098 | US-039 | **Verilen** zorunlu kontrol listesi maddesi eksik, **ne zaman** sonraki duruma geçilmek istenirse, **o zaman** `409 TRANSACTION_CHECKLIST_INCOMPLETE` ve eksik maddeler döner. |
| AC-099 | US-039 | **Verilen** madde, **ne zaman** tamamlanırsa, **o zaman** tamamlayan ve zaman kaydedilir, zaman çizelgesine eklenir. |
| AC-100 | US-040 | **Verilen** işlem, **ne zaman** zaman çizelgesi açılırsa, **o zaman** olaylar kronolojik ve kullanıcının görme yetkisine göre (karşı tarafın iç notları hariç) listelenir. |
| AC-101 | US-041 | **Verilen** `MY_SIDE` görünürlüklü not, **ne zaman** karşı taraf zaman çizelgesini açarsa, **o zaman** not görünmez. |
| AC-102 | US-042 | **Verilen** terminal olmayan işlem, **ne zaman** gerekçeyle iptal edilirse, **o zaman** CANCELLED olur, PENDING teklifler WITHDRAWN, RESERVED ilan ACTIVE'e döner, karşı tarafa bildirim gider. |
| AC-103 | US-042 | **Verilen** gerekçesiz iptal veya COMPLETED işlem, **ne zaman** iptal istenirse, **o zaman** reddedilir. |
| AC-104 | US-043 | **Verilen** NOTARY_PENDING ve yalnızca bir tarafın onayı, **ne zaman** görüntülenirse, **o zaman** işlem COMPLETED olmaz, "karşı taraf onayı bekleniyor" gösterilir. |
| AC-105 | US-043 | **Verilen** iki tarafın onayı, **ne zaman** ikinci onay verilirse, **o zaman** işlem COMPLETED, ilan SOLD olur (aynı transaction). |
| AC-106 | US-043 | **Verilen** COMPLETED işlem, **ne zaman** teklif/not/geçiş denenirse, **o zaman** `409 TRANSACTION_TERMINAL`. |
| AC-107 | US-044 | **Verilen** PAYMENT_PENDING, **ne zaman** ödeme beyanı girilirse, **o zaman** `USER_DECLARED` kayıt oluşur ve UI "Alıcı ödemeyi yaptığını beyan etti" der; "Ödendi" ifadesi kullanılmaz. |
| AC-108 | US-044 | **Verilen** API istemcisi, **ne zaman** `PROVIDER_CONFIRMED` kaynaklı ödeme kaydı oluşturmaya çalışırsa, **o zaman** reddedilir (BR-011). |
| AC-109 | US-044 | **Verilen** rehber sayfası, **ne zaman** açılırsa, **o zaman** "bilgilendirme amaçlıdır" ibaresi ve içerik son güncelleme tarihi görünür. |

## E-12 Belgeler

| AC | US | Kriter |
|---|---|---|
| AC-110 | US-045 | **Verilen** izinli bağlam ve geçerli dosya, **ne zaman** yüklenirse, **o zaman** belge `scanStatus=PENDING` ile oluşur; tarama CLEAN olunca kullanılabilir olur. |
| AC-111 | US-045 | **Verilen** uzantısı PDF ama içeriği farklı (magic bytes) dosya, **ne zaman** işlenirse, **o zaman** reddedilir. |
| AC-112 | US-045 | **Verilen** EICAR test dosyası, **ne zaman** yüklenirse, **o zaman** INFECTED işaretlenir, dosya silinir, kullanıcı bilgilendirilir. |
| AC-113 | US-045 | **Verilen** KIMLIK/RUHSAT kategorisi, **ne zaman** PUBLIC görünürlük istenirse, **o zaman** `409 DOCUMENT_SENSITIVE_PUBLIC`. |
| AC-114 | US-046 | **Verilen** yetkili kullanıcı, **ne zaman** indirme URL'si isterse, **o zaman** ≤ 5 dk geçerli imzalı URL döner ve erişim logu yazılır. |
| AC-115 | US-046 | **Verilen** yetkisiz kullanıcı (işlem dışı), **ne zaman** belge istenirse, **o zaman** 404 döner ve log'da reddedilen deneme kaydı tutulur. |
| AC-116 | US-046 | **Verilen** süresi geçmiş imzalı URL, **ne zaman** kullanılırsa, **o zaman** storage 403 döner. |
| AC-117 | US-046 | **Verilen** belge sahibi, **ne zaman** erişim geçmişini açarsa, **o zaman** kim/ne zaman/ne yaptı listesi görünür. |
| AC-118 | US-047 | **Verilen** mevcut belge, **ne zaman** yeni sürüm yüklenirse, **o zaman** `versionNo` artar, eski sürüm saklanır ve yetkili kullanıcıya listelenir. |
| AC-119 | US-048 | **Verilen** işlem belgesi, **ne zaman** paylaşım kaldırılırsa, **o zaman** ilgili katılımcı artık indirme URL'si alamaz. |
| AC-120 | US-049 | **Verilen** `document.verify` izni olmayan kullanıcı, **ne zaman** VERIFIED_BY_PLATFORM atamaya çalışırsa, **o zaman** 403. |
| AC-121 | US-049 | **Verilen** `expiresAt` geçen belge, **ne zaman** günlük iş çalışırsa, **o zaman** EXPIRED olur ve sahibine bildirim gider; 30 gün öncesinde uyarı gönderilir. |
| AC-122 | US-049 | **Verilen** VERIFIED_BY_PLATFORM belge, **ne zaman** gösterilirse, **o zaman** "OTOCHECK incelemesi — resmî doğrulama değildir" açıklaması görünür. |

## E-14 Ekspertiz

| AC | US | Kriter |
|---|---|---|
| AC-123 | US-050 | **Verilen** INSPECTION durumundaki işlem, **ne zaman** randevu kaydedilirse, **o zaman** randevu SCHEDULED olur ve zaman çizelgesine eklenir. |
| AC-124 | US-050 | **Verilen** randevu, **ne zaman** 24 saat ve 2 saat kala zamanlayıcı çalışırsa, **o zaman** katılımcılara hatırlatma gider (bir kez). |
| AC-125 | US-051 | **Verilen** kullanıcı tarafından yüklenen rapor, **ne zaman** gösterilirse, **o zaman** "Kullanıcı tarafından yüklendi — doğrulanmamış" etiketi taşır. |
| AC-126 | US-051 | **Verilen** rapor özeti, **ne zaman** kaydedilirse, **o zaman** standart kategoriler (BODY…TEST_DRIVE) ve genel sonuç doğrulanır; rapor kaydı randevuyu COMPLETED yapar. |
| AC-127 | US-051 | **Verilen** rapordaki hasar bilgisi, **ne zaman** kaydedilirse, **o zaman** satıcı beyanının üzerine yazılmaz; ayrı kaynakla (`INSPECTION_REPORT`) saklanır ve karşılaştırmalı gösterilir. |
| AC-128 | US-052 | **Verilen** admin, **ne zaman** sağlayıcı kaydı oluşturursa, **o zaman** sağlayıcı randevu formunda seçilebilir olur. |

## E-15 Maliyet

| AC | US | Kriter |
|---|---|---|
| AC-129 | US-053 | **Verilen** fiyat ve işlem tipi, **ne zaman** hesaplanırsa, **o zaman** her kalem tutarı, tarife kodu, geçerlilik tarihi ve kaynak referansıyla döner; toplam "tahmini" etiketlidir. |
| AC-130 | US-053 | **Verilen** tarifesi tanımlı olmayan kalem, **ne zaman** hesaplanırsa, **o zaman** "bilgi yok" olarak döner ve toplama katılmaz (bu durum açıkça belirtilir). |
| AC-131 | US-053 | **Verilen** işlem içinde kaydedilmiş hesap, **ne zaman** tarife sonradan değişirse, **o zaman** kayıtlı hesap değişmez (BR-023). |
| AC-132 | US-054 | **Verilen** aynı kod için çakışan tarih aralığı, **ne zaman** tarife kaydedilirse, **o zaman** reddedilir. |
| AC-133 | US-054 | **Verilen** tarife değişikliği, **ne zaman** kaydedilirse, **o zaman** audit kaydı oluşur. |

## E-16 Bildirimler

| AC | US | Kriter |
|---|---|---|
| AC-134 | US-055 | **Verilen** okunmamış bildirimler, **ne zaman** kullanıcı panele girerse, **o zaman** sayaç doğru gösterilir; "tümünü okundu yap" sayacı sıfırlar. |
| AC-135 | US-055 | **Verilen** bildirim, **ne zaman** tıklanırsa, **o zaman** ilgili kaynağa (işlem/ilan) yönlenir ve okundu olur. |
| AC-136 | US-056 | **Verilen** e-posta sağlayıcısı geçici hata verirse, **ne zaman** gönderim denenirse, **o zaman** üstel geri çekilmeyle en fazla 5 kez yeniden denenir. |
| AC-137 | US-056 | **Verilen** kullanıcı OFFER_RECEIVED e-postasını kapatmış, **ne zaman** teklif gelirse, **o zaman** e-posta gönderilmez, in-app bildirim oluşur. |
| AC-138 | US-056 | **Verilen** işlemsel güvenlik bildirimi (şifre sıfırlama), **ne zaman** tercihler kapalı olsa bile tetiklenirse, **o zaman** gönderilir. |

## E-13 Admin

| AC | US | Kriter |
|---|---|---|
| AC-139 | US-057 | **Verilen** admin işlem listesi, **ne zaman** açılırsa, **o zaman** yalnızca meta veriler (referans, durum, tarih, taraf sayısı) görünür; içerik görünmez. |
| AC-140 | US-057 | **Verilen** gerekçe girilmiş break-glass talebi, **ne zaman** onaylanırsa, **o zaman** 30 dk salt okunur erişim açılır ve audit kaydı oluşur; süre dolunca erişim kapanır. |
| AC-141 | US-057 | **Verilen** admin, **ne zaman** işlemi zorla iptal ederse, **o zaman** gerekçe zorunlu, taraflara bildirim gider, audit kaydı oluşur. |
| AC-142 | US-058 | **Verilen** şikâyet, **ne zaman** oluşturulursa, **o zaman** OPEN durumda kayıt ve şikâyetçiye referans numarası verilir. |
| AC-143 | US-058 | **Verilen** SUPPORT_AGENT, **ne zaman** şikâyeti RESOLVED yaparsa, **o zaman** çözüm notu zorunludur ve şikâyetçiye bildirim gider. |
| AC-144 | US-059 | **Verilen** ayar değişikliği, **ne zaman** kaydedilirse, **o zaman** şema doğrulaması yapılır, audit (önceki/sonraki değer) yazılır ve önbellek yenilenir. |
| AC-145 | US-060 | **Verilen** audit log filtresi (aktör, eylem, tarih), **ne zaman** uygulanırsa, **o zaman** sonuçlar sayfalanır; hassas alanlar maskelidir. |
| AC-146 | US-060 | **Verilen** uygulama DB rolü, **ne zaman** `audit_logs` üzerinde UPDATE/DELETE denenirse, **o zaman** veritabanı reddeder. |

## E-17 Galeri paneli

| AC | US | Kriter |
|---|---|---|
| AC-147 | US-061 | **Verilen** galeri üyesi, **ne zaman** envanteri açarsa, **o zaman** yalnızca kendi galerisinin ilanları, durumu ve stokta gün sayısı listelenir. |
| AC-148 | US-062 | **Verilen** galeri ilanlarına gelen teklifler, **ne zaman** kutu açılırsa, **o zaman** tümü (en yeni önce) sorumlu çalışan bilgisiyle listelenir; ADMIN sorumlu atayabilir. |
| AC-149 | US-062 | **Verilen** `org.offers.respond` izni olmayan çalışan, **ne zaman** teklife yanıt vermek isterse, **o zaman** 403. |
| AC-150 | US-063 | **Verilen** galeri dizini, **ne zaman** açılırsa, **o zaman** yalnızca VERIFIED ve askıda olmayan galeriler listelenir. |
| AC-151 | US-064 | **Verilen** galeri paneli, **ne zaman** açılırsa, **o zaman** aktif ilan, bekleyen teklif ve açık işlem sayıları gerçek verilerden hesaplanır; veri yoksa boş durum gösterilir. |

## Çapraz kesen kabul kriterleri (tüm hikâyeler)

| AC | Kriter |
|---|---|
| AC-X01 | Her durum değiştiren uç, yetkisiz kullanıcıya 403/404 döner; yetki yalnızca frontend'de kontrol edilmez. |
| AC-X02 | Her veri ekranı yükleniyor, boş ve hata durumlarına sahiptir. |
| AC-X03 | Para tutarları `1.250.000,00 ₺` biçiminde gösterilir; tarih/saat Europe/Istanbul'dadır. |
| AC-X04 | Demo veriler her gösterimde "Demo veri" rozetini taşır; prod ortamında demo seed çalıştırılamaz. |
| AC-X05 | Tenant-kapsamlı her uç için çapraz tenant erişim testi vardır ve geçer. |
| AC-X06 | Sayfalar axe taramasında kritik/ciddi erişilebilirlik ihlali içermez. |
