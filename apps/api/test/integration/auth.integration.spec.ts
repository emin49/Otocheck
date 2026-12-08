import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../../src/infra/prisma.service.js';
import { RedisService } from '../../src/infra/redis.service.js';
import { MailService } from '../../src/mail/mail.service.js';
import { createTestApp } from './test-app.js';

/**
 * Kimlik doğrulama uçtan uca (API) testleri — docs/12 AC-001…AC-019.
 * Ayrı test veritabanında (otocheck_api_test) gerçek Postgres/Redis ile çalışır.
 */
let app: NestExpressApplication;
let mail: MailService;
let prisma: PrismaService;
let seq = 0;

const PASSWORD = 'test_only_pw_correct';

function uniqueEmail(): string {
  seq += 1;
  return `kullanici${Date.now()}${seq}@ornek.test`;
}

function registerBody(email: string, overrides: Record<string, unknown> = {}) {
  return {
    accountType: 'INDIVIDUAL',
    email,
    password: PASSWORD,
    firstName: 'Deneme',
    lastName: 'Kullanıcı',
    consents: { kvkkNotice: true, termsOfUse: true, commercialMessage: false },
    ...overrides,
  };
}

function lastMailTo(email: string) {
  const m = [...mail.outbox].reverse().find((x) => x.to === email);
  if (!m) throw new Error(`E-posta bulunamadı: ${email}`);
  return m;
}

function tokenFrom(text: string): string {
  const match = /token=([A-Za-z0-9_-]+)/.exec(text);
  if (!match) throw new Error('Bağlantıda token yok');
  return match[1]!;
}

function csrfOf(res: request.Response): string {
  const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const c = cookies.find((x) => x.startsWith('otc_csrf='));
  if (!c) throw new Error('CSRF cookie yok');
  return c.split(';')[0]!.slice('otc_csrf='.length);
}

/** Kayıt + doğrulama + giriş; çerezleri tutan agent ve CSRF değeri döner. */
async function signedInUser(email = uniqueEmail()) {
  await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send(registerBody(email))
    .expect(202);
  await request(app.getHttpServer())
    .post('/api/v1/auth/email/verify')
    .send({ token: tokenFrom(lastMailTo(email).text) })
    .expect(204);
  const agent = request.agent(app.getHttpServer());
  const res = await agent
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  const loginCookies = ([] as string[])
    .concat(res.headers['set-cookie'] ?? [])
    .map((c) => c.split(';')[0]!);
  return { agent, csrf: csrfOf(res), email, userId: res.body.userId as string, loginCookies };
}

function refresh(agent: TestAgent, csrf: string) {
  return agent.post('/api/v1/auth/refresh').set('x-csrf-token', csrf);
}

beforeAll(async () => {
  app = await createTestApp();
  mail = app.get(MailService);
  prisma = app.get(PrismaService);
  await app.get(RedisService).client.flushdb();
});

afterAll(async () => {
  await app?.close();
});

describe('Kayıt (US-001)', () => {
  it('AC-001/004: PENDING_VERIFICATION kullanıcı, sürümlü rızalar ve doğrulama e-postası', async () => {
    const email = uniqueEmail();
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(registerBody(email))
      .expect(202);
    expect(res.body).toEqual({ status: 'accepted' });

    const user = await prisma.client.user.findFirstOrThrow({
      where: { email },
      include: { consents: { include: { document: true } }, roles: { include: { role: true } } },
    });
    expect(user.status).toBe('PENDING_VERIFICATION');
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(user.roles.map((r) => r.role.code).sort()).toEqual([
      'INDIVIDUAL_BUYER',
      'INDIVIDUAL_SELLER',
    ]);
    const byType = Object.fromEntries(user.consents.map((c) => [c.type, c]));
    expect(byType.KVKK_NOTICE?.granted).toBe(true);
    expect(byType.TERMS_OF_USE?.granted).toBe(true);
    expect(byType.COMMERCIAL_MESSAGE?.granted).toBe(false); // AC-004
    expect(byType.KVKK_NOTICE?.document.version).toBe('0.1-taslak');
    expect(lastMailTo(email).subject).toContain('doğrulayın');
  });

  it('AC-002: KVKK onayı yoksa 400 VALIDATION_FAILED ve kullanıcı oluşmaz', async () => {
    const email = uniqueEmail();
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(registerBody(email, { consents: { kvkkNotice: false, termsOfUse: true } }))
      .expect(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(res.body.errors.map((e: { field: string }) => e.field)).toContain('consents.kvkkNotice');
    expect(await prisma.client.user.count({ where: { email } })).toBe(0);
  });

  it('zayıf/yaygın parolayı reddeder', async () => {
    for (const password of ['kisa', '1234567890']) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send(registerBody(uniqueEmail(), { password }))
        .expect(400);
      expect(res.body.errors[0].field).toBe('password');
    }
  });

  it('AC-003: kayıtlı e-postada yanıt aynıdır, sahibine bilgilendirme gider', async () => {
    const email = uniqueEmail();
    const first = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(registerBody(email));
    const second = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(registerBody(email, { firstName: 'Başka' }));
    expect(second.status).toBe(first.status);
    expect(second.body).toEqual(first.body);
    expect(await prisma.client.user.count({ where: { email } })).toBe(1);
    expect(lastMailTo(email).subject).toContain('kayıt denemesi');
  });
});

