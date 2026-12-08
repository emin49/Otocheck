# 10 — Use Case'ler

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2
> Çekirdek akışlar (UC-001 … UC-012) tam şablonla; destekleyici akışlar §3'te özet tabloyla verilmiştir.

## 1. Aktörler

| Aktör | Rol(ler) |
|---|---|
| Ziyaretçi | VISITOR |
| Bireysel kullanıcı (Alıcı/Satıcı) | INDIVIDUAL_BUYER, INDIVIDUAL_SELLER (ADR-007) |
| Galeri yöneticisi | DEALER_ADMIN |
| Galeri çalışanı | DEALER_EMPLOYEE |
| Ekspertiz sağlayıcı | INSPECTION_PROVIDER (v1.1 portal) |
| Moderatör / Admin | PLATFORM_ADMIN |
| Destek | SUPPORT_AGENT |
| Sistem (zamanlayıcı/worker) | — |
| Dış: E-posta / SMS sağlayıcı, Object storage | — |

## 2. Use case diyagramı (özet)

```mermaid
flowchart LR
    V([Ziyaretçi])
    I([Bireysel kullanıcı])
    D([Galeri çalışanı/yöneticisi])
    A([Admin/Moderatör])
    S([Destek])
    SYS([Sistem])
    subgraph OTOCHECK
      UC1((UC-001 Kayıt ol))
      UC2((UC-002 Giriş yap))
      UC3((UC-003 İlan oluştur ve onaya gönder))
      UC4((UC-004 İlanı modere et))
      UC5((UC-005 Araç ara ve karşılaştır))
      UC6((UC-006 Değerleme al))
      UC7((UC-007 Teklif ver - işlem aç))
      UC8((UC-008 Pazarlık yap))
      UC9((UC-009 İşlem durumunu ilerlet))
      UC10((UC-010 Belge yükle ve paylaş))
      UC11((UC-011 Belge indir))
      UC12((UC-012 İşlemi tamamla veya iptal et))
      UC13((UC-013 Galeri oluştur ve doğrulat))
      UC16((UC-016 Ekspertiz kaydı ve rapor))
      UC17((UC-017 Masraf hesapla))
      UC19((UC-019 Break-glass işlem erişimi))
      UC20((UC-020 Teklif süresini doldur))
    end
    V --> UC1 & UC5 & UC6 & UC17
    I --> UC2 & UC3 & UC7 & UC8 & UC9 & UC10 & UC11 & UC12 & UC16
    D --> UC3 & UC8 & UC9 & UC13
    A --> UC4 & UC19
    S --> UC19
    SYS --> UC20
```

## 3. Ayrıntılı use case'ler

### UC-001 — Kayıt ol
| | |
|---|---|
| Aktör | Ziyaretçi |
| Ön koşul | Oturum yok |
| Tetikleyici | "Kayıt ol" |
| İlgili | FR-001–003, FR-009, BRQ-013/014, US-001–003 |

**Ana akış**
1. Ziyaretçi hesap tipini (Bireysel/Kurumsal) seçer.
2. Ad, soyad, e-posta, telefon, şifre girer; KVKK aydınlatma metnini okuduğunu onaylar; ticari ileti iznini isteğe bağlı işaretler.
3. Sistem girdiyi doğrular; kullanıcıyı `PENDING_VERIFICATION` durumunda oluşturur; rızaları sürüm bilgisiyle kaydeder.
4. Sistem doğrulama e-postası gönderir (kuyruk) ve telefon OTP doğrulama ekranını açar.
5. Kullanıcı OTP'yi girer; sistem telefonu doğrular.
6. Kullanıcı e-postadaki bağlantıya tıklar; sistem e-postayı doğrular ve hesabı `ACTIVE` yapar.
7. Kurumsal hesapta kullanıcı organizasyon oluşturma sihirbazına yönlendirilir (UC-013).

