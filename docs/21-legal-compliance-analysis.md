# 21 — Hukuki Uyum Analizi (Ön Analiz)

> Sürüm: v0.1 · Tarih: 2026-12-07
> **ÖNEMLİ UYARI:** Bu doküman hukuki görüş değildir. Teknik ekibin mevzuat farkındalığına dayanan bir **ön tespit ve soru listesidir**. Mevzuat atıfları, eşikler ve süreler **[DOĞRULANMALI]** etiketlidir ve yayına alınmadan önce Türkiye'de yetkili bir avukat/uyum danışmanı tarafından güncel mevzuata göre teyit edilmelidir. OTOCHECK hiçbir aşamada "mevzuata tam uyumludur" iddiasında bulunmamalıdır.

## 1. İlgili mevzuat alanları

| Kod | Alan | İlgili düzenleme (genel atıf) | OTOCHECK'e etkisi |
|---|---|---|---|
| LC-01 | Kişisel verilerin korunması | 6698 sayılı KVKK ve ikincil düzenlemeler; VERBİS | Aydınlatma, açık rıza, saklama/imha, veri sahibi hakları, yurt dışı aktarım, veri güvenliği tedbirleri, VERBİS kaydı yükümlülüğü değerlendirmesi |
| LC-02 | Ticari elektronik ileti | 6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun; Ticari İletişim ve Ticari Elektronik İletiler Hakkında Yönetmelik; **İYS** (İleti Yönetim Sistemi) | Pazarlama e-posta/SMS'i için onay; onayların İYS'ye kaydı; işlemsel bildirimlerle pazarlamanın ayrılması |
| LC-03 | E-ticaret aracı hizmet sağlayıcı | 6563 sayılı Kanun ve Elektronik Ticarette Aracı Hizmet Sağlayıcı ve Elektronik Ticarette Hizmet Sağlayıcılara İlişkin Yönetmelik [DOĞRULANMALI] | Platformun "aracı hizmet sağlayıcı" sayılıp sayılmayacağı; bilgi verme, hukuka aykırı içerik bildirimi ve kaldırma yükümlülükleri; ETBİS kaydı |
| LC-04 | İkinci el motorlu kara taşıtı ticareti | İkinci El Motorlu Kara Taşıtlarının Ticareti Hakkında Yönetmelik (Ticaret Bakanlığı) ve değişiklikleri [DOĞRULANMALI] | Galerilerin **yetki belgesi** zorunluluğu; ekspertiz raporu zorunluluğu (ticari satışlarda); sözleşme içeriği; yetki belgesi olmayanların ticari faaliyet eşiği |
| LC-05 | Elektronik İlan Doğrulama Sistemi (EİDS) | Ticaret Bakanlığı düzenlemeleri [DOĞRULANMALI] | İlan sitelerinde yayınlanan ilanların, araç sahibi veya yetkili kişi tarafından e-Devlet üzerinden doğrulanması gerekliliği; **ilan platformlarının entegrasyon yükümlülüğü**. **MVP'nin herkese açık ilan özelliğini doğrudan etkiler.** |
| LC-06 | Ekspertiz hizmetleri | Yönetmelik kapsamında ekspertiz kuruluşlarının TSE hizmet yeterlilik belgesi gereklilikleri [DOĞRULANMALI] | Platformda "onaylı ekspertiz sağlayıcı" kaydı için belge kontrolü |
| LC-07 | Noter satışı ve güvenli ödeme | Karayolları Trafik Kanunu ve noter satış usulleri; araç satışlarında güvenli ödeme sistemine ilişkin düzenlemeler [DOĞRULANMALI] | Rehberlik içeriğinin doğruluğu; PAYMENT_PENDING / NOTARY_PENDING sıralaması (OQ-015) |
| LC-08 | Ödeme hizmetleri | 6493 sayılı Ödeme ve Menkul Kıymet Mutabakat Sistemleri, Ödeme Hizmetleri ve Elektronik Para Kuruluşları Hakkında Kanun | Platform para tutamaz/aktaramaz (lisans gerektirir). Escrow yalnızca lisanslı kuruluş ortaklığıyla (OQ-003) |
| LC-09 | Tüketicinin korunması | 6502 sayılı Kanun; Mesafeli Sözleşmeler Yönetmeliği; Haksız Ticari Uygulamalar ve Ticari Reklam düzenlemeleri | Galeri ilanlarında yanıltıcı ifade yasağı; platformun "doğrulandı", "garantili", "resmî değer" ifadelerini kullanmaması; abonelik satışında mesafeli sözleşme |
| LC-10 | İnternet ortamında yayınlar | 5651 sayılı Kanun | Yer sağlayıcı yükümlülükleri, trafik verisi saklama, içerik kaldırma |
| LC-11 | Vergi / e-belge | VUK; e-fatura/e-arşiv | Abonelik faturalaması (OQ-002) |
| LC-12 | Fikri mülkiyet ve veri kullanım şartları | 5846 FSEK, sözleşmeler | Başka sitelerden veri kazınmaması; katalog verisi lisansı (OQ-006); marka logolarının kullanımı |
| LC-13 | Kimlik bilgisi işleme | KVKK özel nitelikli veri değerlendirmesi | Kimlik belgesi görüntüleri yüksek hassasiyette; MVP'de TCKN toplanmaz |

