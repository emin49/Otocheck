import { Client } from 'pg';
import { createPrismaClient, withTenantContext, type PrismaClient } from '../../src/index.js';
import { TEST_APP_URL, TEST_OWNER_URL } from './db-env.js';

/**
 * Tenant izolasyonu (TC-TEN, ADR-004, docs/20 §4.4). Uygulama, RLS'ye tabi
 * `otocheck_app` rolüyle ve `withTenantContext` yardımcı fonksiyonuyla bağlanır.
 */
const U_DEALER_B = '00000000-0000-7000-9000-000000000003';
const U_SELLER_A = '00000000-0000-7000-9000-000000000002';
const ORG_A = '00000000-0000-7000-9000-0000000000a1';
const ORG_B = '00000000-0000-7000-9000-0000000000b1';
const VEHICLE = '00000000-0000-7000-9000-0000000000c1';
const L_ACTIVE = '00000000-0000-7000-9000-0000000000d1';
const L_DRAFT_A = '00000000-0000-7000-9000-0000000000d2';

const SETUP = `
INSERT INTO users(id,email,password_hash,account_type,status,updated_at) VALUES
 ('${U_SELLER_A}','rls-seller@test.local','x','INDIVIDUAL','ACTIVE',now()),
 ('${U_DEALER_B}','rls-dealerb@test.local','x','CORPORATE','ACTIVE',now());
INSERT INTO organizations(id,type,legal_name,display_name,slug,tax_number_encrypted,tax_number_hash,tax_office,city,district,address_line,updated_at) VALUES
 ('${ORG_A}','DEALER','RLS A','RLS A','rls-a','\\x00','rhA','Kadıköy','İstanbul','Kadıköy','x',now()),
 ('${ORG_B}','DEALER','RLS B','RLS B','rls-b','\\x00','rhB','Çankaya','Ankara','Çankaya','x',now());
INSERT INTO vehicles(id,model_year,mileage_km,fuel_type,transmission,body_type,updated_at) VALUES
 ('${VEHICLE}',2020,74000,'DIESEL','AUTOMATIC','SEDAN',now());
INSERT INTO organization_invitations(id,organization_id,email,member_role,permission_codes,token_hash,invited_by,expires_at) VALUES
 ('00000000-0000-7000-9000-0000000000e1','${ORG_B}','davetli@test.local','EMPLOYEE','{}','rls-invite-hash','${U_DEALER_B}',now() + interval '1 day');
INSERT INTO listings(id,vehicle_id,owner_user_id,organization_id,status,price,updated_at) VALUES
 ('${L_ACTIVE}','${VEHICLE}','${U_SELLER_A}',NULL,'ACTIVE',865000,now()),
 ('${L_DRAFT_A}','${VEHICLE}','${U_SELLER_A}','${ORG_A}','DRAFT',500000,now());
`;

const CLEANUP = `
DELETE FROM listings WHERE id IN ('${L_ACTIVE}','${L_DRAFT_A}');
DELETE FROM vehicles WHERE id = '${VEHICLE}';
DELETE FROM organization_invitations WHERE organization_id = '${ORG_B}';
DELETE FROM organizations WHERE id IN ('${ORG_A}','${ORG_B}');
DELETE FROM users WHERE id IN ('${U_SELLER_A}','${U_DEALER_B}');
`;

