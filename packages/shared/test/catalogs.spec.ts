import {
  ASSIGNABLE_MEMBER_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  ERROR_CATALOG,
  PERMISSIONS,
  ROLES,
  errorTypeUri,
  isErrorCode,
} from '../src/index.js';

describe('ERROR_CATALOG', () => {
  it('her kod geçerli bir HTTP durumu ve Türkçe başlık taşır', () => {
    for (const [code, def] of Object.entries(ERROR_CATALOG)) {
      expect(code).toMatch(/^[A-Z][A-Z0-9_]+$/);
      expect(def.status).toBeGreaterThanOrEqual(400);
      expect(def.status).toBeLessThan(600);
      expect(def.title.length).toBeGreaterThan(3);
    }
  });

  it('type URI kodu kebab-case olarak taşır', () => {
    expect(errorTypeUri('TRANSACTION_INVALID_TRANSITION')).toBe(
      'https://docs.otocheck.example/errors/transaction-invalid-transition',
    );
  });

  it('isErrorCode prototip anahtarlarını reddeder', () => {
    expect(isErrorCode('NOT_FOUND')).toBe(true);
    expect(isErrorCode('toString')).toBe(false);
    expect(isErrorCode(42)).toBe(false);
  });

  it('kayıt hatası e-posta varlığını ifşa etmez (docs/19 §5.1)', () => {
    expect(ERROR_CATALOG.EMAIL_ALREADY_REGISTERED.title).not.toMatch(/e-posta/i);
  });
});

describe('İzin kataloğu', () => {
  it('rol eşlemeleri yalnızca tanımlı izinleri ve rolleri kullanır', () => {
    expect(Object.keys(DEFAULT_ROLE_PERMISSIONS).sort()).toEqual(Object.keys(ROLES).sort());
    for (const perms of Object.values(DEFAULT_ROLE_PERMISSIONS)) {
      for (const p of perms) expect(PERMISSIONS).toHaveProperty([p]);
      expect(new Set(perms).size).toBe(perms.length);
    }
  });

  it('org izinleri yalnızca org kapsamlı rollere varsayılan verilir', () => {
    const orgRoles = ['DEALER_ADMIN', 'DEALER_EMPLOYEE', 'INSPECTION_PROVIDER'];
    for (const [role, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      if (orgRoles.includes(role)) continue;
      for (const p of perms) expect(PERMISSIONS[p].orgScoped).toBe(false);
    }
  });

  it('atanabilir izinler org kapsamlıdır', () => {
    for (const p of ASSIGNABLE_MEMBER_PERMISSIONS) expect(PERMISSIONS[p].orgScoped).toBe(true);
  });

  it('ziyaretçi durum değiştiren yetki almaz', () => {
    expect(DEFAULT_ROLE_PERMISSIONS.VISITOR).toEqual(['valuation.create']);
  });
});
