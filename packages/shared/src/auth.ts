import { z } from 'zod';

/**
 * Kimlik doğrulama istek şemaları (docs/19 §5.1, docs/20 §3). Web ve API aynı
 * şemaları kullanır; nihai doğrulama her zaman sunucudadır.
 */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

/**
 * Yaygın parola listesi — ilk sürüm, kısa yerleşik liste. Kapsamlı liste
 * (ör. ihlal veri setinden türetilmiş) ileride ayrı dosyadan yüklenecek.
 */
const COMMON_PASSWORDS = new Set([
  '1234567890',
  '12345678910',
  '0123456789',
  '1111111111',
  '0000000000',
  'qwertyuiop',
  'qwerty1234',
  'qwerty123456',
  'password12',
  'password123',
  'password1234',
  'parola1234',
  'parola12345',
  'sifre12345',
  'şifre12345',
  'asdfghjkl1',
  'iloveyou12',
  'abc1234567',
  'galatasaray',
  'fenerbahce',
  'besiktas1903',
  'trabzonspor',
  'otocheck123',
  'otocheck1234',
]);

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Parola en az ${PASSWORD_MIN} karakter olmalı`)
  .max(PASSWORD_MAX, `Parola en fazla ${PASSWORD_MAX} karakter olabilir`)
  .refine((p) => !COMMON_PASSWORDS.has(p.toLocaleLowerCase('tr-TR')), {
    message: 'Bu parola çok yaygın; daha güçlü bir parola seçin',
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Geçerli bir e-posta adresi girin').max(254));

const personName = z.string().trim().min(1).max(80);

export const ACCOUNT_TYPES = ['INDIVIDUAL', 'CORPORATE'] as const;

export const registerSchema = z.strictObject({
  accountType: z.enum(ACCOUNT_TYPES),
  email: emailSchema,
  password: passwordSchema,
  firstName: personName,
  lastName: personName,
  consents: z.strictObject({
    // AC-002: aydınlatma metninin okunduğu onayı ve kullanım koşulları zorunlu.
    kvkkNotice: z.literal(true, 'Aydınlatma metnini onaylamanız gerekiyor'),
    termsOfUse: z.literal(true, 'Kullanım koşullarını kabul etmeniz gerekiyor'),
    // AC-004: isteğe bağlı; işaretsizse granted=false kaydedilir.
    commercialMessage: z.boolean().default(false),
  }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email: emailSchema,
  // Girişte politika uygulanmaz (eski parolalar); yalnızca boyut sınırı.
  password: z.string().min(1).max(PASSWORD_MAX),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const tokenSchema = z.strictObject({ token: z.string().min(20).max(200) });

export const forgotPasswordSchema = z.strictObject({ email: emailSchema });

export const resetPasswordSchema = z.strictObject({
  token: z.string().min(20).max(200),
  newPassword: passwordSchema,
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(PASSWORD_MAX),
  newPassword: passwordSchema,
});

/** Cookie adları — web ve API ortak (ADR-023). */
export const AUTH_COOKIES = {
  access: 'otc_at',
  refresh: 'otc_rt',
  csrf: 'otc_csrf',
} as const;
export const CSRF_HEADER = 'x-csrf-token';