describe('E-posta doğrulama (US-002)', () => {
  it('AC-006: geçerli token ACTIVE yapar ve ikinci kullanım reddedilir', async () => {
    const email = uniqueEmail();
    await request(app.getHttpServer()).post('/api/v1/auth/register').send(registerBody(email));
    const token = tokenFrom(lastMailTo(email).text);
    await request(app.getHttpServer())
      .post('/api/v1/auth/email/verify')
      .send({ token })
      .expect(204);
    const user = await prisma.client.user.findFirstOrThrow({ where: { email } });
    expect(user.status).toBe('ACTIVE');
    expect(user.emailVerifiedAt).not.toBeNull();
    const again = await request(app.getHttpServer())
      .post('/api/v1/auth/email/verify')
      .send({ token })
      .expect(400);
    expect(again.body.code).toBe('VALIDATION_FAILED');
  });

  it('AC-007: süresi dolmuş token TOKEN_EXPIRED döner', async () => {
    const email = uniqueEmail();
    await request(app.getHttpServer()).post('/api/v1/auth/register').send(registerBody(email));
    const token = tokenFrom(lastMailTo(email).text);
    await prisma.client.userVerification.updateMany({
      where: { user: { email }, type: 'EMAIL' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/email/verify')
      .send({ token })
      .expect(401);
    expect(res.body.code).toBe('TOKEN_EXPIRED');
  });
});

describe('Giriş (US-004)', () => {
  it('AC-011: httpOnly access/refresh cookie ve okunabilir CSRF cookie set edilir', async () => {
    const email = uniqueEmail();
    await request(app.getHttpServer()).post('/api/v1/auth/register').send(registerBody(email));
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    const at = cookies.find((c) => c.startsWith('otc_at='))!;
    const rt = cookies.find((c) => c.startsWith('otc_rt='))!;
    const csrf = cookies.find((c) => c.startsWith('otc_csrf='))!;
    expect(at).toMatch(/HttpOnly/);
    expect(at).toMatch(/SameSite=Lax/);
    expect(rt).toMatch(/HttpOnly/);
    expect(rt).toMatch(/Path=\/api\/v1\/auth/);
    expect(csrf).not.toMatch(/HttpOnly/);
    expect(JSON.stringify(res.body)).not.toMatch(/eyJ/); // token gövdede yok
  });

  it('AC-012: yanlış parola ve olmayan hesap aynı genel hatayı alır', async () => {
    const { email } = await signedInUser();
    const wrong = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'test_only_pw_wrong' })
      .expect(401);
    const missing = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: uniqueEmail(), password: 'test_only_pw_wrong' })
      .expect(401);
    expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
    expect(missing.body.code).toBe('INVALID_CREDENTIALS');
    expect(missing.body.title).toBe(wrong.body.title);
    expect(missing.body.detail).toBe(wrong.body.detail);
  });

  it('AC-013: 10 hatadan sonra 11. deneme kilitli (doğru parola da) ve audit kaydı oluşur', async () => {
    const { email, userId } = await signedInUser();
    // Uç bazlı rate limit'e (10/dk/IP) takılmamak için sayaç doğrudan 9'a çekilir,
    // 10. hata gerçek istekle üretilir.
    await prisma.client.user.update({ where: { id: userId }, data: { failedLoginCount: 9 } });
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'test_only_pw_wrong' })
      .expect(401);
    const locked = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(429);
    expect(locked.body.code).toBe('RATE_LIMITED');
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(14 * 60);
    const audit = await prisma.client.auditLog.findFirst({
      where: { actorUserId: userId, action: 'auth.account.locked' },
    });
    expect(audit).not.toBeNull();
  });

  it('AC-014: askıdaki hesap 403 ACCOUNT_SUSPENDED alır; açık oturum anında reddedilir', async () => {
    const { agent, email, userId } = await signedInUser();
    await agent.get('/api/v1/me').expect(200);
    await prisma.client.user.update({ where: { id: userId }, data: { status: 'SUSPENDED' } });
    await app.get(RedisService).client.del(`authz:user:${userId}`); // admin akışı (E-02) bunu yapacak
    const me = await agent.get('/api/v1/me').expect(403);
    expect(me.body.code).toBe('ACCOUNT_SUSPENDED');
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(403);
    expect(login.body.code).toBe('ACCOUNT_SUSPENDED');
  });
});

