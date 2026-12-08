# 14 — İş Süreçleri

> Sürüm: v0.1 · Tarih: 2026-12-07
> Bu dokümandaki diyagramlar BPMN-tarzı akışlardır (Mermaid). Şeritli BPMN modelleri: [15](15-bpmn-process-models.md).

## Süreç listesi

| Kod | Süreç | Aktörler |
|---|---|---|
| BP-01 | Kullanıcı kaydı ve doğrulama | Ziyaretçi, Sistem |
| BP-02 | Galeri onboarding ve doğrulama | DEALER_ADMIN, PLATFORM_ADMIN |
| BP-03 | İlan yayınlama ve moderasyon | Satıcı, Moderatör |
| BP-04 | Teklif ve pazarlık | Alıcı, Satıcı |
| BP-05 | İşlem yaşam döngüsü | Alıcı, Satıcı, Ekspertiz, Sistem |
| BP-06 | Ekspertiz randevusu ve rapor | Katılımcı, Ekspertiz sağlayıcı |
| BP-07 | Belge yükleme ve erişim | Katılımcı, Sistem |
| BP-08 | Şikâyet yönetimi | Kullanıcı, Destek, Admin |
| BP-09 | KVKK veri sahibi talebi | Kullanıcı, Admin |

## BP-01 — Kayıt ve doğrulama

```mermaid
flowchart TD
    S((Başla)) --> A[Kayıt formu + KVKK aydınlatma onayı + opsiyonel İYS izni]
    A --> B{Girdi geçerli mi?}
    B -- Hayır --> A
    B -- Evet --> C[Kullanıcı oluştur: status=PENDING_VERIFICATION]
    C --> D[[Kuyruk: doğrulama e-postası]]
    C --> E[Telefon OTP gönder]
    D --> F{E-posta bağlantısı tıklandı mı?}
    E --> G{OTP doğru mu? deneme < 5}
    G -- Hayır --> E
    F -- Evet --> H[email_verified_at]
    G -- Evet --> I[phone_verified_at]
    H --> J{İkisi de doğrulandı mı?}
    I --> J
    J -- Evet --> K[status=ACTIVE]
    J -- Hayır --> L[Sınırlı mod: arama/favori serbest, teklif/ilan kapalı]
    K --> Z((Bitiş))
```

## BP-03 — İlan yayınlama ve moderasyon

```mermaid
flowchart TD
    subgraph Satıcı
      A[Sihirbaz: DRAFT kaydı] --> B[Onaya gönder]
    end
    subgraph Sistem
      B --> C{BR-001 zorunlu alanlar tamam mı?}
      C -- Hayır --> A
      C -- Evet --> D[PENDING_APPROVAL + status history]
      D --> E[Otomatik kontroller: fiyat anomalisi, yinelenen VIN, yasaklı kelime]
    end
    subgraph Moderatör
      E --> F{İnceleme}
      F -- Onay --> G[ACTIVE]
      F -- Ret + gerekçe --> H[REJECTED]
    end
    G --> I[[Bildirim: LISTING_APPROVED]]
    H --> J[[Bildirim: LISTING_REJECTED]]
    J --> A
```

> **Yinelenen VIN kontrolü:** Aynı VIN ile başka ACTIVE/RESERVED ilan varsa moderatöre uyarı. VIN blind index üzerinden karşılaştırılır (NFR-036).

## BP-04 — Teklif ve pazarlık

```mermaid
sequenceDiagram
    autonumber
    actor B as Alıcı
    participant API as OTOCHECK API
    participant DB as PostgreSQL
    participant Q as Kuyruk
    actor S as Satıcı
    B->>API: POST /listings/{id}/offers {amount}
    API->>API: Yetki + BR-016 (ilan ACTIVE) + BR-017 (kendi ilanı değil) + BR-013
    API->>DB: BEGIN → transaction (NEGOTIATION) + participants + offer(PENDING) + event → COMMIT
    API->>Q: OFFER_RECEIVED
    Q-->>S: In-app + e-posta bildirimi
    S->>API: POST /transactions/{id}/offers/{offerId}/counter {amount}
    API->>DB: offer(PENDING→COUNTERED) + yeni offer(parent=önceki, PENDING)
    Q-->>B: OFFER_COUNTERED
    B->>API: POST /transactions/{id}/offers/{offerId}/accept
    API->>DB: offer ACCEPTED + transaction.agreed_price kilitlenir + event
    Q-->>S: OFFER_ACCEPTED
```

