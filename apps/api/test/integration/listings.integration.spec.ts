import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createPrismaClient, type PrismaClient } from '@otocheck/database';
import { DAMAGE_PARTS } from '@otocheck/shared';
import request from 'supertest';
import { API_TEST_OWNER_URL } from './global-setup.js';
import { createOrgFor, orgWithEmployeeFor, signUp, type SignedIn } from './helpers.js';
import { createTestApp } from './test-app.js';

/**
 * Katalog + ilan taslağı API'si — docs/12 AC-037, 038, 040, 041, 045–048, 030; FR-028–030, FR-033.
 * Katalog test verisi sahip (owner) bağlantısıyla eklenir; uygulama RLS'li rolle çalışır.
 */
let app: NestExpressApplication;
let owner: PrismaClient;
let catalog: {
  brandId: string;
  modelId: string;
  trimId: string;
  oldTrimId: string;
  featureIds: string[];
};

const VIN = 'WVWZZZ1KZAW000001';
const PLATE = '34 ABC 123';

const vehicle = (over: Record<string, unknown> = {}) => ({
  trimId: catalog.trimId,
  modelYear: 2021,
  mileageKm: 42000,
  fuelType: 'DIESEL',
  transmission: 'AUTOMATIC',
  bodyType: 'SEDAN',
  ...over,
});

const allOriginal = DAMAGE_PARTS.map((part) => ({ part, state: 'ORIGINAL' }));

async function createDraft(u: SignedIn, body: Record<string, unknown> = { vehicle: vehicle() }) {
  const res = await u.agent.post('/api/v1/listings').set('x-csrf-token', u.csrf).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as { id: string; version: number; status: string };
}

/** Fotoğraf yükleme altyapısı (E-12a) henüz yok; işlenmiş görsel kayıtları doğrudan eklenir. */
async function addReadyImages(listingId: string, n: number) {
  await owner.listingImage.createMany({
    data: Array.from({ length: n }, (_, i) => ({
      listingId,
      storageKey: `test/${listingId}/${i}.jpg`,
      sortOrder: i,
      isCover: i === 0,
      status: 'READY' as const,
    })),
  });
}

async function completeListing(u: SignedIn, id: string) {
  const s = (r: request.Test) => r.set('x-csrf-token', u.csrf);
  await s(u.agent.patch(`/api/v1/listings/${id}`))
    .send({ title: 'Bakımlı aile aracı', price: 1250000, city: 'Ankara', district: 'Çankaya' })
    .expect(200);
  await s(u.agent.put(`/api/v1/listings/${id}/damages`))
    .send({ damages: allOriginal })
    .expect(200);
  await addReadyImages(id, 3);
}

const transition = (u: SignedIn, id: string, to: string, reason?: string) =>
  u.agent
    .post(`/api/v1/listings/${id}/transitions`)
    .set('x-csrf-token', u.csrf)
    .send({ to, ...(reason && { reason }) });

beforeAll(async () => {
  app = await createTestApp();
  owner = createPrismaClient({ connectionString: API_TEST_OWNER_URL, maxConnections: 2 });
  const suffix = randomUUID().slice(0, 8);
  const brand = await owner.brand.create({
    data: { name: `Test Marka ${suffix}`, slug: `test-${suffix}`, isDemo: true },
  });
  const model = await owner.vehicleModel.create({
    data: {
      brandId: brand.id,
      name: 'Test Sedan',
      slug: 'test-sedan',
      bodyType: 'SEDAN',
      isDemo: true,
    },
  });
  const trim = await owner.trim.create({
    data: {
      modelId: model.id,
      name: '1.6 TDI',
      yearFrom: 2018,
      fuelType: 'DIESEL',
      transmission: 'AUTOMATIC',
      isDemo: true,
    },
  });
  const oldTrim = await owner.trim.create({
    data: {
      modelId: model.id,
      name: '1.4 Eski',
      yearFrom: 2008,
      yearTo: 2012,
      fuelType: 'GASOLINE',
      transmission: 'MANUAL',
      isDemo: true,
    },
  });
  await owner.trim.create({
    data: {
      modelId: model.id,
      name: 'Pasif',
      yearFrom: 2018,
      fuelType: 'DIESEL',
      transmission: 'MANUAL',
      isActive: false,
    },
  });
  const features = await Promise.all(
    ['ABS', 'ESP'].map((c) =>
      owner.feature.upsert({
        where: { code: `TEST_${c}` },
        create: { code: `TEST_${c}`, name: c, category: 'SAFETY' },
        update: {},
      }),
    ),
  );
  catalog = {
    brandId: brand.id,
    modelId: model.id,
    trimId: trim.id,
    oldTrimId: oldTrim.id,
    featureIds: features.map((f) => f.id),
  };
});