describe('Oturum, CSRF ve çıkış (US-005, US-007)', () => {
  it('GET /me oturum olmadan 401, oturumla profil + izinler döner', async () => {
    await request(app.getHttpServer()).get('/api/v1/me').expect(401);
    const { agent, email } = await signedInUser();
    const res = await agent.get('/api/v1/me').expect(200);
    expect(res.body).toMatchObject({
      email,
      accountType: 'INDIVIDUAL',
      status: 'ACTIVE',
      emailVerified: true,
      profile: { firstName: 'Deneme', lastName: 'Kullanıcı' },
    });
    expect(res.body.permissions).toEqual(
      expect.arrayContaining(['listing.create', 'offer.create']),
    );
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('durum değiştiren isteklerde CSRF başlığı zorunlu', async () => {
    const { agent, csrf } = await signedInUser();
    const noHeader = await agent.post('/api/v1/auth/refresh').expect(403);
    expect(noHeader.body.code).toBe('CSRF_INVALID');
    await agent.delete('/api/v1/me/sessions').expect(403);
    await agent.delete('/api/v1/me/sessions').set('x-csrf-token', 'yanlis').expect(403);
    await agent.delete('/api/v1/me/sessions').set('x-csrf-token', csrf).expect(204);
  });

  it("AC-015: çıkıştan sonra eski refresh ve access cookie'leri reddedilir", async () => {
    const { agent, csrf } = await signedInUser();
    const rotated = await refresh(agent, csrf).expect(200);
    // Çıkıştan önceki cookie'ler (ör. ele geçirilmiş bir kopya).
    const jar = ([] as string[])
      .concat(rotated.headers['set-cookie'] ?? [])
      .map((c) => c.split(';')[0]);
    const csrf2 = csrfOf(rotated);
    await agent.post('/api/v1/auth/logout').set('x-csrf-token', csrf2).expect(204);

    const replayRefresh = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', jar.join('; '))
      .set('x-csrf-token', csrf2)
      .expect(401);
    expect(replayRefresh.body.code).toBe('SESSION_REVOKED');
    const me = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Cookie', jar.join('; '))
      .expect(401);
    expect(me.body.code).toBe('SESSION_REVOKED');
  });

  it('AC-019: rotasyona uğramış refresh tekrar kullanılırsa tüm aile iptal edilir', async () => {
    const { agent, csrf, loginCookies } = await signedInUser();
    const oldRefresh = loginCookies.find((c) => c.startsWith('otc_rt='))!;
    const rotated = await refresh(agent, csrf).expect(200);
    const csrf2 = csrfOf(rotated);

    // Saldırgan, çalınmış eski refresh cookie'sini yeniden oynatır.
    const replay = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `${oldRefresh}; otc_csrf=saldirgan`)
      .set('x-csrf-token', 'saldirgan')
      .expect(401);
    expect(replay.body.code).toBe('SESSION_REVOKED');

    // Meşru kullanıcının yeni refresh'i de artık geçersiz (aile iptal).
    const newAccess = ([] as string[])
      .concat(rotated.headers['set-cookie'] ?? [])
      .find((c) => c.startsWith('otc_at='))!
      .split(';')[0]!;
    const victim = await refresh(agent, csrf2).expect(401);
    expect(victim.body.code).toBe('SESSION_REVOKED');
    // Aynı ailenin henüz süresi dolmamış access token'ı da anında reddedilir.
    const me = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Cookie', newAccess)
      .expect(401);
    expect(me.body.code).toBe('SESSION_REVOKED');
  });

  it("AC-018: bir oturum sonlandırılınca onun refresh'i 401, diğeri çalışır", async () => {
    const email = uniqueEmail();
    const a = await signedInUser(email);
    const b = request.agent(app.getHttpServer());
    const bLogin = await b
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    const bCsrf = csrfOf(bLogin);

    const sessions = await a.agent.get('/api/v1/me/sessions').expect(200);
    expect(sessions.body).toHaveLength(2);
    const other = sessions.body.find((s: { current: boolean }) => !s.current);
    await a.agent.delete(`/api/v1/me/sessions/${other.id}`).set('x-csrf-token', a.csrf).expect(204);

    const bRefresh = await refresh(b, bCsrf).expect(401);
    expect(bRefresh.body.code).toBe('SESSION_REVOKED');
    await refresh(a.agent, a.csrf).expect(200);
  });

  it('başka kullanıcının oturumu sonlandırılamaz (404)', async () => {
    const a = await signedInUser();
    const b = await signedInUser();
    const bSessions = await b.agent.get('/api/v1/me/sessions').expect(200);
    await a.agent
      .delete(`/api/v1/me/sessions/${bSessions.body[0].id}`)
      .set('x-csrf-token', a.csrf)
      .expect(404);
    await b.agent.get('/api/v1/me').expect(200);
  });
});

describe('Parola sıfırlama (US-006)', () => {
  it('AC-016: kayıtlı olsun olmasın 202; yalnızca kayıtlıya e-posta gider', async () => {
    const { email } = await signedInUser();
    const before = mail.outbox.length;
    const unknown = uniqueEmail();
    const r1 = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email: unknown })
      .expect(202);
    const r2 = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email })
      .expect(202);
    expect(r1.body).toEqual(r2.body);
    expect(mail.outbox.length).toBe(before + 1);
    expect(lastMailTo(email).subject).toContain('parola sıfırlama');
  });

  it('AC-017: yeni parola sonrası tüm oturumlar iptal, yeni parolayla giriş yapılır', async () => {
    const { agent, csrf, email } = await signedInUser();
    await request(app.getHttpServer()).post('/api/v1/auth/password/forgot').send({ email });
    const token = tokenFrom(lastMailTo(email).text);
    const newPassword = 'test_only_pw_new';
    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token, newPassword })
      .expect(204);

    const me = await agent.get('/api/v1/me').expect(401);
    expect(me.body.code).toBe('SESSION_REVOKED');
    await refresh(agent, csrf).expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: newPassword })
      .expect(200);
    // Token tek kullanımlık
    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token, newPassword: 'test_only_pw_other' })
      .expect(400);
  });
});

