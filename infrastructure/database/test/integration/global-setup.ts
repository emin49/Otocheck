import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';
import { TEST_OWNER_URL } from './db-env.js';

/** Test veritabanını sıfırlar ve tüm migration'ları uygular. */
export default async function globalSetup(): Promise<void> {
  const client = new Client({ connectionString: TEST_OWNER_URL });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  } finally {
    await client.end();
  }
  const pkgRoot = path.resolve(import.meta.dirname, '../..');
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: pkgRoot,
    env: { ...process.env, DATABASE_MIGRATION_URL: TEST_OWNER_URL },
    stdio: 'pipe',
  });
}