**Alternatif / istisna akışlar**
- 3a. E-posta zaten kayıtlı: Sistem genel bir yanıt verir ("Doğrulama bağlantısı e-postanıza gönderildi") ve mevcut hesaba "biri bu e-postayla kayıt denedi" bilgilendirmesi gönderir (hesap ifşası yok).
- 5a. OTP yanlış: Kalan hak gösterilir; 5 hatada yeni kod gerekir.
- 5b. Kod gelmedi: 60 sn sonra yeniden gönderim (rate limit).
- 6a. Bağlantı süresi dolmuş: Yeni bağlantı talep edilir.

**Son koşul:** Hesap ACTIVE veya sınırlı modda (doğrulanmamış kanal varsa teklif/ilan kapalı).

### UC-002 — Giriş yap
Ana akış: e-posta + şifre → doğrulama → access/refresh cookie → `returnTo` adresine dönüş.
İstisnalar: yanlış kimlik bilgisi (genel hata mesajı), kilitli hesap (`429`/kilit süresi), askıda hesap (`403 ACCOUNT_SUSPENDED`, destek bilgisi). İlgili: FR-004, US-004.

### UC-003 — İlan oluştur ve onaya gönder
| | |
|---|---|
| Aktör | Bireysel satıcı, Galeri çalışanı (`org.listings.manage`) |
| Ön koşul | ACTIVE hesap; galeri için org VERIFIED |
| İlgili | FR-020–026, FR-033, BR-001, BR-020, US-018–021, US-026 |

**Ana akış**
1. Aktör "İlan ver" seçer; galeri üyesiyse "kendi adıma / galeri adına" seçer.
2. Sistem DRAFT ilan oluşturur.
3. Aktör marka → model → yıl → donanımı katalogdan seçer; km, yakıt, vites, kasa, renk girer.
4. Aktör VIN ve plaka girer; sistem formatı doğrular, şifreleyerek saklar; aynı VIN'li açık ilan varsa moderasyon için işaretler.
5. Aktör donanım özelliklerini ve parça bazında hasar beyanını girer.
6. Aktör 3–30 fotoğraf yükler, sıralar, kapak seçer; sistem görselleri asenkron işler.
7. Aktör fiyat, il/ilçe, başlık ve açıklama girer; sistem değerleme konumunu gösterir.
8. Aktör önizlemeyi kontrol eder ve "Onaya gönder" der.
9. Sistem BR-001 kontrollerini yapar, ilanı PENDING_APPROVAL yapar, durum geçmişine yazar.

**İstisnalar:** 9a. Eksik alan → `LISTING_INCOMPLETE`, eksik adımlar listelenir. 6a. Görsel işlenemedi → kullanıcı bilgilendirilir, görsel silinir. 3a. Katalogda yok → talep oluşturulur, ilan taslakta bekler.

### UC-004 — İlanı modere et
Aktör: Moderatör (`listing.moderate`). Akış: kuyruk (en eski önce, risk bayrağı olanlar üstte) → ilan detayı + otomatik kontrol sonuçları (fiyat anomalisi, yinelenen VIN, yasaklı kelime) → Onay (ACTIVE, `publishedAt`) veya Ret (şablon gerekçe + serbest not, REJECTED). Her karar audit + bildirim. İlgili: FR-027, FR-222, US-022.

### UC-005 — Araç ara ve karşılaştır
Akış: filtreler → sonuç listesi (cursor) → ilan detayı → favori (giriş gerekirse giriş sonrası işlem tamamlanır) → 2–4 ilanı karşılaştırma tablosuna ekleme (oturumsuz kullanıcı için tarayıcıda saklanır). İlgili: FR-040–047, US-028–031.

### UC-006 — Değerleme al
Akış: araç girdileri → sistem karşılaştırılabilir kümeyi oluşturur → aralık + veri kalitesi + faktörler + karşılaştırmalılar + uyarı. İstisna: yetersiz veri → `INSUFFICIENT`, aralık gösterilmez, kullanıcıya filtreleri genişletme önerisi. İlgili: FR-060–066, US-032–033.

