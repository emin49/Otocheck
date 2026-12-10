# 28 — Faz 4 İlerleme Raporu (MVP çekirdek)

> Faz 4 epikler hâlinde, dikey dilimlerle ilerler (docs/24). Bu belge her dilim sonunda güncellenir.
> Durum etiketleri: ✅ uygulandı ve test edildi · 🟡 kısmi · ⏳ planlı.

## Dilim 1 — E-01 Kimlik doğrulama (API) — 2026-12-08

### Tamamlananlar
| Kapsam | Durum | Kanıt |
|---|---|---|
| Kayıt (bireysel/kurumsal), sürümlü rıza kayıtları, doğrulama e-postası — AC-001…004 | ✅ | `auth.integration.spec.ts` |
| E-posta doğrulama, tek kullanımlık/süreli token — AC-006, AC-007 | ✅ | aynı |
| Giriş, httpOnly cookie'ler, genel hata, kademeli hesap kilidi + audit, askı — AC-011…014 | ✅ | aynı + `unit.auth.spec.ts` |
| Refresh rotasyonu, yeniden kullanımda aile iptali — AC-019 | ✅ | aynı |
| Çıkış, oturum listesi/sonlandırma — AC-015, AC-018 | ✅ | aynı |
| Parola sıfırlama (her zaman 202, tüm oturumlar iptal) — AC-016, AC-017 | ✅ | aynı |
| Parola değiştirme (`POST /me/password/change`) | 🟡 | uygulandı; entegrasyon testi Dilim 2'de |
| PolicyGuard: kimlik + izin + CSRF + tokenVersion + Redis yetki önbelleği (ADR-019, ADR-023) | ✅ | `unit.auth.spec.ts` yetki matrisi |
| Argon2id (m=19456, t=2, p=1), EdDSA JWT | ✅ | hash formatı testte doğrulanır |
| Rıza belgeleri seed'i | 🟡 | **TASLAK** metinler (`0.1-taslak`); hukuki onaylı metin bekleniyor |

