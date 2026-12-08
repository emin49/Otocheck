# Ek D — TC-PERF-006: RLS ek yükü ölçümü (ADR-004 karar testi)

> **Durum:** Ölçüldü (Faz 3, 2026-12-08). Özgün %15 göreli kritere göre kaldı; ürün sahibi 2026-12-08'de **Seçenek 1**'i onayladı → yeni kriter (p95 artışı ≤ 10 ms ve NFR-001) ile **GEÇTİ** (+5.7 ms).
> Betik: `infrastructure/database/bench/rls-overhead.mjs` (`pnpm --filter @otocheck/database bench:rls`). Ham çıktı: `infrastructure/database/bench/results/rls-overhead.json`.

## 1. Kurulum
| Parametre | Değer |
|---|---|
| Veri | 200 galeri, 100.000 ilan (%70 galeri ilanı, 8 durum dağılımı), 100.000 araç |
| Sorgu | "Galerinin ilanları": `organization_id = ?`, `deleted_at IS NULL`, `created_at DESC`, 20 kayıt (Prisma `findMany`) |
| Yük | 10 eşzamanlı istemci, senaryo başına 4.000 sorgu + 500 ısınma, 3 tur; tablo değerleri tur medyanıdır |
| Ortam | 4 vCPU (Xeon 2.3 GHz), Node 22.23, PostgreSQL 16.16 (Docker, aynı makine), Prisma 7.10.1 + `@prisma/adapter-pg` |
| Doğruluk | RLS'li yolun sonuç kümesi temel durumla birebir aynı olduğu doğrulandı |

## 2. Senaryolar
- **A — Temel:** Tablo sahibi rol, transaction yok, RLS uygulanmaz.
- **C — Yalnızca transaction deseni:** `withTenantContext` (interactive transaction + `set_config`), RLS uygulanmayan rolle.
- **B — Üretim yolu:** `otocheck_app` rolü (RLS'ye tabi) + `withTenantContext`.
- **D — Batch transaction:** `$transaction([set_config, sorgu])` (Prisma'nın RLS örneklerindeki desen).

## 3. Sonuçlar (ms)
| Senaryo | p50 | p95 | p99 | istek/sn |
|---|---|---|---|---|
| A Temel | 2.20 | 5.44 | 7.24 | 4032 |
| C Transaction + set_config | 5.19 | 9.11 | 11.43 | 1828 |
| **B RLS (üretim yolu)** | **6.35** | **11.11** | **14.02** | **1504** |
| D RLS + batch transaction | 8.79 | 14.19 | 17.44 | 1105 |

| Ek yük (p95) | Değer |
|---|---|
| B vs A — toplam (TC-PERF-006'nın ölçtüğü) | **%104** (+5.7 ms) |
| B vs C — yalnızca RLS politikası | %13–22 (iki koşuda %13.6 ve %22.0) |
| D vs A — batch alternatifi | %161 |

## 4. Yorum
1. **Maliyetin büyük kısmı RLS politikasından değil, transaction deseninden geliyor.** Her sorgu BEGIN + `set_config` + sorgu + COMMIT olmak üzere 4 gidiş-dönüş yapıyor (A'da 1). Politika değerlendirmesinin kendisi ~1–2 ms.
2. **Batch transaction daha yavaş**; Prisma 7 sürücü bağdaştırıcısında batch de ayrı ifadeler olarak gönderiliyor.
3. **Yüzde kriteri bu ölçekte yanıltıcı:** Temel 5 ms olduğunda +5.7 ms, %100'ü aşıyor. Mutlak olarak p95 11 ms, NFR-001 hedefinin (okuma p95 < 300 ms) ~%4'ü.
4. Gerçek uç noktalar istek başına birden çok sorgu çalıştırır. Bağlam istek başına **tek** transaction'da kurulursa sabit maliyet (BEGIN/set_config/COMMIT ≈ 4–5 ms) sorgu sayısına bölünür.
5. Sorgu planı doğru indeksi kullanıyor (`listings_organization_id_status_idx`). `listings_write` politikası `FOR ALL` olduğundan SELECT'te de değerlendiriliyor. Bu politika INSERT/UPDATE/DELETE'e bölünerek ve `current_setting` çağrıları `(SELECT …)` ile initplan'a alınarak politika maliyeti azaltılabilir (henüz uygulanmadı).

## 5. Karar seçenekleri (onay bekliyor)
| Seçenek | Açıklama | Artı | Eksi |
|---|---|---|---|
| **1 (öneri)** | RLS'yi tüm tenant tablolarında koru. TC-PERF-006 kriterini mutlak eşiğe çevir: "RLS'li yol p95 artışı ≤ 10 ms **ve** NFR-001 korunur". Bağlam istek başına tek transaction'da kurulur. | Derinlemesine savunma tam; ölçüm NFR'nin çok altında | Throughput düşüşü (A'ya göre ~%60); bağlantı havuzu transaction süresince tutulur |
| 2 | RLS yalnızca en hassas tablolarda (işlemler, belgeler, org üyeleri/davetler); ilanlar uygulama katmanı filtresiyle | Herkese açık okuma yolu (ilan arama) hızlı kalır | İlanlarda tek savunma hattı uygulama kodu |
| 3 | RLS'yi kaldır, yalnızca uygulama kapsamı + tenant izolasyon testleri | En basit ve en hızlı | RSK-005 için ikinci bariyer kalmaz |

Faz 3'te kod Seçenek 1 ile uyumlu durumda (`withTenantContext`). Seçenek 2 veya 3 seçilirse yalnızca migration ve servis katmanı değişir.
