import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'prisma/config';

// Prisma 7 .env dosyasını kendisi yüklemez; yerelde depo kökündeki .env okunur.
const rootEnv = path.resolve(import.meta.dirname, '../../.env');
if (process.env.NODE_ENV !== 'production' && fs.existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// Migration'lar tablo sahibi rolle çalışır (DATABASE_MIGRATION_URL); uygulama
// çalışma zamanında RLS'ye tabi otocheck_app rolüyle bağlanır (DATABASE_URL).
// `prisma generate` URL gerektirmez; bu yüzden boş değere izin verilir.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node dist/seed/seed.js',
  },
  datasource: {
    url: process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL ?? '',
  },
});