Teklif durumları: `PENDING → ACCEPTED | REJECTED | COUNTERED | WITHDRAWN | EXPIRED`. Teklif kaydı oluşturulduktan sonra tutarı değiştirilemez (BR-005).

**Eşzamanlılık:** Aynı teklif için eşzamanlı kabul/karşı teklif isteklerine karşı satır kilidi (`SELECT … FOR UPDATE`) veya iyimser kilit (`version` alanı) kullanılır.

## BP-05 — İşlem yaşam döngüsü ve durum geçiş haritası (BR-006)

```mermaid
stateDiagram-v2
    [*] --> DRAFT: ilansız işlem oluşturuldu
    [*] --> NEGOTIATION: ilana ilk teklif
    DRAFT --> NEGOTIATION: karşı taraf daveti kabul etti
    NEGOTIATION --> INSPECTION: teklif kabul edildi + ekspertiz istendi
    NEGOTIATION --> DOCUMENT_CHECK: teklif kabul edildi + ekspertiz atlandı (iki taraf onayı)
    INSPECTION --> DOCUMENT_CHECK: ekspertiz tamamlandı, alıcı devam etti
    INSPECTION --> NEGOTIATION: ekspertiz sonrası fiyat yeniden pazarlığı
    DOCUMENT_CHECK --> PAYMENT_PENDING: zorunlu belge kontrol listesi tamam
    PAYMENT_PENDING --> NOTARY_PENDING: ödeme beyanı/teyidi
    NOTARY_PENDING --> COMPLETED: iki taraf tamamlandı onayı
    DRAFT --> CANCELLED
    NEGOTIATION --> CANCELLED
    INSPECTION --> CANCELLED
    DOCUMENT_CHECK --> CANCELLED
    PAYMENT_PENDING --> CANCELLED
    NOTARY_PENDING --> CANCELLED
    COMPLETED --> [*]
    CANCELLED --> [*]
```

### Geçiş tablosu

| Kimden | Kime | Yetkili aktör | Ön koşullar (guard) | Yan etkiler |
|---|---|---|---|---|
| — | NEGOTIATION | Alıcı | İlan ACTIVE; BR-013, BR-017 | İlk teklif, katılımcılar |
| — | DRAFT | Alıcı veya satıcı | — | Davet bağlantısı |
| DRAFT | NEGOTIATION | Sistem (davet kabulü) | İki taraf katılımcı | Olay |
| NEGOTIATION | INSPECTION | Alıcı | ACCEPTED teklif var | Ekspertiz bölümü açılır |
| NEGOTIATION | DOCUMENT_CHECK | Alıcı + satıcı onayı | ACCEPTED teklif; "ekspertiz istemiyorum" beyanı (alıcı) | Uyarı kaydı |
| INSPECTION | DOCUMENT_CHECK | Alıcı | Randevu COMPLETED veya rapor yüklendi **ya da** alıcı ekspertizden vazgeçtiğini beyan etti | — |
| INSPECTION | NEGOTIATION | Alıcı veya satıcı | Kabul edilmiş teklif "yeniden pazarlık" ile geçersizleşir | agreed_price kilidi açılır |
| DOCUMENT_CHECK | PAYMENT_PENDING | Satıcı veya alıcı | Zorunlu kontrol listesi maddeleri tamam | İlan → RESERVED (BR-014) |
| PAYMENT_PENDING | NOTARY_PENDING | Alıcı (beyan) / sağlayıcı (teyit — ileride) | Ödeme kaydı en az USER_DECLARED | Ödeme "beyan edildi" gösterilir (BR-011) |
| NOTARY_PENDING | COMPLETED | Sistem | İki tarafın "tamamlandı" onayı | İlan → SOLD; değerlemeye beyan fiyat (FR-068, v1.1) |
| * (terminal değil) | CANCELLED | Alıcı, satıcı, PLATFORM_ADMIN | Gerekçe zorunlu | İlan RESERVED ise → ACTIVE; açık teklifler WITHDRAWN |

