# 08 — Kullanıcı Personaları

> Sürüm: v0.1 · Tarih: 2026-12-07
> **Not:** Personalar ekip varsayımlarına dayanan **proto-personalardır**. Kullanıcı mülakatlarıyla (öneri: 15–20 görüşme) doğrulanmalıdır. İsimler kurgusaldır.

## PER-01 — Bilinçli Alıcı "Elif" (INDIVIDUAL_BUYER)

| | |
|---|---|
| Profil | 32 yaş, İstanbul, beyaz yaka, ilk aracını alacak |
| Hedef | Bütçesine uygun, hasarsız/az hasarlı, güvenilir bir C-segment araç almak |
| Acı noktaları | İlan fiyatlarının gerçek değeri yansıtıp yansıtmadığını bilmiyor; ekspertiz raporunu okuyamıyor; kapora dolandırıcılığından korkuyor; noter sürecini ve masrafları bilmiyor |
| Davranış | Mobilde arama yapıyor, birden fazla aracı not alıyor, arkadaşlarına danışıyor |
| OTOCHECK'ten beklentisi | Karşılaştırma, şeffaf değerleme, adım adım işlem rehberi, masraf hesabı, rapor açıklaması (AI) |
| Başarı | "Neyi neden ödediğimi bilerek, sürprizsiz aldım." |
| İlgili özellikler | FR-040–049, FR-060–067, FR-080–092, FR-180–183 |

## PER-02 — Pratik Satıcı "Murat" (INDIVIDUAL_SELLER)

| | |
|---|---|
| Profil | 45 yaş, Ankara, esnaf, aracını yenileyecek |
| Hedef | Aracını makul sürede, piyasa fiyatına satmak |
| Acı noktaları | Çok sayıda asılsız arama/pazarlık; fiyatı nasıl belirleyeceğini bilmiyor; alıcının ödemesinden emin olamıyor |
| Davranış | Teknolojiyi pratik kullanıyor; uzun formlardan hoşlanmıyor |
| Beklenti | Hızlı ilan sihirbazı, fiyat önerisi, ciddi teklifler, süreç takibi |
| Başarı | "Ciddi alıcıyla anlaştım, her şey kayıt altındaydı." |
| İlgili özellikler | FR-020–031, FR-060–066, FR-083–092 |

## PER-03 — Galeri Sahibi "Hakan Bey" (DEALER_ADMIN)

| | |
|---|---|
| Profil | 50 yaş, 25–40 araçlık stoklu galeri, 4 çalışan |
| Hedef | Stok devir hızını artırmak, çalışanların performansını görmek, teklifleri kaçırmamak |
| Acı noktaları | Stok ve teklifler tablolarda/WhatsApp'ta; hangi çalışan hangi müşteriyle ilgileniyor bilinmiyor; mevzuat (yetki belgesi, EİDS) yükü |
| Beklenti | Envanter, gelen teklifler, çalışan izinleri, satış hattı, raporlar; "doğrulanmış galeri" güven rozeti |
| Başarı | "Hangi araç ne kadar süredir stokta, hangi teklif bekliyor — tek ekranda." |
| İlgili özellikler | FR-140–148, FR-033 |

## PER-04 — Galeri Satış Danışmanı "Burak" (DEALER_EMPLOYEE)

| | |
|---|---|
| Profil | 28 yaş, galeride satış danışmanı |
| Hedef | Teklifleri hızlı yanıtlamak, işlemleri yürütmek |
| Acı noktaları | Bilgi dağınık; müşteriye belge göndermek zahmetli |
| Beklenti | Mobil uyumlu teklif kutusu, işlem kontrol listesi, belge paylaşımı |
| Kısıt | Yalnızca atanmış izinler (ör. fiyat değişikliği yetkisi olmayabilir) |
| İlgili özellikler | FR-142, FR-144, FR-083–090, FR-100–107 |

## PER-05 — Ekspertiz Şube Sorumlusu "Selin" (INSPECTION_PROVIDER)

| | |
|---|---|
| Profil | Ekspertiz zincirinin şube operasyon sorumlusu |
| Hedef | Randevu doluluğu, raporu hızlı ve standart teslim etmek |
| Acı noktaları | Telefonla randevu, raporun e-posta/WhatsApp ile dağıtımı |
| Beklenti | Randevu listesi, rapor yükleme, yapılandırılmış rapor girişi |
| Not | MVP'de bu persona doğrudan sisteme giriş yapmaz (MVP-lite); v1.1'de portal (OQ-004) |
| İlgili özellikler | FR-120–126 |

## PER-06 — Platform Operasyon Uzmanı "Deniz" (PLATFORM_ADMIN)

| | |
|---|---|
| Profil | OTOCHECK operasyon ekibi |
| Hedef | Moderasyon kuyruğunu temiz tutmak, dolandırıcılığı önlemek, galeri doğrulamalarını yapmak |
| Beklenti | Hızlı moderasyon araçları, ret gerekçe şablonları, denetim logları, kullanıcı geçmişi |
| İlgili özellikler | FR-220–229 |

## PER-07 — Destek Temsilcisi "Ayşe" (SUPPORT_AGENT)

| | |
|---|---|
| Profil | Müşteri destek ekibi |
| Hedef | Şikâyetleri SLA içinde çözmek |
| Kısıt | Kullanıcıyı askıya alamaz, sistem ayarlarını değiştiremez; işlem detayına gerekçeli (break-glass) erişir |
| İlgili özellikler | FR-223, FR-224, BR-026 |

## PER-00 — Ziyaretçi (VISITOR)

Kayıt olmadan arama, ilan detayı, karşılaştırma ve sınırlı değerleme yapar. Hedef: güven kazanıp kayıt olmak. Teklif/favori aksiyonları giriş ekranına yönlendirir ve giriş sonrası kaldığı yerden devam eder.

## Rol – persona eşlemesi

| Rol | Persona | Not |
|---|---|---|
| VISITOR | PER-00 | Kimliği doğrulanmamış |
| INDIVIDUAL_BUYER | PER-01 | ADR-007: bireysel hesapta buyer + seller rolleri birlikte atanır |
| INDIVIDUAL_SELLER | PER-02 | |
| DEALER_ADMIN | PER-03 | Organizasyon bazlı |
| DEALER_EMPLOYEE | PER-04 | Organizasyon bazlı, izin seti ile |
| INSPECTION_PROVIDER | PER-05 | Organizasyon (ekspertiz firması) bazlı |
| PLATFORM_ADMIN | PER-06 | |
| SUPPORT_AGENT | PER-07 | |
