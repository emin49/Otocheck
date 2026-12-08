import { Injectable } from '@nestjs/common';
import type { PermissionCode, RoleCode } from '@otocheck/shared';
import { PrismaService } from '../infra/prisma.service.js';
import { RedisService } from '../infra/redis.service.js';

export interface AuthzSnapshot {
  userId: string;
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  tokenVersion: number;
  emailVerified: boolean;
  phoneVerified: boolean;
  roles: RoleCode[];
  /** Rollerden gelen platform izinleri (org izinleri üyelik bağlamında ayrıca değerlendirilir). */
  permissions: PermissionCode[];
}

const SNAPSHOT_TTL_SEC = 60;
const REVOKED_FAMILY_TTL_SEC = 16 * 60; // access token ömrü + pay

/**
 * ADR-019: izinler token'a gömülmez; her istekte Redis önbelleğinden yüklenir.
 * Rol/durum/parola değişikliğinde `invalidate` çağrılır → değişiklik anında etkili.
 */
@Injectable()
export class AuthzService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private key(userId: string): string {
    return `authz:user:${userId}`;
  }

  async snapshot(userId: string): Promise<AuthzSnapshot | null> {
    const cached = await this.redis.client.get(this.key(userId)).catch(() => null);
    if (cached) return JSON.parse(cached) as AuthzSnapshot;

    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        status: true,
        tokenVersion: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        roles: {
          select: {
            role: {
              select: {
                code: true,
                permissions: { select: { permission: { select: { code: true } } } },
              },
            },
          },
        },
      },
    });
    if (!user) return null;
    const permissions = new Set<string>();
    for (const r of user.roles)
      for (const p of r.role.permissions) permissions.add(p.permission.code);
    const snap: AuthzSnapshot = {
      userId: user.id,
      status: user.status,
      tokenVersion: user.tokenVersion,
      emailVerified: user.emailVerifiedAt !== null,
      phoneVerified: user.phoneVerifiedAt !== null,
      roles: user.roles.map((r) => r.role.code as RoleCode),
      permissions: [...permissions] as PermissionCode[],
    };
    await this.redis.client
      .set(this.key(userId), JSON.stringify(snap), 'EX', SNAPSHOT_TTL_SEC)
      .catch(() => undefined);
    return snap;
  }

  async invalidate(userId: string): Promise<void> {
    await this.redis.client.del(this.key(userId));
  }

  /** Çıkış/oturum sonlandırmada access token'ın da anında reddedilmesi için. */
  async markFamilyRevoked(familyIds: string[]): Promise<void> {
    if (!familyIds.length) return;
    const multi = this.redis.client.multi();
    for (const id of familyIds) multi.set(`authz:revoked:${id}`, '1', 'EX', REVOKED_FAMILY_TTL_SEC);
    await multi.exec();
  }

  async isFamilyRevoked(familyId: string): Promise<boolean> {
    return (await this.redis.client.exists(`authz:revoked:${familyId}`)) === 1;
  }
}
