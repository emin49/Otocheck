import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/**
 * Kimlik akışı uçtan uca (TC-E2E-001): kayıt → e-posta (Mailpit) → doğrulama →
 * giriş → hesabım → çıkış. Gerçek API, Postgres, Redis ve Mailpit ile çalışır.
 */
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';
const PASSWORD = 'test_only_pw_e2e_flow';

async function mailLink(to: string, pathPart: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const search = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    for (const m of messages ?? []) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as {
        Text: string;
      };
      const match = new RegExp(`https?://\\S*${pathPart}\\?token=[A-Za-z0-9_-]+`).exec(msg.Text);
      if (match) return new URL(match[0]).pathname + new URL(match[0]).search;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`E-posta bulunamadı: ${to}`);
}

async function expectAccessible(page: Page) {
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(a11y.violations).toEqual([]);
}

test('kayıt, e-posta doğrulama, giriş, hesabım ve çıkış', async ({ page }) => {
  const email = `e2e${Date.now()}@ornek.test`;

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

  await expect(page).toHaveURL(/\/hesap$/);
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
