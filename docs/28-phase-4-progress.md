# 28 — Faz 4 İlerleme Raporu (MVP çekirdek)

> Faz 4 epikler hâlinde, dikey dilimlerle ilerler (docs/24). Bu belge her dilim sonunda güncellenir.
> Durum etiketleri: ✅ uygulandı ve test edildi · 🟡 kısmi · ⏳ planlı.

## Dilim 1 — E-01 Kimlik doğrulama (API) — 2026-12-08

### Tamamlananlar
| Kapsam | Durum | Kanıt |
|---|---|---|
| Kayıt (bireysel/kurumsal), sürümlü rıza kayıtları, doğrulama e-postası — AC-001…004 | ✅ | `auth.integration.spec.ts` |
| E-posta doğrulama, tek kullanımlık/süreli token — AC-006, AC-007 | ✅ | aynı |
| Giriş, httpOnly cookie'ler, genel hata, kademeli hesap kilidi + audit, askı — AC-011…014 | ✅ | aynı + `unit.auth.spec.ts` |
| Refresh rotasyonu, yeniden kullanımda aile iptali — AC-019 | ✅ | aynı |
| Çıkış, oturum listesi/sonlandırma — AC-015, AC-018 | ✅ | aynı |
| Parola sıfırlama (her zaman 202, tüm oturumlar iptal) — AC-016, AC-017 | ✅ | aynı |
| Parola değiştirme (`POST /me/password/change`) | 🟡 | uygulandı; entegrasyon testi Dilim 2'de |
| PolicyGuard: kimlik + izin + CSRF + tokenVersion + Redis yetki önbelleği (ADR-019, ADR-023) | ✅ | `unit.auth.spec.ts` yetki matrisi |
| Argon2id (m=19456, t=2, p=1), EdDSA JWT | ✅ | hash formatı testte doğrulanır |
| Rıza belgeleri seed'i | 🟡 | **TASLAK** metinler (`0.1-taslak`); hukuki onaylı metin bekleniyor |

### Uç noktalar
`POST /auth/register`, `/auth/email/verify`, `/auth/email/resend`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/password/forgot`, `/auth/password/reset`; `GET /me`, `POST /me/password/change`, `GET /me/sessions`, `DELETE /me/sessions/{id}`, `DELETE /me/sessions`.

### Testler
- Unit: shared 25, API 31, database 4, web 5.
- Entegrasyon: database 32; API 29, ayrı `otocheck_api_test` veritabanında; 18'i auth testi.
- E2E: 4.
- lint, typecheck, build ve format kontrolleri temiz.
- Gerçek Mailpit ile elle doğrulama yapıldı.

### Bilinen eksikler / sonraki dilimler
- ⏳ **Web arayüzü:**
  - kayıt, giriş, e-posta doğrulama ve parola sıfırlama sayfaları;
  - oturum yönetimi ekranı. Dikey dilimin UI kısmı Dilim 2'de.
- ⏳ **Telefon OTP (US-003):** SMS sağlayıcısı seçimi gerekiyor (OQ). `ACCOUNT_NOT_VERIFIED` kontrolü için `@RequireVerified` dekoratörü eklenecek. Şu an e-postası doğrulanmamış kullanıcı da rol izinlerine sahip.
- ⏳ **Organizasyon (E-01 devamı / FR-140, FR-142):**
  - galeri oluşturma;
  - davet;
  - üye izinleri;
  - org bağlamlı izin kontrolü ve RLS bağlamı.
- ⏳ **E-posta gönderimi:** şu an doğrudan SMTP ile, hata loglanıyor. Outbox + kuyruk ile yeniden deneme planlı.
- ⏳ **Rate limit:** sayaçlar bellekte tutuluyor. Çoklu örnek için Redis'e taşınacak.
- ⏳ **Kilitli hesap yanıtı (429):** hesabın varlığını dolaylı açığa vurabilir. IP bazlı uç limiti ile sınırlandı; risk kaydına eklenecek.
