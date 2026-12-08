# 23 — Risk Kaydı

> Sürüm: v0.1 · Tarih: 2026-12-07
> Olasılık (O) ve Etki (E): 1 (düşük) – 5 (yüksek). Skor = O × E. Seviye: ≥ 15 Kritik, 10–14 Yüksek, 5–9 Orta, < 5 Düşük.

| Kod | Kategori | Risk | O | E | Skor | Seviye | Azaltma | Sahip | Durum |
|---|---|---|---|---|---|---|---|---|---|
| RSK-001 | Hukuki | Herkese açık ilan yayınının EİDS ve ikinci el ticaret mevzuatına uyumsuz olması; yayının durdurulması veya yaptırım | 4 | 5 | 20 | Kritik | Hukuki görüş (LQ-01); MVP'yi işlem yönetimi + kapalı beta ile başlatma seçeneği (Senaryo B); `eids_status` alanı | Ürün sahibi + Hukuk | Açık |
| RSK-002 | Güven/Dolandırıcılık | Sahte ilan, kapora dolandırıcılığı, kimlik taklidi | 4 | 4 | 16 | Kritik | Telefon doğrulama zorunlu; fiyat anomalisi bayrağı; yinelenen VIN kontrolü; kapora uyarıları; şikâyet + askıya alma; platform dışı ödeme uyarıları | Operasyon | Açık |
| RSK-003 | Ürün/Hukuki | Değerlemenin resmî/garantili değer olarak algılanması; kullanıcı zararı iddiası | 3 | 4 | 12 | Yüksek | Kalıcı uyarı (FR-064); veri kalitesi göstergesi; kaynak ayrımı; yetersiz veride sonuç vermeme (FR-065) | Ürün | Açık |
| RSK-004 | Güvenlik/KVKK | Hassas belge (kimlik, ruhsat) sızıntısı | 2 | 5 | 10 | Yüksek | Özel bucket, imzalı URL, erişim logu, alan şifreleme, penetrasyon testi, minimum veri | CTO | Açık |
| RSK-005 | Güvenlik | Tenant izolasyonu hatası — galeri verisinin başka galeriye görünmesi | 2 | 5 | 10 | Yüksek | Uygulama kapsamı + RLS; otomatik çapraz tenant testleri; kod inceleme kontrol listesi | CTO | Açık |
| RSK-006 | Pazar | Soğuk başlangıç: yetersiz ilan ve değerleme verisi | 4 | 4 | 16 | Kritik | Galeri odaklı arz; "kendi anlaşmanı getir"; pilot şehir; demo verinin açıkça etiketlenmesi; lisanslı katalog/veri seçenekleri | Ürün | Açık |
| RSK-007 | Proje | MVP kapsamının fazla geniş olması → gecikme | 4 | 3 | 12 | Yüksek | Bu dokümandaki MVP daraltması; dikey dilim (vertical slice) teslimi; haftalık kapsam gözden geçirme | PM | Açık |
| RSK-008 | Hukuki | Ödeme kaydının "ödendi" gibi algılanması → uyuşmazlıkta platform sorumluluğu | 2 | 4 | 8 | Orta | BR-011; "beyan edildi" dili; rehber metinlerinde net uyarılar | Ürün + Hukuk | Açık |
| RSK-009 | Hukuki | KVKK ihlali (aydınlatma eksikliği, yurt dışı aktarım, saklama süresi aşımı) | 3 | 4 | 12 | Yüksek | Hukukçu onaylı metinler; saklama/imha işi; sağlayıcı seçiminde aktarım değerlendirmesi | Hukuk | Açık |
| RSK-010 | Teknik | Durum makinesi hataları — geçersiz geçiş veya eşzamanlı güncelleme yarışları | 3 | 4 | 12 | Yüksek | Tek kaynak geçiş haritası; domain testleri %100; iyimser kilit; idempotency key | Tech lead | Açık |
| RSK-011 | Teknik | Fotoğraf/belge depolama maliyetinin hızla artması | 3 | 2 | 6 | Orta | Görsel sıkıştırma, varyant sınırı, yaşam döngüsü politikaları (arşiv ilanlar) | DevOps | Açık |
| RSK-012 | AI | AI asistanın uydurma bilgi (halüsinasyon) üretmesi | 4 | 4 | 16 | Kritik (Faz 5) | Tool-grounding, sistem kuralları, "bilgi yok" davranışı, değerlendirme seti, uyarı etiketi, geri bildirim | AI lead | Ertelendi |
| RSK-013 | Operasyon | Moderasyon kuyruğunun birikmesi → ilan yayın gecikmesi | 3 | 3 | 9 | Orta | Otomatik ön kontroller; SLA; moderatör araçları | Operasyon | Açık |
| RSK-014 | Bağımlılık | Katalog verisinin eksik/hatalı olması | 3 | 3 | 9 | Orta | OQ-006; "katalogda yok" talep akışı; admin katalog yönetimi | Ürün | Açık |
| RSK-015 | Ticari | Gelir modelinin belirsizliği | 3 | 4 | 12 | Yüksek | OQ-002; abonelik şemasının hazır olması; erken galeri pilotları ile fiyatlama testi | Sponsor | Açık |
| RSK-016 | Teknik | E-posta/SMS teslim edilebilirliği (OTP gecikmesi) | 3 | 3 | 9 | Orta | Kuyruk + yeniden deneme; sağlayıcı soyutlaması ile yedek sağlayıcı; SPF/DKIM/DMARC | DevOps | Açık |
| RSK-017 | Hukuki | Ücret/vergi tarifelerinin güncel olmaması → yanlış masraf tahmini | 3 | 3 | 9 | Orta | Tarihli tarifeler, kaynak referansı, "tahmini" etiketi, son güncelleme tarihi gösterimi, admin hatırlatıcısı | Operasyon | Açık |
| RSK-018 | Ekip | Ekip/bütçe bilinmiyor; tek geliştirici riski | ? | 4 | — | Değerlendirilecek | OQ-010 | Sponsor | Açık |

## Risk ısı haritası (ilk değerlendirme)

| E \ O | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **5** | | 004, 005 | | 001 | |
| **4** | | 008 | 003, 009, 010, 015 | 002, 006, 012 | |
| **3** | | | 013, 014, 016, 017 | 007 | |
| **2** | | | 011 | | |
