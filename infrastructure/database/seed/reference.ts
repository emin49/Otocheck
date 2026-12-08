import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  ROLES,
  type PermissionCode,
  type RoleCode,
} from '@otocheck/shared';
import type { PrismaClient } from '../src/generated/client.js';

/**
 * Referans veri: roller, izinler, varsayılan rol-izin eşlemesi (docs/20 §4.2).
 * Tüm ortamlarda çalışır ve idempotenttir. Mevcut eşlemeleri SİLMEZ; admin
 * panelinden yapılan değişiklikler korunur.
 */
export async function seedReference(
  prisma: PrismaClient,
): Promise<{ roles: number; permissions: number }> {
  for (const [code, def] of Object.entries(PERMISSIONS)) {
    await prisma.permission.upsert({
      where: { code },
      create: { code, description: def.description, orgScoped: def.orgScoped },
      update: { description: def.description, orgScoped: def.orgScoped },
    });
  }
  const perms = await prisma.permission.findMany({ select: { id: true, code: true } });
  const permId = new Map(perms.map((p) => [p.code, p.id]));

  for (const [code, name] of Object.entries(ROLES)) {
    const role = await prisma.role.upsert({
      where: { code },
      create: { code, name },
      update: { name },
    });
    const codes: readonly PermissionCode[] = DEFAULT_ROLE_PERMISSIONS[code as RoleCode];
    await prisma.rolePermission.createMany({
      data: codes.map((c) => ({ roleId: role.id, permissionId: permId.get(c)! })),
      skipDuplicates: true,
    });
  }
  return { roles: Object.keys(ROLES).length, permissions: perms.length };
}
