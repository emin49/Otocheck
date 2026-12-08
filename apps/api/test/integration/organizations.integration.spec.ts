import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaService } from '../../src/infra/prisma.service.js';
import { createTestApp } from './test-app.js';
import { fakeVkn, lastMailTo, signUp, type SignedIn, tokenFrom, uniqueEmail } from './helpers.js';

/** Organizasyon (galeri) API'si — docs/12 AC-027, 028, 033, 035, 036; docs/20 §4.1 katman 3. */
let app: NestExpressApplication;
let prisma: PrismaService;

function orgBody(taxNumber = fakeVkn()) {
  return {
    legalName: 'Demo Otomotiv Ticaret Ltd. Şti.',
    displayName: 'Demo Otomotiv',
    taxNumber,
    taxOffice: 'Kadıköy',
    city: 'İstanbul',
    district: 'Kadıköy',
    addressLine: 'Örnek Cad. No: 1',
  };
}

async function createOrg(owner: SignedIn, taxNumber?: string) {
  const res = await owner.agent
    .post('/api/v1/organizations')
    .set('x-csrf-token', owner.csrf)
    .send(orgBody(taxNumber))
    .expect(201);
  return res.body as {
    id: string;
    taxNumberMasked: string;
    verificationStatus: string;
    slug: string;
  };
}

/** Sahip bir galeri ve davetle katılmış bir çalışan. */
async function orgWithEmployee(permissions: string[] = ['org.listings.manage']) {
  const owner = await signUp(app, { accountType: 'CORPORATE' });
  const org = await createOrg(owner);
  const email = uniqueEmail('calisan');
  await owner.agent
    .post(`/api/v1/organizations/${org.id}/invitations`)
    .set('x-csrf-token', owner.csrf)
    .send({ email, permissions })
    .expect(201);
  const token = tokenFrom(lastMailTo(app, email).text);
  const employee = await signUp(app, { email });
  await employee.agent
    .post('/api/v1/organization-invitations/accept')
    .set('x-csrf-token', employee.csrf)
    .send({ token })
    .expect(200);
  const members = await owner.agent.get(`/api/v1/organizations/${org.id}/members`).expect(200);
  const employeeMember = members.body.find((m: { email: string }) => m.email === email);
  return { owner, org, employee, employeeMemberId: employeeMember.id as string };
}

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});

afterAll(async () => {
  await app?.close();
});

describe('Galeri oluşturma (US-012)', () => {
  it('bireysel hesap galeri oluşturamaz; doğrulanmamış kurumsal hesap ACCOUNT_NOT_VERIFIED alır', async () => {
    const individual = await signUp(app);
    const r1 = await individual.agent
      .post('/api/v1/organizations')
      .set('x-csrf-token', individual.csrf)
      .send(orgBody())
      .expect(403);
    expect(r1.body.code).toBe('FORBIDDEN');

    const unverified = await signUp(app, { accountType: 'CORPORATE', verify: false });
    const r2 = await unverified.agent
      .post('/api/v1/organizations')
      .set('x-csrf-token', unverified.csrf)
      .send(orgBody())
      .expect(403);
    expect(r2.body.code).toBe('ACCOUNT_NOT_VERIFIED');
  });

  it('AC-027: PENDING galeri oluşur, oluşturan ADMIN olur; vergi no şifreli ve maskeli', async () => {
    const owner = await signUp(app, { accountType: 'CORPORATE' });
    const taxNumber = fakeVkn();
    const org = await createOrg(owner, taxNumber);
    expect(org.verificationStatus).toBe('PENDING');
    expect(org.taxNumberMasked).toBe(`••••••••${taxNumber.slice(-2)}`);
    expect(JSON.stringify(org)).not.toContain(taxNumber);

    const row = await prisma.client.organization.findUniqueOrThrow({ where: { id: org.id } });
    expect(Buffer.from(row.taxNumberEncrypted).toString('latin1')).not.toContain(taxNumber);
    expect(row.taxNumberHash).not.toContain(taxNumber);

    const me = await owner.agent.get('/api/v1/me').expect(200);
    expect(me.body.memberships).toEqual([
      expect.objectContaining({
        organizationId: org.id,
        displayName: 'Demo Otomotiv',
        memberRole: 'ADMIN',
        permissions: expect.arrayContaining(['org.members.manage', 'org.price.change']),
      }),
    ]);
    // Org izinleri platform izni olarak sızmaz (yalnızca üyelik bağlamında).
    expect(me.body.permissions).not.toContain('org.members.manage');
  });

  it('AC-028: aynı vergi no ikinci galeride kullanılamaz (INV-O02)', async () => {
    const taxNumber = fakeVkn();
    await createOrg(await signUp(app, { accountType: 'CORPORATE' }), taxNumber);
    const other = await signUp(app, { accountType: 'CORPORATE' });
    const res = await other.agent
      .post('/api/v1/organizations')
      .set('x-csrf-token', other.csrf)
      .send(orgBody(taxNumber))
      .expect(409);
    expect(res.body.code).toBe('ORGANIZATION_ALREADY_EXISTS');
  });

  it('geçersiz vergi no 400; aynı adlı galeriler farklı kısa ad alır', async () => {
    const owner = await signUp(app, { accountType: 'CORPORATE' });
    const bad = await owner.agent
      .post('/api/v1/organizations')
      .set('x-csrf-token', owner.csrf)
      .send(orgBody('1234567891'))
      .expect(400);
    expect(bad.body.errors[0].field).toBe('taxNumber');
    const a = await createOrg(owner);
    const b = await createOrg(owner);
    expect(a.slug).not.toBe(b.slug);
  });
});

