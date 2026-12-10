import { z } from 'zod';
import { LISTING_STATUSES } from './domain/listing.js';

/**
 * İlan ve araç girdileri (FR-020…FR-033, BR-001, BR-020). Prisma enum'ları ile
 * birebir aynı olmalıdır (database paketindeki enums.spec.ts denetler).
 */
export const BODY_TYPES = [
  'SEDAN',
  'HATCHBACK',
  'STATION_WAGON',
  'SUV',
  'CROSSOVER',
  'COUPE',
  'CABRIO',
  'MPV',
  'PICKUP',
  'VAN',
  'OTHER',
] as const;
export const FUEL_TYPES = [
  'GASOLINE',
  'DIESEL',
  'LPG_GASOLINE',
  'HYBRID',
  'PLUGIN_HYBRID',
  'ELECTRIC',
  'OTHER',
] as const;
export const TRANSMISSIONS = ['MANUAL', 'AUTOMATIC', 'SEMI_AUTOMATIC'] as const;
export const DRIVETRAINS = ['FWD', 'RWD', 'AWD'] as const;
export const VEHICLE_CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_REPAIR'] as const;
export const DAMAGE_PARTS = [
  'FRONT_BUMPER',
  'HOOD',
  'ROOF',
  'TRUNK_LID',
  'REAR_BUMPER',
  'FRONT_LEFT_FENDER',
  'FRONT_RIGHT_FENDER',
  'FRONT_LEFT_DOOR',
  'FRONT_RIGHT_DOOR',
  'REAR_LEFT_DOOR',
  'REAR_RIGHT_DOOR',
  'REAR_LEFT_FENDER',
  'REAR_RIGHT_FENDER',
] as const;
export const DAMAGE_STATES = ['ORIGINAL', 'LOCAL_PAINT', 'PAINTED', 'REPLACED'] as const;

export type BodyType = (typeof BODY_TYPES)[number];
export type FuelType = (typeof FUEL_TYPES)[number];
export type TransmissionType = (typeof TRANSMISSIONS)[number];
export type DamagePart = (typeof DAMAGE_PARTS)[number];
export type DamageState = (typeof DAMAGE_STATES)[number];

/** Türkiye'nin 81 ili (plaka kodu sırasıyla). Kamuya açık referans veridir. */
export const TR_CITIES = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Amasya', 'Ankara', 'Antalya', 'Artvin',
  'Aydın', 'Balıkesir', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale',
  'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum',
  'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay', 'Isparta', 'Mersin',
  'İstanbul', 'İzmir', 'Kars', 'Kastamonu', 'Kayseri', 'Kırklareli', 'Kırşehir', 'Kocaeli',
  'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Kahramanmaraş', 'Mardin', 'Muğla', 'Muş',
  'Nevşehir', 'Niğde', 'Ordu', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas',
  'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Şanlıurfa', 'Uşak', 'Van', 'Yozgat', 'Zonguldak',
  'Aksaray', 'Bayburt', 'Karaman', 'Kırıkkale', 'Batman', 'Şırnak', 'Bartın', 'Ardahan', 'Iğdır',
  'Yalova', 'Karabük', 'Kilis', 'Osmaniye', 'Düzce',
] as const; // prettier-ignore

export const LISTING_MIN_IMAGES = 3;
export const LISTING_MAX_IMAGES = 30;
export const LISTING_MAX_PRICE = 100_000_000;
/** AC-042: en fazla 15 MB; yalnızca tarayıcıların ve sharp'ın güvenle işlediği biçimler. */
export const LISTING_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
export const LISTING_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const IMAGE_VARIANTS = ['thumb', 'card', 'large'] as const;
export type ImageVariant = (typeof IMAGE_VARIANTS)[number];
export const MIN_MODEL_YEAR = 1950;

/** Model yılı üst sınırı: bir sonraki takvim yılı (AC-041). */
export const maxModelYear = (now = new Date()) => now.getFullYear() + 1;

/** ISO 3779 VIN biçimi: 17 karakter, I/O/Q yok (FR-025, AC-046). Kontrol hanesi zorunlu değil. */
export const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;
export const isValidVin = (v: string) => VIN_PATTERN.test(v);

/**
 * Türkiye plaka biçimi (normalize edilmiş, boşluksuz): il kodu 01–81, 1–3 harf, 2–5 rakam.
 * Yalnızca biçim denetimidir; plakanın tescilli olduğunu doğrulamaz (resmî entegrasyon yok).
 */
export const PLATE_PATTERN = /^(0[1-9]|[1-7]\d|8[01])[A-Z]{1,3}\d{2,5}$/;
export const normalizePlate = (v: string) => v.toLocaleUpperCase('tr-TR').replace(/[\s-]/g, '');
export const isValidPlate = (v: string) => {
  const n = normalizePlate(v);
  return PLATE_PATTERN.test(n) && n.length <= 9;
};

