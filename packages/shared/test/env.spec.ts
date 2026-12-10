import { EnvValidationError, parseServerEnv } from '../src/index.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/otocheck',
  REDIS_URL: 'redis://localhost:6379',
  S3_BUCKET: 'otocheck-local',
  S3_ACCESS_KEY_ID: 'k',
  S3_SECRET_ACCESS_KEY: 's',
  WEB_ORIGIN: 'http://localhost:3000',
  FIELD_ENCRYPTION_KEY: 'unit_test_field_key_that_is_long_enough',
};

describe('parseServerEnv', () => {
  it('varsayılanları uygular; feature flag varsayılanı kapalıdır (ADR-015)', () => {
    const env = parseServerEnv(valid);
    expect(env.API_PORT).toBe(4000);
    expect(env.PUBLIC_LISTINGS_ENABLED).toBe(false);
    expect(env.SWAGGER_ENABLED).toBe(false);
  });

  it('"false" metnini false olarak çözer', () => {
    expect(parseServerEnv({ ...valid, SWAGGER_ENABLED: 'false' }).SWAGGER_ENABLED).toBe(false);
    expect(parseServerEnv({ ...valid, SWAGGER_ENABLED: '1' }).SWAGGER_ENABLED).toBe(true);
  });

  it('eksik değişkende hata verir ve değer sızdırmaz', () => {
    const secret = 'super-secret-value';
    try {
      parseServerEnv({ ...valid, DATABASE_URL: undefined, REDIS_URL: `mysql://${secret}` });
      throw new Error('beklenmedi');
    } catch (e) {
      expect(e).toBeInstanceOf(EnvValidationError);
      const err = e as EnvValidationError;
      expect(err.issues.map((i) => i.path)).toEqual(
        expect.arrayContaining(['DATABASE_URL', 'REDIS_URL']),
      );
      expect(err.message).not.toContain(secret);
    }
  });

  it('üretimde Swagger ve yerel kimlik bilgilerini reddeder', () => {
    expect(() =>
      parseServerEnv({ ...valid, APP_ENV: 'production', SWAGGER_ENABLED: 'true' }),
    ).toThrow(/SWAGGER_ENABLED/);
    expect(() =>
      parseServerEnv({ ...valid, APP_ENV: 'production', S3_SECRET_ACCESS_KEY: 'local_dev_x' }),
    ).toThrow(/S3_SECRET_ACCESS_KEY/);
  });
});

describe('alan şifreleme anahtarı', () => {
  it('kısa anahtar reddedilir; üretimde yerel anahtar kullanılamaz', () => {
    expect(() => parseServerEnv({ ...valid, FIELD_ENCRYPTION_KEY: 'kisa' })).toThrow(
      /FIELD_ENCRYPTION_KEY/,
    );
    expect(() =>
      parseServerEnv({
        ...valid,
        APP_ENV: 'production',
        FIELD_ENCRYPTION_KEY: 'local_dev_field_encryption_key_only',
      }),
    ).toThrow(/FIELD_ENCRYPTION_KEY/);
  });
});

describe('dosya tarama ve depolama', () => {
  it('yerelde tarama varsayılan kapalı; boş S3_PUBLIC_ENDPOINT tanımsız sayılır', () => {
    const env = parseServerEnv({ ...valid, S3_PUBLIC_ENDPOINT: '' });
    expect(env.MALWARE_SCANNER).toBe('disabled');
    expect(env.S3_PUBLIC_ENDPOINT).toBeUndefined();
    expect(env.CLAMAV_PORT).toBe(3310);
  });
  it('üretimde ClamAV taraması zorunlu', () => {
    expect(() =>
      parseServerEnv({ ...valid, APP_ENV: 'production', MALWARE_SCANNER: 'disabled' }),
    ).toThrow(/MALWARE_SCANNER/);
  });
});
