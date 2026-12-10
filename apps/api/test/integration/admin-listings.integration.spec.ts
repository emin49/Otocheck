import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createPrismaClient, type PrismaClient } from '@otocheck/database';
import { DAMAGE_PARTS } from '@otocheck/shared';
import sharp from 'sharp';
import request from 'supertest';
import { AuditService } from '../../src/audit/audit.service.js';
import { AuthzService } from '../../src/auth/authz.service.js';
import { applyStaffRole } from '../../src/cli/staff-role.js';
import { PrismaService } from '../../src/infra/prisma.service.js';
import { StorageService } from '../../src/infra/storage.service.js';
import { API_TEST_OWNER_URL } from './global-setup.js';
import { lastMailTo, signUp, type SignedIn } from './helpers.js';
import { createTestApp } from './test-app.js';

/**
 * İlan moderasyonu — FR-027, FR-222, AC-049/050/051, ADR-026.
 * Moderatör rolü operatör komutunun mantığıyla (applyStaffRole) atanır.
 */
let app: NestExpressApplication;
let owner: PrismaClient;
let trimId: string;
let moderator: SignedIn;

const s = (u: SignedIn, r: request.Test) => r.set('x-csrf-token', u.csrf);
const roleDeps = () => ({
  prisma: app.get(PrismaService),
  authz: app.get(AuthzService),
  audit: app.get(AuditService),
});

function vin(): string {
  const chars = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  return Array.from({ length: 17 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

/** Tam doldurulmuş, 3 hazır görselli (depolamada gerçek varyantlı) ve onaya gönderilmiş ilan. */
async function pendingListing(u: SignedIn, opts: { vin?: string } = {}) {
  const created = await s(u, u.agent.post('/api/v1/listings'))
    .send({
      vehicle: {
        trimId,
        modelYear: 2021,
        mileageKm: 30000,
        fuelType: 'DIESEL',
        transmission: 'AUTOMATIC',
        bodyType: 'SEDAN',
        ...(opts.vin && { vin: opts.vin }),
      },
    })
    .expect(201);
  const id = created.body.id as string;
  await s(u, u.agent.patch(`/api/v1/listings/${id}`))
    .send({ title: 'Moderasyon ilanı', price: 750000, city: 'Bursa', district: 'Nilüfer' })
    .expect(200);
  await s(u, u.agent.put(`/api/v1/listings/${id}/damages`))
    .send({ damages: DAMAGE_PARTS.map((part) => ({ part, state: 'ORIGINAL' })) })
    .expect(200);
  const storage = app.get(StorageService);
  const webp = await sharp({ create: { width: 32, height: 24, channels: 3, background: '#888' } })
    .webp()
    .toBuffer();
  for (let i = 0; i < 3; i++) {
    const imageId = randomUUID();
    const key = `media/listings/${id}/${imageId}/thumb.webp`;
    await storage.put(key, webp, 'image/webp');
    await owner.listingImage.create({
      data: {
        id: imageId,
        listingId: id,
        storageKey: `quarantine/listings/${id}/${imageId}`,
        sortOrder: i,
        isCover: i === 0,
        status: 'READY',
        variants: { thumb: key, card: key, large: key, scan: 'SKIPPED' },
      },
    });
  }
  const sub = await s(u, u.agent.post(`/api/v1/listings/${id}/transitions`)).send({
    to: 'PENDING_APPROVAL',
  });
  expect(sub.status, JSON.stringify(sub.body)).toBe(200);
  return { id, version: sub.body.version as number };
}

beforeAll(async () => {
  app = await createTestApp();
  owner = createPrismaClient({ connectionString: API_TEST_OWNER_URL, maxConnections: 2 });
  const suffix = randomUUID().slice(0, 8);
  const brand = await owner.brand.create({
    data: { name: `Mod Marka ${suffix}`, slug: `mod-${suffix}`, isDemo: true },
  });
  const model = await owner.vehicleModel.create({
    data: {
      brandId: brand.id,
      name: 'Mod Sedan',
      slug: 'mod-sedan',
      bodyType: 'SEDAN',
      isDemo: true,
    },
  });
  trimId = (
    await owner.trim.create({
      data: {
        modelId: model.id,
        name: '1.5',
        yearFrom: 2018,
        fuelType: 'DIESEL',
        transmission: 'AUTOMATIC',
        isDemo: true,
      },
    })
  ).id;
  moderator = await signUp(app);
  await expect(
    applyStaffRole(roleDeps(), { email: moderator.email, role: 'PLATFORM_ADMIN', revoke: false }),
  ).resolves.toBe('granted');
});

afterAll(async () => {
  await owner.$disconnect();
  await app.close();
});

describe('moderasyon yetkisi', () => {
  it('oturumsuz 401, moderatör olmayan 403; rol ataması tekrarında değişiklik yok', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/listings/moderation-queue').expect(401);
    const seller = await signUp(app);
    await seller.agent.get('/api/v1/admin/listings/moderation-queue').expect(403);
    await expect(
      applyStaffRole(roleDeps(), { email: moderator.email, role: 'PLATFORM_ADMIN', revoke: false }),
    ).resolves.toBe('unchanged');
  });

  it('rol kaldırılınca erişim anında biter; destek rolü moderasyon yapamaz', async () => {
    const temp = await signUp(app);
    await applyStaffRole(roleDeps(), { email: temp.email, role: 'PLATFORM_ADMIN', revoke: false });
    await temp.agent.get('/api/v1/admin/listings/moderation-queue').expect(200);
    await applyStaffRole(roleDeps(), { email: temp.email, role: 'PLATFORM_ADMIN', revoke: true });
    await temp.agent.get('/api/v1/admin/listings/moderation-queue').expect(403);
    // SUPPORT_AGENT moderasyon yapamaz
    await applyStaffRole(roleDeps(), { email: temp.email, role: 'SUPPORT_AGENT', revoke: false });
    await temp.agent.get('/api/v1/admin/listings/moderation-queue').expect(403);
  });

  it('e-postası doğrulanmamış hesaba rol atanamaz', async () => {
    const email = `dogrulanmamis${randomUUID().slice(0, 8)}@ornek.test`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        accountType: 'INDIVIDUAL',
        email,
        password: 'test_only_pw_correct',
        firstName: 'Ad',
        lastName: 'Soyad',
        consents: { kvkkNotice: true, termsOfUse: true },
      })
      .expect(202);
    await expect(
      applyStaffRole(roleDeps(), { email, role: 'PLATFORM_ADMIN', revoke: false }),
    ).rejects.toThrow(/doğrulanmış/);
  });
});

