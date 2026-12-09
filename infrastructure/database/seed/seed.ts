/* eslint-disable no-console -- CLI betiği */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createPrismaClient } from '../src/client.js';
import { seedDemo } from './demo.js';
import { seedLegalDocuments } from './legal.js';
import { seedFeatures, seedReference } from './reference.js';

export function demoSeedAllowed(env: Record<string, string | undefined>): boolean {
  if (env.APP_ENV === 'production' || env.NODE_ENV === 'production') return false;
  return env.SEED_DEMO !== 'false';
}

async function main(): Promise<void> {
  const rootEnv = path.resolve(import.meta.dirname, '../../../../.env');
  if (process.env.NODE_ENV !== 'production' && fs.existsSync(rootEnv)) process.loadEnvFile(rootEnv);
  const url = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_MIGRATION_URL tanımlı değil');
  const prisma = createPrismaClient({
    connectionString: url,
    maxConnections: 2,
    applicationName: 'otocheck-seed',
  });
  try {
    const ref = await seedReference(prisma);
    console.log(`Referans veri: ${ref.roles} rol, ${ref.permissions} izin`);
    console.log(`Donanım listesi: ${await seedFeatures(prisma)} kayıt`);
    const legal = await seedLegalDocuments(prisma);
    console.log(`Rıza belgeleri: ${legal} TASLAK belge (hukuki inceleme bekliyor)`);
    if (demoSeedAllowed(process.env)) {
      const demo = await seedDemo(prisma);
      console.log(`DEMO katalog (is_demo=true): ${demo.brands} marka, ${demo.models} model`);
    } else {
      console.log('Demo verisi atlandı (üretim ortamı veya SEED_DEMO=false)');
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
