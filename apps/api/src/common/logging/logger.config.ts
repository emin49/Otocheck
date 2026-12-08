import type { Params } from 'nestjs-pino';
import type { AppEnv } from '../../config/config.module.js';
import { resolveRequestId } from '../request/request-id.js';

/**
 * Loglarda ASLA yer almaması gereken alanlar (docs/20 §8, NFR: kişisel veri ve
 * gizli bilgi loglanmaz). Yeni hassas alanlar buraya eklenmelidir.
 */
export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.refreshToken',
  '*.accessToken',
  '*.otp',
  '*.otpCode',
  '*.tcKimlikNo',
  '*.taxNumber',
  '*.plate',
  '*.plateNumber',
  '*.vin',
  '*.chassisNumber',
  '*.phone',
  '*.iban',
];

export function buildLoggerParams(env: AppEnv): Params {
  const pretty = env.APP_ENV === 'local' && process.stdout.isTTY;
  return {
    pinoHttp: {
      level: env.LOG_LEVEL,
      genReqId: resolveRequestId,
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      // Sağlık uçları gürültü üretmesin.
      autoLogging: { ignore: (req) => req.url?.startsWith('/api/v1/health') ?? false },
      serializers: {
        req: (req: { id: string; method: string; url: string }) => ({
          id: req.id,
          method: req.method,
          // Sorgu dizesi kişisel veri içerebilir; loglanmaz.
          url: req.url?.split('?')[0],
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      ...(pretty ? { transport: { target: 'pino-pretty', options: { singleLine: true } } } : {}),
    },
  };
}