describe('onay, ret, yayından kaldırma (FR-027, FR-222)', () => {
  it('AC-049: onaylanan ilan ACTIVE olur, yayın tarihi atanır, satıcıya e-posta gider', async () => {
    const seller = await signUp(app);
    const { id, version } = await pendingListing(seller);

    const queue = await moderator.agent.get('/api/v1/admin/listings/moderation-queue').expect(200);
    const item = queue.body.find((q: { id: string }) => q.id === id);
    expect(item).toMatchObject({ sellerType: 'INDIVIDUAL', duplicateVin: false, republish: false });
    expect(item.coverThumbUrl).toMatch(/\/thumb$/);

    // Moderatör onay bekleyen ilanın görselini görebilir; anonim göremez
    await moderator.agent.get(item.coverThumbUrl).expect(200);
    await request(app.getHttpServer()).get(item.coverThumbUrl).expect(404);

    const detail = await moderator.agent.get(`/api/v1/admin/listings/${id}`).expect(200);
    expect(detail.body).toMatchObject({ moderation: true, status: 'PENDING_APPROVAL' });
    expect(detail.body.seller.name).toMatch(/^Deneme K\.$/);
    expect(detail.body.images).toHaveLength(3);

    // Eski sürümle karar → çakışma
    const stale = await s(moderator, moderator.agent.post(`/api/v1/admin/listings/${id}/approve`))
      .set('if-match', `"${version - 1}"`)
      .send();
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe('VERSION_CONFLICT');

    const ok = await s(moderator, moderator.agent.post(`/api/v1/admin/listings/${id}/approve`))
      .set('if-match', `"${version}"`)
      .send();
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(ok.body.status).toBe('ACTIVE');
    expect(ok.body.publishedAt).not.toBeNull();

    const pub = await request(app.getHttpServer()).get(`/api/v1/listings/${id}`).expect(200);
    expect(pub.body.status).toBe('ACTIVE');
    expect(lastMailTo(app, seller.email).subject).toBe('OTOCHECK — ilanınız yayında');

    const history = await seller.agent.get(`/api/v1/listings/${id}/status-history`).expect(200);
    expect(history.body.at(-1)).toMatchObject({ toStatus: 'ACTIVE', actor: 'OTHER' });

    const again = await s(moderator, moderator.agent.post(`/api/v1/admin/listings/${id}/approve`));
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('LISTING_INVALID_TRANSITION');

    const audit = await owner.auditLog.findFirst({
      where: { targetId: id, action: 'listing.moderation.approve' },
    });
    expect(audit?.actorUserId).toBe(moderator.userId);
  });

  it('AC-050: ret gerekçe ister; satıcı gerekçeyi görür, düzeltip yeniden gönderebilir', async () => {
    const seller = await signUp(app);
    const { id } = await pendingListing(seller);
    const url = `/api/v1/admin/listings/${id}/reject`;
    expect((await s(moderator, moderator.agent.post(url)).send({})).status).toBe(400);
    expect(
      (await s(moderator, moderator.agent.post(url)).send({ reasonCode: 'OTHER' })).status,
    ).toBe(400);

    const res = await s(moderator, moderator.agent.post(url))
      .send({ reasonCode: 'PERSONAL_DATA_VISIBLE', note: '2. fotoğrafta plaka okunuyor' })
      .expect(200);
    expect(res.body.status).toBe('REJECTED');

    const mine = await seller.agent.get(`/api/v1/listings/${id}`).expect(200);
    expect(mine.body.lastRejectionReason).toBe(
      'Fotoğraflarda veya açıklamada plaka/kişisel bilgi görünüyor: 2. fotoğrafta plaka okunuyor',
    );
    const mail = lastMailTo(app, seller.email);
    expect(mail.subject).toBe('OTOCHECK — ilanınız onaylanmadı');
    expect(mail.text).toContain('2. fotoğrafta plaka okunuyor');

    await s(seller, seller.agent.post(`/api/v1/listings/${id}/transitions`))
      .send({ to: 'DRAFT' })
      .expect(200);
    await s(seller, seller.agent.post(`/api/v1/listings/${id}/transitions`))
      .send({ to: 'PENDING_APPROVAL' })
      .expect(200);
    const detail = await moderator.agent.get(`/api/v1/admin/listings/${id}`).expect(200);
    expect(detail.body.previousRejections).toBe(1);
  });

  it('yayındaki ilan gerekçeyle kaldırılır ve herkese açık görünümden çıkar', async () => {
    const seller = await signUp(app);
    const { id } = await pendingListing(seller);
    await s(moderator, moderator.agent.post(`/api/v1/admin/listings/${id}/approve`)).expect(200);
    // Onay bekleyen için "kaldır" değil "reddet" kullanılır
    const res = await s(moderator, moderator.agent.post(`/api/v1/admin/listings/${id}/takedown`))
      .send({ reasonCode: 'PROHIBITED_CONTENT' })
      .expect(200);
    expect(res.body.status).toBe('REJECTED');
    await request(app.getHttpServer()).get(`/api/v1/listings/${id}`).expect(404);
    expect(lastMailTo(app, seller.email).subject).toBe('OTOCHECK — ilanınız yayından kaldırıldı');

    const pendingOne = await pendingListing(seller);
    const wrong = await s(
      moderator,
      moderator.agent.post(`/api/v1/admin/listings/${pendingOne.id}/takedown`),
    ).send({ reasonCode: 'PROHIBITED_CONTENT' });
    expect(wrong.status).toBe(409);
  });

  it('AC-051: aynı VIN ile başka ilan varsa bayrak; VIN değeri yanıtta yok', async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const shared = vin();
    const first = await pendingListing(a, { vin: shared });
    await s(moderator, moderator.agent.post(`/api/v1/admin/listings/${first.id}/approve`)).expect(
      200,
    );
    const second = await pendingListing(b, { vin: shared });

    const queue = await moderator.agent.get('/api/v1/admin/listings/moderation-queue').expect(200);
    expect(queue.body.find((q: { id: string }) => q.id === second.id).duplicateVin).toBe(true);
    const detail = await moderator.agent.get(`/api/v1/admin/listings/${second.id}`).expect(200);
    expect(detail.body.duplicateVin).toEqual([{ listingId: first.id, status: 'ACTIVE' }]);
    expect(JSON.stringify(detail.body)).not.toContain(shared);
    expect(JSON.stringify(queue.body)).not.toContain(shared);
  });

  it('moderatör kendi ilanını modere edemez; taslak moderasyonda görünmez', async () => {
    const { id } = await pendingListing(moderator);
    const res = await s(moderator, moderator.agent.post(`/api/v1/admin/listings/${id}/approve`));
    expect(res.status).toBe(403);

    const seller = await signUp(app);
    const draft = await s(seller, seller.agent.post('/api/v1/listings'))
      .send({
        vehicle: {
          trimId,
          modelYear: 2021,
          mileageKm: 1,
          fuelType: 'DIESEL',
          transmission: 'AUTOMATIC',
          bodyType: 'SEDAN',
        },
      })
      .expect(201);
    await moderator.agent.get(`/api/v1/admin/listings/${draft.body.id}`).expect(404);
  });
});
