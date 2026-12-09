import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { parseServerEnv, type PermissionCode } from '@otocheck/shared';
import { lockDurationMinutes } from '../src/auth/auth.service.js';
import type { AuthzService, AuthzSnapshot } from '../src/auth/authz.service.js';
import { TokenService } from '../src/auth/token.service.js';
import { IS_PUBLIC, OPTIONAL_USER, REQUIRED_POLICY } from '../src/common/auth/policy.decorators.js';
import { PolicyGuard } from '../src/common/auth/policy.guard.js';
import { AppException } from '../src/common/errors/app.exception.js';

const env = parseServerEnv({
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  S3_BUCKET: 'bucket',
  S3_ACCESS_KEY_ID: 'k',
  S3_SECRET_ACCESS_KEY: 's',
  WEB_ORIGIN: 'http://localhost:3000',
  FIELD_ENCRYPTION_KEY: 'unit_test_field_key_that_is_long_enough',
  APP_ENV: 'test',
  LOG_LEVEL: 'silent',
});

describe('lockDurationMinutes (AC-013, kademeli kilit)', () => {
  it.each([
    [9, 0],
    [10, 15],
    [20, 30],
    [30, 60],
    [200, 24 * 60],
  ])('%i hata → %i dk', (failed, minutes) => {
    expect(lockDurationMinutes(failed)).toBe(minutes);
  });
});

