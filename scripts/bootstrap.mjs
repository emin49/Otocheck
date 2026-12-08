#!/usr/bin/env node
// OTOCHECK yerel kurulum: tek komutla altyapı + veritabanı hazır hale gelir.
// Kullanım: pnpm bootstrap      Ardından: pnpm dev
/* eslint-disable no-console */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const run = (cmd) => {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { cwd: root, stdio: 'inherit' });
};
const fail = (msg) => {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
};

// 1. Önkoşullar
const [major, minor] = process.versions.node.split('.').map(Number);
if (!((major === 22 && minor >= 12) || major >= 24))
  fail(`Node 22.12+ veya 24+ gerekli (mevcut: ${process.version}).`);
try {
  execSync('docker info', { stdio: 'ignore' });
} catch {
  fail('Docker çalışmıyor. Docker Desktop / dockerd başlatıp tekrar deneyin.');
}

// 2. Ortam dosyası (mevcutsa dokunulmaz)
const envFile = path.join(root, '.env');
if (!fs.existsSync(envFile)) {
  fs.copyFileSync(path.join(root, '.env.example'), envFile);
  console.log('✔ .env oluşturuldu (.env.example kopyası — yalnızca yerel değerler)');
} else {
  console.log('✔ .env mevcut, değiştirilmedi');
}

// 3. Bağımlılıklar, altyapı, derleme, migration, seed
run('pnpm install --frozen-lockfile');
run('pnpm infra:up');
run('pnpm turbo run build --filter=@otocheck/database...');
run('pnpm db:migrate');
run('pnpm db:seed');

console.log(`
✔ Kurulum tamamlandı.

  pnpm dev           → Web http://localhost:3000 · API http://localhost:4000/api/v1
  pnpm dev:worker    → Arka plan işleri (API derlendikten sonra)
  Swagger            → http://localhost:4000/api/docs
  Mailpit (e-posta)  → http://localhost:8025
`);