afterAll(async () => {
  await owner.$disconnect();
  await app.close();
});

describe('katalog (FR-021)', () => {
  it('AC-037: markanın modelleri ve yıla göre aktif donanımlar; oturumsuz erişilebilir', async () => {
    const http = request(app.getHttpServer());
    const brands = await http.get('/api/v1/catalog/brands').expect(200);
    expect(brands.body).toContainEqual(
      expect.objectContaining({ id: catalog.brandId, isDemo: true }),
    );
    const models = await http.get(`/api/v1/catalog/brands/${catalog.brandId}/models`).expect(200);
    expect(models.body.map((m: { id: string }) => m.id)).toEqual([catalog.modelId]);

    const all = await http.get(`/api/v1/catalog/models/${catalog.modelId}/trims`).expect(200);
    expect(all.body.map((t: { name: string }) => t.name).sort()).toEqual(['1.4 Eski', '1.6 TDI']);
    const y2010 = await http
      .get(`/api/v1/catalog/models/${catalog.modelId}/trims?year=2010`)
      .expect(200);
    expect(y2010.body.map((t: { name: string }) => t.name)).toEqual(['1.4 Eski']);
    const y2022 = await http
      .get(`/api/v1/catalog/models/${catalog.modelId}/trims?year=2022`)
      .expect(200);
    expect(y2022.body.map((t: { name: string }) => t.name)).toEqual(['1.6 TDI']);

    await http.get(`/api/v1/catalog/brands/${randomUUID()}/models`).expect(404);
    const f = await http.get('/api/v1/catalog/features').expect(200);
    expect(f.body.length).toBeGreaterThanOrEqual(2);
  });

  it('AC-038: "katalogda yok" talebi oturum ister ve kuyruğa OPEN düşer', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/catalog/requests')
      .send({ brand: 'X', model: 'Y' })
      .expect(401);
    const u = await signUp(app);
    const res = await u.agent
      .post('/api/v1/catalog/requests')
      .set('x-csrf-token', u.csrf)
      .send({ brand: 'Nadir Marka', model: 'Nadir Model', modelYear: 2019 })
      .expect(201);
    expect(res.body.status).toBe('OPEN');
    const row = await owner.catalogRequest.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.requestedBy).toBe(u.userId);
  });
});

