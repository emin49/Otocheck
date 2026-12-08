// TC-PERF-006 — RLS ek yükü ölçümü (ADR-004 karar testi).
// Kullanım: pnpm --filter @otocheck/database bench:rls   (önce: pnpm infra:up, paket derlenmiş olmalı)
// Ayrı `otocheck_bench` veritabanı oluşturur; geliştirme verisine dokunmaz.
/* eslint-disable no-console */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { createPrismaClient, withTenantContext } from '../dist/src/index.js';

const HOST = process.env.BENCH_DB_HOST ?? 'localhost:5432';
const OWNER_URL = `postgresql://otocheck_owner:${process.env.POSTGRES_PASSWORD ?? 'local_dev_only'}@${HOST}`;
const APP_URL = `postgresql://otocheck_app:${process.env.OTOCHECK_APP_PASSWORD ?? 'local_dev_only_app'}@${HOST}/otocheck_bench`;
const ORGS = Number(process.env.BENCH_ORGS ?? 200);
const LISTINGS = Number(process.env.BENCH_LISTINGS ?? 100_000);
const ITERATIONS = Number(process.env.BENCH_ITERATIONS ?? 4_000);
const CONCURRENCY = Number(process.env.BENCH_CONCURRENCY ?? 10);
const WARMUP = 500;
const ROUNDS = Number(process.env.BENCH_ROUNDS ?? 3);

async function prepare() {
  const admin = new pg.Client({ connectionString: `${OWNER_URL}/otocheck` });
  await admin.connect();
  await admin.query('DROP DATABASE IF EXISTS otocheck_bench WITH (FORCE)');
  await admin.query('CREATE DATABASE otocheck_bench');
  await admin.end();
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: path.resolve(import.meta.dirname, '..'),
    env: { ...process.env, DATABASE_MIGRATION_URL: `${OWNER_URL}/otocheck_bench` },
    stdio: 'pipe',
  });
  const db = new pg.Client({ connectionString: `${OWNER_URL}/otocheck_bench` });
  await db.connect();
  await db.query(
    `
    INSERT INTO users(id,email,password_hash,account_type,status,updated_at)
      SELECT gen_random_uuid(), 'u'||g||'@bench.local','x','CORPORATE','ACTIVE',now()
      FROM generate_series(1, $1::int) g;
    INSERT INTO organizations(id,type,legal_name,display_name,slug,tax_number_encrypted,tax_number_hash,tax_office,city,district,address_line,updated_at)
      SELECT gen_random_uuid(),'DEALER','Org '||g,'Org '||g,'org-'||g,'\\x00','h'||g,'V','İstanbul','Kadıköy','x',now()
      FROM generate_series(1, $1::int) g;
  `.replaceAll('$1::int', String(ORGS)),
  );
  await db.query(`
    INSERT INTO vehicles(id,model_year,mileage_km,fuel_type,transmission,body_type,updated_at)
      SELECT gen_random_uuid(), 2010 + (g % 15), (g * 37) % 250000, 'DIESEL','AUTOMATIC','SEDAN', now()
      FROM generate_series(1, ${LISTINGS}) g;
    WITH o AS (SELECT id, row_number() OVER () AS rn FROM organizations),
         u AS (SELECT id, row_number() OVER () AS rn FROM users),
         v AS (SELECT id, row_number() OVER () AS rn FROM vehicles)
    INSERT INTO listings(id,vehicle_id,owner_user_id,organization_id,status,price,created_at,updated_at)
      SELECT gen_random_uuid(), v.id, u.id,
             CASE WHEN v.rn % 10 < 7 THEN o.id END,
             (ARRAY['DRAFT','PENDING_APPROVAL','ACTIVE','ACTIVE','ACTIVE','RESERVED','SOLD','ARCHIVED'])[1 + v.rn % 8]::"ListingStatus",
             100000 + (v.rn * 911) % 3000000,
             now() - (v.rn || ' minutes')::interval, now()
      FROM v JOIN o ON o.rn = 1 + v.rn % ${ORGS} JOIN u ON u.rn = 1 + v.rn % ${ORGS};
    ANALYZE;
  `);
  const { rows } = await db.query(
    "SELECT o.id AS org, u.id AS usr FROM organizations o JOIN users u ON u.email = replace(o.slug, 'org-', 'u') || '@bench.local'",
  );
  await db.end();
  return rows;
}

function pct(sorted, p) {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function run(name, fn, pairs) {
  let i = 0;
  for (let w = 0; w < WARMUP; w++) await fn(pairs[w % pairs.length]);
  const lat = [];
  const started = performance.now();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (i < ITERATIONS) {
        const pair = pairs[i++ % pairs.length];
        const t = performance.now();
        await fn(pair);
        lat.push(performance.now() - t);
      }
    }),
  );
  const total = performance.now() - started;
  lat.sort((a, b) => a - b);
  return {
    name,
    p50: pct(lat, 50),
    p95: pct(lat, 95),
    p99: pct(lat, 99),
    rps: (ITERATIONS / total) * 1000,
  };
}

