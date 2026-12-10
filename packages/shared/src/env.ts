import { z } from 'zod';

/** "true"/"false"/"1"/"0" metnini boolean'a çevirir (z.coerce.boolean "false"u true yapar). */
const boolString = (def: boolean) =>
  z
    .enum(['true', 'false', '1', '0'])
    .default(def ? 'true' : 'false')
    .transform((v) => v === 'true' || v === '1');

const port = z.coerce.number().int().min(1).max(65535);

export const NODE_ENVS = ['development', 'test', 'production'] as const;

/** API ve worker süreçlerinin ortam değişkenleri. Eksik/yanlış değerde süreç başlamaz. */
export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(NODE_ENVS).default('development'),
    APP_ENV: z.enum(['local', 'test', 'staging', 'production']).default('local'),
    API_PORT: port.default(4000),
    LOG_LEVEL: z
      .enum(['silent', 'fatal', 'error', 'warn', 'info', 'debug', 'trace'])
      .default('info'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().min(1).default('us-east-1'),
    S3_BUCKET: z.string().min(3),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    S3_FORCE_PATH_STYLE: boolString(false),
    // Tarayıcının presigned URL ile eriştiği adres (ADR-017). Boşsa S3_ENDPOINT kullanılır.
    S3_PUBLIC_ENDPOINT: z
      .string()
      .optional()
      .transform((v) => v || undefined)
      .pipe(z.url().optional()),
    // Yüklenen dosyaların zararlı yazılım taraması (docs/20 §9). Üretimde clamav zorunlu;
    // yerelde ClamAV imzaları büyük olduğundan varsayılan kapalıdır ve kayıtta SKIPPED işaretlenir.
    MALWARE_SCANNER: z.enum(['clamav', 'disabled']).default('disabled'),
    CLAMAV_HOST: z.string().min(1).default('localhost'),
    CLAMAV_PORT: port.default(3310),
    WEB_ORIGIN: z.url(),
    SWAGGER_ENABLED: boolString(false),
    PUBLIC_LISTINGS_ENABLED: boolString(false),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
    // Kimlik doğrulama (docs/20 §3). Ed25519 özel anahtarı, PKCS#8 PEM'in base64 hâli.
    // Yerel/test ortamında boş bırakılırsa süreç başında geçici anahtar üretilir.
    JWT_PRIVATE_KEY: z
      .string()
      .optional()
      .transform((v) => v || undefined),
    JWT_ISSUER: z.string().min(1).default('otocheck'),
    // Alan şifreleme (vergi no, telefon — docs/20 §5). HKDF ile şifreleme ve
    // blind index anahtarları türetilir. Değiştirilirse mevcut veri okunamaz.
    FIELD_ENCRYPTION_KEY: z.string().min(32, 'En az 32 karakter olmalı'),
    COOKIE_SECURE: boolString(false),
    // E-posta: smtp (Mailpit/gerçek sağlayıcı) veya memory (yalnızca test).
    MAIL_TRANSPORT: z.enum(['smtp', 'memory']).default('smtp'),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).default('smtp://localhost:1025'),
    MAIL_FROM: z.string().min(3).default('OTOCHECK <no-reply@otocheck.local>'),
  })
  .superRefine((env, ctx) => {
    if (env.APP_ENV === 'production') {
      if (env.SWAGGER_ENABLED) {
        ctx.addIssue({
          code: 'custom',
          path: ['SWAGGER_ENABLED'],
          message: 'Üretimde Swagger kapalı olmalı',
        });
      }
      if (!env.JWT_PRIVATE_KEY) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_PRIVATE_KEY'],
          message: 'Üretimde JWT imza anahtarı zorunlu',
        });
      }
      if (!env.COOKIE_SECURE) {
        ctx.addIssue({
          code: 'custom',
          path: ['COOKIE_SECURE'],
          message: "Üretimde cookie'ler Secure olmalı",
        });
      }
      if (env.MALWARE_SCANNER !== 'clamav') {
        ctx.addIssue({
          code: 'custom',
          path: ['MALWARE_SCANNER'],
          message: 'Üretimde yüklenen dosyalar ClamAV ile taranmalı',
        });
      }
      if (env.MAIL_TRANSPORT !== 'smtp') {
        ctx.addIssue({
          code: 'custom',
          path: ['MAIL_TRANSPORT'],
          message: 'Üretimde e-posta SMTP ile gönderilmeli',
        });
      }
      for (const key of ['S3_SECRET_ACCESS_KEY', 'DATABASE_URL', 'FIELD_ENCRYPTION_KEY'] as const) {
        if (/local_dev/.test(env[key])) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'Üretimde yerel geliştirme kimlik bilgisi kullanılamaz',
          });
        }
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {
  constructor(readonly issues: { path: string; message: string }[]) {
    super(
      'Ortam değişkenleri geçersiz:\n' +
        issues.map((i) => `  - ${i.path}: ${i.message}`).join('\n'),
    );
    this.name = 'EnvValidationError';
  }
}

/** Değerleri asla hata mesajına koymaz; yalnızca anahtar ve sorun. */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return result.data;
}
