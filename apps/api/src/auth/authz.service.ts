import { Injectable } from '@nestjs/common';
import { withTenantContext } from '@otocheck/database';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  type PermissionCode,
  type RoleCode,
} from '@otocheck/shared';
import { PrismaService } from '../infra/prisma.service.js';
import { RedisService } from '../infra/redis.service.js';

export interface OrgMembership {
  organizationId: string;
  memberId: string;
  memberRole: 'ADMIN' | 'EMPLOYEE';
  /** Bu organizasyon bağlamında geçerli org izinleri. */
  permissions: PermissionCode[];
}

const isOrgScoped = (p: string) => PERMISSIONS[p as PermissionCode]?.orgScoped === true;

/** Org ADMIN üyesi galeri yöneticisinin tüm org izinlerine sahiptir. */
export const ORG_ADMIN_PERMISSIONS: PermissionCode[] =
  DEFAULT_ROLE_PERMISSIONS.DEALER_ADMIN.filter(isOrgScoped);

export interface AuthzSnapshot {
  userId: string;
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  tokenVersion: number;
  emailVerified: boolean;
  phoneVerified: boolean;
  roles: RoleCode[];
  /** Rollerden gelen platform izinleri; org kapsamlı izinler burada YOK (memberships'te). */
  permissions: PermissionCode[];
  memberships: OrgMembership[];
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
    for (const r of user.roles) {
      for (const p of r.role.permissions) {
        if (!isOrgScoped(p.permission.code)) permissions.add(p.permission.code);
      }
    }
    // organization_members RLS'ye tabidir: kullanıcı yalnızca kendi üyeliklerini görür.
    const members = await withTenantContext(this.prisma.client, { userId, orgIds: [] }, (tx) =>
      tx.organizationMember.findMany({
        where: { userId, status: 'ACTIVE', organization: { deletedAt: null } },
        select: {
          id: true,
          organizationId: true,
          memberRole: true,
          permissions: { select: { permission: { select: { code: true } } } },
        },
      }),
    );
    const snap: AuthzSnapshot = {
      userId: user.id,
      status: user.status,
      tokenVersion: user.tokenVersion,
      emailVerified: user.emailVerifiedAt !== null,
      phoneVerified: user.phoneVerifiedAt !== null,
      roles: user.roles.map((r) => r.role.code as RoleCode),
      permissions: [...permissions] as PermissionCode[],
      memberships: members.map((m) => ({
        organizationId: m.organizationId,
        memberId: m.id,
        memberRole: m.memberRole,
        permissions:
          m.memberRole === 'ADMIN'
            ? ORG_ADMIN_PERMISSIONS
            : (m.permissions.map((p) => p.permission.code).filter(isOrgScoped) as PermissionCode[]),
      })),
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
