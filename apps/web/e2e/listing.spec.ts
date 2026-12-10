import { expect, type Page, test } from '@playwright/test';
import { expectAccessible, signUpAndLogin } from './helpers';

/**
 * İlan sihirbazı (TC-E2E-003): demo katalogdan araç seçimi → adımlar → önizleme.
 * Demo katalog `pnpm db:seed` ile yüklenir (is_demo, "Demo" önekli kayıtlar).
 * İlk senaryo fotoğrafsız kalır (onaya gönderme kapalı); ikincisi gerçek yükleme + worker
 * işleme ile onaya gönderir.
 */
const PASSWORD = 'test_only_pw_e2e_listing';
const VIN = 'WVWZZZ1KZAW000123';

test('bireysel satıcı taslak ilanı adım adım doldurur; VIN gösterilmez', async ({ page }) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  await signUpAndLogin(page, `satici${stamp}@ornek.test`, PASSWORD);

  await page.getByRole('link', { name: 'İlanlarım' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'İlanlarım' })).toBeVisible();
  await page.getByRole('link', { name: 'Yeni ilan' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Yeni ilan oluştur' })).toBeVisible();

  // AC-037: marka → model → yıl → donanım
  await page.getByLabel('Marka').selectOption({ label: 'Demo Marka Anadolu' });
  await expect(page.getByText('Demo katalog').first()).toBeVisible();
  await page.getByLabel('Model', { exact: true }).selectOption({ label: 'Demo Sedan' });
  await page.getByLabel('Model yılı').selectOption('2021');
  await page.getByLabel('Donanım paketi / motor').selectOption({ label: 'Demo Donanım' });
  await expect(page.getByLabel('Yakıt')).toHaveValue('DIESEL');
  await expect(page.getByLabel('Kasa tipi')).toHaveValue('SEDAN');
  await page.getByLabel('Kilometre').fill('68000');
  await expectAccessible(page);

  // AC-046: geçersiz VIN alan hatası
  await page.getByLabel('Şasi numarası (VIN)').fill('WVWZZZ1KZAW00012O');
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click();
  await expect(
    page.getByText('Şasi numarası 17 karakter olmalı ve I, O, Q içermemeli'),
  ).toBeVisible();
  await page.getByLabel('Şasi numarası (VIN)').fill(VIN);
  await page.getByLabel('Plaka').fill('34 ABC 123');
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click();

  // Taslak oluştu → donanım adımı
  await expect(page).toHaveURL(/\/ilan\/[0-9a-f-]{36}\/duzenle$/);
  await expect(page.getByText('Taslak', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '2. Donanım' })).toHaveAttribute(
    'aria-current',
    'step',
  );
  await page.getByLabel('ABS').check();
  await page.getByLabel('Bluetooth').check();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click();

  // Hasar beyanı
  await page.getByLabel('Motor kaputu: durum').selectOption({ label: 'Boyalı' });
  await page.getByLabel('Motor kaputu: Not').fill('Taş izi nedeniyle');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click();

  // Fotoğraf adımı: henüz fotoğraf yok
  await expect(page.getByText('Hazır fotoğraf: 0 / en az 3')).toBeVisible();
  await expect(page.getByText('Henüz fotoğraf yok.')).toBeVisible();
  await page
    .getByRole('button', { name: /Fiyat ve konum/ })
    .last()
    .click();

  // Fiyat ve konum
  await page.getByLabel('İlan başlığı').fill('Bakımlı demo sedan');
  await page.getByLabel('Fiyat (TL)').fill('1250000');
  await page.getByLabel('İl', { exact: true }).selectOption('Ankara');
  await page.getByLabel('İlçe').fill('Çankaya');
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click();

  // Önizleme: yalnızca fotoğraf eksik, onaya gönderme kapalı
  await expect(page.getByRole('heading', { name: 'Bakımlı demo sedan' })).toBeVisible();
  await expect(page.getByText('• En az 3 fotoğraf')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Onaya gönder' })).toBeDisabled();
  await expect(page.getByText('Kayıtlı (ilanda görünmez)')).toBeVisible();
  await expect(page.getByText(VIN)).toHaveCount(0);
  await expect(page.getByText(/34\s?ABC\s?123/)).toHaveCount(0);
  await expectAccessible(page);

  // AC-040: yenilenince kalınan adımdan devam
  await page.reload();
  await expect(page.getByRole('button', { name: '6. Önizleme' })).toHaveAttribute(
    'aria-current',
    'step',
  );

  // Kaydedilen değerler geri yüklenir
  await page.getByRole('button', { name: '3. Hasar beyanı' }).click();
  await expect(page.getByLabel('Motor kaputu: durum')).toHaveValue('PAINTED');
  await page.getByRole('button', { name: '1. Araç' }).click();
  await expect(page.getByLabel('Şasi numarası (VIN)')).toHaveValue('');
  await expect(page.getByText('Kayıtlı — değiştirmek için yeni değer girin').first()).toBeVisible();

  // İlanlarım listesi
  await page.goto('/ilanlarim');
  await expect(page.getByText('Bakımlı demo sedan')).toBeVisible();
  await expect(page.getByText('1 eksik bilgi')).toBeVisible();
  await expectAccessible(page);

  // Taslağı sil
  await page.getByRole('link', { name: 'Düzenle: Bakımlı demo sedan' }).click();
  await page.getByRole('button', { name: '6. Önizleme' }).click();
  await page.getByRole('button', { name: 'Taslağı sil' }).click();
  await page.getByRole('button', { name: 'Taslağı sil' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/ilanlarim');
  await expect(page.getByText('Henüz ilanınız yok.')).toBeVisible();
});

/** Tarayıcıda canvas ile gerçek JPEG üretir (test görseli; harici dosya gerekmez). */
async function jpeg(page: Page, color: string): Promise<Buffer> {
  const b64 = await page.evaluate((c) => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 640, 480);
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]!;
  }, color);
  return Buffer.from(b64, 'base64');
}

