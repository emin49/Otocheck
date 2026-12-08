# 26 — İzlenebilirlik Matrisi

> Bu doküman [06](06-functional-requirements.md), [11](11-user-stories.md) ve [12](12-acceptance-criteria.md) dosyalarından `docs/tools/gen_traceability.py` ile **üretilir**; elle düzenlenmez.
> Zincir: **BRQ → FR → US → AC → TC** (TC numarası AC ile aynıdır — [22 §3](22-test-strategy.md)).

## 1. Kullanıcı hikâyesi → kabul kriteri → test

| US | FR | AC | TC | Sürüm |
|---|---|---|---|---|
| US-001 | FR-001, FR-009 | AC-001…AC-005 | TC-001…TC-005 | MVP |
| US-002 | FR-002 | AC-006…AC-007 | TC-006…TC-007 | MVP |
| US-003 | FR-003 | AC-008…AC-010 | TC-008…TC-010 | MVP |
| US-004 | FR-004 | AC-011…AC-014 | TC-011…TC-014 | MVP |
| US-005 | FR-005 | AC-015 | TC-015 | MVP |
| US-006 | FR-006 | AC-016…AC-017 | TC-016…TC-017 | MVP |
| US-007 | FR-007 | AC-018…AC-019 | TC-018…TC-019 | MVP |
| US-008 | FR-008 | AC-020…AC-021 | TC-020…TC-021 | MVP |
| US-009 | FR-012 | AC-022 | TC-022 | MVP |
| US-010 | FR-013 | AC-023…AC-024 | TC-023…TC-024 | MVP |
| US-011 | FR-010, FR-011, FR-220 | AC-025, AC-026, AC-152 | TC-025, TC-026, TC-152 | MVP |
| US-012 | FR-140 | AC-027…AC-028 | TC-027…TC-028 | MVP |
| US-013 | FR-141 | AC-029…AC-030 | TC-029…TC-030 | MVP |
| US-014 | FR-221 | AC-031…AC-032 | TC-031…TC-032 | MVP |
| US-015 | FR-142 | AC-033…AC-036 | TC-033…TC-036 | MVP |
| US-016 | FR-021 | AC-037…AC-038 | TC-037…TC-038 | MVP |
| US-017 | FR-225 | AC-039 | TC-039 | MVP |
| US-018 | FR-020, FR-022, FR-024 | AC-040, AC-041, AC-153 | TC-040, TC-041, TC-153 | MVP |
| US-019 | FR-023 | AC-042…AC-044 | TC-042…TC-044 | MVP |
| US-020 | FR-025, BR-020 | AC-045…AC-046 | TC-045…TC-046 | MVP |
| US-021 | FR-026, BR-001 | AC-047…AC-048 | TC-047…TC-048 | MVP |
| US-022 | FR-027, FR-222 | AC-049…AC-051 | TC-049…TC-051 | MVP |
| US-023 | FR-028 | AC-052…AC-054 | TC-052…TC-054 | MVP |
| US-024 | FR-029 | AC-055…AC-056 | TC-055…TC-056 | MVP |
| US-025 | FR-030 | AC-057 | TC-057 | MVP |
| US-026 | FR-033 | AC-058…AC-059 | TC-058…TC-059 | MVP |
| US-027 | FR-031 | AC-060 | TC-060 | MVP |
| US-028 | FR-040–044 | AC-061…AC-064 | TC-061…TC-064 | MVP |
| US-029 | FR-045 | AC-065…AC-066 | TC-065…TC-066 | MVP |
| US-030 | FR-046 | AC-067 | TC-067 | MVP |
| US-031 | FR-047 | AC-068…AC-069 | TC-068…TC-069 | MVP |
| US-032 | FR-060–065 | AC-070…AC-074 | TC-070…TC-074 | MVP |
| US-033 | FR-066 | AC-075 | TC-075 | MVP |
| US-034 | FR-067 | AC-076 | TC-076 | MVP |
| US-035 | FR-080, FR-082 | AC-077, AC-078, AC-079, AC-080, AC-081, AC-154 | TC-077, TC-078, TC-079, TC-080, TC-081, TC-154 | MVP |
| US-036 | FR-081 | AC-082…AC-084 | TC-082…TC-084 | MVP |
| US-037 | FR-083, FR-084 | AC-085…AC-090 | TC-085…TC-090 | MVP |
| US-038 | FR-085 | AC-091…AC-097 | TC-091…TC-097 | MVP |
| US-039 | FR-086 | AC-098…AC-099 | TC-098…TC-099 | MVP |
| US-040 | FR-087 | AC-100 | TC-100 | MVP |
| US-041 | FR-088 | AC-101 | TC-101 | MVP |
| US-042 | FR-089 | AC-102…AC-103 | TC-102…TC-103 | MVP |
| US-043 | FR-090 | AC-104…AC-106 | TC-104…TC-106 | MVP |
| US-044 | FR-091, FR-092 | AC-107…AC-109 | TC-107…TC-109 | MVP |
| US-045 | FR-100, FR-101 | AC-110…AC-113 | TC-110…TC-113 | MVP |
| US-046 | FR-102, FR-107 | AC-114…AC-117 | TC-114…TC-117 | MVP |
| US-047 | FR-105 | AC-118 | TC-118 | MVP |
| US-048 | FR-106 | AC-119 | TC-119 | MVP |
| US-049 | FR-103, FR-104 | AC-120…AC-122 | TC-120…TC-122 | MVP |
| US-050 | FR-121, FR-125 | AC-123…AC-124 | TC-123…TC-124 | MVP |
| US-051 | FR-122, FR-123 | AC-125…AC-127 | TC-125…TC-127 | MVP |
| US-052 | FR-120 | AC-128 | TC-128 | MVP |
| US-053 | FR-181–183 | AC-129…AC-131 | TC-129…TC-131 | MVP |
| US-054 | FR-180 | AC-132…AC-133 | TC-132…TC-133 | MVP |
| US-055 | FR-200 | AC-134…AC-135 | TC-134…TC-135 | MVP |
| US-056 | FR-201, FR-203, FR-204 | AC-136…AC-138 | TC-136…TC-138 | MVP |
| US-057 | FR-223, BR-026 | AC-139…AC-141 | TC-139…TC-141 | MVP |
| US-058 | FR-224 | AC-142…AC-143 | TC-142…TC-143 | MVP |
| US-059 | FR-226 | AC-144 | TC-144 | MVP |
| US-060 | FR-227 | AC-145…AC-146 | TC-145…TC-146 | MVP |
| US-061 | FR-143 | AC-147 | TC-147 | MVP |
| US-062 | FR-144 | AC-148…AC-149 | TC-148…TC-149 | MVP |
| US-063 | FR-148 | AC-150 | TC-150 | MVP |
| US-064 | PRD §3.3 | AC-151 | TC-151 | MVP |

