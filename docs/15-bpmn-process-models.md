# 15 — BPMN Süreç Modelleri

> Sürüm: v1.0 · Tarih: 2026-12-08 · Faz 2
> Notasyon: Mermaid ile BPMN-tarzı modeller. **Havuz/şerit** = `subgraph`; **olay** = `(( ))`; **görev** = `[ ]`; **geçit** = `{ }`; **sistem görevi** = `[[ ]]`; zamanlayıcı olayları ⏱ ile işaretlidir. Gerekirse Faz 3 sonrası BPMN 2.0 XML (Camunda Modeler) olarak dışa aktarılabilir.

## BPMN-01 — Uçtan uca araç satış işlemi (ilan üzerinden)

```mermaid
flowchart TB
    subgraph ALICI[Şerit: Alıcı]
      a0((Başla)) --> a1[İlanı incele ve değerleme konumunu gör]
      a1 --> a2[Teklif ver]
      a5[Karşı teklifi değerlendir]
      a7[Ekspertiz randevusu kaydet]
      a9[Rapor sonucuna göre karar ver]
      a11[Belgeleri incele, kontrol listesini tamamla]
      a13[Ödemeyi beyan et]
      a15[Tamamlandı onayı ver]
    end
    subgraph SATICI[Şerit: Satıcı / Galeri]
      s1[Teklifi değerlendir]
      s3[Belgeleri yükle ve paylaş]
      s5[Tamamlandı onayı ver]
    end
    subgraph SISTEM[Şerit: OTOCHECK]
      x1[[İşlem aç NEGOTIATION, bildirim]]
      x2{Teklif yanıtı}
      x3[[Fiyat kilidi]]
      x4{Ekspertiz istendi mi}
      x5[[INSPECTION]]
      x6[[DOCUMENT_CHECK]]
      x7{Zorunlu maddeler tamam mı}
      x8[[PAYMENT_PENDING + ilan RESERVED]]
      x9[[NOTARY_PENDING]]
      x10{İki onay var mı}
      x11[[COMPLETED + ilan SOLD]]
      t1[/⏱ Teklif süresi doldu/]
      xc[[CANCELLED + ilan serbest]]
      e1((Bitiş: Satış))
      e2((Bitiş: İptal))
    end
    a2 --> x1 --> s1 --> x2
    x2 -- Karşı teklif --> a5
    a5 -- Karşı teklif --> s1
    a5 -- Kabul --> x3
    x2 -- Kabul --> x3
    x2 -- Ret --> a2
    t1 -. PENDING teklif .-> x2
    x3 --> x4
    x4 -- Evet --> x5 --> a7 --> a9
    x4 -- Hayır, beyanla --> x6
    a9 -- Devam --> x6
    a9 -- Yeniden pazarlık --> a2
    a9 -- Vazgeç --> xc --> e2
    x6 --> s3 --> a11 --> x7
    x7 -- Hayır --> a11
    x7 -- Evet --> x8 --> a13 --> x9
    x9 --> a15 --> x10
    x9 --> s5 --> x10
    x10 -- Evet --> x11 --> e1
    x10 -- Hayır, bekle --> x9
```

**Notlar**
- Herhangi bir terminal olmayan aşamadan taraflar gerekçeli iptal yapabilir (sınır olayı — modelde sadeleştirilmiştir).
- ⏱ Hareketsiz işlem hatırlatması (14 gün) v1.1'dir.

## BPMN-02 — İlansız işlem ("kendi anlaşmanı getir")

```mermaid
flowchart LR
    subgraph BASLATAN[Şerit: Başlatan taraf]
      b0((Başla)) --> b1[Araç bilgisi + taraf seçimi]
      b1 --> b2[Karşı tarafı davet et]
    end
    subgraph SISTEM[Şerit: OTOCHECK]
      s1[[DRAFT işlem oluştur]]
      s2[[Davet e-posta/SMS]]
      s3{Davet kabul edildi mi}
      s4[[NEGOTIATION]]
      t1[/⏱ 7 gün - davet süresi doldu/]
      s5[[Başlatana bildirim]]
      e1((BPMN-01 pazarlık adımına))
      e2((Bitiş: Davet düştü))
    end
    subgraph DAVETLI[Şerit: Davetli]
      d1[Kayıt ol / giriş yap]
      d2[Daveti kabul et]
    end
    b1 --> s1
    b2 --> s2 --> d1 --> d2 --> s3
    s3 -- Evet --> s4 --> e1
    t1 --> s5 --> e2
```

