import { loginSchema, passwordSchema, registerSchema } from '../src/auth.js';

describe('auth şemaları (docs/20 §3)', () => {
  it('parola politikası: 10–128 karakter, yaygın parola reddi, kompozisyon kuralı yok', () => {
    expect(passwordSchema.safeParse('kısaparola').success).toBe(true); // 10 karakter, yalnız harf
    expect(passwordSchema.safeParse('kisa').success).toBe(false);
    expect(passwordSchema.safeParse('x'.repeat(129)).success).toBe(false);
    expect(passwordSchema.safeParse('Password123').success).toBe(false);
  });

  it('kayıt: KVKK ve kullanım koşulları zorunlu, ticari ileti varsayılan false', () => {
    const base = {
      accountType: 'INDIVIDUAL',
      email: '  Ali@Ornek.TEST ',
      password: 'uzun-ve-guclu-parola',
      firstName: 'Ali',
      lastName: 'Veli',
    };
    const ok = registerSchema.parse({ ...base, consents: { kvkkNotice: true, termsOfUse: true } });
    expect(ok.email).toBe('ali@ornek.test');
    expect(ok.consents.commercialMessage).toBe(false);
    expect(
      registerSchema.safeParse({ ...base, consents: { kvkkNotice: false, termsOfUse: true } })
        .success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        ...base,
        consents: { kvkkNotice: true, termsOfUse: true },
        role: 'PLATFORM_ADMIN',
      }).success,
    ).toBe(false); // bilinmeyen alan (yetki yükseltme denemesi) reddedilir
  });

  it('giriş: parola politikası uygulanmaz, boyut sınırı uygulanır', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x'.repeat(200) }).success).toBe(
      false,
    );
  });
});
