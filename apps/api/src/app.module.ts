import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, DiscoveryModule } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { PolicyAuditor } from './common/auth/policy-auditor.js';
import { PolicyGuard } from './common/auth/policy.guard.js';
import { ProblemDetailsFilter } from './common/errors/problem-details.filter.js';
import { buildLoggerParams } from './common/logging/logger.config.js';
import { APP_ENV, type AppEnv, ConfigModule } from './config/config.module.js';
import { AdminModule } from './admin/admin.module.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { HealthModule } from './health/health.module.js';
import { LegalModule } from './legal/legal.module.js';
import { ListingsModule } from './listings/listings.module.js';
import { MailModule } from './mail/mail.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { InfraModule } from './infra/infra.module.js';

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({ inject: [APP_ENV], useFactory: buildLoggerParams }),
    // Genel anonim limit (docs/19 §4): 120 istek/dk/IP. Uç bazlı limitler modüllerde.
    // Not: Faz 3'te bellek içi depolama; çoklu örnekte Redis depolamaya geçilecek (bkz. faz raporu).
    ThrottlerModule.forRootAsync({
      inject: [APP_ENV],
      useFactory: (env: AppEnv) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: env.APP_ENV === 'test' ? 1_000 : 120 }],
      }),
    }),
    DiscoveryModule,
    InfraModule,
    // API yalnızca kuyruğa iş ekler; işleri worker süreci tüketir (ADR-001).
    BullModule.forRootAsync({
      inject: [APP_ENV],
      useFactory: (env: AppEnv) => ({
        connection: { url: env.REDIS_URL, maxRetriesPerRequest: null },
        prefix: 'otc',
      }),
    }),
    MailModule,
    AuditModule,
    AuthModule,
    LegalModule,
    OrganizationsModule,
    CatalogModule,
    ListingsModule,
    AdminModule,
    HealthModule,
  ],
  providers: [
    PolicyAuditor,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: PolicyGuard },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class AppModule {}
