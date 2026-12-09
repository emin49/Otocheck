import { expect, test } from '@playwright/test';
import { expectAccessible, signUpAndLogin } from './helpers';

/**
 * İlan sihirbazı (TC-E2E-003): demo katalogdan araç seçimi → adımlar → önizleme.
 * Demo katalog `pnpm db:seed` ile yüklenir (is_demo, "Demo" önekli kayıtlar).
 * Fotoğraf yükleme henüz yok (E-12a); bu yüzden onaya gönderme kapalı kalır.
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

  // Fotoğraf adımı: işlevsiz düğme yok, durum açıkça belirtilir
  await expect(page.getByText('Fotoğraf yükleme henüz kullanıma açık değil')).toBeVisible();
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
