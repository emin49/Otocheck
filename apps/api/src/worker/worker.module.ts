import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { buildLoggerParams } from '../common/logging/logger.config.js';
import { APP_ENV, type AppEnv, ConfigModule } from '../config/config.module.js';
import { InfraModule } from '../infra/infra.module.js';
import { SYSTEM_QUEUE, SystemProcessor } from './system.processor.js';

/** Worker süreci: HTTP sunmaz; aynı imajdan farklı giriş noktasıyla çalışır (ADR-001). */
@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({ inject: [APP_ENV], useFactory: buildLoggerParams }),
    InfraModule,
    BullModule.forRootAsync({
      inject: [APP_ENV],
      useFactory: (env: AppEnv) => ({
        connection: { url: env.REDIS_URL, maxRetriesPerRequest: null },
        prefix: 'otc',
      }),
    }),
    BullModule.registerQueue({ name: SYSTEM_QUEUE }),
  ],
  providers: [SystemProcessor],
})
export class WorkerModule {}
