import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * Uçtan uca testler: gerçek API (derlenmiş) + Next.js üretim sunucusu.
 * API + worker + web. Önkoşul: `pnpm infra:up`, `pnpm build` ve migration'lar uygulanmış olmalı.
 */
const root = path.resolve(import.meta.dirname, '../..');
const envFile = fs.existsSync(path.join(root, '.env')) ? '.env' : '.env.example';
process.loadEnvFile(path.join(root, envFile));

const WEB_PORT = 3100;
// Next `rewrites` hedefi derleme anında sabitlenir (varsayılan :4000); bu yüzden API bu portta.
const API_PORT = 4000;
const sharedEnv = {
  ...(process.env as Record<string, string>),
  API_PORT: String(API_PORT),
  API_INTERNAL_URL: `http://localhost:${API_PORT}`,
  WEB_ORIGIN: `http://localhost:${WEB_PORT}`,
  APP_ENV: 'test',
  LOG_LEVEL: 'warn',
  SWAGGER_ENABLED: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'off',
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Önceden kurulu tarayıcı varsa (ör. bulut geliştirme ortamı) onu kullan.
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
          ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
          : {},
      },
    },
  ],
  webServer: [
    {
      command: 'node ../api/dist/main.js',
      url: `http://localhost:${API_PORT}/api/v1/health/live`,
      env: sharedEnv,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Fotoğraf işleme kuyruğunu tüketen worker (ADR-001, ADR-017).
      command: 'node ../api/dist/worker.js',
      env: { ...sharedEnv, LOG_LEVEL: 'info' },
      wait: { stdout: /Worker başladı/ },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `pnpm exec next start --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      env: sharedEnv,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
