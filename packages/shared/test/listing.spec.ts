import {
  DAMAGE_PARTS,
  TR_CITIES,
  damagesInputSchema,
  isValidPlate,
  isValidVin,
  listingMissingFields,
  maxModelYear,
  normalizePlate,
  updateListingSchema,
  vehicleInputSchema,
} from '../src/listing.js';

const vehicle = {
  modelYear: 2020,
  mileageKm: 45000,
  fuelType: 'DIESEL',
  transmission: 'AUTOMATIC',
  bodyType: 'SEDAN',
};

describe('VIN ve plaka (FR-025, AC-046)', () => {
  it('VIN 17 karakter, I/O/Q içermez', () => {
    expect(isValidVin('WVWZZZ1KZAW000001')).toBe(true);
    expect(isValidVin('WVWZZZ1KZAW00000')).toBe(false);
    expect(isValidVin('WVWZZZ1KZAW00000I')).toBe(false);
    expect(isValidVin('OVWZZZ1KZAW000001')).toBe(false);
    expect(isValidVin('QVWZZZ1KZAW000001')).toBe(false);
  });
  it('VIN küçük harf büyütülür; geçersiz VIN alan hatası verir', () => {
    expect(vehicleInputSchema.parse({ ...vehicle, vin: 'wvwzzz1kzaw000001' }).vin).toBe(
      'WVWZZZ1KZAW000001',
    );
    const r = vehicleInputSchema.safeParse({ ...vehicle, vin: 'WVWZZZ1KZAW00000O' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['vin']);
  });
  it('plaka biçimi ve normalizasyon', () => {
    expect(isValidPlate('34 ABC 123')).toBe(true);
    expect(isValidPlate('06 a 1234')).toBe(true);
    expect(isValidPlate('82 AB 123')).toBe(false);
    expect(isValidPlate('00 AB 123')).toBe(false);
    expect(isValidPlate('34 1234')).toBe(false);
    expect(normalizePlate('34 abc-123')).toBe('34ABC123');
  });
});

describe('araç girdisi (AC-041)', () => {
  it('negatif km ve gelecek model yılı reddedilir', () => {
    expect(vehicleInputSchema.safeParse({ ...vehicle, mileageKm: -1 }).success).toBe(false);
    expect(
      vehicleInputSchema.safeParse({ ...vehicle, modelYear: maxModelYear() + 1 }).success,
    ).toBe(false);
    expect(vehicleInputSchema.safeParse({ ...vehicle, modelYear: maxModelYear() }).success).toBe(
      true,
    );
  });
  it('bilinmeyen alan reddedilir (strict)', () => {
    expect(vehicleInputSchema.safeParse({ ...vehicle, ownerUserId: 'x' }).success).toBe(false);
  });
});

describe('ilan güncelleme', () => {
  it('il listede olmalı, fiyat pozitif', () => {
    expect(TR_CITIES).toHaveLength(81);
    expect(updateListingSchema.safeParse({ city: 'İstanbul' }).success).toBe(true);
    expect(updateListingSchema.safeParse({ city: 'Atlantis' }).success).toBe(false);
    expect(updateListingSchema.safeParse({ price: 0 }).success).toBe(false);
    expect(updateListingSchema.safeParse({}).success).toBe(false);
  });
  it('hasar beyanında parça tekrarlanamaz', () => {
    const d = { part: 'HOOD', state: 'PAINTED' };
    expect(damagesInputSchema.safeParse({ damages: [d, d] }).success).toBe(false);
  });
});

describe('BR-001 eksik alanlar', () => {
  const complete = {
    trimId: '0190c0de-0000-7000-8000-000000000001',
    modelYear: 2020,
    mileageKm: 0,
    fuelType: 'DIESEL',
    transmission: 'MANUAL',
    bodyType: 'SEDAN',
    title: 'Temiz araç',
    price: 1_000_000,
    city: 'Ankara',
    district: 'Çankaya',
    declaredDamageParts: DAMAGE_PARTS.length,
    readyImages: 3,
  };
  it('tam ilan eksiksizdir (0 km geçerli)', () => {
    expect(listingMissingFields(complete)).toEqual([]);
  });
  it('eksikleri sırayla listeler', () => {
    expect(
      listingMissingFields({
        ...complete,
        trimId: null,
        price: null,
        declaredDamageParts: 12,
        readyImages: 2,
      }),
    ).toEqual(['trimId', 'price', 'damages', 'images']);
  });
});

describe('moderasyon gerekçeleri (FR-222)', () => {
  it('"Diğer" için not zorunlu; metin şablon + not', async () => {
    const { moderationDecisionSchema, formatRejectionReason } = await import('../src/listing.js');
    expect(moderationDecisionSchema.safeParse({ reasonCode: 'OTHER' }).success).toBe(false);
    expect(moderationDecisionSchema.safeParse({ reasonCode: 'NOPE' }).success).toBe(false);
    const ok = moderationDecisionSchema.parse({ reasonCode: 'PHOTO_QUALITY', note: ' Bulanık ' });
    expect(formatRejectionReason(ok)).toBe(
      'Fotoğraflar yetersiz, ilgisiz veya düşük kaliteli: Bulanık',
    );
  });

  it('moderatör yalnızca onay bekleyeni onaylar/reddeder, yayındakini kaldırır', async () => {
    const { canTransitionListing } = await import('../src/index.js');
    expect(canTransitionListing('PENDING_APPROVAL', 'ACTIVE', 'MODERATOR')).toBe(true);
    expect(canTransitionListing('PENDING_APPROVAL', 'REJECTED', 'MODERATOR')).toBe(true);
    expect(canTransitionListing('ACTIVE', 'REJECTED', 'MODERATOR')).toBe(true);
    expect(canTransitionListing('ACTIVE', 'REJECTED', 'OWNER')).toBe(false);
    expect(canTransitionListing('DRAFT', 'ACTIVE', 'MODERATOR')).toBe(false);
  });
});