## 2. Fonksiyonel gereksinim kapsamı

| FR | Modül | BRQ | Öncelik | Sürüm | Karşılayan US | Durum |
|---|---|---|---|---|---|---|
| FR-001 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-001 | Kapsandı |
| FR-002 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-002 | Kapsandı |
| FR-003 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-003 | Kapsandı |
| FR-004 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-004 | Kapsandı |
| FR-005 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-005 | Kapsandı |
| FR-006 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-006 | Kapsandı |
| FR-007 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-007 | Kapsandı |
| FR-008 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-008 | Kapsandı |
| FR-009 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-001 | Kapsandı |
| FR-010 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-011 | Kapsandı |
| FR-011 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-011 | Kapsandı |
| FR-012 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-009 | Kapsandı |
| FR-013 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | M | MVP | US-010 | Kapsandı |
| FR-014 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-015 | M1 Kullanıcı Yönetimi | BRQ-001, BRQ-013, BRQ-014 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-020 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-018 | Kapsandı |
| FR-021 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-016 | Kapsandı |
| FR-022 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-018 | Kapsandı |
| FR-023 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-019 | Kapsandı |
| FR-024 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-018 | Kapsandı |
| FR-025 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-020 | Kapsandı |
| FR-026 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-021 | Kapsandı |
| FR-027 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-022 | Kapsandı |
| FR-028 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-023 | Kapsandı |
| FR-029 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-024 | Kapsandı |
| FR-030 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-025 | Kapsandı |
| FR-031 | M2 Araç Pazar Yeri | BRQ-002 | S | MVP | US-027 | Kapsandı |
| FR-032 | M2 Araç Pazar Yeri | BRQ-002 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-033 | M2 Araç Pazar Yeri | BRQ-002 | M | MVP | US-026 | Kapsandı |
| FR-040 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-028 | Kapsandı |
| FR-041 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-028 | Kapsandı |
| FR-042 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-028 | Kapsandı |
| FR-043 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-028 | Kapsandı |
| FR-044 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-028 | Kapsandı |
| FR-045 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-029 | Kapsandı |
| FR-046 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-030 | Kapsandı |
| FR-047 | M3 Arama ve Karşılaştırma | BRQ-003 | M | MVP | US-031 | Kapsandı |
| FR-048 | M3 Arama ve Karşılaştırma | BRQ-003 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-049 | M3 Arama ve Karşılaştırma | BRQ-003 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-060 | M4 Değerleme Motoru | BRQ-004 | M | MVP | US-032 | Kapsandı |
| FR-061 | M4 Değerleme Motoru | BRQ-004 | M | MVP | US-032 | Kapsandı |
| FR-062 | M4 Değerleme Motoru | BRQ-004 | M | MVP | US-032 | Kapsandı |
| FR-063 | M4 Değerleme Motoru | BRQ-004 | M | MVP | US-032 | Kapsandı |
| FR-064 | M4 Değerleme Motoru | BRQ-004 | M | MVP | US-032 | Kapsandı |
| FR-065 | M4 Değerleme Motoru | BRQ-004 | M | MVP | US-032 | Kapsandı |
| FR-066 | M4 Değerleme Motoru | BRQ-004 | M | MVP | US-033 | Kapsandı |
| FR-067 | M4 Değerleme Motoru | BRQ-004 | S | MVP | US-034 | Kapsandı |
| FR-068 | M4 Değerleme Motoru | BRQ-004 | C | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-080 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-035 | Kapsandı |
| FR-081 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-036 | Kapsandı |
| FR-082 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-035 | Kapsandı |
| FR-083 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-037 | Kapsandı |
| FR-084 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-037 | Kapsandı |
| FR-085 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-038 | Kapsandı |
| FR-086 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-039 | Kapsandı |
| FR-087 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-040 | Kapsandı |
| FR-088 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-041 | Kapsandı |
| FR-089 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-042 | Kapsandı |
| FR-090 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-043 | Kapsandı |
| FR-091 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-044 | Kapsandı |
| FR-092 | M5 İşlem Yönetimi | BRQ-005 | M | MVP | US-044 | Kapsandı |
| FR-093 | M5 İşlem Yönetimi | BRQ-005 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-100 | M6 Doküman Yönetimi | BRQ-006 | M | MVP | US-045 | Kapsandı |
| FR-101 | M6 Doküman Yönetimi | BRQ-006 | M | MVP | US-045 | Kapsandı |
| FR-102 | M6 Doküman Yönetimi | BRQ-006 | M | MVP | US-046 | Kapsandı |
| FR-103 | M6 Doküman Yönetimi | BRQ-006 | M | MVP | US-049 | Kapsandı |
| FR-104 | M6 Doküman Yönetimi | BRQ-006 | S | MVP | US-049 | Kapsandı |
| FR-105 | M6 Doküman Yönetimi | BRQ-006 | M | MVP | US-047 | Kapsandı |
| FR-106 | M6 Doküman Yönetimi | BRQ-006 | M | MVP | US-048 | Kapsandı |
| FR-107 | M6 Doküman Yönetimi | BRQ-006 | S | MVP | US-046 | Kapsandı |
| FR-120 | M7 Ekspertiz Yönetimi | BRQ-007 | M | MVP | US-052 | Kapsandı |
| FR-121 | M7 Ekspertiz Yönetimi | BRQ-007 | M | MVP | US-050 | Kapsandı |
| FR-122 | M7 Ekspertiz Yönetimi | BRQ-007 | M | MVP | US-051 | Kapsandı |
| FR-124 | M7 Ekspertiz Yönetimi | BRQ-007 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-125 | M7 Ekspertiz Yönetimi | BRQ-007 | S | MVP | US-050 | Kapsandı |
| FR-126 | M7 Ekspertiz Yönetimi | BRQ-007 | C | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-140 | M8 Galeri Yönetimi | BRQ-008 | M | MVP | US-012 | Kapsandı |
| FR-141 | M8 Galeri Yönetimi | BRQ-008 | M | MVP | US-013 | Kapsandı |
| FR-142 | M8 Galeri Yönetimi | BRQ-008 | M | MVP | US-015 | Kapsandı |
| FR-143 | M8 Galeri Yönetimi | BRQ-008 | M | MVP | US-061 | Kapsandı |
| FR-144 | M8 Galeri Yönetimi | BRQ-008 | M | MVP | US-062 | Kapsandı |
| FR-145 | M8 Galeri Yönetimi | BRQ-008 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-146 | M8 Galeri Yönetimi | BRQ-008 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-147 | M8 Galeri Yönetimi | BRQ-008 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-148 | M8 Galeri Yönetimi | BRQ-008 | M | MVP | US-063 | Kapsandı |
| FR-160 | M9 AI Araç Asistanı | BRQ-009 | C | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-180 | M10 İşlem Maliyeti Hesaplayıcı | BRQ-010 | M | MVP | US-054 | Kapsandı |
| FR-181 | M10 İşlem Maliyeti Hesaplayıcı | BRQ-010 | M | MVP | US-053 | Kapsandı |
| FR-182 | M10 İşlem Maliyeti Hesaplayıcı | BRQ-010 | M | MVP | US-053 | Kapsandı |
| FR-183 | M10 İşlem Maliyeti Hesaplayıcı | BRQ-010 | M | MVP | US-053 | Kapsandı |
| FR-200 | M11 Bildirim Sistemi | BRQ-011 | M | MVP | US-055 | Kapsandı |
| FR-201 | M11 Bildirim Sistemi | BRQ-011 | M | MVP | US-056 | Kapsandı |
| FR-203 | M11 Bildirim Sistemi | BRQ-011 | M | MVP | US-056 | Kapsandı |
| FR-204 | M11 Bildirim Sistemi | BRQ-011 | M | MVP | US-056 | Kapsandı |
| FR-220 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-011 | Kapsandı |
| FR-221 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-014 | Kapsandı |
| FR-222 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-022 | Kapsandı |
| FR-223 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-057 | Kapsandı |
| FR-224 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-058 | Kapsandı |
| FR-225 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-017 | Kapsandı |
| FR-226 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-059 | Kapsandı |
| FR-227 | M12 Admin Yönetimi | BRQ-012 | M | MVP | US-060 | Kapsandı |
| FR-228 | M12 Admin Yönetimi | BRQ-012 | S | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |
| FR-229 | M12 Admin Yönetimi | BRQ-012 | C | v1.1 | — | MVP sonrası — hikâye ilgili fazda yazılacak |

## 3. Özet

- Toplam FR: **104** · MVP FR: **89** · Hikâyeyle kapsanan MVP FR: **89**
- Kullanıcı hikâyesi: **64** · Kabul kriteri: **154** (+ 6 çapraz kesen AC-X)
- Hikâyesi olmayan MVP FR: **yok**
- Kabul kriteri olmayan hikâye: **yok**
