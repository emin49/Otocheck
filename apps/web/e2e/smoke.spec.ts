import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Faz 3 duman testi (TC-E2E-000)', () => {
  test('ana sayfa açılır, Türkçe ve erişilebilir', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/OTOCHECK/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('güvenilir işlem dosyası');
    // Planlanan modüller "Planlandı" olarak işaretli olmalı (sahte özellik yok).
    await expect(page.getByText('Planlandı')).toBeVisible();

    const a11y = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(a11y.violations).toEqual([]);
  });

  test('sistem durumu sayfası web → API → DB/Redis/S3 zincirini doğrular', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Sistem durumu', exact: true }).click();
    await expect(page).toHaveURL(/\/durum$/);

    await expect(page.getByTestId('status-summary')).toContainText('Tüm sistemler çalışıyor');
    for (const name of ['database', 'redis', 'storage']) {
      await expect(page.getByTestId(`check-${name}`)).toContainText('Çalışıyor');
    }
    await expect(page.getByText('Herkese açık ilanlar')).toBeVisible();

    await page.getByRole('button', { name: 'Yenile' }).click();
    await expect(page.getByTestId('status-summary')).toContainText('Tüm sistemler çalışıyor');

    const a11y = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
      .analyze();
    expect(a11y.violations).toEqual([]);
  });

  test("API aynı origin üzerinden proxy'lenir (ADR-020) ve hata Problem Details döner", async ({
    request,
  }) => {
    const live = await request.get('/api/v1/health/live');
    expect(live.status()).toBe(200);
    const missing = await request.get('/api/v1/olmayan-uc');
    expect(missing.status()).toBe(404);
    expect(missing.headers()['content-type']).toContain('application/problem+json');
    expect((await missing.json()).code).toBe('NOT_FOUND');
  });

  test('bilinmeyen sayfa 404 ve güvenlik başlıkları', async ({ page }) => {
    const res = await page.goto('/olmayan-sayfa');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Sayfa bulunamadı' })).toBeVisible();
    const headers = res!.headers();
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });
});