describe('TokenService (EdDSA access token)', () => {
  const tokens = new TokenService(env);

  it('imzalar ve doğrular', async () => {
    const jwt = await tokens.signAccess({ sub: 'u1', sid: 's1', ver: 3 });
    expect(JSON.parse(Buffer.from(jwt.split('.')[0]!, 'base64url').toString()).alg).toBe('EdDSA');
    await expect(tokens.verifyAccess(jwt)).resolves.toEqual({ sub: 'u1', sid: 's1', ver: 3 });
  });

  it("başka anahtarla imzalanmış veya bozulmuş token'ı reddeder", async () => {
    const other = new TokenService(env);
    const jwt = await other.signAccess({ sub: 'u1', sid: 's1', ver: 0 });
    await expect(tokens.verifyAccess(jwt)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(tokens.verifyAccess('a.b.c')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('üretimde JWT_PRIVATE_KEY ve Secure cookie zorunludur', () => {
    expect(() =>
      parseServerEnv({
        ...process.env,
        ...envSource(),
        APP_ENV: 'production',
        NODE_ENV: 'production',
      }),
    ).toThrow(/JWT_PRIVATE_KEY[\s\S]*COOKIE_SECURE|COOKIE_SECURE[\s\S]*JWT_PRIVATE_KEY/);
  });
});

function envSource(): Record<string, string> {
  return {
    DATABASE_URL: 'postgresql://u:p@db:5432/db',
    REDIS_URL: 'redis://r:6379',
    S3_BUCKET: 'bucket',
    S3_ACCESS_KEY_ID: 'k',
    S3_SECRET_ACCESS_KEY: 's',
    WEB_ORIGIN: 'https://otocheck.example',
    FIELD_ENCRYPTION_KEY: 'unit_test_field_key_that_is_long_enough',
  };
}

describe('PolicyGuard (yetki matrisi, docs/20 §4.1)', () => {
  const tokens = new TokenService(env);
  const baseSnap: AuthzSnapshot = {
    userId: 'u1',
    status: 'ACTIVE',
    tokenVersion: 0,
    emailVerified: true,
    phoneVerified: false,
    roles: ['INDIVIDUAL_BUYER'],
    permissions: ['offer.create', 'valuation.create'],
    memberships: [],
  };

  function guardWith(
    meta: { public?: boolean; optionalUser?: boolean; required?: PermissionCode[] },
    snap = baseSnap,
    revoked = false,
  ) {
    const reflector = {
      getAllAndOverride: (key: string) =>
        key === IS_PUBLIC
          ? meta.public
          : key === OPTIONAL_USER
            ? meta.optionalUser
            : key === REQUIRED_POLICY
              ? meta.required
              : undefined,
    } as unknown as Reflector;
    const authz = {
      snapshot: async () => snap,
      isFamilyRevoked: async () => revoked,
    } as unknown as AuthzService;
    return new PolicyGuard(reflector, tokens, authz);
  }

  async function ctx(opts: {
    method?: string;
    csrf?: string;
    header?: string;
    token?: string | null;
    ver?: number;
  }) {
    const access =
      opts.token === null
        ? undefined
        : (opts.token ?? (await tokens.signAccess({ sub: 'u1', sid: 'f1', ver: opts.ver ?? 0 })));
    const req: Record<string, unknown> = {
      method: opts.method ?? 'GET',
      cookies: { otc_at: access, otc_csrf: opts.csrf },
      headers: opts.header ? { 'x-csrf-token': opts.header } : {},
    };
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    return { context, req };
  }

  async function code(p: Promise<boolean>): Promise<string> {
    try {
      await p;
      return 'OK';
    } catch (e) {
      return (e as AppException).code;
    }
  }

  it('@Public uç her zaman geçer', async () => {
    const { context } = await ctx({ token: null });
    expect(await code(guardWith({ public: true }).canActivate(context))).toBe('OK');
  });

  it('@PublicWithOptionalUser: geçerli oturumda req.user dolar, geçersizde anonim geçer', async () => {
    const meta = { public: true, optionalUser: true };
    const withUser = await ctx({});
    expect(await code(guardWith(meta).canActivate(withUser.context))).toBe('OK');
    expect((withUser.req.user as { userId: string }).userId).toBe('u1');

    const anon = await ctx({ token: null });
    expect(await code(guardWith(meta).canActivate(anon.context))).toBe('OK');
    expect(anon.req.user).toBeUndefined();

    const revoked = await ctx({});
    expect(await code(guardWith(meta, baseSnap, true).canActivate(revoked.context))).toBe('OK');
    expect(revoked.req.user).toBeUndefined();

    const suspended = await ctx({});
    const susp = { ...baseSnap, status: 'SUSPENDED' as const };
    expect(await code(guardWith(meta, susp).canActivate(suspended.context))).toBe('OK');
    expect(suspended.req.user).toBeUndefined();

    // Düz @Public uç oturumu hiç okumaz
    const plain = await ctx({});
    await guardWith({ public: true }).canActivate(plain.context);
    expect(plain.req.user).toBeUndefined();
  });

  it('dekoratörsüz uç → FORBIDDEN', async () => {
    const { context } = await ctx({});
    expect(await code(guardWith({}).canActivate(context))).toBe('FORBIDDEN');
  });

  it.each<[string, PermissionCode[], string]>([
    ['oturum yeterli', [], 'OK'],
    ['sahip olunan izin', ['offer.create'], 'OK'],
    ['eksik izin', ['listing.create'], 'FORBIDDEN'],
    ['admin izni', ['user.suspend'], 'FORBIDDEN'],
    ['izinlerden biri eksik', ['offer.create', 'listing.moderate'], 'FORBIDDEN'],
  ])('%s → %s', async (_n, required, expected) => {
    const { context, req } = await ctx({});
    expect(await code(guardWith({ required }).canActivate(context))).toBe(expected);
    if (expected === 'OK') expect((req.user as { userId: string }).userId).toBe('u1');
  });

  it('cookie yoksa UNAUTHENTICATED', async () => {
    const { context } = await ctx({ token: null });
    expect(await code(guardWith({ required: [] }).canActivate(context))).toBe('UNAUTHENTICATED');
  });

  it('tokenVersion uyuşmazlığı ve iptal edilmiş aile → SESSION_REVOKED', async () => {
    const { context } = await ctx({ ver: 0 });
    expect(
      await code(
        guardWith({ required: [] }, { ...baseSnap, tokenVersion: 1 }).canActivate(context),
      ),
    ).toBe('SESSION_REVOKED');
    const c2 = await ctx({});
    expect(await code(guardWith({ required: [] }, baseSnap, true).canActivate(c2.context))).toBe(
      'SESSION_REVOKED',
    );
  });

  it('askıdaki hesap → ACCOUNT_SUSPENDED; silinmiş → UNAUTHENTICATED', async () => {
    const { context } = await ctx({});
    expect(
      await code(
        guardWith({ required: [] }, { ...baseSnap, status: 'SUSPENDED' }).canActivate(context),
      ),
    ).toBe('ACCOUNT_SUSPENDED');
    expect(
      await code(
        guardWith({ required: [] }, { ...baseSnap, status: 'DELETED' }).canActivate(context),
      ),
    ).toBe('UNAUTHENTICATED');
  });

  it('durum değiştiren istekte CSRF başlığı cookie ile eşleşmeli', async () => {
    const g = guardWith({ required: [] });
    expect(await code(g.canActivate((await ctx({ method: 'POST' })).context))).toBe('CSRF_INVALID');
    expect(
      await code(g.canActivate((await ctx({ method: 'POST', csrf: 'a', header: 'b' })).context)),
    ).toBe('CSRF_INVALID');
    expect(
      await code(g.canActivate((await ctx({ method: 'DELETE', csrf: 'a', header: 'a' })).context)),
    ).toBe('OK');
  });
});
