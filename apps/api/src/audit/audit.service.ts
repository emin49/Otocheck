import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@otocheck/database';
import { PrismaService } from '../infra/prisma.service.js';
import type { ClientInfo } from '../auth/request-user.js';

export interface AuditEntry {
  actorUserId?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  justification?: string;
  client?: ClientInfo;
  correlationId?: string;
}

/** Denetim kaydı (docs/20 §8). Kişisel veri (parola, token, e-posta) yazılmaz. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry, tx?: Prisma.TransactionClient): Promise<void> {
    const db = tx ?? this.prisma.client;
    try {
      await db.auditLog.create({
        data: {
          actorUserId: entry.actorUserId ?? null,
          action: entry.action,
          targetType: entry.targetType,
          targetId: entry.targetId,
          before: entry.before,
          after: entry.after,
          justification: entry.justification,
          ip: entry.client?.ip ?? null,
          userAgent: entry.client?.userAgent ?? null,
          correlationId: entry.correlationId,
        },
      });
    } catch (err) {
      if (tx) throw err;
      this.logger.error({ err: (err as Error).message, action: entry.action }, 'Audit yazılamadı');
    }
  }
}
