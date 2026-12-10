import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { buildLoggerParams } from '../common/logging/logger.config.js';
import { APP_ENV, type AppEnv, ConfigModule } from '../config/config.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { InfraModule } from '../infra/infra.module.js';
import { ListingImageProcessorService } from '../media/listing-image-processor.service.js';
import { MEDIA_QUEUE } from '../media/media.constants.js';
import { MediaProcessor } from '../media/media.processor.js';
import { SYSTEM_QUEUE, SystemProcessor } from './system.processor.js';

/** Worker süreci: HTTP sunmaz; aynı imajdan farklı giriş noktasıyla çalışır (ADR-001). */
@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({ inject: [APP_ENV], useFactory: buildLoggerParams }),
    InfraModule,
    AuditModule,
    BullModule.forRootAsync({
      inject: [APP_ENV],
      useFactory: (env: AppEnv) => ({
        connection: { url: env.REDIS_URL, maxRetriesPerRequest: null },
        prefix: 'otc',
      }),
    }),
    BullModule.registerQueue({ name: SYSTEM_QUEUE }, { name: MEDIA_QUEUE }),
  ],
  providers: [SystemProcessor, MediaProcessor, ListingImageProcessorService],
})
export class WorkerModule {}