const optionalInt = (min: number, max: number) => z.number().int().min(min).max(max).nullish();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    // undefined = alan gönderilmedi (PATCH'te dokunulmaz); boş metin = temizle
    .transform((v) => (v === undefined ? undefined : v || null));

/**
 * VIN/plaka yalnızca yazılır (BR-020): alan yoksa mevcut değer korunur,
 * `null` silinir, metin şifrelenerek saklanır. Hiçbir yanıtta değer dönmez.
 */
const vinInput = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine(isValidVin, 'Şasi numarası 17 karakter olmalı ve I, O, Q içermemeli')
  .nullish();
const plateInput = z
  .string()
  .trim()
  .refine(isValidPlate, 'Geçerli bir plaka girin (ör. 34 ABC 123)')
  .transform(normalizePlate)
  .nullish();

export const vehicleInputSchema = z.strictObject({
  trimId: z.uuid().nullish(),
  modelYear: z
    .number()
    .int()
    .min(MIN_MODEL_YEAR, `Model yılı ${MIN_MODEL_YEAR} veya sonrası olmalı`)
    .refine((y) => y <= maxModelYear(), 'Model yılı gelecek yıldan büyük olamaz'),
  mileageKm: z.number().int().min(0, 'Kilometre negatif olamaz').max(3_000_000),
  fuelType: z.enum(FUEL_TYPES),
  transmission: z.enum(TRANSMISSIONS),
  bodyType: z.enum(BODY_TYPES),
  drivetrain: z.enum(DRIVETRAINS).nullish(),
  engineCc: optionalInt(50, 10_000),
  powerHp: optionalInt(1, 2_000),
  color: optionalText(40),
  condition: z.enum(VEHICLE_CONDITIONS).nullish(),
  declaredDamageRecordAmount: z.number().min(0).max(LISTING_MAX_PRICE).nullish(),
  vin: vinInput,
  plate: plateInput,
});
export type VehicleInput = z.infer<typeof vehicleInputSchema>;

export const createListingSchema = z.strictObject({
  organizationId: z.uuid().optional(),
  assignedMemberId: z.uuid().optional(),
  vehicle: vehicleInputSchema,
});
export type CreateListingInput = z.infer<typeof createListingSchema>;