describe('bireysel ilan taslağı', () => {
  it('AC-040/AC-045: taslak oluşturulur; VIN/plaka şifreli saklanır, yanıtta yalnızca var/yok döner', async () => {
    const u = await signUp(app);
    const res = await u.agent
      .post('/api/v1/listings')
      .set('x-csrf-token', u.csrf)
      .send({ vehicle: vehicle({ vin: VIN.toLowerCase(), plate: PLATE }) })
      .expect(201);
    expect(res.body).toMatchObject({
      status: 'DRAFT',
      managed: true,
      hasVin: true,
      hasPlate: true,
      wizardStep: 2,
      vehicle: { brand: { id: catalog.brandId }, trim: { name: '1.6 TDI' }, catalogIsDemo: true },
    });
    const text = JSON.stringify(res.body);
    expect(text).not.toContain(VIN);
    expect(text).not.toContain('34ABC123');
    expect(res.body).not.toHaveProperty('vehicle.vin');

    const v = await owner.vehicle.findFirstOrThrow({
      where: { listings: { some: { id: res.body.id } } },
    });
    expect(Buffer.from(v.vinEncrypted!).toString('utf8')).not.toContain(VIN);
    expect(v.vinHash).toMatch(/^[0-9a-f]+$/);

    // Alan gönderilmezse korunur, null gönderilirse silinir
    const kept = await u.agent
      .put(`/api/v1/listings/${res.body.id}/vehicle`)
      .set('x-csrf-token', u.csrf)
      .send(vehicle({ mileageKm: 43000 }))
      .expect(200);
    expect(kept.body).toMatchObject({ hasVin: true, hasPlate: true });
    const cleared = await u.agent
      .put(`/api/v1/listings/${res.body.id}/vehicle`)
      .set('x-csrf-token', u.csrf)
      .send(vehicle({ plate: null }))
      .expect(200);
    expect(cleared.body).toMatchObject({ hasVin: true, hasPlate: false });

    const history = await u.agent.get(`/api/v1/listings/${res.body.id}/status-history`).expect(200);
    expect(history.body).toEqual([
      expect.objectContaining({ fromStatus: null, toStatus: 'DRAFT', actor: 'YOU' }),
    ]);
  });

  it('AC-041/AC-046: geçersiz değerler alan bazlı hata verir', async () => {
    const u = await signUp(app);
    const bad = await u.agent
      .post('/api/v1/listings')
      .set('x-csrf-token', u.csrf)
      .send({
        vehicle: vehicle({
          mileageKm: -5,
          modelYear: new Date().getFullYear() + 2,
          vin: 'WVWZZZ1KZAW00000I',
        }),
      })
      .expect(400);
    const fields = bad.body.errors.map((e: { field: string }) => e.field);
    expect(fields).toEqual(
      expect.arrayContaining(['vehicle.mileageKm', 'vehicle.modelYear', 'vehicle.vin']),
    );

    const range = await u.agent
      .post('/api/v1/listings')
      .set('x-csrf-token', u.csrf)
      .send({ vehicle: vehicle({ trimId: catalog.oldTrimId, modelYear: 2020 }) })
      .expect(400);
    expect(range.body.errors[0].field).toBe('vehicle.modelYear');
  });

  it('e-postası doğrulanmamış veya listing.create izni olmayan hesap ilan açamaz', async () => {
    const unverified = await signUp(app, { verify: false });
    await unverified.agent
      .post('/api/v1/listings')
      .set('x-csrf-token', unverified.csrf)
      .send({ vehicle: vehicle() })
      .expect(403);
    const corporate = await signUp(app, { accountType: 'CORPORATE' });
    const res = await corporate.agent
      .post('/api/v1/listings')
      .set('x-csrf-token', corporate.csrf)
      .send({ vehicle: vehicle() })
      .expect(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('başkasının taslağı görünmez (404) ve düzenlenemez; oturumsuz 404', async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const { id } = await createDraft(a);
    await b.agent.get(`/api/v1/listings/${id}`).expect(404);
    await b.agent
      .patch(`/api/v1/listings/${id}`)
      .set('x-csrf-token', b.csrf)
      .send({ title: 'x' })
      .expect(404);
    await request(app.getHttpServer()).get(`/api/v1/listings/${id}`).expect(404);
    const mine = await b.agent.get('/api/v1/me/listings').expect(200);
    expect(mine.body.find((l: { id: string }) => l.id === id)).toBeUndefined();
  });

  it('AC-047: eksik ilan onaya gönderilemez, eksikler listelenir, DRAFT kalır', async () => {
    const u = await signUp(app);
    const { id } = await createDraft(u);
    const res = await transition(u, id, 'PENDING_APPROVAL').expect(409);
    expect(res.body.code).toBe('LISTING_INCOMPLETE');
    expect(res.body.errors.map((e: { field: string }) => e.field)).toEqual([
      'title',
      'price',
      'city',
      'district',
      'damages',
      'images',
    ]);
    const after = await u.agent.get(`/api/v1/listings/${id}`).expect(200);
    expect(after.body.status).toBe('DRAFT');
    expect(after.body.missingFields).toHaveLength(6);
  });

  it('AC-048 + FR-030: tam ilan onaya gider, geri çekilir, geçmiş kaydedilir', async () => {
    const u = await signUp(app);
    const { id } = await createDraft(u);
    await completeListing(u, id);
    const sent = await transition(u, id, 'PENDING_APPROVAL').expect(200);
    expect(sent.body).toMatchObject({ status: 'PENDING_APPROVAL', missingFields: [] });
    expect(sent.body.submittedAt).not.toBeNull();
    expect(sent.body.allowedTransitions).toEqual(['DRAFT']);

    // Onay beklerken düzenleme yok; moderatör geçişleri sahibe kapalı
    const locked = await u.agent
      .patch(`/api/v1/listings/${id}`)
      .set('x-csrf-token', u.csrf)
      .send({ title: 'y' })
      .expect(409);
    expect(locked.body.code).toBe('LISTING_NOT_EDITABLE');
    expect((await transition(u, id, 'ACTIVE').expect(409)).body.code).toBe(
      'LISTING_INVALID_TRANSITION',
    );

    await transition(u, id, 'DRAFT', 'Fotoğrafları değiştireceğim').expect(200);
    const h = await u.agent.get(`/api/v1/listings/${id}/status-history`).expect(200);
    expect(h.body.map((x: { toStatus: string }) => x.toStatus)).toEqual([
      'DRAFT',
      'PENDING_APPROVAL',
      'DRAFT',
    ]);
    expect(h.body[2].reason).toBe('Fotoğrafları değiştireceğim');
  });

  it('If-Match sürüm çakışması 409 VERSION_CONFLICT', async () => {
    const u = await signUp(app);
    const d = await createDraft(u);
    await u.agent
      .patch(`/api/v1/listings/${d.id}`)
      .set('x-csrf-token', u.csrf)
      .set('If-Match', `"${d.version}"`)
      .send({ title: 'a' })
      .expect(200);
    const stale = await u.agent
      .patch(`/api/v1/listings/${d.id}`)
      .set('x-csrf-token', u.csrf)
      .set('If-Match', `"${d.version}"`)
      .send({ title: 'b' })
      .expect(409);
    expect(stale.body.code).toBe('VERSION_CONFLICT');
  });

  it('FR-029: yalnızca taslak silinir; silinen ilan listelerden kalkar', async () => {
    const u = await signUp(app);
    const { id } = await createDraft(u);
    await u.agent.delete(`/api/v1/listings/${id}`).set('x-csrf-token', u.csrf).expect(204);
    await u.agent.get(`/api/v1/listings/${id}`).expect(404);
    const mine = await u.agent.get('/api/v1/me/listings').expect(200);
    expect(mine.body.find((l: { id: string }) => l.id === id)).toBeUndefined();

    const other = await createDraft(u);
    await completeListing(u, other.id);
    await transition(u, other.id, 'PENDING_APPROVAL').expect(200);
    const res = await u.agent
      .delete(`/api/v1/listings/${other.id}`)
      .set('x-csrf-token', u.csrf)
      .expect(409);
    expect(res.body.code).toBe('LISTING_NOT_EDITABLE');
  });

  it('donanım seçimi kaydedilir; geçersiz donanım reddedilir', async () => {
    const u = await signUp(app);
    const { id } = await createDraft(u);
    const ok = await u.agent
      .put(`/api/v1/listings/${id}/features`)
      .set('x-csrf-token', u.csrf)
      .send({ featureIds: catalog.featureIds })
      .expect(200);
    expect(ok.body.featureIds.sort()).toEqual([...catalog.featureIds].sort());
    await u.agent
      .put(`/api/v1/listings/${id}/features`)
      .set('x-csrf-token', u.csrf)
      .send({ featureIds: [randomUUID()] })
      .expect(400);
  });
});

describe('yayındaki ilan (FR-028, AC-045)', () => {
  /** Moderasyon uçları sonraki dilimde; ilan sahip bağlantısıyla ACTIVE yapılır. */
  async function activeListing(u: SignedIn) {
    const { id } = await createDraft(u, { vehicle: vehicle({ vin: VIN, plate: PLATE }) });
    await completeListing(u, id);
    await transition(u, id, 'PENDING_APPROVAL').expect(200);
    await owner.listing.update({
      where: { id },
      data: { status: 'ACTIVE', publishedAt: new Date() },
    });
    return id;
  }

  it('herkese açık görünümde VIN/plaka ve yönetim alanları yok', async () => {
    const u = await signUp(app);
    const id = await activeListing(u);
    const pub = await request(app.getHttpServer()).get(`/api/v1/listings/${id}`).expect(200);
    expect(pub.body).toMatchObject({ id, status: 'ACTIVE', seller: { type: 'INDIVIDUAL' } });
    for (const k of ['managed', 'hasVin', 'hasPlate', 'version', 'missingFields', 'ownerUserId']) {
      expect(pub.body).not.toHaveProperty(k);
    }
    const text = JSON.stringify(pub.body);
    expect(text).not.toContain(VIN);
    expect(text).not.toContain('34ABC123');
    expect(text).not.toContain(u.userId);

    // Başka kullanıcı görür ama düzenleyemez
    const b = await signUp(app);
    const seen = await b.agent.get(`/api/v1/listings/${id}`).expect(200);
    expect(seen.body.managed).toBeUndefined();
    await b.agent
      .patch(`/api/v1/listings/${id}`)
      .set('x-csrf-token', b.csrf)
      .send({ price: 1 })
      .expect(403);
  });

  it('fiyat değişikliği doğrudan uygulanır ve fiyat geçmişine yazılır', async () => {
    const u = await signUp(app);
    const id = await activeListing(u);
    const res = await u.agent
      .patch(`/api/v1/listings/${id}`)
      .set('x-csrf-token', u.csrf)
      .send({ price: 1199000 })
      .expect(200);
    expect(res.body).toMatchObject({ status: 'ACTIVE', price: 1199000 });
    const ph = await owner.listingPriceHistory.findMany({ where: { listingId: id } });
    expect(ph).toHaveLength(1);
    expect(Number(ph[0]!.oldPrice)).toBe(1250000);
    expect(Number(ph[0]!.newPrice)).toBe(1199000);
  });

  it('kritik alan (km) değişince SYSTEM aktörüyle yeniden onaya düşer', async () => {
    const u = await signUp(app);
    const id = await activeListing(u);
    const res = await u.agent
      .put(`/api/v1/listings/${id}/vehicle`)
      .set('x-csrf-token', u.csrf)
      .send(vehicle({ mileageKm: 50000 }))
      .expect(200);
    expect(res.body.status).toBe('PENDING_APPROVAL');
    const h = await u.agent.get(`/api/v1/listings/${id}/status-history`).expect(200);
    expect(h.body.at(-1)).toMatchObject({
      fromStatus: 'ACTIVE',
      toStatus: 'PENDING_APPROVAL',
      actor: 'SYSTEM',
    });
  });

  it('kritik olmayan araç alanı (renk) yayında kalır; arşivleme açık işlem yoksa yapılır', async () => {
    const u = await signUp(app);
    const id = await activeListing(u);
    const res = await u.agent
      .put(`/api/v1/listings/${id}/vehicle`)
      .set('x-csrf-token', u.csrf)
      .send(vehicle({ color: 'Beyaz' }))
      .expect(200);
    expect(res.body.status).toBe('ACTIVE');
    const arch = await transition(u, id, 'ARCHIVED').expect(200);
    expect(arch.body.status).toBe('ARCHIVED');
    await request(app.getHttpServer()).get(`/api/v1/listings/${id}`).expect(404);
    await transition(u, id, 'DRAFT').expect(200);
  });
});

describe('galeri ilanları (FR-033, AC-030)', () => {
  it('org.listings.manage izinli çalışan galeri adına taslak açar; oluşturan ve sorumlu kaydedilir', async () => {
    const {
      owner: admin,
      orgId,
      employee,
      employeeMemberId,
    } = await orgWithEmployeeFor(app, ['org.listings.manage']);
    const d = await createDraft(employee, { organizationId: orgId, vehicle: vehicle() });
    const row = await owner.listing.findUniqueOrThrow({ where: { id: d.id } });
    expect(row).toMatchObject({
      organizationId: orgId,
      createdByMemberId: employeeMemberId,
      assignedMemberId: employeeMemberId,
    });

    // Galeri yöneticisi de görür ve envanterde listeler; bireysel "ilanlarım"da görünmez
    await admin.agent.get(`/api/v1/listings/${d.id}`).expect(200);
    const inv = await admin.agent.get(`/api/v1/organizations/${orgId}/listings`).expect(200);
    expect(inv.body.map((l: { id: string }) => l.id)).toContain(d.id);
    const mine = await employee.agent.get('/api/v1/me/listings').expect(200);
    expect(mine.body.map((l: { id: string }) => l.id)).not.toContain(d.id);

    // org.price.change olmadan fiyat girilemez
    const p = await employee.agent
      .patch(`/api/v1/listings/${d.id}`)
      .set('x-csrf-token', employee.csrf)
      .send({ price: 900000 })
      .expect(403);
    expect(p.body.code).toBe('FORBIDDEN');
    await admin.agent
      .patch(`/api/v1/listings/${d.id}`)
      .set('x-csrf-token', admin.csrf)
      .send({ price: 900000 })
      .expect(200);
  });

  it('izinsiz çalışan galeri ilanı açamaz/düzenleyemez ama okuyabilir; üye olmayan 404', async () => {
    const { owner: admin, orgId, employee } = await orgWithEmployeeFor(app, ['org.reports.read']);
    await employee.agent
      .post('/api/v1/listings')
      .set('x-csrf-token', employee.csrf)
      .send({ organizationId: orgId, vehicle: vehicle() })
      .expect(403);
    const d = await createDraft(admin, { organizationId: orgId, vehicle: vehicle() });
    await employee.agent.get(`/api/v1/listings/${d.id}`).expect(200);
    await employee.agent
      .patch(`/api/v1/listings/${d.id}`)
      .set('x-csrf-token', employee.csrf)
      .send({ title: 'x' })
      .expect(403);

    const outsider = await signUp(app);
    await outsider.agent.get(`/api/v1/listings/${d.id}`).expect(404);
    await outsider.agent
      .post('/api/v1/listings')
      .set('x-csrf-token', outsider.csrf)
      .send({ organizationId: orgId, vehicle: vehicle() })
      .expect(404);
  });

  it('sorumlu çalışan yalnızca aynı galerinin aktif üyesi olabilir', async () => {
    const {
      owner: admin,
      orgId,
      employeeMemberId,
    } = await orgWithEmployeeFor(app, ['org.listings.manage']);
    const other = await signUp(app, { accountType: 'CORPORATE' });
    const otherOrg = await createOrgFor(other);
    const otherMember = await owner.organizationMember.findFirstOrThrow({
      where: { organizationId: otherOrg.id },
    });
    const d = await createDraft(admin, {
      organizationId: orgId,
      vehicle: vehicle(),
      assignedMemberId: employeeMemberId,
    });
    const row = await owner.listing.findUniqueOrThrow({ where: { id: d.id } });
    expect(row.assignedMemberId).toBe(employeeMemberId);
    await admin.agent
      .patch(`/api/v1/listings/${d.id}`)
      .set('x-csrf-token', admin.csrf)
      .send({ assignedMemberId: otherMember.id })
      .expect(400);
  });

  it('AC-030: doğrulanmamış galerinin ilanı onaya gönderilemez', async () => {
    const admin = await signUp(app, { accountType: 'CORPORATE' });
    const { id: orgId } = await createOrgFor(admin);
    const d = await createDraft(admin, { organizationId: orgId, vehicle: vehicle() });
    await completeListing(admin, d.id);
    const res = await transition(admin, d.id, 'PENDING_APPROVAL').expect(403);
    expect(res.body.code).toBe('ORGANIZATION_NOT_VERIFIED');

    await owner.organization.update({
      where: { id: orgId },
      data: { verificationStatus: 'VERIFIED' },
    });
    await transition(admin, d.id, 'PENDING_APPROVAL').expect(200);
  });
});
