import { parseArgs } from 'node:util';
import type { AuditService } from '../audit/audit.service.js';
import type { AuthzService } from '../auth/authz.service.js';
import type { PrismaService } from '../infra/prisma.service.js';

/** CLI ile atanabilen personel rolleri; diğer roller kayıt/galeri akışlarından gelir. */
export const STAFF_ROLES = ['PLATFORM_ADMIN', 'SUPPORT_AGENT'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface StaffRoleCommand {
  email: string;
  role: StaffRole;
  revoke: boolean;
}

export function parseStaffRoleArgs(argv: string[]): StaffRoleCommand {
  const { values } = parseArgs({
    args: argv,
    options: {
      email: { type: 'string' },
      role: { type: 'string' },
      revoke: { type: 'boolean', default: false },
    },
    strict: true,
  });
  if (!values.email || !values.role) {
    throw new Error(
      'Kullanım: admin:role --email <e-posta> --role <PLATFORM_ADMIN|SUPPORT_AGENT> [--revoke]',
    );
  }
  if (!(STAFF_ROLES as readonly string[]).includes(values.role)) {
    throw new Error(`Geçersiz rol: ${values.role}. İzin verilenler: ${STAFF_ROLES.join(', ')}`);
  }
  return { email: values.email.trim(), role: values.role as StaffRole, revoke: values.revoke };
}

/**
 * İlk moderatör/admin ataması (FR-220 admin ekranı gelene kadar). Yalnızca sunucuya
 * erişimi olan operatör çalıştırabilir; varsayılan admin hesabı veya parolası yoktur.
 * Değişiklik denetim kaydına yazılır ve kullanıcının yetki önbelleği anında silinir.
 */
export async function applyStaffRole(
  deps: { prisma: PrismaService; authz: AuthzService; audit: AuditService },
  cmd: StaffRoleCommand,
): Promise<'granted' | 'revoked' | 'unchanged'> {
  const db = deps.prisma.client;
  const user = await db.user.findFirst({
    where: { email: cmd.email, deletedAt: null },
    select: { id: true, status: true, emailVerifiedAt: true },
  });
  if (!user) throw new Error('Kullanıcı bulunamadı');
  if (!cmd.revoke && (user.status !== 'ACTIVE' || !user.emailVerifiedAt)) {
    throw new Error('Rol yalnızca e-postası doğrulanmış etkin hesaba atanabilir');
  }
  const role = await db.role.findUnique({ where: { code: cmd.role }, select: { id: true } });
  if (!role) throw new Error(`Rol veritabanında yok (seed çalıştırıldı mı?): ${cmd.role}`);

  const key = { userId_roleId: { userId: user.id, roleId: role.id } };
  const existing = await db.userRole.findUnique({ where: key });
  if (cmd.revoke ? !existing : existing) return 'unchanged';
  if (cmd.revoke) await db.userRole.delete({ where: key });
  else await db.userRole.create({ data: { userId: user.id, roleId: role.id } });

  await deps.audit.record({
    actorUserId: null,
    action: cmd.revoke ? 'user.role.revoke' : 'user.role.grant',
    targetType: 'user',
    targetId: user.id,
    after: { role: cmd.role, via: 'cli' },
  });
  await deps.authz.invalidate(user.id);
  return cmd.revoke ? 'revoked' : 'granted';
}