test('fotoğraflar yüklenir, işlenir ve ilan onaya gönderilir (FR-023, BR-001)', async ({
  page,
}) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  await signUpAndLogin(page, `foto${stamp}@ornek.test`, PASSWORD);
  await page.goto('/ilan/yeni');
  await page.getByLabel('Marka').selectOption({ label: 'Demo Marka Anadolu' });
  await page.getByLabel('Model', { exact: true }).selectOption({ label: 'Demo Sedan' });
  await page.getByLabel('Model yılı').selectOption('2022');
  await page.getByLabel('Donanım paketi / motor').selectOption({ label: 'Demo Donanım' });
  await page.getByLabel('Kilometre').fill('15000');
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click();
  await expect(page).toHaveURL(/\/ilan\/[0-9a-f-]{36}\/duzenle$/);
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click(); // donanım
  await expect(page.getByLabel('Motor kaputu: durum')).toBeVisible();
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click(); // hasar

  await expect(page.getByText('Hazır fotoğraf: 0 / en az 3')).toBeVisible();
  const files = await Promise.all(
    ['#c0392b', '#2980b9', '#27ae60'].map(async (c, i) => ({
      name: `arac-${i + 1}.jpg`,
      mimeType: 'image/jpeg',
      buffer: await jpeg(page, c),
    })),
  );
  // Uzantısı/türü görsel gibi görünen ama görsel olmayan dosya: worker reddeder
  files.push({ name: 'sahte.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<html>x</html>') });
  await page.locator('#listing-photos').setInputFiles(files);

  // Worker işledikçe sayfa kendini yeniler
  await expect(page.getByText('Hazır fotoğraf: 3 / en az 3')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Reddedildi: Dosya geçerli bir görsel değil')).toBeVisible();
  await expect(page.getByRole('img', { name: 'İlan fotoğrafı 1' })).toBeVisible();
  // Otomatik kapak: ilk hazır olan görsel (işlenme sırası paralel olduğundan herhangi biri)
  const cover = page.getByText('Kapak', { exact: true });
  await expect(cover).toHaveCount(1);
  await expectAccessible(page);

  // Kapak olmayan bir görseli kapak yap, reddedileni sil
  const otherLabel = await page
    .locator('li[data-status="READY"]')
    .filter({ hasNot: page.getByText('Kapak', { exact: true }) })
    .last()
    .getByRole('img')
    .getAttribute('alt');
  const other = page
    .locator('li[data-status]')
    .filter({ has: page.getByRole('img', { name: otherLabel!, exact: true }) });
  await other.getByRole('button', { name: /^Kapak yap/ }).click();
  await expect(other.getByText('Kapak', { exact: true })).toBeVisible();
  await expect(cover).toHaveCount(1);
  await page.getByRole('button', { name: 'Sil: İlan fotoğrafı 4' }).click();
  await expect(page.locator('li[data-status="FAILED"]')).toHaveCount(0);

  // Görsel API üzerinden WebP olarak gelir
  const src = await page.getByRole('img', { name: 'İlan fotoğrafı 1' }).getAttribute('src');
  const img = await page.request.get(src!);
  expect(img.status()).toBe(200);
  expect(img.headers()['content-type']).toBe('image/webp');

  await page
    .getByRole('button', { name: /Fiyat ve konum/ })
    .last()
    .click();
  await page.getByLabel('İlan başlığı').fill('Fotoğraflı demo sedan');
  await page.getByLabel('Fiyat (TL)').fill('990000');
  await page.getByLabel('İl', { exact: true }).selectOption('İzmir');
  await page.getByLabel('İlçe').fill('Bornova');
  await page.getByRole('button', { name: 'Kaydet ve devam et' }).click();

  await expect(page.getByRole('heading', { name: 'Fotoğraflı demo sedan' })).toBeVisible();
  await page.getByRole('button', { name: 'Onaya gönder' }).click();
  await expect(page.getByText('Onay bekliyor').first()).toBeVisible();
});
