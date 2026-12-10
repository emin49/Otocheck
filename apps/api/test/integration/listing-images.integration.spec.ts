import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createPrismaClient, type PrismaClient } from '@otocheck/database';
import { DAMAGE_PARTS } from '@otocheck/shared';
import sharp from 'sharp';
import request from 'supertest';
import { AuditService } from '../../src/audit/audit.service.js';
import { MalwareScannerService } from '../../src/infra/malware-scanner.service.js';
import { PrismaService } from '../../src/infra/prisma.service.js';
import { StorageService } from '../../src/infra/storage.service.js';
import { ListingImageProcessorService } from '../../src/media/listing-image-processor.service.js';
import { API_TEST_OWNER_URL } from './global-setup.js';
import { signUp, type SignedIn } from './helpers.js';
import { createTestApp } from './test-app.js';

/**
 * İlan fotoğrafları — FR-023, AC-042/043/044, ADR-017 (docs/20 §9).
 * Yükleme gerçek S3 uyumlu depolamaya (SeaweedFS) presigned PUT ile yapılır; worker işi
 * kuyruk yerine işleyici servis doğrudan çağrılarak çalıştırılır.
 */
let app: NestExpressApplication;
let owner: PrismaClient;
let storage: StorageService;
let processor: ListingImageProcessorService;
let trimId: string;

interface ImageView {
  id: string;
  status: string;
  isCover: boolean;
  sortOrder: number;
  width: number | null;
  urls: { thumb: string; card: string; large: string } | null;
  rejectReason: string | null;
}

const csrf = (u: SignedIn, r: request.Test) => r.set('x-csrf-token', u.csrf);

/** EXIF'inde konum (GPS) ve cihaz bilgisi bulunan JPEG (AC-043 için). */
function jpegWithGps(width = 2400, height = 1600): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#2a6' } })
    .jpeg({ quality: 70 })
    .withExif({
      IFD0: { Make: 'TestCam', Model: 'Konum Sızdıran 1' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 0/1 0/1' },
    })
    .toBuffer();
}

const smallPng = () =>
  sharp({ create: { width: 200, height: 150, channels: 3, background: '#36c' } })
    .png()
    .toBuffer();

