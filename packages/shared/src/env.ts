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
    WEB_ORIGIN: z.url(),
    SWAGGER_ENABLED: boolString(false),
    PUBLIC_LISTINGS_ENABLED: boolString(false),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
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
      for (const key of ['S3_SECRET_ACCESS_KEY', 'DATABASE_URL'] as const) {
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
