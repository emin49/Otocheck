import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { RedisService } from '../../src/infra/redis.service.js';
import { createTestApp } from './test-app.js';

describe('API HTTP iskeleti (TC-NFR, ADR-016/020)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app?.close());

  it('GET /api/v1/health/live → 200', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/v1/health/ready → DB, Redis ve depolama hazır', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);
    expect(res.body.status).toBe('ok');
    for (const key of ['database', 'redis', 'storage']) {
      expect(res.body.checks[key].status).toBe('up');
    }
  });

  it('GET /api/v1/health/info → herkese açık ilan bayrağı varsayılan kapalı (ADR-015)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/info').expect(200);
    expect(res.body).toMatchObject({ environment: 'test', features: { publicListings: false } });
  });

  it('bilinmeyen uç → 404 Problem Details + istek kimliği', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/yok?email=kisi@ornek.com')
      .set('X-Request-Id', 'trace-abc-123')
      .expect(404)
      .expect('Content-Type', /application\/problem\+json/);
    expect(res.headers['x-request-id']).toBe('trace-abc-123');
    expect(res.body).toEqual({
      type: 'https://docs.otocheck.example/errors/not-found',
      title: 'Kayıt bulunamadı',
      status: 404,
      code: 'NOT_FOUND',
      instance: '/api/v1/yok',
      requestId: 'trace-abc-123',
    });
  });

  it('bozuk JSON gövdesi → 400 VALIDATION_FAILED, ayrıştırıcı mesajı sızmaz', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/health/live')
      .set('Content-Type', 'application/json')
      .send('{"a":')
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(JSON.stringify(res.body)).not.toMatch(/Unexpected|JSON\.parse|position/);
  });

  it('güvenlik başlıkları uygulanır (docs/20 §11)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/live');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it('Swagger kapalıyken /api/docs sunulmaz', async () => {
    await request(app.getHttpServer()).get('/api/docs').expect(404);
  });
});

describe('Hazır olma kontrolü bağımlılık hatasında', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({}, (b) =>
      b.overrideProvider(RedisService).useValue({
        ping: () => Promise.reject(new Error('redis://:gizli@host bağlantı reddedildi')),
        onModuleDestroy: () => undefined,
      }),
    );
  });
  afterAll(() => app?.close());

  it('503 döner ve hata ayrıntısı sızdırmaz', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(503);
    expect(res.body.status).toBe('error');
    expect(res.body.checks.redis.status).toBe('down');
    expect(res.body.checks.database.status).toBe('up');
    expect(JSON.stringify(res.body)).not.toMatch(/gizli|redis:\/\//);
  });
});

describe('Rate limit (docs/19 §4)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ APP_ENV: 'local' });
  });
  afterAll(() => app?.close());

  it('anonim limit aşılınca 429 RATE_LIMITED + Retry-After', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 120; i++) await request(server).get('/api/v1/health/live').expect(200);
    const res = await request(server).get('/api/v1/health/live').expect(429);
    expect(res.body.code).toBe('RATE_LIMITED');
    expect(res.headers['retry-after']).toBeDefined();
  });
});
