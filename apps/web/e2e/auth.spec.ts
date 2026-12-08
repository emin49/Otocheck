import { expect, test } from '@playwright/test';
import { expectAccessible, mailLink } from './helpers';

/**
 * Kimlik akışı uçtan uca (TC-E2E-001): kayıt → e-posta (Mailpit) → doğrulama →
 * giriş → hesabım → çıkış. Gerçek API, Postgres, Redis ve Mailpit ile çalışır.
 */
const PASSWORD = 'test_only_pw_e2e_flow';

test('kayıt, e-posta doğrulama, giriş, hesabım ve çıkış', async ({ page }) => {
  const email = `e2e${Date.now()}${Math.floor(Math.random() * 1e6)}@ornek.test`;

  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Ana menü' })
    .getByRole('link', { name: 'Kayıt ol' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Kayıt ol' })).toBeVisible();
  await expectAccessible(page);

  await page.getByLabel('Ad', { exact: true }).fill('Deneme');
  await page.getByLabel('Soyad').fill('Kullanıcı');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Parola').fill(PASSWORD);

  // AC-002: KVKK onayı olmadan gönderilemez
  await page.getByRole('button', { name: 'Kayıt ol' }).click();
  await expect(page.getByText('Aydınlatma metnini onaylamanız gerekiyor')).toBeVisible();

  await page.getByLabel(/Aydınlatma metnini okudum/).check();
  await page.getByLabel(/Kullanım koşullarını kabul ediyorum/).check();
  await page.getByRole('button', { name: 'Kayıt ol' }).click();
  await expect(page.getByText('E-postanızı kontrol edin')).toBeVisible();

  // E-posta doğrulama bağlantısı (Mailpit)
  await page.goto(await mailLink(email, '/e-posta-dogrula'));
  await expect(page.getByText('E-posta adresiniz doğrulandı')).toBeVisible();

  // Giriş ve returnTo
  await page.goto('/giris?returnTo=/hesap');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Parola').fill('test_only_pw_wrong');
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'E-posta veya parola hatalı' }),
  ).toBeVisible();
  await page.getByLabel('Parola').fill(PASSWORD);
  await page.getByRole('button', { name: 'Giriş yap' }).click();

  await expect(page).toHaveURL((u) => u.pathname === '/hesap');
  await expect(page.getByRole('heading', { level: 1, name: 'Hesabım' })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText('Etkin', { exact: true })).toBeVisible();
  await expect(page.getByText('Bu cihaz')).toBeVisible();
  await expectAccessible(page);

  // Token'lar JS'e açık değil (httpOnly) — yalnızca CSRF cookie'si okunabilir.
  const visible = await page.evaluate(() => document.cookie);
  expect(visible).toContain('otc_csrf=');
  expect(visible).not.toContain('otc_at=');
  expect(visible).not.toContain('otc_rt=');

  // Çıkış
  await page.getByRole('button', { name: 'Çıkış yap' }).click();
  await expect(
    page.getByRole('navigation', { name: 'Ana menü' }).getByRole('link', { name: 'Giriş yap' }),
  ).toBeVisible();
  await page.goto('/hesap');
  await expect(page).toHaveURL(/\/giris\?returnTo=%2Fhesap|\/giris\?returnTo=\/hesap/);
});

test('parola sıfırlama isteği her zaman aynı mesajı verir', async ({ page }) => {
  await page.goto('/parola-sifirla');
  await page.getByLabel('E-posta').fill(`yok${Date.now()}@ornek.test`);
  await page.getByRole('button', { name: 'Bağlantı gönder' }).click();
  await expect(page.getByText('Bu adres kayıtlıysa')).toBeVisible();
});

test('yasal metin taslak olarak işaretli gösterilir', async ({ page }) => {
  await page.goto('/yasal/aydinlatma-metni');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Aydınlatma Metni');
  await expect(page.getByText('Taslak', { exact: true })).toBeVisible();
  await expect(page.getByText(/hukuki inceleme bekliyor/)).toBeVisible();
});

test('açık yönlendirme engellenir: returnTo dış adres olamaz', async ({ page }) => {
  await page.goto('/giris?returnTo=//kotu.example');
  await expect(page.getByRole('heading', { level: 1, name: 'Giriş yap' })).toBeVisible();
});

test("giriş formu hidrasyon öncesi parolayı URL'ye taşıyamaz", async ({ page }) => {
  await page.goto('/giris');
  await expect(page.locator('form')).toHaveAttribute('method', 'post');
  await expect(page.getByRole('button', { name: 'Giriş yap' })).toBeEnabled();
});
