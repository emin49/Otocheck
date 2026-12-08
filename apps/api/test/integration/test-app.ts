import path from 'node:path';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/bootstrap.js';
import { API_TEST_APP_URL } from './global-setup.js';

/**
 * Yerel Docker servislerine (pnpm infra:up) karşı gerçek uygulamayı başlatır.
 * Değerler kök .env.example dosyasından okunur; testler gizli bilgi gerektirmez.
 */
export function loadTestEnv(overrides: Record<string, string> = {}): void {
  process.loadEnvFile(path.resolve(import.meta.dirname, '../../../../.env.example'));
  Object.assign(process.env, {
    APP_ENV: 'test',
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    SWAGGER_ENABLED: 'false',
    S3_BUCKET: 'otocheck-test',
    DATABASE_URL: API_TEST_APP_URL,
    MAIL_TRANSPORT: 'memory',
    JWT_PRIVATE_KEY: '',
    ...overrides,
  });
}

export async function createTestApp(
  overrides: Record<string, string> = {},
  customize?: (
    b: ReturnType<typeof Test.createTestingModule>,
  ) => ReturnType<typeof Test.createTestingModule>,
): Promise<NestExpressApplication> {
  loadTestEnv(overrides);
  let builder = Test.createTestingModule({ imports: [AppModule] });
  if (customize) builder = customize(builder);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    bufferLogs: false,
    logger: false,
  });
  configureApp(app);
  await app.init();
  return app;
}
