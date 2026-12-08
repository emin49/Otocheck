# 05 — Ürün Gereksinimleri Dokümanı (PRD)

> Sürüm: v0.1 · Tarih: 2026-12-07

## 1. Ürün özeti
OTOCHECK; ilan pazar yeri, şeffaf değerleme ve işlem dosyası yönetimini birleştiren, bireysel ve kurumsal kullanıcılara hizmet veren bir web platformudur.

## 2. MVP tanımı

### 2.1 MVP hedefi
**"Bir alıcı ve bir satıcı (bireysel veya galeri), bir ilan üzerinden teklifleşip, işlem dosyasını açıp, belgeleri paylaşıp, ekspertiz raporunu ekleyip, masrafları görüp, işlemi tamamlandı olarak kapatabilmelidir — ve bu sürecin tamamı denetlenebilir olmalıdır."**

### 2.2 MVP kapsamı (öneri — onay bekliyor)

| Modül | MVP'de | MVP sonrası |
|---|---|---|
| M1 Kullanıcı Yönetimi | Kayıt, giriş/çıkış, e-posta doğrulama, telefon OTP doğrulama, şifre sıfırlama, bireysel/kurumsal hesap, profil, RBAC, oturum yönetimi, askıya alma | 2FA (TOTP), sosyal giriş, e-Devlet doğrulama (yetki varsa) |
| M2 Pazar Yeri | İlan CRUD, çoklu fotoğraf, belge ekleme, katalog seçimi, tüm araç alanları, hasar bilgisi, durum makinesi + tarihçe, moderasyon | Öne çıkarma/ücretli ilan, video, EİDS entegrasyonu (yetki ile) |
| M3 Arama/Karşılaştırma | Gelişmiş filtreler, sıralama, favoriler, kayıtlı aramalar, 2–4 araç karşılaştırma | Kayıtlı arama e-posta uyarıları, fiyat düşüş alarmı (v1.1) |
| M4 Değerleme | Kural tabanlı + karşılaştırılabilir ilan istatistiği; min/ort/max, benzer araçlar, veri kalitesi, etkenler, tarih | Gerçek işlem verisiyle model, ML |
| M5 İşlem Yönetimi | Tam kapsam (durum makinesi, katılımcılar, davet, teklif/karşı teklif, notlar, belgeler, kontrol listesi, zaman çizelgesi, iptal, tamamlama) | Dijital imza, güvenli ödeme entegrasyonu |
| M6 Doküman | Yükleme, yetkili indirme, kategori, doğrulama durumu, son geçerlilik, sürüm, erişim logu | Virüs tarama SaaS'tan bağımsız iç tarama, OCR |
| M7 Ekspertiz | **MVP-lite:** İşlem içinde randevu kaydı (firma adı, tarih), rapor PDF yükleme, sonuç özeti, standart rapor şablonu (veri modeli) | Ekspertiz firma portalı, randevu takvimi, yapılandırılmış rapor girişi |
| M8 Galeri | Galeri kaydı, profil, yetki belgesi yükleme + admin doğrulama, çalışan davet/izin, envanter (ilanlar), gelen teklifler, işlemler | Müşteri yönetimi (CRM), satış hattı kanban, performans/gelir/stok raporları (v1.1) |
| M9 AI Asistan | — | Faz 5 |
| M10 Maliyet Hesaplayıcı | Tarihli tarife tablosuyla temel hesap (noter, ekspertiz, diğer) — tarifeler admin tarafından girilir, "tahmini" ibaresiyle | Vergi kalemleri detaylandırma |
| M11 Bildirim | In-app + e-posta; teklif, karşı teklif, durum, belge, randevu hatırlatma | SMS (soyutlama MVP'de hazır, sağlayıcı v1.1), push (mobil) |
| M12 Admin | Kullanıcı, galeri doğrulama, ilan moderasyonu, işlem izleme, şikâyet (basit), ekspertiz sağlayıcı kaydı, sistem ayarları, tarifeler, denetim logu | Analitik panosu, bildirim şablon yönetimi |

### 2.3 MVP dışı bırakılma gerekçeleri
- **AI asistan:** Çekirdek akış olmadan değer üretmez; sağlayıcı ve KVKK kararı bekliyor (OQ-008).
- **CRM/satış hattı/raporlar:** Galeri için değerli ama işlem çekirdeği ile aynı veriden türetilir; çekirdek oturduktan sonra hızla eklenebilir.
- **Ekspertiz portalı:** Lansmanda anlaşmalı firma olup olmadığı belirsiz (OQ-004).

## 3. Ürün gereksinimleri — ekranlar

### 3.1 Herkese açık (VISITOR)
| Ekran | Rota (öneri) | MVP |
|---|---|---|
| Ana sayfa | `/` | ✅ |
| Araç arama + sonuçlar | `/vehicles` | ✅ |
| Araç detay | `/vehicles/[listingId]` | ✅ |
| Araç karşılaştırma | `/compare` | ✅ |
| Değerleme | `/valuation` | ✅ |
| Galeri dizini + galeri profili | `/dealers`, `/dealers/[slug]` | ✅ |
| Giriş / Kayıt / Şifre sıfırlama | `/login`, `/register`, `/forgot-password` | ✅ |
| Hukuki sayfalar (KVKK aydınlatma, kullanım koşulları, çerez) | `/legal/*` | ✅ |

### 3.2 Bireysel kullanıcı (alıcı + satıcı tek panel — ADR-007)
| Ekran | Rota | MVP |
|---|---|---|
| Panel | `/app` | ✅ |
| Favoriler | `/app/favorites` | ✅ |
| Kayıtlı aramalar | `/app/saved-searches` | ✅ |
| Tekliflerim (verdiğim/aldığım) | `/app/offers` | ✅ |
| İşlemlerim + işlem detay (zaman çizelgesi, belgeler, ekspertiz, kontrol listesi, maliyet sekmeleri) | `/app/transactions`, `/app/transactions/[id]` | ✅ |
| Belgelerim | `/app/documents` | ✅ |
| Ekspertiz raporları | `/app/inspections` | ✅ |
| Bildirimler | `/app/notifications` | ✅ |
| İlan oluştur (sihirbaz) | `/app/listings/new` | ✅ |
| İlanlarım | `/app/listings` | ✅ |
| Profil, güvenlik, oturumlar, izinler (KVKK/İYS) | `/app/settings/*` | ✅ |

### 3.3 Galeri (DEALER_ADMIN / DEALER_EMPLOYEE)
| Ekran | Rota | MVP |
|---|---|---|
| Galeri paneli | `/dealer` | ✅ (temel KPI) |
| Envanter / araç yönetimi | `/dealer/inventory` | ✅ |
| Gelen teklifler | `/dealer/offers` | ✅ |
| İşlemler | `/dealer/transactions` | ✅ |
| Çalışanlar ve izinler | `/dealer/team` | ✅ |
| Organizasyon ayarları + belgeler | `/dealer/settings` | ✅ |
| Müşteriler | `/dealer/customers` | v1.1 |
| Satış hattı | `/dealer/pipeline` | v1.1 |
| Raporlar | `/dealer/reports` | v1.1 |

### 3.4 Admin (PLATFORM_ADMIN / SUPPORT_AGENT)
| Ekran | Rota | MVP |
|---|---|---|
| Panel | `/admin` | ✅ |
| Kullanıcılar | `/admin/users` | ✅ |
| Organizasyonlar + doğrulama | `/admin/organizations` | ✅ |
| İlan moderasyonu | `/admin/listings` | ✅ |
| İşlemler | `/admin/transactions` | ✅ |
| Şikâyetler | `/admin/complaints` | ✅ |
| Ekspertiz sağlayıcıları | `/admin/inspection-providers` | ✅ |
| Katalog yönetimi | `/admin/catalog` | ✅ |
| Tarifeler (ücret/vergi) | `/admin/fee-schedules` | ✅ |
| Denetim logları | `/admin/audit-logs` | ✅ |
| Sistem ayarları | `/admin/settings` | ✅ |

## 4. UX ilkeleri ve tasarım sistemi (özet)
- Renkler: lacivert (birincil, ör. `#0B1F3A`), beyaz, açık gri yüzeyler, turkuaz/elektrik mavisi vurgu (ör. `#14B8C4` / `#2F6BFF`) — Faz 2'de kontrast (WCAG AA) doğrulamasıyla token setine dönüştürülecek.
- Yazı tipi: Inter. İkonlar: tek bir minimal ikon seti (ör. Lucide — shadcn/ui ile uyumlu).
- Her ekranda: yükleniyor, boş durum, hata, başarı geri bildirimi zorunlu.
- Durum rozetleri: ilan ve işlem durumları için tutarlı renk/etiket sözlüğü.
- Güven etiketleri sözlüğü: "Demo veri", "Kullanıcı beyanı", "Doğrulanmamış", "Galeri doğrulandı (OTOCHECK incelemesi)", "Tahmini".
- Mobil öncelikli; işlem detay ekranı mobilde sekmeli, masaüstünde iki sütunlu (zaman çizelgesi + içerik).

## 5. Başarı ölçütleri
Bkz. [02 §7](02-product-vision.md).

## 6. Bağımlılık ve sıralama
Bkz. [24 — Yol Haritası](24-product-roadmap.md).