describe('RLS tenant izolasyonu', () => {
  const owner = new Client({ connectionString: TEST_OWNER_URL });
  let app: PrismaClient;

  const visibleListingIds = (ctx: Parameters<typeof withTenantContext>[1]) =>
    withTenantContext(app, ctx, (tx) =>
      tx.listing.findMany({ where: { id: { in: [L_ACTIVE, L_DRAFT_A] } }, select: { id: true } }),
    ).then((rows) => rows.map((r) => r.id).sort());

  beforeAll(async () => {
    await owner.connect();
    await owner.query(SETUP);
    app = createPrismaClient({ connectionString: TEST_APP_URL, maxConnections: 2 });
  });

  afterAll(async () => {
    await app.$disconnect();
    await owner.query(CLEANUP);
    await owner.end();
  });

  it('davet satırı üye olmayana görünmez; app_invitation_org yalnızca token hash ile org kimliği verir', async () => {
    const hidden = await withTenantContext(app, { userId: U_SELLER_A, orgIds: [] }, (tx) =>
      tx.organizationInvitation.findMany({ where: { tokenHash: 'rls-invite-hash' } }),
    );
    expect(hidden).toEqual([]);
    const [hit] = await app.$queryRaw<
      { org: string | null }[]
    >`SELECT app_invitation_org('rls-invite-hash') AS org`;
    expect(hit?.org).toBe(ORG_B);
    const [miss] = await app.$queryRaw<
      { org: string | null }[]
    >`SELECT app_invitation_org('yanlis') AS org`;
    expect(miss?.org).toBeNull();
  });

  it('uygulama rolü RLS bypass yetkisine sahip değildir', async () => {
    const rows = await app.$queryRaw<{ rolbypassrls: boolean; rolsuper: boolean }[]>`
      SELECT rolbypassrls, rolsuper FROM pg_roles WHERE rolname = current_user`;
    expect(rows[0]).toEqual({ rolbypassrls: false, rolsuper: false });
  });

  it('TC-TEN-001 B galerisi A galerisinin DRAFT ilanını göremez', async () => {
    expect(await visibleListingIds({ userId: U_DEALER_B, orgIds: [ORG_B] })).toEqual([L_ACTIVE]);
  });

  it('A galerisi üyesi kendi DRAFT ilanını görür', async () => {
    expect(await visibleListingIds({ userId: U_SELLER_A, orgIds: [ORG_A] })).toEqual(
      [L_ACTIVE, L_DRAFT_A].sort(),
    );
  });

  it('bağlamsız (anonim) istek yalnızca herkese açık ilanları görür', async () => {
    expect(await visibleListingIds({ userId: null, orgIds: [] })).toEqual([L_ACTIVE]);
  });

  it("bağlam yalnızca kendi transaction'ında geçerlidir (SET LOCAL sızmaz)", async () => {
    await visibleListingIds({ userId: U_SELLER_A, orgIds: [ORG_A] });
    // Aynı havuz bağlantısı yeniden kullanılsa bile önceki bağlam taşınmamalı.
    const leaked = await app.listing.findMany({ where: { id: L_DRAFT_A } });
    expect(leaked).toEqual([]);
  });

  it('TC-TEN-002 B galerisi A adına ilan ekleyemez', async () => {
    await expect(
      withTenantContext(app, { userId: U_DEALER_B, orgIds: [ORG_B] }, (tx) =>
        tx.listing.create({
          data: { vehicleId: VEHICLE, ownerUserId: U_DEALER_B, organizationId: ORG_A },
        }),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it('admin bypass yalnızca açıkça istendiğinde çalışır', async () => {
    expect(await visibleListingIds({ userId: null, orgIds: [], bypassTenant: true })).toEqual(
      [L_ACTIVE, L_DRAFT_A].sort(),
    );
  });

  it('geçersiz bağlam değerleri reddedilir (enjeksiyon koruması)', async () => {
    await expect(
      withTenantContext(app, { userId: null, orgIds: [`${ORG_A}}','{${ORG_B}`] }, async () => 1),
    ).rejects.toThrow(/geçersiz UUID/);
  });

  it('NFR-042 audit_logs uygulama rolüyle güncellenemez/silinemez', async () => {
    await expect(app.$executeRaw`UPDATE audit_logs SET action = 'x'`).rejects.toThrow(
      /permission denied/i,
    );
    await expect(app.$executeRaw`DELETE FROM audit_logs`).rejects.toThrow(/permission denied/i);
  });
});

describe('Ayrıcalık envanteri', () => {
  const owner = new Client({ connectionString: TEST_OWNER_URL });
  beforeAll(() => owner.connect());
  afterAll(() => owner.end());

  const APPEND_ONLY = [
    'audit_logs',
    'document_access_logs',
    'transaction_status_history',
    'listing_status_history',
    'listing_price_history',
    'consents',
  ];

  it('her tabloda uygulama rolünün SELECT yetkisi vardır', async () => {
    const { rows } = await owner.query<{ table_name: string }>(`
      SELECT c.relname AS table_name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> '_prisma_migrations'
        AND NOT has_table_privilege('otocheck_app', c.oid, 'SELECT')`);
    expect(rows).toEqual([]);
  });

  it('append-only tablolarda UPDATE/DELETE yetkisi yoktur', async () => {
    const { rows } = await owner.query<{ t: string; upd: boolean; del: boolean }>(
      `SELECT t, has_table_privilege('otocheck_app', t, 'UPDATE') AS upd,
              has_table_privilege('otocheck_app', t, 'DELETE') AS del
       FROM unnest($1::text[]) AS t`,
      [APPEND_ONLY],
    );
    expect(rows.filter((r) => r.upd || r.del)).toEqual([]);
  });
});
