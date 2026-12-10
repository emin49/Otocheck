import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/** Mailpit'te alıcıya giden son e-postadaki `pathPart?token=…` bağlantısının yolu. */
export async function mailLink(to: string, pathPart: string): Promise<string> {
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
      if (match) {
        const url = new URL(match[0]);
        return url.pathname + url.search;
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`E-posta bulunamadı: ${to}`);
}

export async function expectAccessible(page: Page) {
  // Next.js meta verisi (title) akışla sonradan eklenebilir; taramadan önce bekle.
  await expect(page).toHaveTitle(/\S/);
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(a11y.violations).toEqual([]);
}

/** API üzerinden kayıt + Mailpit bağlantısıyla doğrulama + arayüzden giriş. */
export async function signUpAndLogin(
  page: Page,
  email: string,
  password: string,
  accountType: 'INDIVIDUAL' | 'CORPORATE' = 'INDIVIDUAL',
) {
  const res = await page.request.post('/api/v1/auth/register', {
    data: {
      accountType,
      email,
      password,
      firstName: 'Deneme',
      lastName: 'Kullanıcı',
      consents: { kvkkNotice: true, termsOfUse: true },
    },
  });
  expect(res.status()).toBe(202);
  await page.goto(await mailLink(email, '/e-posta-dogrula'));
  await expect(page.getByText('E-posta adresiniz doğrulandı')).toBeVisible();
  await page.goto('/giris?returnTo=/hesap');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Parola').fill(password);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/hesap');
}
