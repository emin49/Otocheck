import { Injectable } from '@nestjs/common';
import { Prisma, withTenantContext, type TxClient } from '@otocheck/database';
import {
  canTransitionListing,
  LISTING_PUBLIC_STATUSES,
  listingMissingFields,
  TRANSACTION_TERMINAL_STATUSES,
  type CreateListingInput,
  type DamagesInput,
  type FieldError,
  type ListingRequiredField,
  type ListingStatus,
  type ListingTransitionInput,
  type PermissionCode,
  type UpdateListingInput,
  type VehicleInput,
} from '@otocheck/shared';
import { AuditService } from '../audit/audit.service.js';
import { API_PREFIX } from '../bootstrap.js';
import type { OrgMembership } from '../auth/authz.service.js';
import type { ClientInfo, RequestUser } from '../auth/request-user.js';
import { AppException } from '../common/errors/app.exception.js';
import { FieldCryptoService } from '../infra/field-crypto.service.js';
import { PrismaService } from '../infra/prisma.service.js';

const VIN_INDEX = 'vehicle.vin';
const PLATE_INDEX = 'vehicle.plate';
/** Kötüye kullanım sınırı: bir kullanıcının aynı anda tutabileceği taslak sayısı. */
const MAX_OPEN_DRAFTS = 50;
/** Sahibinin düzenleyebildiği durumlar; REJECTED/ARCHIVED önce DRAFT'a alınır. */
const EDITABLE: readonly ListingStatus[] = ['DRAFT', 'ACTIVE'];
const SYSTEM_REAPPROVAL_REASON = 'FR-028: kritik alan düzenlendi, yeniden onay gerekli';

export const listingInclude = {
  vehicle: {
    include: {
      trim: { include: { model: { include: { brand: true } } } },
      damages: { where: { source: 'SELLER_DECLARED' }, orderBy: { part: 'asc' } },
      features: { select: { featureId: true } },
    },
  },
  organization: { select: { id: true, displayName: true, verificationStatus: true } },
  _count: { select: { images: { where: { status: 'READY' } } } },
  images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
} satisfies Prisma.ListingInclude;

export type ListingRow = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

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

/** Görsel varyant adresleri: API üzerinden, erişim kontrolüyle sunulur (ADR-017). */
export interface ImageUrls {
  thumb: string;
  card: string;
  large: string;
}

export interface PublicImageView {
  id: string;
  isCover: boolean;
  width: number | null;
  height: number | null;
  urls: ImageUrls;
}

export interface ManagedImageView {
  id: string;
  status: 'UPLOADED' | 'PROCESSING' | 'READY' | 'FAILED';
  isCover: boolean;
  sortOrder: number;
  width: number | null;
  height: number | null;
  /** Yalnızca READY görsellerde. */
  urls: ImageUrls | null;
  /** FAILED görsellerde ret nedeni (not_an_image, too_large, infected, ...). */
  rejectReason: string | null;
}

/** Herkese açık görünüm: VIN/plaka ve iç kimlikler asla yer almaz (BR-020, AC-045). */
export interface PublicListingView {
  id: string;
  status: ListingStatus;
  title: string | null;
  description: string | null;
  price: number | null;
  currency: string;
  city: string | null;
  district: string | null;
  isDemo: boolean;
  publishedAt: string | null;
  seller: { type: 'INDIVIDUAL' | 'DEALER'; organizationName: string | null };
  vehicle: VehicleView;
  damages: { part: string; state: string; note: string | null }[];
  featureIds: string[];
  /** Yalnızca hazır görseller; kapak önce. */
  images: PublicImageView[];
}