### UC-007 — Teklif ver ve işlem dosyası aç
| | |
|---|---|
| Aktör | Alıcı (bireysel veya galeri adına `org.offers.respond`) |
| Ön koşul | ACTIVE hesap, telefon doğrulanmış; ilan ACTIVE |
| İlgili | FR-080, BR-002, BR-013, BR-016, BR-017, BR-018, US-035 |

**Ana akış**
1. Alıcı ilan detayında "Teklif ver" seçer.
2. Sistem kapora/platform dışı ödeme uyarısını ve teklif geçerlilik süresini gösterir.
3. Alıcı tutar ve isteğe bağlı mesaj girer.
4. Sistem tek DB transaction'ında: işlem (NEGOTIATION) + BUYER/SELLER katılımcıları + INITIAL teklif (PENDING, `expiresAt`) + zaman çizelgesi olayı + outbox kaydı oluşturur.
5. Satıcıya (galeri ise sorumlu çalışan/tüm yetkili üyeler) bildirim gider.
6. Alıcı işlem detay sayfasına yönlendirilir.

**İstisnalar:** 4a. İlan ACTIVE değil → `LISTING_NOT_ACCEPTING_OFFERS`. 4b. Alıcının bu ilanda açık işlemi var → `TRANSACTION_ALREADY_OPEN`, mevcut işleme bağlantı. 4c. Kendi/kendi galerisinin ilanı → `OFFER_SELF_NOT_ALLOWED`. 4d. Telefon doğrulanmamış → `ACCOUNT_NOT_VERIFIED`.

### UC-008 — Pazarlık yap (karşı teklif / kabul / ret / geri çek)
1. Taraf, karşı taraftan gelen PENDING teklifi görür.
2a. **Karşı teklif:** Tutar girer → eski teklif COUNTERED, yeni COUNTER teklif PENDING (`parentOfferId`).
2b. **Kabul:** Teklif ACCEPTED, `agreedPrice` ve `acceptedOfferId` set edilir; zincirdeki diğer PENDING teklif yoktur (INV-T03).
2c. **Ret:** REJECTED; işlem NEGOTIATION'da kalır, taraflar yeni teklif verebilir.
2d. **Geri çekme:** Teklifi veren, PENDING teklifi WITHDRAWN yapar.
3. Her aksiyon zaman çizelgesine yazılır ve karşı tarafa bildirilir.

İstisnalar: eşzamanlı aksiyon → ilk kazanan, diğeri `OFFER_NOT_PENDING`; süresi dolmuş teklif → `OFFER_EXPIRED`. İlgili: FR-083–084, US-037.

### UC-009 — İşlem durumunu ilerlet
| | |
|---|---|
| Aktör | Geçiş tablosundaki yetkili taraf ([14 §BP-05](14-business-processes.md)) |
| İlgili | FR-085–086, BR-006, BR-014, US-038–039 |