describe('Yasal metinler (NFR-051)', () => {
  it('güncel TASLAK metni sürüm ve hash ile döner; bilinmeyen tür 404', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/legal/documents/KVKK_NOTICE/current')
      .expect(200);
    expect(res.body).toMatchObject({ type: 'KVKK_NOTICE', version: '0.1-taslak', draft: true });
    expect(res.body.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(res.body.body).toContain('TASLAK');
    await request(app.getHttpServer()).get('/api/v1/legal/documents/COOKIE/current').expect(404);
  });
});

describe('Eşzamanlı kayıt', () => {
  it('aynı e-postayla paralel kayıtlar 500 değil aynı 202 yanıtını alır (AC-003)', async () => {
    const email = `paralel${Date.now()}@ornek.test`;
    const body = {
      accountType: 'INDIVIDUAL',
      email,
      password: 'test_only_pw_correct',
      firstName: 'Paralel',
      lastName: 'Kayıt',
      consents: { kvkkNotice: true, termsOfUse: true },
    };
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app.getHttpServer()).post('/api/v1/auth/register').send(body),
      ),
    );
    expect(results.map((r) => r.status)).toEqual([202, 202, 202, 202, 202]);
    expect(await prisma.client.user.count({ where: { email } })).toBe(1);
  });
});