const query = (client, org) =>
  client.listing.findMany({
    where: { organizationId: org, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: { id: true, status: true, price: true, createdAt: true },
  });

async function main() {
  console.log(`Veri hazırlanıyor: ${ORGS} org, ${LISTINGS} ilan…`);
  const pairs = await prepare();
  const owner = createPrismaClient({
    connectionString: `${OWNER_URL}/otocheck_bench`,
    maxConnections: CONCURRENCY,
  });
  const app = createPrismaClient({ connectionString: APP_URL, maxConnections: CONCURRENCY });

  // Doğruluk: RLS'li yol yalnızca kendi org'unu görür, sonuç kümesi temel durumla aynıdır.
  const sample = pairs[0];
  const a = await query(owner, sample.org);
  const b = await withTenantContext(app, { userId: sample.usr, orgIds: [sample.org] }, (tx) =>
    query(tx, sample.org),
  );
  if (a.length === 0 || JSON.stringify(a) !== JSON.stringify(b))
    throw new Error('Sonuç kümeleri farklı');

  const scenarios = {
    A: (p) => query(owner, p.org),
    C: (p) =>
      withTenantContext(owner, { userId: p.usr, orgIds: [p.org] }, (tx) => query(tx, p.org)),
    B: (p) => withTenantContext(app, { userId: p.usr, orgIds: [p.org] }, (tx) => query(tx, p.org)),
    // D: batch (dizi) transaction — set_config + sorgu tek transaction'da, JS geri çağrısı yok.
    D: (p) =>
      app.$transaction([
        app.$executeRaw`SELECT set_config('app.user_id', ${p.usr}, true), set_config('app.org_ids', ${`{${p.org}}`}, true), set_config('app.bypass_tenant', '', true)`,
        query(app, p.org),
      ]),
  };
  const results = { A: [], B: [], C: [], D: [] };
  for (let r = 0; r < ROUNDS; r++) {
    for (const key of ['A', 'C', 'B', 'D'])
      results[key].push(await run(key, scenarios[key], pairs));
  }
  await Promise.all([owner.$disconnect(), app.$disconnect()]);

  const median = (arr, k) => arr.map((x) => x[k]).sort((x, y) => x - y)[Math.floor(arr.length / 2)];
  const summary = Object.fromEntries(
    Object.entries(results).map(([k, arr]) => [
      k,
      {
        p50: median(arr, 'p50'),
        p95: median(arr, 'p95'),
        p99: median(arr, 'p99'),
        rps: median(arr, 'rps'),
      },
    ]),
  );
  const overheadTotal = (summary.B.p95 / summary.A.p95 - 1) * 100;
  const overheadPolicy = (summary.B.p95 / summary.C.p95 - 1) * 100;
  const overheadBatch = (summary.D.p95 / summary.A.p95 - 1) * 100;
  const report = {
    date: new Date().toISOString(),
    environment: {
      node: process.version,
      cpus: os.cpus().length,
      cpu: os.cpus()[0]?.model,
      postgres: 'docker postgres:16.16-alpine',
    },
    params: { ORGS, LISTINGS, ITERATIONS, CONCURRENCY, ROUNDS },
    summary,
    overheadPct: {
      totalVsBaseline: overheadTotal,
      policyOnly: overheadPolicy,
      batchVsBaseline: overheadBatch,
    },
    // ADR-004 (2026-12-08): ölçüt mutlak — RLS'li yolun p95 artışı ≤ 10 ms.
    deltaP95Ms: summary.B.p95 - summary.A.p95,
    thresholdMs: 10,
    pass: summary.B.p95 - summary.A.p95 <= 10,
  };
  const fmt = (x) => x.toFixed(2);
  console.log('\nSenaryo | p50 ms | p95 ms | p99 ms | istek/sn');
  for (const [k, label] of [
    ['A', 'A RLS yok, transaction yok'],
    ['C', 'C transaction + set_config, RLS yok'],
    ['B', 'B RLS + withTenantContext (üretim yolu)'],
    ['D', 'D RLS + batch transaction'],
  ]) {
    const s = summary[k];
    console.log(`${label} | ${fmt(s.p50)} | ${fmt(s.p95)} | ${fmt(s.p99)} | ${s.rps.toFixed(0)}`);
  }
  console.log(`\nToplam ek yük (B vs A, p95): %${fmt(overheadTotal)}`);
  console.log(`Yalnızca politika ek yükü (B vs C, p95): %${fmt(overheadPolicy)}`);
  console.log(`Batch transaction ek yükü (D vs A, p95): %${fmt(overheadBatch)}`);
  console.log(`p95 artışı (B − A): ${fmt(report.deltaP95Ms)} ms`);
  console.log(report.pass ? 'SONUÇ: GEÇTİ (≤ 10 ms)' : 'SONUÇ: KALDI (> 10 ms)');
  const out = path.resolve(import.meta.dirname, 'results');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'rls-overhead.json'), JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