1. Kullanıcı işlem detayında "Sonraki adım" panelini görür; sistem `allowed-transitions` ile olası geçişleri ve eksik ön koşulları listeler.
2. Kullanıcı hedef durumu seçer, gerekirse açıklama girer (ekspertiz atlama beyanı vb.).
3. Sistem: yetki → geçiş haritası → guard'lar (kontrol listesi, kabul edilmiş teklif vb.) → `version` kontrolü.
4. Sistem durumu günceller; `transaction_status_history` ve `transaction_events` yazar; yan etkileri uygular (DOCUMENT_CHECK→PAYMENT_PENDING'de ilan RESERVED) — tek DB transaction.
5. Katılımcılara bildirim gider; yeni aşamanın kontrol listesi oluşturulur.

İstisnalar: geçersiz geçiş → `TRANSACTION_INVALID_TRANSITION`; eksik kontrol listesi → `TRANSACTION_CHECKLIST_INCOMPLETE` + eksik maddeler; sürüm çakışması → `VERSION_CONFLICT`, UI yeniler.

### UC-010 — Belge yükle ve paylaş
1. Katılımcı kategori seçer, dosyayı seçer. 2. Sistem izin/limit kontrolü sonrası presigned URL verir. 3. İstemci dosyayı yükler, kaydı tamamlar. 4. Worker tarar; CLEAN olunca belge kullanılabilir. 5. Sahip paylaşılacak katılımcıları seçer (varsayılan: karşı taraf). İstisnalar: boyut/MIME reddi; INFECTED → silinir, bildirim. İlgili: FR-100–106, US-045–048.

### UC-011 — Belge indir
1. Kullanıcı belgeyi açar. 2. Sistem politikayı değerlendirir (sahip/paylaşım/break-glass). 3. Erişim logu yazılır. 4. 5 dk geçerli imzalı URL döner. İstisna: yetkisiz → 404; tarama bitmedi → `DOCUMENT_NOT_CLEAN`. İlgili: FR-102, FR-107, BR-007, US-046.

### UC-012 — İşlemi tamamla veya iptal et
- **Tamamla:** NOTARY_PENDING'de her taraf "İşlem tamamlandı" onayı verir; ikinci onayla sistem COMPLETED yapar, ilan SOLD olur (aynı DB transaction), taraflara bildirim. (FR-090, BR-015)
- **İptal:** Terminal olmayan durumda taraf gerekçe girer; sistem CANCELLED yapar, PENDING teklifleri WITHDRAWN, ilan RESERVED ise ACTIVE'e döner. (FR-089)

## 4. Destekleyici use case'ler (özet)

| UC | Ad | Aktör | Özet akış | FR / US |
|---|---|---|---|---|
| UC-013 | Galeri oluştur ve doğrulat | DEALER_ADMIN, Admin | Profil → belgeler → incelemeye gönder → admin onay/ret | FR-140–141, FR-221 / US-012–014 |
| UC-014 | Çalışan davet et | DEALER_ADMIN | E-posta daveti + izin seti → kabul → ACTIVE üye | FR-142 / US-015 |
| UC-015 | İlansız işlem başlat | Alıcı/Satıcı | DRAFT işlem → davet → kabul → NEGOTIATION | FR-081 / US-036 |
| UC-016 | Ekspertiz kaydı ve rapor | Katılımcı | Randevu → hatırlatma → rapor PDF + özet → etiketleme (BR-022) | FR-121–125 / US-050–051 |
| UC-017 | Masraf hesapla | Ziyaretçi, Katılımcı | Fiyat + tip → geçerli tarife → döküm + kaynak | FR-181–183 / US-053 |
| UC-018 | Kullanıcıyı askıya al | Admin | Gerekçe → oturum iptali → ilanlar gizlenir → açık işlemler işaretlenir | FR-011 / US-011 |
| UC-019 | Break-glass işlem erişimi | Admin, Destek | Gerekçe → 30 dk erişim izni → audit → salt okunur görünüm | FR-223, BR-026 / US-057 |
| UC-020 | Teklif süresini doldur | Sistem | Dakikalık iş: `expiresAt < now` PENDING teklifler → EXPIRED + bildirim | BR-018 / US-037 |
| UC-021 | Şikâyet oluştur ve çöz | Kullanıcı, Destek | Şikâyet → atama → inceleme → çözüm | FR-224 / US-058 |
| UC-022 | Belgeyi platform olarak doğrula | Admin | İnceleme → VERIFIED_BY_PLATFORM / REJECTED | FR-103 / US-049 |
| UC-023 | Tarife tanımla | Admin | Kalem + geçerlilik aralığı + kaynak → çakışma kontrolü | FR-180 / US-054 |
| UC-024 | KVKK başvurusu işle | Kullanıcı, Admin | Talep → süre takibi → anonimleştirme/silme → yanıt | FR-013, BP-09 / US-010 |
