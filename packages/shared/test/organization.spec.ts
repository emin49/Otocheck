import {
  createOrganizationSchema,
  inviteMemberSchema,
  isValidTckn,
  isValidVkn,
  maskTaxNumber,
  slugify,
} from '../src/organization.js';

describe('vergi numarası doğrulama', () => {
  it('VKN kontrol hanesi', () => {
    expect(isValidVkn('1234567891')).toBe(false);
    expect(isValidVkn('0000000000')).toBe(false);
    // Kontrol hanesi algoritmayla üretilmiş kurgusal numara
    expect(isValidVkn('1111111114')).toBe(true);
    expect(isValidVkn('123456789')).toBe(false);
  });
  it('TCKN kontrol haneleri', () => {
    expect(isValidTckn('10000000146')).toBe(true);
    expect(isValidTckn('10000000147')).toBe(false);
    expect(isValidTckn('01234567890')).toBe(false);
  });
  it('maskeleme son 2 haneyi bırakır', () => {
    expect(maskTaxNumber('1111111114')).toBe('••••••••14');
  });
});

describe('organizasyon şemaları', () => {
  it('geçersiz vergi no ve atanamaz izin reddedilir', () => {
    const base = {
      legalName: 'Demo Otomotiv Ltd. Şti.',
      displayName: 'Demo Otomotiv',
      taxNumber: '1111111114',
      taxOffice: 'Kadıköy',
      city: 'İstanbul',
      district: 'Kadıköy',
      addressLine: 'Örnek Cad. No:1',
    };
    expect(createOrganizationSchema.safeParse(base).success).toBe(true);
    expect(createOrganizationSchema.safeParse({ ...base, taxNumber: '1234567891' }).success).toBe(
      false,
    );
    expect(
      inviteMemberSchema.safeParse({ email: 'a@b.co', permissions: ['org.members.manage'] })
        .success,
    ).toBe(false);
    expect(
      inviteMemberSchema.parse({ email: 'a@b.co', permissions: ['org.price.change'] }).memberRole,
    ).toBe('EMPLOYEE');
  });
  it('slugify Türkçe karakterleri sadeleştirir', () => {
    expect(slugify('Şık Görünüm Oto Galeri İzmir')).toBe('sik-gorunum-oto-galeri-izmir');
  });
});
