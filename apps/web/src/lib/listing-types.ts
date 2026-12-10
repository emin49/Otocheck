import type { ListingRequiredField, ListingStatus } from '@otocheck/shared';

/** API'nin döndürdüğü ilan görünümleri (apps/api/src/listings/listings.service.ts). */
export interface VehicleView {
  trimId: string | null;
  brand: { id: string; name: string } | null;
  model: { id: string; name: string } | null;
  trim: { id: string; name: string } | null;
  catalogIsDemo: boolean;
  modelYear: number;
  mileageKm: number;
  fuelType: string;
  transmission: string;
  bodyType: string;
  drivetrain: string | null;
  engineCc: number | null;
  powerHp: number | null;
  color: string | null;
  condition: string | null;
  declaredDamageRecordAmount: number | null;
}

export interface ImageUrls {
  thumb: string;
  card: string;
  large: string;
}

export interface ManagedImage {
  id: string;
  status: 'UPLOADED' | 'PROCESSING' | 'READY' | 'FAILED';
  isCover: boolean;
  sortOrder: number;
  width: number | null;
  height: number | null;
  urls: ImageUrls | null;
  rejectReason: string | null;
}

export interface ManagedListing {
  id: string;
  managed: true;
  status: ListingStatus;
  version: number;
  title: string | null;
  description: string | null;
  price: number | null;
  currency: string;
  city: string | null;
  district: string | null;
  isDemo: boolean;
  organizationId: string | null;
  seller: { type: 'INDIVIDUAL' | 'DEALER'; organizationName: string | null };
  vehicle: VehicleView;
  damages: { part: string; state: string; note: string | null }[];
  featureIds: string[];
  wizardStep: number;
  readyImageCount: number;
  images: ManagedImage[];
  hasVin: boolean;
  hasPlate: boolean;
  missingFields: ListingRequiredField[];
  allowedTransitions: ListingStatus[];
  lastRejectionReason: string | null;
  viewCount: number;
  favoriteCount: number;
  updatedAt: string;
}

export interface ListingSummary {
  id: string;
  status: ListingStatus;
  title: string | null;
  price: number | null;
  currency: string;
  city: string | null;
  brandName: string | null;
  modelName: string | null;
  modelYear: number;
  mileageKm: number;
  isDemo: boolean;
  viewCount: number;
  favoriteCount: number;
  missingFieldCount: number;
  updatedAt: string;
}

export interface CatalogItem {
  id: string;
  name: string;
  isDemo: boolean;
}
export interface CatalogModel extends CatalogItem {
  bodyType: string;
}
export interface CatalogTrim extends CatalogItem {
  yearFrom: number;
  yearTo: number | null;
  fuelType: string;
  transmission: string;
  engineCc: number | null;
  powerHp: number | null;
  drivetrain: string | null;
}
export interface CatalogFeature {
  id: string;
  code: string;
  name: string;
  category: string;
}

export interface MeWithMemberships {
  permissions: string[];
  memberships: { organizationId: string; displayName: string; permissions: string[] }[];
}

export const WIZARD_STEPS = [
  'vehicle',
  'features',
  'damages',
  'photos',
  'details',
  'review',
] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

export const priceFmt = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 0,
});
export const kmFmt = new Intl.NumberFormat('tr-TR');

/** Moderasyon kuyruğu öğesi (GET /admin/listings/moderation-queue). */
export interface ModerationQueueItem {
  id: string;
  title: string | null;
  price: number | null;
  city: string | null;
  brandName: string | null;
  modelName: string | null;
  modelYear: number;
  isDemo: boolean;
  sellerType: 'INDIVIDUAL' | 'DEALER';
  organizationName: string | null;
  submittedAt: string | null;
  republish: boolean;
  duplicateVin: boolean;
  coverThumbUrl: string | null;
}

/** Moderasyon görünümü (GET /admin/listings/:id); VIN/plaka değeri içermez. */
export interface ModerationListing extends Omit<ManagedListing, 'managed' | 'seller'> {
  moderation: true;
  publishedAt: string | null;
  submittedAt: string | null;
  seller: {
    type: 'INDIVIDUAL' | 'DEALER';
    organizationName: string | null;
    userId: string;
    name: string;
    memberSince: string;
    organizationVerified: boolean | null;
  };
  duplicateVin: { listingId: string; status: ListingStatus }[];
  previousRejections: number;
}