## BPMN-03 — Galeri onboarding ve doğrulama

```mermaid
flowchart LR
    subgraph GALERI[Havuz: Galeri]
      g0((Başla)) --> g1[Kurumsal kayıt]
      g1 --> g2[Organizasyon profili]
      g2 --> g3[Yetki belgesi, vergi levhası, imza sirküleri yükle]
      g3 --> g4[İncelemeye gönder]
      g6[Eksikleri tamamla]
      g8[Çalışanları davet et]
    end
    subgraph PLATFORM[Havuz: OTOCHECK]
      p1[[Belge taraması]]
      p2[Admin incelemesi]
      p3{Karar}
      p4[[VERIFIED + rozet + bildirim]]
      p5[[REJECTED + gerekçe]]
      e1((Bitiş: Aktif galeri))
    end
    g4 --> p1 --> p2 --> p3
    p3 -- Onay --> p4 --> g8 --> e1
    p3 -- Ret --> p5 --> g6 --> g4
```

## BPMN-04 — İlan moderasyonu

```mermaid
flowchart LR
    subgraph SATICI[Şerit: Satıcı]
      s0((Başla)) --> s1[Onaya gönder]
      s3[Düzelt ve yeniden gönder]
    end
    subgraph SISTEM[Şerit: Otomatik kontroller]
      c1{BR-001 tamam mı}
      c2[[Fiyat anomalisi, yinelenen VIN, yasaklı kelime]]
      c3[[Risk bayrakları]]
    end
    subgraph MOD[Şerit: Moderatör]
      m1[Kuyruktan ilan al]
      m2{Karar}
    end
    s1 --> c1
    c1 -- Hayır --> s3
    c1 -- Evet --> c2 --> c3 --> m1 --> m2
    m2 -- Onay --> e1((ACTIVE))
    m2 -- Ret --> s3 --> s1
```

## BPMN-05 — Belge yaşam döngüsü

```mermaid
flowchart LR
    u0((Yükleme isteği)) --> u1{İzin ve limit}
    u1 -- Hayır --> e0((Ret))
    u1 -- Evet --> u2[[Presigned URL]] --> u3[İstemci yükler] --> u4[[Kayıt PENDING]]
    u4 --> w1[[Worker: MIME + ClamAV + metadata temizleme]]
    w1 --> w2{Sonuç}
    w2 -- CLEAN --> u5[[Kullanılabilir]]
    w2 -- INFECTED/REJECTED --> u6[[Sil + bildir]] --> e1((Bitiş))
    u5 --> v1{Son geçerlilik var mı}
    v1 -- Evet --> t1[/⏱ Günlük kontrol: 30 gün kala uyarı, süresi dolunca EXPIRED/]
    v1 -- Hayır --> e2((Aktif))
    t1 --> e2
```

## BPMN-06 — KVKK silme talebi

```mermaid
flowchart LR
    k0((Talep)) --> k1[[Kayıt + süre sayacı]] --> k2[Admin değerlendirme]
    k2 --> k3{Yasal saklama gereken kayıt var mı}
    k3 -- Evet --> k4[[Anonimleştir: işlem, teklif, audit referansları]]
    k3 -- Hayır --> k5[[Sil]]
    k4 --> k6[[Kalan kişisel verileri sil, oturumları kapat]]
    k5 --> k6 --> k7[[Yanıt e-postası + imha tutanağı audit]] --> k8((Bitiş))
    t1[/⏱ Süre dolmak üzere - admin uyarısı/] -.-> k2
```
