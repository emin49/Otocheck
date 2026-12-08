# 02 — Ürün Vizyonu

> Sürüm: v0.1 · Tarih: 2026-12-07

## 1. Vizyon cümlesi

**Türkiye'de ikinci el araç alım-satımını, ilan aramaktan noter kapısına kadar şeffaf, belgeli ve güvenilir bir sürece dönüştüren platform olmak.**

## 2. Problem tanımı

Türkiye'de ikinci el araç alım-satımı bugün parçalı bir süreçtir:

| Adım | Bugünkü durum (gözlemsel — pazar araştırmasıyla doğrulanmalı) |
|---|---|
| Keşif | İlan siteleri güçlü, ancak süreç ilanın iletişim bilgisiyle bitiyor. |
| Fiyat | Fiyat algısı ilan fiyatlarına dayanıyor; gerçek işlem fiyatı görünür değil. |
| Pazarlık | Telefon ve mesajlaşma uygulamalarında, kayıt dışı. |
| Ekspertiz | Ayrı firmadan randevu, rapor PDF/kâğıt olarak paylaşılıyor. |
| Belgeler | Ruhsat, kimlik, ekspertiz, hasar kaydı farklı kanallarda dolaşıyor. |
| Ödeme ve noter | Kullanıcılar adımları ve masrafları önceden net bilmiyor; kapora dolandırıcılığı riski. |
| Galeri tarafı | Envanter, müşteri ve teklifler genellikle tablolarda/defterlerde yönetiliyor. |

## 3. Çözüm

OTOCHECK, her araç alım-satımı için bir **İşlem Dosyası** (Transaction File) oluşturur. Bu dosya:
- Tarafları (alıcı, satıcı, galeri çalışanı, ekspertiz firması) bir araya getirir,
- Teklif/karşı teklif tarihçesini kayıt altına alır,
- Ekspertiz randevusu ve raporunu bağlar,
- Belgeleri yetkili erişimle saklar,
- Kontrol listesi ve zaman çizelgesiyle sürecin hangi aşamada olduğunu gösterir,
- Tahmini işlem masraflarını hesaplar,
- Ödeme ve noter adımlarında rehberlik eder (MVP'de yürütmez).

Bu çekirdeğin etrafında: ilan pazar yeri, arama/karşılaştırma, şeffaf değerleme, galeri paneli ve AI asistan yer alır.

## 4. Hedef kullanıcılar

| Segment | Temel ihtiyaç |
|---|---|
| Bireysel alıcı | "Doğru aracı adil fiyata, dolandırılmadan almak." |
| Bireysel satıcı | "Aracımı hızlı, doğru fiyata ve güvenli satmak." |
| Galeri | "Stok, müşteri ve teklifleri tek yerden yönetmek, satış hattımı görmek." |
| Ekspertiz firması | "Randevu almak, rapor teslim etmek, platformdan müşteri kazanmak." |
| Platform ekibi | "Güvenli, denetlenebilir ve mevzuata uygun bir pazar yeri işletmek." |

Detaylı personalar: [08](08-user-personas.md).

## 5. Farklılaştırıcılar

1. **İşlem dosyası merkezli ürün** — ilan sitesi değil, süreç platformu.
2. **Şeffaf değerleme** — veri kaynağı, karşılaştırılabilir ilanlar ve güvenilirlik göstergesiyle; ilan fiyatı ile gerçek işlem fiyatı ayrımı açıkça yapılır.
3. **Denetlenebilirlik** — her durum değişikliği ve kritik işlem kim/ne zaman/neden bilgisiyle kayıtlı.
4. **Galeriler için hafif CRM + satış hattı** — envanter ve işlem yönetimi aynı yerde.
5. **Dürüst güven sinyalleri** — "doğrulandı" rozeti yalnızca gerçek bir doğrulama mekanizması varsa gösterilir.

## 6. Ürün ilkeleri

1. **Dürüstlük önce gelir:** Tahmin tahmin olarak, demo veri demo olarak, kullanıcı beyanı beyan olarak gösterilir.
2. **Güvenlik varsayılandır:** Hassas veri varsayılan olarak gizli; erişim açıkça yetkilendirilir.
3. **Süreç görünürdür:** Kullanıcı her an "neredeyim, sırada ne var, ne kadar tutacak" sorularının yanıtını görür.
4. **Mobil öncelikli responsive:** Araç alım-satımının büyük kısmı telefonda gerçekleşir.
5. **API öncelikli:** Web ve gelecekteki mobil uygulamalar aynı API'yi kullanır.
6. **Yapılandırılabilir mevzuat:** Ücret, vergi, zorunlu belge listeleri kod değil konfigürasyondur.

## 7. Başarı metrikleri (öneri)

| Metrik | Tanım |
|---|---|
| Kuzey yıldızı | Aylık **platformda tamamlanan işlem** sayısı |
| Aktivasyon | Kayıttan sonraki 7 gün içinde favori/teklif/ilan oluşturan kullanıcı oranı |
| İşlem dönüşümü | Teklif → tamamlanan işlem oranı |
| Güven | Şikâyet / tamamlanan işlem oranı; doğrulanmış satıcı oranı |
| Galeri tutunma | 3. ay aktif galeri oranı |
| Değerleme kullanımı | Değerleme → ilan/teklif dönüşümü |

## 8. Uzun vadeli vizyon (hedef — taahhüt değil)

- Lisanslı iş ortaklarıyla güvenli ödeme entegrasyonu.
- Yetkili erişim sağlanırsa resmî kayıt entegrasyonları.
- Kredi/sigorta iş ortaklıkları (lisanslı aracılarla).
- Native mobil uygulamalar.
- Gerçek işlem verisiyle beslenen değerleme modeli.
