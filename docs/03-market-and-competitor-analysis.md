# 03 — Pazar ve Rakip Analizi (Ön Analiz)

> Sürüm: v0.1 · Tarih: 2026-12-07
> **Uyarı:** Bu doküman ekibin genel sektör bilgisine dayanan bir **ön analizdir**. Pazar büyüklüğü, işlem hacimleri ve rakip özellikleri **[DOĞRULANMALI]** etiketlidir; yatırım veya stratejik karar öncesinde güncel kaynaklarla (TÜİK, ODMD, OYDER, rakip siteleri, sektör raporları) teyit edilmelidir. Burada hiçbir rakam doğrulanmış veri olarak sunulmamaktadır.

## 1. Pazarın yapısı

- Türkiye'de ikinci el binek araç pazarı, sıfır araç pazarının **birkaç katı** büyüklüktedir; yıllık milyonlarca el değiştirme gerçekleşir. [DOĞRULANMALI — TÜİK/ODMD/OYDER verisi]
- Satışların önemli bir kısmı galeriler (yetki belgeli işletmeler) üzerinden, kalanı bireyler arasında gerçekleşir.
- Satış işlemi **noterde** yapılır; son yıllarda noter satışlarında güvenli ödeme ile ilgili düzenlemeler getirilmiştir. [DOĞRULANMALI — bkz. [21](21-legal-compliance-analysis.md)]
- İlan sitelerindeki ilanlar için Ticaret Bakanlığı tarafından **EİDS** (Elektronik İlan Doğrulama Sistemi) kapsamında mülkiyet doğrulaması gereklilikleri getirilmiştir. [DOĞRULANMALI]

## 2. Rakip ve ikame kategorileri

| Kategori | Örnekler (genel bilinen oyuncular) | Güçlü yön | Boşluk (OTOCHECK fırsatı) |
|---|---|---|---|
| Yatay ilan platformları | sahibinden.com | Çok yüksek trafik ve ilan hacmi | Süreç ilanla/iletişimle bitiyor; işlem yönetimi yok |
| Dikey otomotiv ilan platformları | arabam.com | Otomotive özel filtreler, galeri araçları, değerleme araçları | İşlem dosyası, belge ve taraf yönetimi sınırlı [DOĞRULANMALI] |
| Doğrudan araç alım ("instant buy") şirketleri | Galeri zincirleri ve dijital alım şirketleri | Hızlı satış, tek muhatap | Satıcı pazar fiyatının altında satar; pazar yeri değil |
| Kurumsal 2. el programları | Distribütör/bayi sertifikalı ikinci el programları | Marka güveni, garanti | Yalnızca kendi stoku |
| Ekspertiz zincirleri | Ulusal ve yerel ekspertiz firmaları | Teknik uzmanlık | Rapor işlem sürecine entegre değil |
| Galeri yazılımları (DMS/CRM) | Yerel galeri yönetim yazılımları | Stok ve muhasebe | Pazar yeri ve alıcı süreciyle bağlantısı zayıf |
| Gayri resmî kanallar | Sosyal medya grupları, mesajlaşma | Hız, ücretsiz | Güven, kayıt ve koruma yok |

> Rakiplerin güncel özellik setleri (ör. teklif sistemi, kapora/güvenli ödeme, ekspertiz paketleri) hızla değiştiği için Faz 2 öncesinde ürün ekibi tarafından **ürün bazında karşılaştırma tablosu** güncellenmelidir. Bu çalışmada rakip sitelerden otomatik veri toplanmamıştır.

## 3. Konumlandırma

```mermaid
quadrantChart
    title Konumlandırma (niteliksel, ölçeksiz)
    x-axis "Yalnızca ilan" --> "Uçtan uca işlem"
    y-axis "Bireysel odaklı" --> "Galeri/kurumsal odaklı"
    quadrant-1 "Kurumsal süreç platformu"
    quadrant-2 "Galeri araçları"
    quadrant-3 "İlan siteleri"
    quadrant-4 "Bireysel işlem platformu"
    "Yatay ilan siteleri": [0.15, 0.35]
    "Dikey otomotiv ilan": [0.3, 0.55]
    "Galeri yazılımları": [0.45, 0.85]
    "Doğrudan alım şirketleri": [0.6, 0.3]
    "OTOCHECK (hedef)": [0.85, 0.6]
```

OTOCHECK hedef konumu: **hem bireysel hem kurumsal kullanıcıya hizmet eden, işlem merkezli platform.**

## 4. Giriş stratejisi önerileri

1. **Doğrudan ilan hacmiyle yarışmayın.** Büyük platformların ilan hacmi kısa vadede yakalanamaz. Farklılaşma: işlem yönetimi + güven.
2. **Galeriler üzerinden arz oluşturun.** Galeriler için envanter + teklif + işlem yönetimi ücretsiz/deneme ile sunularak ilk ilan stoku sağlanabilir (soğuk başlangıç çözümü — RSK-006).
3. **"Bring your own deal" (kendi anlaşmanı getir):** Alıcı ve satıcı başka bir yerde anlaşmış olsa bile işlem dosyasını OTOCHECK'te açabilir. Bu, ilan hacminden bağımsız değer üretir ve EİDS bağımlılığını azaltır.
4. **Pilot şehir:** Ekspertiz iş ortaklığı ve galeri yoğunluğu nedeniyle tek şehirle (ör. İstanbul) başlamak. [AÇIK SORU OQ-011]
5. **Ekspertiz ortaklıkları:** Randevu yönlendirmesi hem kullanıcı değeri hem potansiyel gelir kalemi.

## 5. Gelir modeli seçenekleri (karar ürün sahibinde — OQ-002)

| Model | Artı | Eksi |
|---|---|---|
| Galeri aboneliği (SaaS) | Öngörülebilir gelir, B2B odak | Galeri edinimi satış ekibi gerektirir |
| İlan ücreti / öne çıkarma | Bilinen model | Hacim olmadan gelir düşük |
| İşlem başı hizmet bedeli | Değer önermesiyle uyumlu | Bireysel kullanıcı ödeme direnci; ödeme altyapısı gerekir |
| Ekspertiz/servis yönlendirme komisyonu | Kullanıcıya ek maliyet yok | Ortaklık anlaşmaları gerekir |
| Freemium (temel ücretsiz, gelişmiş rapor/AI ücretli) | Hızlı benimseme | Dönüşüm belirsiz |

**Öneri:** MVP'de bireysel kullanıcı için ücretsiz; galeriler için deneme süresi sonrası abonelik; ekspertiz yönlendirme komisyonu v1.1. MVP'de faturalama manuel/harici sistemde, platformda yalnızca abonelik durumu takibi.

## 6. Doğrulanması gereken veri listesi

| # | Bilgi | Önerilen kaynak |
|---|---|---|
| M-01 | Yıllık ikinci el araç satış adedi | TÜİK, ODMD, OYDER, Noterler Birliği istatistikleri |
| M-02 | Galeri/yetki belgeli işletme sayısı | Ticaret Bakanlığı, oda kayıtları |
| M-03 | Online ilan pazarı payları | Bağımsız trafik ölçüm araçları |
| M-04 | Ekspertiz pazarı ve fiyat aralıkları | Ekspertiz firmaları, saha araştırması |
| M-05 | Kullanıcı acı noktaları | 15–20 kullanıcı mülakatı (alıcı, satıcı, galeri) — **önerilir** |
