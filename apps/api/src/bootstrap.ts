import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { APP_ENV, type AppEnv } from './config/config.module.js';

export const API_PREFIX = 'api/v1';

/** main.ts ve testler aynı yapılandırmayı kullanır. */
export function configureApp(app: NestExpressApplication): INestApplication {
  const env = app.get<AppEnv>(APP_ENV);
  app.useLogger(app.get(Logger));
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.disable('x-powered-by');
  app.setGlobalPrefix(API_PREFIX);
  app.useBodyParser('json', { limit: '1mb' });
  app.use(cookieParser());
  // API yalnızca JSON döner; içerik politikası en kısıtlayıcı düzeyde.
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'same-origin' },
    }),
  );
  // ADR-020: web aynı origin üzerinden proxy'ler; CORS yalnızca yapılandırılmış origin'e.
  app.enableCors({ origin: [env.WEB_ORIGIN], credentials: true });
  app.enableShutdownHooks();

  if (env.SWAGGER_ENABLED && env.APP_ENV !== 'production') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('OTOCHECK API')
        .setDescription(
          'Kimlik doğrulama: httpOnly cookie + x-csrf-token (ADR-023). Uç nokta kataloğu: docs/19-api-specification.md',
        )
        .setVersion('v1')
        .build(),
    );
    // Swagger UI kendi CSP'sine ihtiyaç duyar; yalnızca üretim dışı ortamda açılır.
    SwaggerModule.setup('api/docs', app, doc, { jsonDocumentUrl: 'api/docs/openapi.json' });
  }
  return app;
}