> **[AÇIK SORU — OQ-004]** Ekspertiz adımı zorunlu mu? Öneri: opsiyonel, ancak atlandığında alıcıdan açık beyan alınır ve zaman çizelgesine yazılır.
> **[AÇIK SORU — OQ-015]** Türkiye'de noter satışlarında güvenli ödeme düzenlemeleri nedeniyle ödeme ve noter adımları fiilen eşzamanlı olabilir. Öneri: PAYMENT_PENDING ve NOTARY_PENDING ayrı tutulur ama rehberlik metni "noterde güvenli ödeme ile birlikte" senaryosunu açıklar; hukuki teyit sonrası sıralama yapılandırılabilir hale getirilir.

### Uygulama ilkesi
- Geçiş haritası `packages/shared` içinde tek bir veri yapısı olarak tanımlanır (`TRANSACTION_TRANSITIONS`), backend'de `TransactionStateMachine` servisi tarafından zorlanır. Frontend yalnızca buton görünürlüğü için okur.
- Her geçiş tek bir veritabanı transaction'ı içinde: durum güncelle + `transaction_status_history` + `transaction_events` + outbox kaydı (bildirim için) — **transactional outbox** deseni (ADR-010).

## BP-06 — Ekspertiz (MVP-lite)

```mermaid
flowchart TD
    A[İşlem INSPECTION] --> B[Katılımcı randevu kaydı: sağlayıcı/şube/tarih]
    B --> C[[Hatırlatma 24s ve 2s önce]]
    C --> D{Randevu gerçekleşti mi?}
    D -- Hayır --> E[NO_SHOW / CANCELLED → yeni randevu]
    D -- Evet --> F[Rapor PDF yükleme + yapılandırılmış özet]
    F --> G{Yükleyen kim?}
    G -- Onaylı sağlayıcı hesabı --> H[Etiket: Ekspertiz firması tarafından yüklendi]
    G -- Kullanıcı --> I[Etiket: Kullanıcı yükledi — doğrulanmamış]
    H --> J[Alıcı kararı: devam / yeniden pazarlık / iptal]
    I --> J
```

## BP-07 — Belge erişimi

```mermaid
sequenceDiagram
    actor U as Kullanıcı
    participant API
    participant P as Policy (CASL/ABAC)
    participant S3 as Object Storage
    participant DB
    U->>API: GET /documents/{id}/download
    API->>P: can(user, 'download', document)?
    alt yetkisiz
        API-->>U: 404 (varlığı ifşa etmemek için)
    else yetkili
        API->>DB: document_access_logs INSERT
        API->>S3: imzalı URL üret (TTL 5 dk)
        API-->>U: 200 {url, expiresAt}
    end
```

## BP-08 — Şikâyet

`OPEN → IN_PROGRESS → RESOLVED | REJECTED`; her adım gerekçeli ve auditli. Eskalasyon: SUPPORT_AGENT → PLATFORM_ADMIN.

## BP-09 — KVKK veri sahibi talebi

1. Kullanıcı talep oluşturur (erişim, düzeltme, silme, itiraz).
2. Talep kaydı + yasal süre sayacı (30 gün — [DOĞRULANMALI]).
3. Admin değerlendirir; silmede BR-025 (yasal saklama gerektirenler anonimleştirilir).
4. Sonuç kullanıcıya bildirilir; tüm adımlar auditlenir.
