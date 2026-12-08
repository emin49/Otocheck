import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createPrismaClient, type PrismaClient } from '@otocheck/database';
import { APP_ENV, type AppEnv } from '../config/config.module.js';

/**
 * Prisma istemcisi (RLS'ye tabi otocheck_app rolü). Tenant tablolarına erişim
 * `withTenantContext(prisma.client, ctx, fn)` üzerinden yapılmalıdır (ADR-004).
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: PrismaClient;

  constructor(@Inject(APP_ENV) env: AppEnv) {
    this.client = createPrismaClient({
      connectionString: env.DATABASE_URL,
      applicationName: `otocheck-${process.env.OTOCHECK_PROCESS ?? 'api'}`,
    });
  }

  async ping(): Promise<void> {
    await this.client.$queryRaw`SELECT 1`;
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