### Uç noktalar
`POST /auth/register`, `/auth/email/verify`, `/auth/email/resend`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/password/forgot`, `/auth/password/reset`; `GET /me`, `POST /me/password/change`, `GET /me/sessions`, `DELETE /me/sessions/{id}`, `DELETE /me/sessions`.

### Testler
- Unit: shared 25, API 31, database 4, web 5.
- Entegrasyon: database 32; API 29, ayrı `otocheck_api_test` veritabanında; 18'i auth testi.
- E2E: 4.
- lint, typecheck, build ve format kontrolleri temiz.
- Gerçek Mailpit ile elle doğrulama yapıldı.

### Bilinen eksikler / sonraki dilimler
- ⏳ **Web arayüzü:**
  - kayıt, giriş, e-posta doğrulama ve parola sıfırlama sayfaları;
  - oturum yönetimi ekranı. Dikey dilimin UI kısmı Dilim 2'de.
- ⏳ **Telefon OTP (US-003):** SMS sağlayıcısı seçimi gerekiyor (OQ). `ACCOUNT_NOT_VERIFIED` kontrolü için `@RequireVerified` dekoratörü eklenecek. Şu an e-postası doğrulanmamış kullanıcı da rol izinlerine sahip.
- ⏳ **Organizasyon (E-01 devamı / FR-140, FR-142):**
  - galeri oluşturma;
  - davet;
  - üye izinleri;
  - org bağlamlı izin kontrolü ve RLS bağlamı.
- ⏳ **E-posta gönderimi:** şu an doğrudan SMTP ile, hata loglanıyor. Outbox + kuyruk ile yeniden deneme planlı.
- ⏳ **Rate limit:** sayaçlar bellekte tutuluyor. Çoklu örnek için Redis'e taşınacak.
- ⏳ **Kilitli hesap yanıtı (429):** hesabın varlığını dolaylı açığa vurabilir. IP bazlı uç limiti ile sınırlandı; risk kaydına eklenecek.

## Dilim 2 — Web kimlik ekranları + galeri (organizasyon) — 2026-12-08

### Tamamlananlar
| Kapsam | Durum | Kanıt |
|---|---|---|
| Web: kayıt, giriş (`returnTo`, açık yönlendirme önlemi), e-posta doğrulama, parola sıfırlama, Hesabım (profil, oturumlar, parola değiştirme), üst menüde oturum durumu | ✅ | `e2e/auth.spec.ts`, `test/api-client.spec.ts` |
| Yasal metin sayfası `/yasal/[slug]` + `GET /legal/documents/{type}/current` (TASLAK etiketli) | ✅ | E2E + API entegrasyon |
| Galeri oluşturma: kurumsal + e-postası doğrulanmış hesap, PENDING durum, oluşturan ADMIN — AC-005, AC-027 | ✅ | `organizations.integration.spec.ts`, `e2e/organization.spec.ts` |
| Vergi no: VKN/TCKN kontrol hanesi doğrulaması, AES-256-GCM şifreleme, blind index ile tekillik, maskeli gösterim — AC-028, INV-O02 | ✅ | aynı |
| Ekip: davet (e-posta), kabul, izin seti güncelleme, ekipten çıkarma — AC-033, AC-035 (son ADMIN), AC-036 (anında etkili) | ✅ | aynı |
| Org bağlamlı yetki: `@RequireOrgPolicy`; üye olmayana 404, izinsiz üyeye 403 (ADR-024) | ✅ | aynı |
| Davet kabulünde RLS: `app_invitation_org` (SECURITY DEFINER) | ✅ | `rls.integration.spec.ts` |
| Galeri web ekranları: `/galeri/olustur`, `/galeri/[id]` (profil, ekip, izinler, davet), `/davet` | ✅ | `e2e/organization.spec.ts` |
| Parola değiştirme | 🟡 | Uç nokta ve arayüz hazır; otomatik testi henüz yok |

### Bu dilimde bulunan ve düzeltilen hatalar
- **Hidrasyon öncesi form gönderimi:** React hazır olmadan butona basılırsa tarayıcı formu varsayılan GET ile gönderiyordu; e-posta ve parola URL'ye düşebilirdi.
  - Formlar artık `method="post"` kullanıyor ve gönder butonu hidrasyona kadar pasif.
  - E2E testi bu durumu kontrol ediyor.
- **Eşzamanlı kayıt:** aynı e-postayla paralel kayıtta veritabanı tekillik kısıtı 500 döndürüyordu (AC-003 ihlali).
  - Artık "kayıtlı adres" gibi ele alınıp aynı 202 yanıtı dönüyor.
  - Entegrasyon testi var.
- **`/me` üyelikleri:** RLS bağlamı olmadan okunduğu için üyelikler hep boş dönüyordu; artık RLS bağlamında okunuyor.

### Testler
- **Unit:** shared 31, API 31, database 4, web 13.
- **Entegrasyon:** database 33, API 44.
- **E2E:** 10 test; kararlılık için 4 kez tekrarlandı, 40/40 geçti.
- lint, typecheck, build ve format kontrolleri temiz.

### Kararlar
- **ADR-024:** org izinleri yalnızca üyelik bağlamında geçerli; davet kabulünde RLS; vergi no şifreleme.
- **Yeni hata kodları:** `ORGANIZATION_ALREADY_EXISTS`, `MEMBER_ALREADY_EXISTS`, `LAST_ADMIN` (hepsi 409).
- **Yeni zorunlu ortam değişkeni `FIELD_ENCRYPTION_KEY`:** `pnpm bootstrap`, mevcut `.env` dosyasına `.env.example`'daki eksik değişkenleri artık otomatik ekliyor.

### Bilinen eksikler / sonraki dilimler
- ⏳ **Galeri doğrulama başvurusu (FR-141, AC-029…032):** belge yükleme akışına (depolama, ClamAV taraması) ve admin paneline bağlı.
- ⏳ **Telefon OTP (US-003) ve `ACCOUNT_NOT_VERIFIED` uygulama kuralları:** SMS sağlayıcısı seçimi bekleniyor.
- ⏳ **Anahtar yönetimi:** alan şifreleme anahtarı için rotasyon ve KMS.
- ⏳ **Galeri profil düzenleme arayüzü:** API hazır (`PATCH`), ekranı yok.
- ⏳ **Önceki dilimden devam eden konular:** outbox ile e-posta, Redis tabanlı rate limit, kilitli hesap yanıtı (429) riski.

## Dilim 3 — Araç kataloğu + ilan taslağı (M4 başlangıcı) — 2026-12-09

### Tamamlananlar
| Kapsam | Durum | Kanıt |
|---|---|---|
| Katalog okuma: marka → model → yıla göre donanım, donanım listesi; oturumsuz erişim — FR-021, AC-037 | ✅ | `listings.integration.spec.ts` |
| "Katalogda yok" talebi (OPEN kuyruğu, kullanıcı başına açık talep sınırı) — AC-038 | ✅ | aynı; web formu sihirbazda |
| Donanım referans listesi (38 genel donanım, tüm ortamlarda seed) | ✅ | `pnpm db:seed` çıktısı |
| İlan taslağı: araç bilgileri, hasar beyanı (13 parça), donanım, başlık/açıklama/fiyat/il-ilçe; `If-Match` ile sürüm kontrolü — FR-020, FR-022, AC-040, AC-041 | ✅ | API entegrasyon + `e2e/listing.spec.ts` |
| VIN/plaka: biçim doğrulama, şifreli saklama, yalnızca yazılır; hiçbir yanıtta değer yok — FR-025, AC-045, AC-046 | ✅ | aynı (yanıt gövdesi ve sayfa metni taranıyor) |
| Onaya gönderme ve BR-001 eksik alan listesi (`409 LISTING_INCOMPLETE`), geri çekme, taslağa alma, arşivleme, satıldı beyanı — FR-026, FR-029, AC-047, AC-048 | ✅ | API entegrasyon |
| Durum geçmişi (aktör: siz / sistem / diğer, gerekçe) — FR-030 | ✅ | API entegrasyon + sihirbaz önizlemesi |
| ACTIVE ilanda fiyat → fiyat geçmişi; kritik alan → yeniden onay (SYSTEM) — FR-028 | ✅ | API entegrasyon (ACTIVE durumu testte veritabanından verildi; moderasyon ucu henüz yok) |
| Galeri ilanları: oluşturan + sorumlu üye, `org.listings.manage`, `org.price.change`, doğrulanmamış galeri onaya gönderemez — FR-033, AC-030 | ✅ | API entegrasyon |
| Yalnızca taslak silinir (yumuşak silme, ADR-025) | ✅ | API entegrasyon + E2E |
| Web: `/ilanlarim` (bireysel + galeri envanteri), `/ilan/yeni`, `/ilan/[id]/duzenle` (6 adımlı sihirbaz, kaldığı adımdan devam), demo katalog rozeti | ✅ | `e2e/listing.spec.ts` (axe kontrolleri dahil) |
| Fotoğraflar (FR-023) | ✅ Dilim 4 | Bkz. Dilim 4 |
| Görüntülenme/favori sayacı (FR-031) | 🟡 | Alanlar yönetim görünümünde dönüyor; sayaç artırma arama/detay dilimiyle |

### Bu dilimde bulunan ve düzeltilen hatalar
- **Sihirbazda adım yarışı:** kayıt sürerken kullanıcı başka adıma geçerse, kayıt bitince sihirbaz onu "sonraki adıma" geri atıyordu. Artık yalnızca kullanıcı hâlâ aynı adımdaysa ilerletiliyor.
- **Redis açılış yarışı:** bağlantı kurulmadan gelen ilk komutlar "Stream isn't writeable" hatası verebiliyordu (CI'da auth entegrasyon testinde görüldü). `RedisService` artık açılışta bağlantıyı en fazla 5 sn bekliyor.
- **Adım düğmesi erişilebilir adı:** eksik işareti ekran okuyucuda "Fiyat ve konum1 eksik bilgi" gibi birleşik okunuyordu; görsel nokta gizlendi, ayrı metin eklendi.

### Testler
- **Unit:** shared 40, API 32, database 11 (enum eşleşmeleri), web 13.
- **Entegrasyon:** database 33, API 63 (19'u yeni ilan/katalog testi).
- **E2E:** 11 test; 3 kez tekrarlandı, 33/33 geçti.
- lint, typecheck, build ve format kontrolleri temiz.

### Kararlar
- **ADR-025:** ilan görünürlüğü ve düzenleme kuralları; VIN/plaka yalnızca yazılır; taslak silme yumuşak silmedir.
- **`@PublicWithOptionalUser`:** herkese açık okuma uçlarında oturum varsa kullanıcıyı tanır, yoksa anonim devam eder.
- **Yeni hata kodu:** `LISTING_NOT_EDITABLE` (409).
- **BR-001 kuralı gevşetilmedi:** en az 3 fotoğraf şartı korunuyor. Bu yüzden fotoğraf altyapısı gelene kadar ilanlar arayüzden onaya gönderilemez; sihirbaz bunu açıkça gösteriyor.

### Bilinen eksikler / sonraki dilimler
- ⏳ **Fotoğraf ve belge yükleme (E-12a, FR-023/024):** presigned yükleme, ClamAV taraması, EXIF/GPS silme, varyantlar, sıralama ve kapak seçimi. Galeri doğrulama belgeleri de aynı altyapıyı kullanacak.
- ⏳ **Moderasyon (FR-027, FR-222, AC-049…051):** admin kuyruğu, onay/ret, yinelenen VIN bayrağı.
- ⏳ **Herkese açık ilan sayfası ve arama (E-06):** API detay ucu hazır; sayfa, arama, favori ve sayaçlar sonraki dilimlerde.
- ⏳ **Katalog yönetimi (FR-225, US-017):** admin paneliyle birlikte.
- ⏳ **Silinen taslakların temizlenmesi:** KVKK saklama işi.
- ⏳ **Önceki dilimlerden devam eden konular:** telefon OTP, galeri doğrulama, outbox ile e-posta, Redis tabanlı rate limit, anahtar rotasyonu.

## Dilim 4 — İlan fotoğrafları (E-12a görsel kısmı, FR-023) — 2026-12-10

### Tamamlananlar
| Kapsam | Durum | Kanıt |
|---|---|---|
| İmzalı adresle doğrudan depolamaya yükleme (karantina öneki, 5 dk, boyut ve tür imzada), tek kullanımlık yükleme kimliği — ADR-017 | ✅ | `listing-images.integration.spec.ts` (gerçek SeaweedFS'e PUT) |
| Biçim ve boyut sınırı: JPEG/PNG/WebP, 15 MB — AC-042 | ✅ | aynı |
| İlan başına 30 fotoğraf; reddedilenler sayılmaz — AC-044 | ✅ | aynı |
| Worker: magic-byte biçim doğrulaması, ClamAV taraması, WebP varyantlar, EXIF/GPS dahil tüm metadata'nın silinmesi — AC-043 | ✅ | aynı (çıktıda EXIF/XMP olmadığı doğrulanıyor); clamd protokolü sahte sunucuyla birim testinde |
| Görsel olmayan dosya → `FAILED` + neden, dosya silinir | ✅ | API entegrasyon + E2E |
| Sıralama, kapak seçimi (yalnızca hazır görsel), silme; kapak silinirse sıradaki kapak olur | ✅ | API entegrasyon + E2E |
| Yayındaki ilanın fotoğrafı 3'ün altına düşürülemez (BR-001) | ✅ | API entegrasyon |
| Görsellerin API üzerinden, ilan görünürlüğüne göre sunulması; herkese açık görünümde yalnızca hazır görseller | ✅ | API entegrasyon |
| 3 hazır fotoğrafla onaya gönderme (BR-001 artık arayüzden karşılanabiliyor) | ✅ | API entegrasyon + E2E |
| Kalıcı işleme hatası: denemeler bitince görsel "İşlenemedi" durumuna çekilir | 🟡 | Kod var (`MediaProcessor.onFailed`); otomatik testi yok |
| Web: fotoğraf adımı (çoklu seçim, ilerleme, işleniyor/reddedildi durumu, kapak, sıra, sil, gizlilik uyarısı) | ✅ | `e2e/listing.spec.ts` (gerçek worker ile, axe dahil) |

### Bu dilimde bulunan ve düzeltilen hatalar
- **Tarayıcı yüklemesi 400 dönüyordu:** AWS SDK v3 imzalı adrese varsayılan olarak CRC32 sağlama toplamı ekliyor; tarayıcı bunu göndermediği için depolama isteği reddediyordu. Yalnızca gerektiğinde hesaplanacak şekilde ayarlandı.
- **Eşzamanlı işleme yarışı:** aynı görsel iki kez işlenirse, kaybeden deneme kazananın varyantlarını silebiliyordu. Artık yalnızca görsel gerçekten silinmişse temizlik yapılıyor.

### Testler
- **Unit:** shared 42, API 36 (4'ü yeni clamd testi), database 11, web 13.
- **Entegrasyon:** API 73 (9 fotoğraf + 1 worker medya kuyruğu testi yeni).
- **E2E:** 12 test (1 yeni fotoğraf senaryosu, ilk senaryo güncellendi); 2 kez tekrarlandı, 24/24 geçti. Playwright artık worker'ı da başlatıyor.
- lint, typecheck, build ve format kontrolleri temiz.

### Kararlar
- ADR-017 uygulama notu eklendi: temiz önek `media/`; depolama origin'i CSP `connect-src` listesinde; bucket CORS kuralı yerel/test ortamında API açılışında kuruluyor (üretimde altyapı tarafından).
- Yeni hata kodu: `LISTING_IMAGE_LIMIT` (409).
- Yeni ortam değişkenleri: `S3_PUBLIC_ENDPOINT`, `MALWARE_SCANNER` (`clamav` | `disabled`; üretimde `clamav` zorunlu), `CLAMAV_HOST`, `CLAMAV_PORT`.
- Fotoğraf eklemek/silmek ilan sürümünü (`version`) artırmaz. Böylece fotoğraf işlemleri diğer adımlardaki kayıtlarla sürüm çakışması yaratmaz.
- Sıralama ucu spesifikasyondaki gibi `PATCH /listings/{id}/images/order`.

### Bilinen eksikler / sonraki dilimler
- ⚠️ **Plaka/yüz bulanıklaştırma yok:** kullanıcı uyarılıyor. Yayındaki ilana eklenen fotoğraf yeniden onaya düşmüyor; moderasyon dilimiyle birlikte ele alınmalı.
- ⏳ **Gerçek ClamAV ile test:** compose'da `scan` profili var, ancak imza indirmesi uzun sürdüğü için CI'da çalıştırılmıyor; yerel ve CI testleri `MALWARE_SCANNER=disabled` ile koşuyor.
- ⏳ **Temizlik işleri:** yarım kalan karantina yüklemeleri (24 saat), reddedilen görsel kayıtları, silinen taslakların görselleri.
- ⏳ **Galeri doğrulama belgeleri:** aynı yükleme altyapısıyla belge tipine (PDF) genişletilecek.
- ⏳ **Moderasyon (E-05), herkese açık ilan sayfası ve arama (E-06):** sıradaki dilimler.

## Dilim 5 — İlan moderasyonu (FR-027, FR-222) — 2026-12-10

### Tamamlananlar
| Kapsam | Durum | Kanıt |
|---|---|---|
| Moderasyon kuyruğu: onay bekleyenler en eski gönderim önce, kapak, satıcı türü, yeniden onay ve yinelenen VIN işaretleri | ✅ | `admin-listings.integration.spec.ts`, `e2e/moderation.spec.ts` |
| Onay → ACTIVE, ilk yayın tarihi, satıcıya e-posta — AC-049 | ✅ | API entegrasyon + E2E. "Aramada görünür" kısmı arama dilimiyle gelecek |
| Gerekçeli ret → REJECTED; gerekçe satıcının sihirbazında ve e-postasında — AC-050 | ✅ | API entegrasyon + E2E |
| Yinelenen VIN bayrağı (VIN değeri gösterilmeden) — AC-051 | ✅ | API entegrasyon (yanıt gövdesi VIN için taranıyor) |
| Yayındaki ilanı gerekçeyle kaldırma (FR-222, ADR-026) | ✅ | API entegrasyon |
| Onayda BR-001 + galeri doğrulamasının yeniden denetimi, `If-Match` sürüm kontrolü | ✅ | API entegrasyon (eski sürüm → 409) |
| Çıkar çatışması: kendi/galerinin ilanı modere edilemez | ✅ | API entegrasyon |
| Moderatör onay bekleyen ilanın fotoğraflarını görür; anonim göremez | ✅ | API entegrasyon + E2E |
| Personel rolü atama komutu (`pnpm admin:role`), denetim kaydı, anında yetki yenileme | ✅ | API entegrasyon + birim + E2E (komut gerçekten çalıştırılıyor) |
| Web: üst menüde "Moderasyon" (yalnızca yetkiliye), `/yonetim/moderasyon` kuyruğu ve inceleme/karar ekranı | ✅ | `e2e/moderation.spec.ts` (axe dahil) |
| Ret gerekçe şablonları (FR-222) | ✅ | shared birim testi |

### Bu dilimde bulunan ve düzeltilen hatalar
- **Fotoğraf adımında eski veriyle ezme:** yükleme sürerken başlayan bir yenileme isteği son kayıttan sonra dönerse, eski listeyle durumu eziyordu. Bu durumda "işleniyor" görsel kalmadığı için yenileme de duruyor ve sayaç takılı kalıyordu. Artık yükleme sırasında yenileme yapılmıyor ve arada değişiklik olduysa yenileme sonucu yok sayılıyor.
- **CORS kuralının ezilmesi:** worker ve yeni CLI komutu da açılışta yerel bucket CORS kuralını yazıyordu. Farklı `WEB_ORIGIN` ile çalışan bir süreç, API'nin kurduğu kuralı ezip tarayıcıdan yüklemeyi bozabiliyordu. Bu yalnızca yerel/test ortamında olur; E2E'de görüldü. Kurulum artık yalnızca API sürecinde yapılıyor.
- **E2E erişilebilirlik taraması yarışı:** Next.js sayfa başlığını akışla sonradan ekleyebiliyor; tarama başlıktan önce çalışırsa "title yok" hatası veriyordu. Tarama artık başlığı bekliyor.
- **Fotoğraf E2E'sinde kapak varsayımı:** görseller paralel işlendiği için otomatik kapak her zaman ilk fotoğraf olmayabilir. Bu bilinçli davranış; test buna göre düzeltildi.

### Testler
- **Unit:** shared 44, API 38, database 11, web 13.
- **Entegrasyon:** API 81 (8'i yeni moderasyon testi).
- **E2E:** 13 test (1 yeni moderasyon senaryosu); 2'şer tekrarla 3 kez çalıştırıldı, 78/78 geçti.
- lint, typecheck, build ve format kontrolleri temiz.

### Kararlar
- **ADR-026:**
  - moderasyonda personel bağlamı (`bypassTenant` + denetim kaydı);
  - çıkar çatışması kuralı;
  - `ACTIVE → REJECTED` yayından kaldırma geçişi;
  - ret gerekçe şablonları;
  - moderatöre satıcı verisinin en az ölçüde gösterilmesi;
  - ilk personel atamasının yalnızca operatör komutuyla yapılması (varsayılan admin hesabı yok).
- **Yeni uç:** `GET /admin/listings/{id}` (docs/19'a eklendi).

### Bilinen eksikler / sonraki dilimler
- ⚠️ **Bildirim yalnızca doğrudan e-posta:** gönderim başarısız olursa yeniden denenmiyor; outbox planlı. Uygulama içi bildirim yok.
- ⏳ **Yayındaki ilana eklenen fotoğraf moderasyona düşmüyor** (Dilim 4'ten devam). FR-028 kritik alan listesine fotoğraf eklenip eklenmeyeceği ürün kararı gerektiriyor.
- ⏳ **Herkese açık ilan sayfası, arama, favori ve karşılaştırma (E-06):** sıradaki dilim. AC-049'daki "aramada görünür" kısmı burada tamamlanacak.
- ⏳ **Admin kullanıcı ve rol yönetimi ekranı (FR-220), galeri doğrulama ekranı (FR-221), katalog yönetimi (FR-225).**
- ⏳ **Önceki dilimlerden devam eden konular:**
  - telefon OTP;
  - outbox ile e-posta;
  - Redis tabanlı rate limit;
  - anahtar rotasyonu;
  - temizlik işleri;
  - gerçek ClamAV ile test.