async function createDraft(u: SignedIn): Promise<string> {
  const res = await csrf(u, u.agent.post('/api/v1/listings')).send({
    vehicle: {
      trimId,
      modelYear: 2021,
      mileageKm: 42000,
      fuelType: 'DIESEL',
      transmission: 'AUTOMATIC',
      bodyType: 'SEDAN',
    },
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.id as string;
}

function uploadUrl(u: SignedIn, listingId: string, contentType: string, sizeBytes: number) {
  return csrf(u, u.agent.post(`/api/v1/listings/${listingId}/images/upload-url`)).send({
    contentType,
    sizeBytes,
  });
}

async function putToStorage(
  target: { url: string; headers: Record<string, string> },
  body: Buffer,
): Promise<number> {
  const res = await fetch(target.url, {
    method: 'PUT',
    headers: target.headers,
    body: new Uint8Array(body),
  });
  return res.status;
}

/** Tam akış: adres al → depolamaya PUT → API'ye kaydet. Son eklenen görseli döner. */
async function upload(
  u: SignedIn,
  listingId: string,
  body: Buffer,
  contentType = 'image/jpeg',
): Promise<ImageView> {
  const url = await uploadUrl(u, listingId, contentType, body.length);
  expect(url.status, JSON.stringify(url.body)).toBe(200);
  expect(await putToStorage(url.body, body)).toBe(200);
  const reg = await csrf(u, u.agent.post(`/api/v1/listings/${listingId}/images`)).send({
    uploadId: url.body.uploadId,
  });
  expect(reg.status, JSON.stringify(reg.body)).toBe(201);
  const images = reg.body.images as ImageView[];
  return images[images.length - 1]!;
}

async function images(u: SignedIn, listingId: string): Promise<ImageView[]> {
  const res = await u.agent.get(`/api/v1/listings/${listingId}`).expect(200);
  return res.body.images as ImageView[];
}

/** Binary yanıtı Buffer olarak toplar (supertest varsayılanı image/* için metin değildir). */
const binary = (r: request.Test) =>
  r.buffer(true).parse((res, cb) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  });

beforeAll(async () => {
  app = await createTestApp();
  owner = createPrismaClient({ connectionString: API_TEST_OWNER_URL, maxConnections: 2 });
  storage = app.get(StorageService);
  processor = new ListingImageProcessorService(
    app.get(PrismaService),
    storage,
    app.get(MalwareScannerService),
    app.get(AuditService),
  );
  const suffix = randomUUID().slice(0, 8);
  const brand = await owner.brand.create({
    data: { name: `Foto Marka ${suffix}`, slug: `foto-${suffix}`, isDemo: true },
  });
  const model = await owner.vehicleModel.create({
    data: {
      brandId: brand.id,
      name: 'Foto Sedan',
      slug: 'foto-sedan',
      bodyType: 'SEDAN',
      isDemo: true,
    },
  });
  const trim = await owner.trim.create({
    data: {
      modelId: model.id,
      name: '1.6',
      yearFrom: 2018,
      fuelType: 'DIESEL',
      transmission: 'AUTOMATIC',
      isDemo: true,
    },
  });
  trimId = trim.id;
});

afterAll(async () => {
  await owner.$disconnect();
  await app.close();
});

describe('fotoğraf yükleme (FR-023, ADR-017)', () => {
  it('AC-043: tam akış; EXIF/GPS atılır, WebP varyantlar üretilir, karantina silinir, kapak atanır', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    const original = await jpegWithGps();
    expect((await sharp(original).metadata()).exif).toBeDefined();

    const img = await upload(u, id, original);
    expect(img).toMatchObject({ status: 'PROCESSING', urls: null, isCover: false });
    const row = await owner.listingImage.findUniqueOrThrow({ where: { id: img.id } });
    expect(row.storageKey.startsWith(`quarantine/listings/${id}/`)).toBe(true);
    // İşlenmemiş görsel sunulmaz
    await u.agent.get(`/api/v1/listings/${id}/images/${img.id}/large`).expect(404);

    await expect(processor.process(img.id)).resolves.toBe('READY');
    expect(await storage.head(row.storageKey)).toBeNull();

    const [ready] = await images(u, id);
    expect(ready).toMatchObject({ id: img.id, status: 'READY', isCover: true, width: 1600 });
    expect(ready!.urls!.large).toBe(`/api/v1/listings/${id}/images/${img.id}/large`);

    for (const [variant, maxWidth] of [
      ['thumb', 320],
      ['large', 1600],
    ] as const) {
      const res = await binary(u.agent.get(ready!.urls![variant])).expect(200);
      expect(res.headers['content-type']).toBe('image/webp');
      expect(res.headers['cache-control']).toBe('private, max-age=300');
      const meta = await sharp(res.body as Buffer).metadata();
      expect(meta.format).toBe('webp');
      expect(meta.width).toBeLessThanOrEqual(maxWidth);
      expect(meta.exif).toBeUndefined();
      expect(meta.xmp).toBeUndefined();
    }
    // İşlem bir kez daha çağrılırsa (yinelenen iş) dokunulmaz
    await expect(processor.process(img.id)).resolves.toBe('SKIPPED');
  });

  it('AC-042: biçim ve 15 MB sınırı adres alınırken reddedilir', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    const gif = await uploadUrl(u, id, 'image/gif', 1000);
    expect(gif.status).toBe(400);
    expect(gif.body.errors[0].field).toBe('contentType');
    const big = await uploadUrl(u, id, 'image/jpeg', 15 * 1024 * 1024 + 1);
    expect(big.status).toBe(400);
    expect(big.body.errors[0].field).toBe('sizeBytes');
  });

  it('imzalı adres yalnızca bildirilen boyutu kabul eder; yüklenmemiş dosya kaydedilemez', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    const png = await smallPng();
    const url = await uploadUrl(u, id, 'image/png', png.length).expect(200);
    expect(url.body.url).toContain('/quarantine/listings/');
    // Kaydetmeden önce yükleme yok → reddedilir; niyet tek kullanımlıktır
    const early = await csrf(u, u.agent.post(`/api/v1/listings/${id}/images`)).send({
      uploadId: url.body.uploadId,
    });
    expect(early.status).toBe(400);
    expect(await putToStorage(url.body, Buffer.concat([png, Buffer.alloc(10)]))).not.toBe(200);
    const again = await csrf(u, u.agent.post(`/api/v1/listings/${id}/images`)).send({
      uploadId: url.body.uploadId,
    });
    expect(again.status).toBe(400);
  });

  it('görsel olmayan içerik (uzantı/başlık sahte) FAILED olur ve dosya silinir', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    const fake = Buffer.from('<?php echo "merhaba"; ?>'.repeat(20));
    const img = await upload(u, id, fake, 'image/jpeg');
    const key = (await owner.listingImage.findUniqueOrThrow({ where: { id: img.id } })).storageKey;
    await expect(processor.process(img.id)).resolves.toBe('FAILED');
    expect(await storage.head(key)).toBeNull();
    const [failed] = await images(u, id);
    expect(failed).toMatchObject({ status: 'FAILED', rejectReason: 'not_an_image', urls: null });
    // Reddedilen görsel silinebilir
    const del = await csrf(u, u.agent.delete(`/api/v1/listings/${id}/images/${img.id}`));
    expect(del.status).toBe(200);
    expect(del.body.images).toEqual([]);
  });

  it('başkasının yükleme kimliği kullanılamaz; başkasının taslağına adres alınamaz', async () => {
    const a = await signUp(app);
    const b = await signUp(app);
    const id = await createDraft(a);
    const png = await smallPng();
    const url = await uploadUrl(a, id, 'image/png', png.length).expect(200);
    expect(await putToStorage(url.body, png)).toBe(200);
    const stolen = await csrf(b, b.agent.post(`/api/v1/listings/${id}/images`)).send({
      uploadId: url.body.uploadId,
    });
    expect([400, 404]).toContain(stolen.status);
    expect((await uploadUrl(b, id, 'image/png', 100)).status).toBe(404);
  });

  it('AC-044: 30 fotoğraftan fazlası reddedilir; reddedilmiş görseller sayılmaz', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    await owner.listingImage.createMany({
      data: Array.from({ length: 30 }, (_, i) => ({
        listingId: id,
        storageKey: `test/${id}/${i}`,
        sortOrder: i,
        status: i === 0 ? ('FAILED' as const) : ('PROCESSING' as const),
      })),
    });
    expect((await uploadUrl(u, id, 'image/png', 100)).status).toBe(200);
    await owner.listingImage.create({
      data: { listingId: id, storageKey: `test/${id}/30`, sortOrder: 30, status: 'PROCESSING' },
    });
    const res = await uploadUrl(u, id, 'image/png', 100);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('LISTING_IMAGE_LIMIT');
  });
});