/** Sahip / galeri görünümü. VIN ve plakanın yalnızca girilip girilmediği döner. */
export interface ManagedListingView extends Omit<PublicListingView, 'images'> {
  managed: true;
  /** Tüm görseller (işleniyor/reddedildi dahil), sıra düzeninde. */
  images: ManagedImageView[];
  version: number;
  organizationId: string | null;
  createdByMemberId: string | null;
  assignedMemberId: string | null;
  wizardStep: number;
  viewCount: number;
  favoriteCount: number;
  readyImageCount: number;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  hasVin: boolean;
  hasPlate: boolean;
  missingFields: ListingRequiredField[];
  /** Sahibin bu durumdan yapabileceği geçişler (UI düğmeleri bunu kullanır). */
  allowedTransitions: ListingStatus[];
  lastRejectionReason: string | null;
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

export interface StatusHistoryView {
  fromStatus: ListingStatus | null;
  toStatus: ListingStatus;
  reason: string | null;
  actor: 'YOU' | 'SYSTEM' | 'OTHER';
  createdAt: string;
}

interface Access {
  row: ListingRow;
  membership: OrgMembership | null;
}

const OWNER_TARGETS: readonly ListingStatus[] = ['PENDING_APPROVAL', 'DRAFT', 'ARCHIVED', 'SOLD'];

const num = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));
const iso = (d: Date | null) => (d ? d.toISOString() : null);
const imageUrls = (listingId: string, imageId: string): ImageUrls => {
  const base = `/${API_PREFIX}/listings/${listingId}/images/${imageId}`;
  return { thumb: `${base}/thumb`, card: `${base}/card`, large: `${base}/large` };
};
const rejectReasonOf = (v: Prisma.JsonValue): string | null =>
  v && typeof v === 'object' && !Array.isArray(v) && typeof v.rejectReason === 'string'
    ? v.rejectReason
    : null;

