import { isValidVkn } from '@otocheck/shared';
import { expect, test } from '@playwright/test';
import { expectAccessible, mailLink, signUpAndLogin } from './helpers';

/** Galeri akışı (TC-E2E-002): oluşturma → davet → kabul → ekipten çıkarma. */
const PASSWORD = 'test_only_pw_e2e_org';

function fakeVkn(): string {
  for (;;) {
    const base = String(Math.floor(Math.random() * 1e9)).padStart(9, '1');
    for (let d = 0; d < 10; d++) if (isValidVkn(base + d)) return base + d;
  }
}

test('galeri oluşturma, çalışan daveti, kabul ve ekipten çıkarma', async ({ page, browser }) => {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  const ownerEmail = `galeri${stamp}@ornek.test`;
  const employeeEmail = `calisan${stamp}@ornek.test`;
  const vkn = fakeVkn();

  // AC-005: kurumsal hesap galeri sihirbazına yönlendirilir
  await signUpAndLogin(page, ownerEmail, PASSWORD, 'CORPORATE');
  await page.getByRole('link', { name: 'Galeri profilini oluştur' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Galeri profili oluştur' }),
  ).toBeVisible();
  await expectAccessible(page);

  await page.getByLabel('Ticari unvan').fill('E2E Otomotiv Ltd. Şti.');
  await page.getByLabel('Görünen ad').fill(`E2E Otomotiv ${stamp}`);
  await page.getByLabel(/Vergi kimlik no/).fill(vkn);
  await page.getByLabel('Vergi dairesi').fill('Kadıköy');
  await page.getByLabel('İl', { exact: true }).fill('İstanbul');
  await page.getByLabel('İlçe', { exact: true }).fill('Kadıköy');
  await page.getByLabel('Adres', { exact: true }).fill('Örnek Cad. No: 1');
  await page.getByRole('button', { name: 'Galeriyi oluştur' }).click();

  // AC-027: PENDING ve vergi no maskeli
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`E2E Otomotiv ${stamp}`);
  await expect(page.getByText('Doğrulama bekliyor')).toBeVisible();
  await expect(page.getByText(`••••••••${vkn.slice(-2)}`)).toBeVisible();
  await expect(page.getByText(vkn, { exact: true })).toHaveCount(0);
  const orgUrl = page.url();
  await expectAccessible(page);

  // Davet (AC-033)
  await page.getByLabel('E-posta', { exact: true }).fill(employeeEmail);
  await page.getByRole('button', { name: 'Davet gönder' }).click();
  await expect(page.getByText('Davet e-postası gönderildi.')).toBeVisible();
  await expect(page.getByText(employeeEmail)).toBeVisible();
  const inviteLink = await mailLink(employeeEmail, '/davet');

  // Çalışan ayrı tarayıcı oturumunda
  const employeeCtx = await browser.newContext({ locale: 'tr-TR' });
  const employee = await employeeCtx.newPage();
  await signUpAndLogin(employee, employeeEmail, PASSWORD);
  await employee.goto(inviteLink);
  await employee.getByRole('button', { name: 'Daveti kabul et' }).click();
  await expect(employee.getByRole('heading', { level: 1 })).toHaveText(`E2E Otomotiv ${stamp}`);
  // Çalışan ekip yönetimini görmez
  await expect(employee.getByRole('heading', { name: 'Ekibe davet et' })).toHaveCount(0);

  // Yönetici ekibi görür ve çalışanı çıkarır (AC-036)
  await page.goto(orgUrl);
  const row = page.getByRole('listitem').filter({ hasText: employeeEmail });
  await expect(row).toContainText('Çalışan');
  await row.getByRole('button', { name: 'Ekipten çıkar' }).click();
  await expect(page.getByText('Üyelik sonlandırıldı.')).toBeVisible();

  await employee.goto(orgUrl);
  await expect(employee.getByText('Kayıt bulunamadı')).toBeVisible();
  await employeeCtx.close();
});
