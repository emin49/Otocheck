import type { PrismaClient } from './generated/client.js';

/** RLS oturum bağlamı (docs/20 §4.4, ADR-004). */
export interface TenantContext {
  userId: string | null;
  orgIds: readonly string[];
  /** Yalnızca admin servis rolü; çağıran taraf audit kaydı yazmak zorundadır. */
  bypassTenant?: boolean;
}

export type TxClient = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(value: string): void {
  if (!UUID.test(value)) throw new Error('TenantContext: geçersiz UUID');
}

/**
 * Bir interactive transaction açar, RLS değişkenlerini `SET LOCAL` eşdeğeriyle
 * (set_config(..., true)) yalnızca bu transaction için ayarlar ve `fn`'i çalıştırır.
 * Değerler parametre olarak bağlanır; SQL'e string olarak eklenmez.
 */
export async function withTenantContext<T>(
  prisma: PrismaClient,
  ctx: TenantContext,
  fn: (tx: TxClient) => Promise<T>,
  options?: { timeoutMs?: number },
): Promise<T> {
  if (ctx.userId !== null) assertUuid(ctx.userId);
  ctx.orgIds.forEach(assertUuid);
  const orgIds = `{${ctx.orgIds.join(',')}}`;
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT
        set_config('app.user_id', ${ctx.userId ?? ''}, true),
        set_config('app.org_ids', ${orgIds}, true),
        set_config('app.bypass_tenant', ${ctx.bypassTenant ? 'admin' : ''}, true)`;
      return fn(tx);
    },
    { timeout: options?.timeoutMs ?? 10_000 },
  );
}
