import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, type APIRequestContext, type Page, test } from '@playwright/test';
import { DAMAGE_PARTS } from '@otocheck/shared';
import { expectAccessible, signUpAndLogin } from './helpers';

/**
 * İlan moderasyonu (FR-027, FR-222, AC-049/050). Moderatör rolü operatör komutuyla
 * (`admin:role`) atanır; satıcı tarafı kurulumu API üzerinden yapılır.
 */
const PASSWORD = 'test_only_pw_e2e_moderation';
const API_DIR = path.resolve(import.meta.dirname, '../../api');

async function csrf(page: Page): Promise<string> {
  const c = (await page.context().cookies()).find((x) => x.name === 'otc_csrf');
  return c!.value;
}

async function call(page: Page, method: string, url: string, data?: unknown) {
  const res = await page.request.fetch(`/api/v1${url}`, {
    method,
    data,
    headers: { 'x-csrf-token': await csrf(page) },
  });
  expect(res.ok(), `${method} ${url}: ${await res.text()}`).toBe(true);
  return res.json();
}

async function jpeg(page: Page, color: string): Promise<Buffer> {
  const b64 = await page.evaluate((c) => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 320, 240);
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]!;
  }, color);
  return Buffer.from(b64, 'base64');
}

async function uploadPhoto(page: Page, request: APIRequestContext, id: string, body: Buffer) {
  const url = await call(page, 'POST', `/listings/${id}/images/upload-url`, {
    contentType: 'image/jpeg',
    sizeBytes: body.length,
  });
  const put = await request.fetch(url.url, { method: 'PUT', headers: url.headers, data: body });
  expect(put.status()).toBe(200);
  await call(page, 'POST', `/listings/${id}/images`, { uploadId: url.uploadId });
}

/** Satıcı: demo katalogdan, 3 işlenmiş fotoğraflı, onaya gönderilmiş ilan. */
async function submittedListing(page: Page, request: APIRequestContext, title: string) {
  const brands = await call(page, 'GET', '/catalog/brands');
  const brand = brands.find((b: { name: string }) => b.name === 'Demo Marka Anadolu');
  const models = await call(page, 'GET', `/catalog/brands/${brand.id}/models`);
  const model = models.find((m: { name: string }) => m.name === 'Demo Sedan');
  const trims = await call(page, 'GET', `/catalog/models/${model.id}/trims?year=2022`);
  const listing = await call(page, 'POST', '/listings', {
    vehicle: {
      trimId: trims[0].id,
      modelYear: 2022,
      mileageKm: 12000,
      fuelType: 'DIESEL',
      transmission: 'AUTOMATIC',
      bodyType: 'SEDAN',
    },
  });
  const id = listing.id as string;
  await call(page, 'PATCH', `/listings/${id}`, {
    title,
    price: 880000,
    city: 'Antalya',
    district: 'Muratpaşa',
  });
  await call(page, 'PUT', `/listings/${id}/damages`, {
    damages: DAMAGE_PARTS.map((part) => ({ part, state: 'ORIGINAL' })),
  });
  for (const c of ['#e67e22', '#8e44ad', '#16a085']) {
    await uploadPhoto(page, request, id, await jpeg(page, c));
  }
  await expect
    .poll(async () => (await call(page, 'GET', `/listings/${id}`)).readyImageCount, {
      timeout: 30_000,
    })
    .toBe(3);
  await call(page, 'POST', `/listings/${id}/transitions`, { to: 'PENDING_APPROVAL' });
  return id;
}

test('moderatör reddeder, satıcı gerekçeyi görüp yeniden gönderir, moderatör onaylar', async ({
  browser,
}) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const sellerCtx = await browser.newContext();
  const seller = await sellerCtx.newPage();
  await signUpAndLogin(seller, `modsatici${stamp}@ornek.test`, PASSWORD);
  const title = `Moderasyon E2E ${stamp}`;
  const id = await submittedListing(seller, sellerCtx.request, title);

  const modCtx = await browser.newContext();
  const mod = await modCtx.newPage();
  const modEmail = `moderator${stamp}@ornek.test`;
  await signUpAndLogin(mod, modEmail, PASSWORD);
  // Yetkisiz: sayfa açıkça söyler
  await mod.goto('/yonetim/moderasyon');
  await expect(mod.getByText('Bu sayfa için moderasyon yetkisi gerekir.')).toBeVisible();
  // Operatör komutu: personel rolü ata
  const out = execFileSync(
    'node',
    ['dist/cli.js', '--email', modEmail, '--role', 'PLATFORM_ADMIN'],
    {
      cwd: API_DIR,
      encoding: 'utf8',
    },
  );
  expect(out).toContain('Rol atandı');

  await mod.goto('/');
  await mod.getByRole('link', { name: 'Moderasyon' }).click();
  await expect(mod.getByRole('heading', { level: 1, name: 'İlan moderasyonu' })).toBeVisible();
  await mod.getByRole('link', { name: `İncele: ${title}` }).click();
  await expect(mod.getByRole('heading', { name: title })).toBeVisible();
  await expect(mod.getByRole('img', { name: 'İlan fotoğrafı 1' })).toBeVisible();
  await expect(mod.getByText('Tüm parçalar orijinal beyan edildi.')).toBeVisible();
  await expectAccessible(mod);

  // Ret: "Diğer" notsuz reddedilir, sonra şablon + not
  await mod.getByRole('button', { name: 'Reddet' }).click();
  await mod.getByLabel('Gerekçe').selectOption('OTHER');
  await mod.getByRole('button', { name: 'Reddi gönder' }).click();
  await expect(mod.getByText('"Diğer" seçildiğinde açıklama zorunludur')).toBeVisible();
  await mod.getByLabel('Gerekçe').selectOption('PHOTO_QUALITY');
  await mod.getByLabel('Satıcıya not').fill('Aracın tamamını gösteren fotoğraf ekleyin');
  await mod.getByRole('button', { name: 'Reddi gönder' }).click();
  await expect(mod.getByText('İlan reddedildi; satıcı bilgilendirildi.')).toBeVisible();

  // Satıcı gerekçeyi görür (uyarıda; ayrıca durum geçmişinde de listelenir)
  await seller.goto(`/ilan/${id}/duzenle`);
  await seller.getByRole('button', { name: '6. Önizleme' }).click();
  await expect(
    seller.getByRole('alert').filter({ hasText: 'Ret gerekçesi:' }).filter({
      hasText:
        'Fotoğraflar yetersiz, ilgisiz veya düşük kaliteli: Aracın tamamını gösteren fotoğraf ekleyin',
    }),
  ).toBeVisible();
  await call(seller, 'POST', `/listings/${id}/transitions`, { to: 'DRAFT' });
  await call(seller, 'POST', `/listings/${id}/transitions`, { to: 'PENDING_APPROVAL' });

  // Onay
  await mod.goto(`/yonetim/moderasyon/${id}`);
  await expect(mod.getByText('Bu ilan daha önce 1 kez reddedildi.')).toBeVisible();
  await mod.getByRole('button', { name: 'Onayla ve yayınla' }).click();
  await expect(mod.getByText('İlan onaylandı ve yayına alındı.')).toBeVisible();
  await expect(mod.getByRole('button', { name: 'Yayından kaldır' })).toBeVisible();

  const pub = await seller.request.get(`/api/v1/listings/${id}`);
  expect((await pub.json()).status).toBe('ACTIVE');

  await sellerCtx.close();
  await modCtx.close();
});