## 2. Ürüne yansıyan kontroller

| Kod | Kontrol | Gereksinim |
|---|---|---|
| LC-C01 | KVKK aydınlatma metni kayıt ekranında; sürüm ve onay zamanı saklanır | FR-001, NFR-051 |
| LC-C02 | Açık rıza ile ticari ileti izni ayrı onay kutuları; varsayılan işaretsiz | FR-001, FR-012 |
| LC-C03 | İYS entegrasyonu (pazarlama iletisi gönderimi başlamadan önce) | v1.1 — pazarlama gönderimi MVP'de yok |
| LC-C04 | Çerez banner'ı: zorunlu dışı çerezler onaysız yüklenmez | MVP |
| LC-C05 | Galeri ilanı için doğrulanmış organizasyon + yetki belgesi kaydı | FR-141 |
| LC-C06 | EİDS: ilan yayını için doğrulama durumu alanı (`eids_status`) şemada ayrılır; entegrasyon yalnızca yetkili erişimle | OQ-001 |
| LC-C07 | Hukuka aykırı içerik bildirimi (şikâyet) ve kaldırma akışı | FR-224 |
| LC-C08 | Platform ödeme yürütmez; ödeme "beyan"ı ile "teyit"i ayrılır | BR-011, FR-092 |
| LC-C09 | Tüm güven/doğrulama etiketleri hukuki incelemeden geçmiş metin sözlüğünden gelir | PRD §4 |
| LC-C10 | Saklama/imha politikası ve otomatik imha işi | NFR-052 |
| LC-C11 | Veri sahibi başvuru akışı | BP-09 |
| LC-C12 | Ücret/vergi tarifeleri tarihli; kaynak referansı zorunlu alan | FR-180, BR-023 |
| LC-C13 | Rehberlik içerikleri (noter, ödeme) "bilgilendirme amaçlıdır, hukuki danışmanlık değildir" ibaresi + son güncelleme tarihi | FR-091 |
| LC-C14 | Kullanım koşulları, mesafeli satış/abonelik sözleşmesi, aydınlatma metinleri hukukçu tarafından hazırlanır | Yayın öncesi |

## 3. Hukuki varsayımlar

| Kod | Varsayım |
|---|---|
| LA-01 | OTOCHECK, kendi adına araç alıp satmayacaktır (yetki belgesi gerektiren faaliyet yürütmez). |
| LA-02 | OTOCHECK para tahsil etmeyecek, emanette tutmayacaktır (MVP). |
| LA-03 | Kullanıcı beyanları (hasar, tramer tutarı, ödeme) platform tarafından doğrulanmış sayılmaz ve öyle sunulmaz. |
| LA-04 | Ekspertiz raporlarının hukuki sorumluluğu raporu düzenleyen kuruluştadır; platform aracıdır. |

## 4. Hukukçuya sorulacak sorular

| Kod | Soru |
|---|---|
| LQ-01 | OTOCHECK'in ilan özelliği EİDS kapsamında hangi yükümlülükleri doğurur? Entegrasyon için başvuru süreci, teknik gereklilikler ve süre nedir? İlansız işlem yönetimi ("kendi anlaşmanı getir") EİDS kapsamında mıdır? |
| LQ-02 | Platform 6563 kapsamında aracı hizmet sağlayıcı mıdır? Hangi kayıt (ETBİS) ve bildirim yükümlülükleri doğar? |
| LQ-03 | Bireysel kullanıcıların platformda yıllık kaç araç satışı yapabileceğine ilişkin mevzuat eşiği nedir ve platformun bunu kontrol etme yükümlülüğü var mıdır? |
| LQ-04 | Ekspertiz zorunluluğu (ticari satışlarda) platform akışında nasıl yansıtılmalıdır? |
| LQ-05 | Noter satışında güvenli ödeme düzenlemesinin güncel kapsamı nedir? Rehberlik metni nasıl olmalıdır? |
| LQ-06 | Ruhsat ve kimlik görsellerinin saklanması özel nitelikli veri midir; hangi ek tedbirler gerekir? Saklama süreleri? |
| LQ-07 | Beyan edilen işlem fiyatlarının anonim/toplu olarak değerlemede kullanılması için hangi hukuki dayanak gerekir? |
| LQ-08 | Seçilecek barındırma, e-posta ve AI sağlayıcıları için yurt dışı aktarım şartları nelerdir? |
| LQ-09 | Galeri değerlendirme/puanlama özelliği (ileride) hangi riskleri doğurur? |
| LQ-10 | "Doğrulanmış galeri" ifadesi yanıltıcı reklam riski taşır mı; önerilen ifade nedir? |
