import { Global, Module } from '@nestjs/common';
import { parseServerEnv, type ServerEnv } from '@otocheck/shared';

export const APP_ENV = Symbol('APP_ENV');
export type AppEnv = ServerEnv;

/** Ortam değişkenleri süreç başında bir kez doğrulanır; hata varsa uygulama başlamaz. */
@Global()
@Module({
  providers: [{ provide: APP_ENV, useFactory: (): AppEnv => parseServerEnv(process.env) }],
  exports: [APP_ENV],
})
export class ConfigModule {}