export const updateListingSchema = z
  .strictObject({
    title: optionalText(120),
    description: optionalText(5000),
    price: z
      .number()
      .positive('Fiyat sıfırdan büyük olmalı')
      .max(LISTING_MAX_PRICE)
      .multipleOf(0.01)
      .nullish(),
    city: z.enum(TR_CITIES).nullish(),
    district: optionalText(60),
    wizardStep: z.number().int().min(1).max(7).optional(),
    assignedMemberId: z.uuid().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, 'Güncellenecek alan yok');
export type UpdateListingInput = z.infer<typeof updateListingSchema>;

export const damagesInputSchema = z.strictObject({
  damages: z
    .array(
      z.strictObject({
        part: z.enum(DAMAGE_PARTS),
        state: z.enum(DAMAGE_STATES),
        note: optionalText(200),
      }),
    )
    .max(DAMAGE_PARTS.length)
    .refine((a) => new Set(a.map((d) => d.part)).size === a.length, 'Her parça bir kez girilmeli'),
});
export type DamagesInput = z.infer<typeof damagesInputSchema>;

export const featuresInputSchema = z.strictObject({
  featureIds: z
    .array(z.uuid())
    .max(150)
    .transform((a) => [...new Set(a)]),
});
export type FeaturesInput = z.infer<typeof featuresInputSchema>;

export const imageUploadRequestSchema = z.strictObject({
  contentType: z.enum(LISTING_IMAGE_TYPES, 'Yalnızca JPEG, PNG veya WebP yüklenebilir'),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(LISTING_IMAGE_MAX_BYTES, 'Dosya en fazla 15 MB olabilir'),
});
export type ImageUploadRequest = z.infer<typeof imageUploadRequestSchema>;

export const imageRegisterSchema = z.strictObject({ uploadId: z.uuid() });

export const imageOrderSchema = z.strictObject({
  imageIds: z
    .array(z.uuid())
    .min(1)
    .max(LISTING_MAX_IMAGES)
    .refine((a) => new Set(a).size === a.length, 'Görsel tekrarlanamaz'),
  coverImageId: z.uuid().optional(),
});
export type ImageOrderInput = z.infer<typeof imageOrderSchema>;

/** Sahip tarafından istenebilecek hedefler; geçerlilik LISTING_TRANSITIONS ile denetlenir. */
export const listingTransitionSchema = z.strictObject({
  to: z.enum(LISTING_STATUSES),
  reason: optionalText(500),
});
export type ListingTransitionInput = z.infer<typeof listingTransitionSchema>;

/**
 * Moderasyon ret/yayından kaldırma gerekçe şablonları (FR-222). Satıcıya şablon metni
 * ve (varsa) moderatör notu gösterilir. `OTHER` seçilirse not zorunludur.
 */
export const LISTING_REJECTION_REASONS = {
  MISSING_OR_WRONG_INFO: 'İlan bilgileri eksik veya araçla uyuşmuyor',
  PHOTO_QUALITY: 'Fotoğraflar yetersiz, ilgisiz veya düşük kaliteli',
  PERSONAL_DATA_VISIBLE: 'Fotoğraflarda veya açıklamada plaka/kişisel bilgi görünüyor',
  PRICE_MISLEADING: 'Fiyat yanıltıcı veya gerçekçi değil',
  CONTACT_INFO_IN_TEXT: 'Açıklamada iletişim bilgisi veya yönlendirme var',
  DUPLICATE_LISTING: 'Aynı araç için başka bir ilan yayında',
  PROHIBITED_CONTENT: 'Kurallara aykırı içerik',
  OTHER: 'Diğer',
} as const;
export type ListingRejectionReason = keyof typeof LISTING_REJECTION_REASONS;
export const LISTING_REJECTION_REASON_CODES = Object.keys(
  LISTING_REJECTION_REASONS,
) as ListingRejectionReason[];

export const moderationDecisionSchema = z
  .strictObject({
    reasonCode: z.enum(
      LISTING_REJECTION_REASON_CODES as [ListingRejectionReason, ...ListingRejectionReason[]],
    ),
    note: optionalText(1000),
  })
  .refine((v) => v.reasonCode !== 'OTHER' || !!v.note, {
    path: ['note'],
    message: '"Diğer" seçildiğinde açıklama zorunludur',
  });
export type ModerationDecisionInput = z.infer<typeof moderationDecisionSchema>;

/** Satıcıya gösterilen gerekçe metni: şablon + not. */
export const formatRejectionReason = (input: ModerationDecisionInput): string =>
  input.note
    ? `${LISTING_REJECTION_REASONS[input.reasonCode]}: ${input.note}`
    : LISTING_REJECTION_REASONS[input.reasonCode];

export const catalogRequestSchema = z.strictObject({
  brand: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(80),
  trim: optionalText(120),
  modelYear: z.number().int().min(MIN_MODEL_YEAR).max(maxModelYear()).nullish(),
  note: optionalText(500),
  listingId: z.uuid().optional(),
});
export type CatalogRequestInput = z.infer<typeof catalogRequestSchema>;

/** BR-001 eksik alan kodları; web bu kodları sihirbaz adımına ve etikete eşler. */
export const LISTING_REQUIRED_FIELDS = [
  'trimId',
  'modelYear',
  'mileageKm',
  'fuelType',
  'transmission',
  'bodyType',
  'title',
  'price',
  'city',
  'district',
  'damages',
  'images',
] as const;
export type ListingRequiredField = (typeof LISTING_REQUIRED_FIELDS)[number];

export interface ListingCompletenessInput {
  trimId: string | null;
  modelYear: number | null;
  mileageKm: number | null;
  fuelType: string | null;
  transmission: string | null;
  bodyType: string | null;
  title: string | null;
  price: number | null;
  city: string | null;
  district: string | null;
  /** Satıcı beyanında yer alan parça sayısı. */
  declaredDamageParts: number;
  /** İşlenmiş (READY) fotoğraf sayısı. */
  readyImages: number;
}

/**
 * BR-001: onaya gönderim (ve moderatör onayı) öncesi zorunlu alan denetimi.
 * Marka/model katalog donanımından gelir (trimId). Hasar beyanı: 13 parçanın tamamı
 * (orijinal dahil) beyan edilmiş olmalıdır. Saf fonksiyon — API ve web aynı listeyi kullanır.
 */
export function listingMissingFields(l: ListingCompletenessInput): ListingRequiredField[] {
  const missing: ListingRequiredField[] = [];
  const blank = (v: unknown) => v === null || v === undefined || v === '';
  if (blank(l.trimId)) missing.push('trimId');
  if (blank(l.modelYear)) missing.push('modelYear');
  if (blank(l.mileageKm)) missing.push('mileageKm');
  if (blank(l.fuelType)) missing.push('fuelType');
  if (blank(l.transmission)) missing.push('transmission');
  if (blank(l.bodyType)) missing.push('bodyType');
  if (blank(l.title)) missing.push('title');
  if (blank(l.price) || (l.price ?? 0) <= 0) missing.push('price');
  if (blank(l.city)) missing.push('city');
  if (blank(l.district)) missing.push('district');
  if (l.declaredDamageParts < DAMAGE_PARTS.length) missing.push('damages');
  if (l.readyImages < LISTING_MIN_IMAGES) missing.push('images');
  return missing;
}

/** FR-028: ACTIVE ilanda değişirse yeniden onay gerektiren araç alanları. */
export const LISTING_CRITICAL_VEHICLE_FIELDS = ['trimId', 'modelYear', 'mileageKm'] as const;