@Injectable()
export class ListingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: FieldCryptoService,
    private readonly audit: AuditService,
  ) {}

  /** RLS bağlamı: kullanıcının kendisi + aktif üyelikleri (ADR-004). */
  /** @internal ListingImagesService ile paylaşılır. */
  tenant<T>(user: RequestUser | undefined, fn: (tx: TxClient) => Promise<T>): Promise<T> {
    return withTenantContext(
      this.prisma.client,
      {
        userId: user?.userId ?? null,
        orgIds: user?.memberships.map((m) => m.organizationId) ?? [],
      },
      fn,
    );
  }

  /**
   * Platform personeli (moderasyon) bağlamı: RLS atlanır. Çağıran taraf izni
   * (`listing.moderate` vb.) denetlemek ve denetim kaydı yazmak zorundadır (ADR-004).
   */
  adminTx<T>(fn: (tx: TxClient) => Promise<T>): Promise<T> {
    return withTenantContext(
      this.prisma.client,
      { userId: null, orgIds: [], bypassTenant: true },
      fn,
    );
  }

  // ------------------------------------------------------------- yetki

  private membershipFor(user: RequestUser, orgId: string): OrgMembership | null {
    return user.memberships.find((m) => m.organizationId === orgId) ?? null;
  }

  /**
   * Yönetim erişimi. Org ilanı: üye okuyabilir, `org.listings.manage` ile yazabilir.
   * Bireysel ilan: yalnızca sahibi. Görünür ama yönetilemeyen ilan → 403,
   * görünmeyen → 404 (varlık sızdırılmaz).
   */
  /** @internal ListingImagesService ile paylaşılır. */
  async access(
    tx: TxClient,
    user: RequestUser,
    id: string,
    mode: 'read' | 'write',
    lock = false,
  ): Promise<Access> {
    if (lock) await tx.$queryRaw`SELECT id FROM listings WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.listing.findFirst({
      where: { id, deletedAt: null },
      include: listingInclude,
    });
    if (!row) throw new AppException('NOT_FOUND');
    if (row.organizationId) {
      const membership = this.membershipFor(user, row.organizationId);
      if (!membership) throw new AppException(this.isPublic(row) ? 'FORBIDDEN' : 'NOT_FOUND');
      if (mode === 'write' && !membership.permissions.includes('org.listings.manage')) {
        throw new AppException('FORBIDDEN');
      }
      return { row, membership };
    }
    if (row.ownerUserId !== user.userId) {
      throw new AppException(this.isPublic(row) ? 'FORBIDDEN' : 'NOT_FOUND');
    }
    return { row, membership: null };
  }

  /** @internal ListingImagesService ile paylaşılır. */
  isPublic(row: { status: ListingStatus; hiddenBySuspension: boolean }): boolean {
    return LISTING_PUBLIC_STATUSES.includes(row.status) && !row.hiddenBySuspension;
  }

  private requireOrgPermission(a: Access, permission: PermissionCode, what: string): void {
    if (a.membership && !a.membership.permissions.includes(permission)) {
      throw new AppException('FORBIDDEN', `${what} için yetkiniz yok`);
    }
  }

  /** @internal ListingImagesService ile paylaşılır. */
  assertEditable(row: ListingRow): void {
    if (!EDITABLE.includes(row.status)) {
      throw new AppException(
        'LISTING_NOT_EDITABLE',
        row.status === 'PENDING_APPROVAL'
          ? 'Onay bekleyen ilanı düzenlemek için önce onaydan geri çekin'
          : row.status === 'REJECTED' || row.status === 'ARCHIVED'
            ? 'Düzenlemek için ilanı önce taslağa alın'
            : 'İlan bu durumda düzenlenemez',
      );
    }
  }

  /** @internal ListingImagesService ile paylaşılır. */
  assertVersion(row: ListingRow, ifMatch: string | undefined): void {
    if (ifMatch === undefined) return;
    const v = Number(ifMatch.replace(/^W\//, '').replaceAll('"', ''));
    if (!Number.isInteger(v) || v !== row.version) throw new AppException('VERSION_CONFLICT');
  }

  private async assertActiveMember(tx: TxClient, orgId: string, memberId: string): Promise<void> {
    const m = await tx.organizationMember.findFirst({
      where: { id: memberId, organizationId: orgId, status: 'ACTIVE' },
      select: { id: true },
    });
    if (!m) {
      throw new AppException('VALIDATION_FAILED', undefined, [
        {
          field: 'assignedMemberId',
          code: 'INVALID',
          message: 'Sorumlu çalışan bu galerinin üyesi değil',
        },
      ]);
    }
  }

  // ------------------------------------------------------------- araç

  /** Katalog donanımı aktif mi ve model yılı donanımın üretim aralığında mı (AC-037). */
  private async assertTrim(tx: TxClient, v: VehicleInput): Promise<void> {
    if (!v.trimId) return;
    const trim = await tx.trim.findFirst({
      where: { id: v.trimId, isActive: true, model: { isActive: true, brand: { isActive: true } } },
      select: { yearFrom: true, yearTo: true },
    });
    const errors: FieldError[] = [];
    if (!trim) {
      errors.push({
        field: 'vehicle.trimId',
        code: 'INVALID',
        message: 'Donanım katalogda bulunamadı',
      });
    } else if (v.modelYear < trim.yearFrom || (trim.yearTo !== null && v.modelYear > trim.yearTo)) {
      errors.push({
        field: 'vehicle.modelYear',
        code: 'OUT_OF_RANGE',
        message: `Seçilen donanım ${trim.yearFrom}–${trim.yearTo ?? 'günümüz'} yılları arasında üretildi`,
      });
    }
    if (errors.length) throw new AppException('VALIDATION_FAILED', undefined, errors);
  }

  /** VIN/plaka: alan yoksa dokunulmaz, null → silinir, değer → şifreli + kör indeks (BR-020). */
  private secretFields(v: VehicleInput) {
    const data: {
      vinEncrypted?: Uint8Array<ArrayBuffer> | null;
      vinHash?: string | null;
      plateEncrypted?: Uint8Array<ArrayBuffer> | null;
      plateHash?: string | null;
    } = {};
    if (v.vin !== undefined) {
      data.vinEncrypted = v.vin === null ? null : this.crypto.encrypt(v.vin);
      data.vinHash = v.vin === null ? null : this.crypto.blindIndex(VIN_INDEX, v.vin);
    }
    if (v.plate !== undefined) {
      data.plateEncrypted = v.plate === null ? null : this.crypto.encrypt(v.plate);
      data.plateHash = v.plate === null ? null : this.crypto.blindIndex(PLATE_INDEX, v.plate);
    }
    return data;
  }

  private vehicleData(v: VehicleInput) {
    return {
      trimId: v.trimId ?? null,
      modelYear: v.modelYear,
      mileageKm: v.mileageKm,
      fuelType: v.fuelType,
      transmission: v.transmission,
      bodyType: v.bodyType,
      drivetrain: v.drivetrain ?? null,
      engineCc: v.engineCc ?? null,
      powerHp: v.powerHp ?? null,
      color: v.color ?? null,
      condition: v.condition ?? null,
      declaredDamageRecordAmount: v.declaredDamageRecordAmount ?? null,
      ...this.secretFields(v),
    };
  }

  // ------------------------------------------------------------- oluşturma

  /** FR-020/FR-033: DRAFT ilan + araç; galeri adına ise oluşturan/sorumlu üye kaydedilir. */
  async create(
    user: RequestUser,
    input: CreateListingInput,
    client: ClientInfo,
  ): Promise<ManagedListingView> {
    if (!user.emailVerified) {
      throw new AppException(
        'ACCOUNT_NOT_VERIFIED',
        'İlan vermek için e-posta adresinizi doğrulayın',
      );
    }
    let membership: OrgMembership | null = null;
    if (input.organizationId) {
      membership = this.membershipFor(user, input.organizationId);
      if (!membership) throw new AppException('NOT_FOUND');
      if (!membership.permissions.includes('org.listings.manage'))
        throw new AppException('FORBIDDEN');
    } else {
      if (!user.permissions.includes('listing.create')) throw new AppException('FORBIDDEN');
      if (input.assignedMemberId) {
        throw new AppException(
          'VALIDATION_FAILED',
          'Sorumlu çalışan yalnızca galeri ilanlarında atanır',
        );
      }
    }

    const id = await this.tenant(user, async (tx) => {
      const drafts = await tx.listing.count({
        where: { ownerUserId: user.userId, status: 'DRAFT', deletedAt: null },
      });
      if (drafts >= MAX_OPEN_DRAFTS) {
        throw new AppException(
          'RATE_LIMITED',
          `En fazla ${MAX_OPEN_DRAFTS} taslak ilan tutabilirsiniz`,
        );
      }
      await this.assertTrim(tx, input.vehicle);
      if (membership && input.assignedMemberId) {
        await this.assertActiveMember(tx, membership.organizationId, input.assignedMemberId);
      }
      const vehicle = await tx.vehicle.create({
        data: this.vehicleData(input.vehicle),
        select: { id: true },
      });
      const listing = await tx.listing.create({
        data: {
          vehicleId: vehicle.id,
          ownerUserId: user.userId,
          organizationId: membership?.organizationId ?? null,
          createdByMemberId: membership?.memberId ?? null,
          assignedMemberId: membership ? (input.assignedMemberId ?? membership.memberId) : null,
          wizardStep: 2,
        },
        select: { id: true },
      });
      await tx.listingStatusHistory.create({
        data: {
          listingId: listing.id,
          fromStatus: null,
          toStatus: 'DRAFT',
          actorUserId: user.userId,
        },
      });
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'listing.create',
          targetType: 'listing',
          targetId: listing.id,
          after: { organizationId: membership?.organizationId ?? null },
          client,
        },
        tx,
      );
      return listing.id;
    });
    return this.getManaged(user, id);
  }

  // ------------------------------------------------------------- okuma

  async getManaged(user: RequestUser, id: string): Promise<ManagedListingView> {
    return this.tenant(user, async (tx) => {
      const a = await this.access(tx, user, id, 'read');
      return this.managedView(tx, a.row);
    });
  }

  /**
   * GET /listings/:id — yayındaki ilan herkese, diğer durumlar yalnızca sahibi/galeri
   * üyesine görünür (docs/19 §5.4). Yöneten kullanıcı yönetim görünümünü alır.
   */
  async getForViewer(
    user: RequestUser | undefined,
    id: string,
  ): Promise<PublicListingView | ManagedListingView> {
    return this.tenant(user, async (tx) => {
      if (user) {
        const managed = await this.access(tx, user, id, 'read').catch((e: unknown) => {
          if (e instanceof AppException && (e.code === 'NOT_FOUND' || e.code === 'FORBIDDEN'))
            return null;
          throw e;
        });
        if (managed) return this.managedView(tx, managed.row);
      }
      const row = await tx.listing.findFirst({
        where: { id, deletedAt: null },
        include: listingInclude,
      });
      if (!row || !this.isPublic(row)) throw new AppException('NOT_FOUND');
      return this.publicView(row);
    });
  }

  async mine(user: RequestUser, status?: ListingStatus): Promise<ListingSummary[]> {
    return this.tenant(user, async (tx) => {
      const rows = await tx.listing.findMany({
        where: {
          ownerUserId: user.userId,
          organizationId: null,
          deletedAt: null,
          ...(status && { status }),
        },
        include: listingInclude,
        orderBy: { updatedAt: 'desc' },
        take: 100,
      });
      return this.summaries(tx, rows);
    });
  }

  async forOrganization(
    user: RequestUser,
    orgId: string,
    status?: ListingStatus,
  ): Promise<ListingSummary[]> {
    return this.tenant(user, async (tx) => {
      const rows = await tx.listing.findMany({
        where: { organizationId: orgId, deletedAt: null, ...(status && { status }) },
        include: listingInclude,
        orderBy: { updatedAt: 'desc' },
        take: 100,
      });
      return this.summaries(tx, rows);
    });
  }

  async statusHistory(user: RequestUser, id: string): Promise<StatusHistoryView[]> {
    return this.tenant(user, async (tx) => {
      await this.access(tx, user, id, 'read');
      const rows = await tx.listingStatusHistory.findMany({
        where: { listingId: id },
        orderBy: { createdAt: 'asc' },
      });
      return rows.map((h) => ({
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        reason: h.reason,
        actor: h.actorUserId === null ? 'SYSTEM' : h.actorUserId === user.userId ? 'YOU' : 'OTHER',
        createdAt: h.createdAt.toISOString(),
      }));
    });
  }

  // ------------------------------------------------------------- düzenleme

  /** İlan alanları. FR-028: ACTIVE ilanda fiyat doğrudan uygulanır, fiyat geçmişine yazılır. */
  async update(
    user: RequestUser,
    id: string,
    input: UpdateListingInput,
    ifMatch: string | undefined,
    client: ClientInfo,
  ): Promise<ManagedListingView> {
    await this.tenant(user, async (tx) => {
      const a = await this.access(tx, user, id, 'write', true);
      const { row } = a;
      this.assertVersion(row, ifMatch);
      this.assertEditable(row);

      const priceChanged = input.price !== undefined && num(row.price) !== input.price;
      if (priceChanged) this.requireOrgPermission(a, 'org.price.change', 'Fiyat değiştirmek');
      if (input.assignedMemberId !== undefined) {
        if (!row.organizationId) {
          throw new AppException(
            'VALIDATION_FAILED',
            'Sorumlu çalışan yalnızca galeri ilanlarında atanır',
          );
        }
        await this.assertActiveMember(tx, row.organizationId, input.assignedMemberId);
      }

      await tx.listing.update({
        where: { id },
        data: {
          ...(input.title !== undefined && { title: input.title }),
          ...(input.description !== undefined && { description: input.description }),
          ...(input.price !== undefined && { price: input.price }),
          ...(input.city !== undefined && { city: input.city }),
          ...(input.district !== undefined && { district: input.district }),
          ...(input.wizardStep !== undefined && { wizardStep: input.wizardStep }),
          ...(input.assignedMemberId !== undefined && { assignedMemberId: input.assignedMemberId }),
          version: { increment: 1 },
        },
      });
      if (
        priceChanged &&
        row.status === 'ACTIVE' &&
        input.price !== null &&
        input.price !== undefined
      ) {
        await tx.listingPriceHistory.create({
          data: {
            listingId: id,
            oldPrice: row.price,
            newPrice: input.price,
            actorUserId: user.userId,
          },
        });
      }
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'listing.update',
          targetType: 'listing',
          targetId: id,
          after: { fields: Object.keys(input) },
          client,
        },
        tx,
      );
    });
    return this.getManaged(user, id);
  }

  /** FR-022/FR-025: araç bilgileri; ACTIVE ilanda kritik alan değişirse yeniden onay (FR-028). */
  async putVehicle(
    user: RequestUser,
    id: string,
    input: VehicleInput,
    ifMatch: string | undefined,
    client: ClientInfo,
  ): Promise<ManagedListingView> {
    await this.tenant(user, async (tx) => {
      const { row } = await this.access(tx, user, id, 'write', true);
      this.assertVersion(row, ifMatch);
      this.assertEditable(row);
      await this.assertTrim(tx, input);
      const v = row.vehicle;
      const critical =
        (input.trimId ?? null) !== v.trimId ||
        input.modelYear !== v.modelYear ||
        input.mileageKm !== v.mileageKm;
      await tx.vehicle.update({ where: { id: v.id }, data: this.vehicleData(input) });
      await this.touch(tx, row, critical);
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'listing.vehicle.update',
          targetType: 'listing',
          targetId: id,
          // VIN/plaka değeri audit'e yazılmaz; yalnızca değişip değişmediği
          after: {
            critical,
            vinChanged: input.vin !== undefined,
            plateChanged: input.plate !== undefined,
          },
          client,
        },
        tx,
      );
    });
    return this.getManaged(user, id);
  }

  /** Parça bazında satıcı hasar beyanı (FR-022); ACTIVE ilanda değişiklik yeniden onay ister. */
  async putDamages(
    user: RequestUser,
    id: string,
    input: DamagesInput,
    ifMatch: string | undefined,
    client: ClientInfo,
  ): Promise<ManagedListingView> {
    await this.tenant(user, async (tx) => {
      const { row } = await this.access(tx, user, id, 'write', true);
      this.assertVersion(row, ifMatch);
      this.assertEditable(row);
      const key = (d: { part: string; state: string; note: string | null }) =>
        `${d.part}:${d.state}:${d.note ?? ''}`;
      const before = new Set(row.vehicle.damages.map(key));
      const after = input.damages.map((d) => ({
        part: d.part,
        state: d.state,
        note: d.note ?? null,
      }));
      const changed = before.size !== after.length || after.some((d) => !before.has(key(d)));
      if (changed) {
        await tx.vehicleDamage.deleteMany({
          where: { vehicleId: row.vehicleId, source: 'SELLER_DECLARED' },
        });
        await tx.vehicleDamage.createMany({
          data: after.map((d) => ({
            ...d,
            vehicleId: row.vehicleId,
            source: 'SELLER_DECLARED' as const,
          })),
        });
      }
      await this.touch(tx, row, changed);
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'listing.damages.update',
          targetType: 'listing',
          targetId: id,
          after: { parts: after.length, changed },
          client,
        },
        tx,
      );
    });
    return this.getManaged(user, id);
  }

  async putFeatures(
    user: RequestUser,
    id: string,
    featureIds: string[],
    ifMatch: string | undefined,
  ): Promise<ManagedListingView> {
    await this.tenant(user, async (tx) => {
      const { row } = await this.access(tx, user, id, 'write', true);
      this.assertVersion(row, ifMatch);
      this.assertEditable(row);
      if (featureIds.length) {
        const found = await tx.feature.count({ where: { id: { in: featureIds }, isActive: true } });
        if (found !== featureIds.length) {
          throw new AppException('VALIDATION_FAILED', undefined, [
            { field: 'featureIds', code: 'INVALID', message: 'Geçersiz donanım seçimi' },
          ]);
        }
      }
      await tx.vehicleFeature.deleteMany({ where: { vehicleId: row.vehicleId } });
      await tx.vehicleFeature.createMany({
        data: featureIds.map((featureId) => ({ vehicleId: row.vehicleId, featureId })),
      });
      await this.touch(tx, row, false);
    });
    return this.getManaged(user, id);
  }

  /** Sürümü artırır; ACTIVE ilanda kritik değişiklik varsa SYSTEM aktörüyle yeniden onaya alır. */
  private async touch(tx: TxClient, row: ListingRow, critical: boolean): Promise<void> {
    const reapprove = critical && row.status === 'ACTIVE';
    await tx.listing.update({
      where: { id: row.id },
      data: {
        version: { increment: 1 },
        ...(reapprove && { status: 'PENDING_APPROVAL', submittedAt: new Date() }),
      },
    });
    if (reapprove) {
      await tx.listingStatusHistory.create({
        data: {
          listingId: row.id,
          fromStatus: 'ACTIVE',
          toStatus: 'PENDING_APPROVAL',
          actorUserId: null,
          reason: SYSTEM_REAPPROVAL_REASON,
        },
      });
    }
  }

  // ------------------------------------------------------------- durum geçişleri

  /**
   * Sahip geçişleri (FR-026, FR-029): onaya gönder, geri çek, taslağa al, arşivle,
   * platform dışı satıldı. Harita LISTING_TRANSITIONS; her geçiş durum geçmişine yazılır.
   */
  async transition(
    user: RequestUser,
    id: string,
    input: ListingTransitionInput,
    ifMatch: string | undefined,
    client: ClientInfo,
  ): Promise<ManagedListingView> {
    await this.tenant(user, async (tx) => {
      const a = await this.access(tx, user, id, 'write', true);
      const { row } = a;
      this.assertVersion(row, ifMatch);
      const from = row.status;
      const to = input.to;
      if (!OWNER_TARGETS.includes(to) || !canTransitionListing(from, to, 'OWNER')) {
        throw new AppException('LISTING_INVALID_TRANSITION', `${from} → ${to} geçişi yapılamaz`);
      }

      const now = new Date();
      const data: Prisma.ListingUpdateInput = { status: to, version: { increment: 1 } };
      if (to === 'PENDING_APPROVAL') {
        const missing = this.missingFields(row);
        if (missing.length) {
          throw new AppException(
            'LISTING_INCOMPLETE',
            'Onaya göndermeden önce eksik bilgileri tamamlayın',
            missing.map((field) => ({ field, code: 'REQUIRED', message: 'Zorunlu' })),
          );
        }
        if (row.organization && row.organization.verificationStatus !== 'VERIFIED') {
          throw new AppException(
            'ORGANIZATION_NOT_VERIFIED',
            'Galeri doğrulanmadan galeri ilanı onaya gönderilemez',
          );
        }
        data.submittedAt = now;
      }
      if (from === 'ACTIVE' && (to === 'ARCHIVED' || to === 'SOLD')) {
        const open = await tx.transaction.count({
          where: { listingId: id, status: { notIn: [...TRANSACTION_TERMINAL_STATUSES] } },
        });
        if (open > 0) throw new AppException('LISTING_HAS_OPEN_TRANSACTION');
      }
      if (to === 'SOLD') data.soldAt = now;

      await tx.listing.update({ where: { id }, data });
      await tx.listingStatusHistory.create({
        data: {
          listingId: id,
          fromStatus: from,
          toStatus: to,
          actorUserId: user.userId,
          reason: input.reason ?? null,
        },
      });
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'listing.transition',
          targetType: 'listing',
          targetId: id,
          before: { status: from },
          after: { status: to },
          client,
        },
        tx,
      );
    });
    return this.getManaged(user, id);
  }

  /**
   * FR-029: yalnızca DRAFT silinebilir. Durum geçmişi append-only olduğundan kayıt
   * fiziksel silinmez; `deleted_at` ile tüm görünümlerden kaldırılır (ADR-025).
   */
  async remove(user: RequestUser, id: string, client: ClientInfo): Promise<void> {
    await this.tenant(user, async (tx) => {
      const { row } = await this.access(tx, user, id, 'write', true);
      if (row.status !== 'DRAFT') {
        throw new AppException(
          'LISTING_NOT_EDITABLE',
          'Yalnızca taslak ilan silinebilir; diğerlerini arşivleyin',
        );
      }
      await tx.listing.update({
        where: { id },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      });
      await tx.vehicle.update({ where: { id: row.vehicleId }, data: { deletedAt: new Date() } });
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'listing.delete',
          targetType: 'listing',
          targetId: id,
          client,
        },
        tx,
      );
    });
  }

  // ------------------------------------------------------------- görünümler

  /** @internal */
  missingFields(row: ListingRow): ListingRequiredField[] {
    const v = row.vehicle;
    return listingMissingFields({
      trimId: v.trimId,
      modelYear: v.modelYear,
      mileageKm: v.mileageKm,
      fuelType: v.fuelType,
      transmission: v.transmission,
      bodyType: v.bodyType,
      title: row.title,
      price: num(row.price),
      city: row.city,
      district: row.district,
      declaredDamageParts: new Set(v.damages.map((d) => d.part)).size,
      readyImages: row._count.images,
    });
  }

  private vehicleView(row: ListingRow): VehicleView {
    const v = row.vehicle;
    const t = v.trim;
    return {
      trimId: v.trimId,
      brand: t ? { id: t.model.brand.id, name: t.model.brand.name } : null,
      model: t ? { id: t.model.id, name: t.model.name } : null,
      trim: t ? { id: t.id, name: t.name } : null,
      catalogIsDemo: t ? t.isDemo || t.model.isDemo || t.model.brand.isDemo : false,
      modelYear: v.modelYear,
      mileageKm: v.mileageKm,
      fuelType: v.fuelType,
      transmission: v.transmission,
      bodyType: v.bodyType,
      drivetrain: v.drivetrain,
      engineCc: v.engineCc,
      powerHp: v.powerHp,
      color: v.color,
      condition: v.condition,
      declaredDamageRecordAmount: num(v.declaredDamageRecordAmount),
    };
  }

  private publicView(row: ListingRow): PublicListingView {
    return {
      id: row.id,
      status: row.status,
      title: row.title,
      description: row.description,
      price: num(row.price),
      currency: row.currency,
      city: row.city,
      district: row.district,
      isDemo: row.isDemo,
      publishedAt: iso(row.publishedAt),
      seller: {
        type: row.organizationId ? 'DEALER' : 'INDIVIDUAL',
        organizationName: row.organization?.displayName ?? null,
      },
      vehicle: this.vehicleView(row),
      damages: row.vehicle.damages.map((d) => ({ part: d.part, state: d.state, note: d.note })),
      featureIds: row.vehicle.features.map((f) => f.featureId),
      images: row.images
        .filter((i) => i.status === 'READY')
        .sort((a, b) => Number(b.isCover) - Number(a.isCover))
        .map((i) => ({
          id: i.id,
          isCover: i.isCover,
          width: i.width,
          height: i.height,
          urls: imageUrls(row.id, i.id),
        })),
    };
  }

  /** @internal */
  async managedView(tx: TxClient, row: ListingRow): Promise<ManagedListingView> {
    const rejection =
      row.status === 'REJECTED'
        ? await tx.listingStatusHistory.findFirst({
            where: { listingId: row.id, toStatus: 'REJECTED' },
            orderBy: { createdAt: 'desc' },
            select: { reason: true },
          })
        : null;
    return {
      ...this.publicView(row),
      managed: true,
      images: row.images.map((i) => ({
        id: i.id,
        status: i.status,
        isCover: i.isCover,
        sortOrder: i.sortOrder,
        width: i.width,
        height: i.height,
        urls: i.status === 'READY' ? imageUrls(row.id, i.id) : null,
        rejectReason: i.status === 'FAILED' ? rejectReasonOf(i.variants) : null,
      })),
      version: row.version,
      organizationId: row.organizationId,
      createdByMemberId: row.createdByMemberId,
      assignedMemberId: row.assignedMemberId,
      wizardStep: row.wizardStep,
      viewCount: row.viewCount,
      favoriteCount: row.favoriteCount,
      readyImageCount: row._count.images,
      submittedAt: iso(row.submittedAt),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      hasVin: row.vehicle.vinHash !== null,
      hasPlate: row.vehicle.plateHash !== null,
      missingFields: this.missingFields(row),
      allowedTransitions: OWNER_TARGETS.filter((t) => canTransitionListing(row.status, t, 'OWNER')),
      lastRejectionReason: rejection?.reason ?? null,
    };
  }

  private async summaries(tx: TxClient, rows: ListingRow[]): Promise<ListingSummary[]> {
    return Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        status: row.status,
        title: row.title,
        price: num(row.price),
        currency: row.currency,
        city: row.city,
        brandName: row.vehicle.trim?.model.brand.name ?? null,
        modelName: row.vehicle.trim?.model.name ?? null,
        modelYear: row.vehicle.modelYear,
        mileageKm: row.vehicle.mileageKm,
        isDemo: row.isDemo,
        viewCount: row.viewCount,
        favoriteCount: row.favoriteCount,
        missingFieldCount: this.missingFields(row).length,
        updatedAt: row.updatedAt.toISOString(),
      })),
    );
  }
}
