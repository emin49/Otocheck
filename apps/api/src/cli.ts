import 'reflect-metadata';
import { loadLocalEnv } from './load-env.js';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AuditModule } from './audit/audit.module.js';
import { AuditService } from './audit/audit.service.js';
import { AuthzService } from './auth/authz.service.js';
import { applyStaffRole, parseStaffRoleArgs } from './cli/staff-role.js';
import { ConfigModule } from './config/config.module.js';
import { InfraModule } from './infra/infra.module.js';
import { PrismaService } from './infra/prisma.service.js';

@Module({ imports: [ConfigModule, InfraModule, AuditModule], providers: [AuthzService] })
class CliModule {}

/** Operatör komutları. Şimdilik: `admin:role` (personel rolü ata/kaldır). */
async function main(): Promise<void> {
  loadLocalEnv();
  process.env.OTOCHECK_PROCESS ??= 'cli';
  const cmd = parseStaffRoleArgs(process.argv.slice(2));
  const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error'] });
  try {
    const result = await applyStaffRole(
      {
        prisma: app.get(PrismaService),
        authz: app.get(AuthzService),
        audit: app.get(AuditService),
      },
      cmd,
    );
    const text = { granted: 'Rol atandı', revoked: 'Rol kaldırıldı', unchanged: 'Değişiklik yok' };
    process.stdout.write(`${text[result]}: ${cmd.role}\n`);
  } finally {
    await app.close();
  }
}

main().catch((err: unknown) => {
  process.stderr.write(`${(err as Error).message}\n`);
  process.exitCode = 1;
});