describe('Organizasyon bağlamlı yetki', () => {
  it('üye olmayan kullanıcıya galeri 404 görünür; üye görür', async () => {
    const owner = await signUp(app, { accountType: 'CORPORATE' });
    const org = await createOrg(owner);
    const stranger = await signUp(app);
    const res = await stranger.agent.get(`/api/v1/organizations/${org.id}`).expect(404);
    expect(res.body.code).toBe('NOT_FOUND');
    await stranger.agent.get(`/api/v1/organizations/${org.id}/members`).expect(404);
    await owner.agent.get(`/api/v1/organizations/${org.id}`).expect(200);
  });

  it('profil güncelleme org.settings.manage ister; ticari unvan değiştirilemez', async () => {
    const { owner, org, employee } = await orgWithEmployee();
    await employee.agent
      .patch(`/api/v1/organizations/${org.id}`)
      .set('x-csrf-token', employee.csrf)
      .send({ displayName: 'Ele Geçirildi' })
      .expect(403);
    await owner.agent
      .patch(`/api/v1/organizations/${org.id}`)
      .set('x-csrf-token', owner.csrf)
      .send({ legalName: 'Yeni Unvan' })
      .expect(400);
    const ok = await owner.agent
      .patch(`/api/v1/organizations/${org.id}`)
      .set('x-csrf-token', owner.csrf)
      .send({ displayName: 'Demo Otomotiv Kadıköy' })
      .expect(200);
    expect(ok.body.displayName).toBe('Demo Otomotiv Kadıköy');
  });
});