describe('sıralama, kapak, silme ve yayın (FR-023, BR-001)', () => {
  it('sıra ve kapak değişir; kapak yalnızca hazır görsel olabilir', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    const png = await smallPng();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const img = await upload(u, id, png, 'image/png');
      await processor.process(img.id);
      ids.push(img.id);
    }
    const pending = await upload(u, id, png, 'image/png');
    const order = [ids[2]!, pending.id, ids[0]!, ids[1]!];

    const badCover = await csrf(u, u.agent.patch(`/api/v1/listings/${id}/images/order`)).send({
      imageIds: order,
      coverImageId: pending.id,
    });
    expect(badCover.status).toBe(400);
    const mismatch = await csrf(u, u.agent.patch(`/api/v1/listings/${id}/images/order`)).send({
      imageIds: ids,
    });
    expect(mismatch.status).toBe(400);

    const ok = await csrf(u, u.agent.patch(`/api/v1/listings/${id}/images/order`))
      .send({ imageIds: order, coverImageId: ids[1] })
      .expect(200);
    const list = ok.body.images as ImageView[];
    expect(list.map((i) => i.id)).toEqual(order);
    expect(list.filter((i) => i.isCover).map((i) => i.id)).toEqual([ids[1]]);

    // Kapak silinince sıradaki hazır görsel kapak olur; nesneler depolamadan silinir
    const keys = Object.values(
      (await owner.listingImage.findUniqueOrThrow({ where: { id: ids[1]! } })).variants as Record<
        string,
        string
      >,
    ).filter((k) => k.startsWith('media/'));
    const del = await csrf(u, u.agent.delete(`/api/v1/listings/${id}/images/${ids[1]}`)).expect(
      200,
    );
    expect((del.body.images as ImageView[]).find((i) => i.isCover)?.id).toBe(ids[2]);
    for (const k of keys) expect(await storage.head(k)).toBeNull();
  });

  it('BR-001: 3 hazır fotoğrafla onaya gönderilir; yayındaki ilanın görselleri herkese açılır, asgarinin altına düşürülemez', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    const png = await smallPng();
    const ready: string[] = [];
    for (let i = 0; i < 3; i++) {
      const img = await upload(u, id, png, 'image/png');
      await processor.process(img.id);
      ready.push(img.id);
    }
    await csrf(u, u.agent.patch(`/api/v1/listings/${id}`))
      .send({ title: 'Fotoğraflı ilan', price: 900000, city: 'İzmir', district: 'Bornova' })
      .expect(200);
    await csrf(u, u.agent.put(`/api/v1/listings/${id}/damages`))
      .send({ damages: DAMAGE_PARTS.map((part) => ({ part, state: 'ORIGINAL' })) })
      .expect(200);
    const anon = request(app.getHttpServer());
    // Taslak görseli anonim kullanıcıya sunulmaz
    await anon.get(`/api/v1/listings/${id}/images/${ready[0]}/card`).expect(404);

    const sub = await csrf(u, u.agent.post(`/api/v1/listings/${id}/transitions`)).send({
      to: 'PENDING_APPROVAL',
    });
    expect(sub.status, JSON.stringify(sub.body)).toBe(200);
    // Moderasyon E-13'te: yayına alma sahip bağlantısıyla taklit edilir
    await owner.listing.update({
      where: { id },
      data: { status: 'ACTIVE', publishedAt: new Date() },
    });

    const pub = await anon.get(`/api/v1/listings/${id}`).expect(200);
    expect(pub.body.managed).toBeUndefined();
    expect(pub.body.images).toHaveLength(3);
    expect(pub.body.images[0]).toMatchObject({ isCover: true });
    expect(Object.keys(pub.body.images[0]).sort()).toEqual(
      ['height', 'id', 'isCover', 'urls', 'width'].sort(),
    );
    const res = await binary(anon.get(pub.body.images[0].urls.card)).expect(200);
    expect(res.headers['cache-control']).toBe('public, max-age=300');

    const del = await csrf(u, u.agent.delete(`/api/v1/listings/${id}/images/${ready[0]}`));
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('LISTING_NOT_EDITABLE');
    await anon.get(`/api/v1/listings/${id}/images/${randomUUID()}/card`).expect(404);
    await anon.get(`/api/v1/listings/${id}/images/${ready[0]}/original`).expect(400);
  });

  it('onay bekleyen ilana fotoğraf eklenemez', async () => {
    const u = await signUp(app);
    const id = await createDraft(u);
    await owner.listing.update({ where: { id }, data: { status: 'PENDING_APPROVAL' } });
    const res = await uploadUrl(u, id, 'image/png', 100);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('LISTING_NOT_EDITABLE');
  });
});
