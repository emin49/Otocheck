import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';

/**
 * API entegrasyon testleri ayrı `otocheck_api_test` veritabanını kullanır
 * (veritabanı paketinin `otocheck_test`'iyle paralel çalışabilsin diye).
 * Her koşuda şema sıfırlanır, migration'lar ve referans seed uygulanır.
 */
export const API_TEST_DB = 'otocheck_api_test';
const OWNER = 'postgresql://otocheck_owner:local_dev_only@localhost:5432';
export const API_TEST_OWNER_URL =
  process.env.TEST_API_DATABASE_MIGRATION_URL ?? `${OWNER}/${API_TEST_DB}`;
export const API_TEST_APP_URL =
  process.env.TEST_API_DATABASE_URL ??
  `postgresql://otocheck_app:local_dev_only_app@localhost:5432/${API_TEST_DB}`;

export default async function globalSetup(): Promise<void> {
  const admin = new Client({
    connectionString: API_TEST_OWNER_URL.replace(/\/[^/]+$/, '/postgres'),
  });
  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      API_TEST_DB,
    ]);
    if (!rowCount) await admin.query(`CREATE DATABASE ${API_TEST_DB}`);
  } finally {
    await admin.end();
  }
  const db = new Client({ connectionString: API_TEST_OWNER_URL });
  await db.connect();
  try {
    await db.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  } finally {
    await db.end();
  }
  const dbPkg = path.resolve(import.meta.dirname, '../../../../infrastructure/database');
  const env = {
    ...process.env,
    DATABASE_MIGRATION_URL: API_TEST_OWNER_URL,
    DATABASE_URL: API_TEST_OWNER_URL,
    SEED_DEMO: 'false',
  };
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], { cwd: dbPkg, env, stdio: 'pipe' });
  execFileSync('node', ['dist/seed/seed.js'], { cwd: dbPkg, env, stdio: 'pipe' });
}