describe('Ekip yönetimi (US-015)', () => {
  it('AC-033: davet e-postası gider; kabulde üyelik ACTIVE ve izinler atanır', async () => {
    const { org, employee } = await orgWithEmployee(['org.listings.manage', 'org.offers.respond']);
    const me = await employee.agent.get('/api/v1/me').expect(200);
    expect(me.body.memberships).toEqual([
      expect.objectContaining({
        organizationId: org.id,
        memberRole: 'EMPLOYEE',
        permissions: expect.arrayContaining(['org.listings.manage', 'org.offers.respond']),
      }),
    ]);
    expect(me.body.memberships[0].permissions).not.toContain('org.price.change');
    // Çalışan ekibi göremez (org.members.read yok)
    await employee.agent.get(`/api/v1/organizations/${org.id}/members`).expect(403);
    await employee.agent.get(`/api/v1/organizations/${org.id}`).expect(200);
  });

  it('davet başka e-posta adresine aitse kabul edilemez; token tek kullanımlık', async () => {
    const owner = await signUp(app, { accountType: 'CORPORATE' });
    const org = await createOrg(owner);
    const invited = uniqueEmail('davetli');
    await owner.agent
      .post(`/api/v1/organizations/${org.id}/invitations`)
      .set('x-csrf-token', owner.csrf)
      .send({ email: invited })
      .expect(201);
    const token = tokenFrom(lastMailTo(app, invited).text);
    const intruder = await signUp(app);
    const res = await intruder.agent
      .post('/api/v1/organization-invitations/accept')
      .set('x-csrf-token', intruder.csrf)
      .send({ token })
      .expect(403);
    expect(res.body.code).toBe('FORBIDDEN');

    const real = await signUp(app, { email: invited });
    await real.agent
      .post('/api/v1/organization-invitations/accept')
      .set('x-csrf-token', real.csrf)
      .send({ token })
      .expect(200);
    await real.agent
      .post('/api/v1/organization-invitations/accept')
      .set('x-csrf-token', real.csrf)
      .send({ token })
      .expect(400);
  });

  it('atanamaz izin (org.members.manage) davette reddedilir; mevcut üyeye davet 409', async () => {
    const { owner, org, employee } = await orgWithEmployee();
    await owner.agent
      .post(`/api/v1/organizations/${org.id}/invitations`)
      .set('x-csrf-token', owner.csrf)
      .send({ email: uniqueEmail(), permissions: ['org.members.manage'] })
      .expect(400);
    const dup = await owner.agent
      .post(`/api/v1/organizations/${org.id}/invitations`)
      .set('x-csrf-token', owner.csrf)
      .send({ email: employee.email })
      .expect(409);
    expect(dup.body.code).toBe('MEMBER_ALREADY_EXISTS');
  });

  it('izin değişikliği anında etkili olur', async () => {
    const { owner, org, employee, employeeMemberId } = await orgWithEmployee([
      'org.listings.manage',
    ]);
    await owner.agent
      .patch(`/api/v1/organizations/${org.id}/members/${employeeMemberId}`)
      .set('x-csrf-token', owner.csrf)
      .send({ permissions: ['org.price.change'] })
      .expect(204);
    const me = await employee.agent.get('/api/v1/me').expect(200);
    expect(me.body.memberships[0].permissions).toEqual(['org.price.change']);
  });

  it('AC-035: tek ADMIN kendi üyeliğini sonlandıramaz (INV-O01)', async () => {
    const owner = await signUp(app, { accountType: 'CORPORATE' });
    const org = await createOrg(owner);
    const members = await owner.agent.get(`/api/v1/organizations/${org.id}/members`).expect(200);
    const res = await owner.agent
      .delete(`/api/v1/organizations/${org.id}/members/${members.body[0].id}`)
      .set('x-csrf-token', owner.csrf)
      .expect(409);
    expect(res.body.code).toBe('LAST_ADMIN');
  });

  it('AC-036: üyeliği sonlandırılan çalışan org kaynağına anında erişemez', async () => {
    const { owner, org, employee, employeeMemberId } = await orgWithEmployee();
    await employee.agent.get(`/api/v1/organizations/${org.id}`).expect(200);
    await owner.agent
      .delete(`/api/v1/organizations/${org.id}/members/${employeeMemberId}`)
      .set('x-csrf-token', owner.csrf)
      .expect(204);
    await employee.agent.get(`/api/v1/organizations/${org.id}`).expect(404);
    const me = await employee.agent.get('/api/v1/me').expect(200);
    expect(me.body.memberships).toEqual([]);
  });

  it('davet geri alınabilir; geri alınan davet kabul edilemez', async () => {
    const owner = await signUp(app, { accountType: 'CORPORATE' });
    const org = await createOrg(owner);
    const email = uniqueEmail();
    const inv = await owner.agent
      .post(`/api/v1/organizations/${org.id}/invitations`)
      .set('x-csrf-token', owner.csrf)
      .send({ email })
      .expect(201);
    const inviteToken = tokenFrom(lastMailTo(app, email).text);
    const list = await owner.agent.get(`/api/v1/organizations/${org.id}/invitations`).expect(200);
    expect(list.body.map((i: { id: string }) => i.id)).toContain(inv.body.id);
    await owner.agent
      .delete(`/api/v1/organizations/${org.id}/invitations/${inv.body.id}`)
      .set('x-csrf-token', owner.csrf)
      .expect(204);
    const user = await signUp(app, { email });
    await user.agent
      .post('/api/v1/organization-invitations/accept')
      .set('x-csrf-token', user.csrf)
      .send({ token: inviteToken })
      .expect(400);
  });
});
