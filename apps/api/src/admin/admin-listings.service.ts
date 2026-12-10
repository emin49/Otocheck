import { Inject, Injectable } from '@nestjs/common';
import type { Prisma, TxClient } from '@otocheck/database';
import {
  canTransitionListing,
  formatRejectionReason,
  type ListingStatus,
  type ModerationDecisionInput,
  TRANSACTION_TERMINAL_STATUSES,
} from '@otocheck/shared';
import { AuditService } from '../audit/audit.service.js';
import type { ClientInfo, RequestUser } from '../auth/request-user.js';
import { AppException } from '../common/errors/app.exception.js';
import { APP_ENV, type AppEnv } from '../config/config.module.js';
import {
  listingInclude,
  type ListingRow,
  ListingsService,
  type ManagedListingView,
} from '../listings/listings.service.js';
import { MailService } from '../mail/mail.service.js';
import { mailTemplates } from '../mail/templates.js';

/** Aynı VIN ile çakışma sayılan durumlar (AC-051). */
const VIN_CONFLICT_STATUSES: ListingStatus[] = ['PENDING_APPROVAL', 'ACTIVE', 'RESERVED'];
const QUEUE_LIMIT = 100;

export interface DuplicateVinRef {
  listingId: string;
  status: ListingStatus;
}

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
  /** Önceki yayın varsa (FR-028 sonrası yeniden onay). */
  republish: boolean;
  duplicateVin: boolean;
  coverThumbUrl: string | null;
}

export interface ModerationView extends Omit<ManagedListingView, 'managed'> {
  moderation: true;
  seller: ManagedListingView['seller'] & {
    userId: string;
    name: string;
    memberSince: string;
    organizationVerified: boolean | null;
  };
  duplicateVin: DuplicateVinRef[];
  previousRejections: number;
}

/**
 * İlan moderasyonu (FR-027, FR-222, AC-049–051). Moderatör tenant dışıdır; okuma ve
 * yazma RLS atlanarak yapılır, her karar durum geçmişine ve denetim kaydına yazılır.
 * VIN/plaka değeri moderatöre de gösterilmez; yalnızca çakışma bayrağı.
 */
@Injectable()
export class AdminListingsService {
  constructor(
    private readonly listings: ListingsService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async queue(): Promise<ModerationQueueItem[]> {
    return this.listings.adminTx(async (tx) => {
      const rows = await tx.listing.findMany({
        where: { status: 'PENDING_APPROVAL', deletedAt: null },
        include: listingInclude,
        orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }],
        take: QUEUE_LIMIT,
      });
      const dupes = await this.duplicateMap(tx, rows);
      return rows.map((row) => {
        const cover =
          row.images.find((i) => i.status === 'READY' && i.isCover) ??
          row.images.find((i) => i.status === 'READY');
        return {
          id: row.id,
          title: row.title,
          price: row.price === null ? null : Number(row.price),
          city: row.city,
          brandName: row.vehicle.trim?.model.brand.name ?? null,
          modelName: row.vehicle.trim?.model.name ?? null,
          modelYear: row.vehicle.modelYear,
          isDemo: row.isDemo,
          sellerType: row.organizationId ? 'DEALER' : 'INDIVIDUAL',
          organizationName: row.organization?.displayName ?? null,
          submittedAt: row.submittedAt?.toISOString() ?? null,
          republish: row.publishedAt !== null,
          duplicateVin: (dupes.get(row.id)?.length ?? 0) > 0,
          coverThumbUrl: cover ? `/api/v1/listings/${row.id}/images/${cover.id}/thumb` : null,
        };
      });
    });
  }

  async get(id: string): Promise<ModerationView> {
    return this.listings.adminTx(async (tx) => this.view(tx, await this.load(tx, id)));
  }

  async approve(
    user: RequestUser,
    id: string,
    ifMatch: string | undefined,
    client: ClientInfo,
  ): Promise<ModerationView> {
    const { row, view } = await this.decide(user, id, ifMatch, 'ACTIVE', null, client, (row) => {
      // BR-001 moderatör onayında da denetlenir (araya giren düzenleme olasılığı).
      const missing = this.listings.missingFields(row);
      if (missing.length) {
        throw new AppException(
          'LISTING_INCOMPLETE',
          'İlanda eksik bilgi var; onaylanamaz',
          missing.map((field) => ({ field, code: 'REQUIRED', message: 'Zorunlu' })),
        );
      }
      if (row.organization && row.organization.verificationStatus !== 'VERIFIED') {
        throw new AppException(
          'ORGANIZATION_NOT_VERIFIED',
          'Galeri doğrulanmadan galeri ilanı yayınlanamaz',
        );
      }
    });
    await this.notify(row, 'approved', null);
    return view;
  }

  async reject(
    user: RequestUser,
    id: string,
    input: ModerationDecisionInput,
    ifMatch: string | undefined,
    client: ClientInfo,
  ): Promise<ModerationView> {
    const reason = formatRejectionReason(input);
    const { row, view } = await this.decide(
      user,
      id,
      ifMatch,
      'REJECTED',
      { reason, reasonCode: input.reasonCode, expect: 'PENDING_APPROVAL' },
      client,
    );
    await this.notify(row, 'rejected', reason);
    return view;
  }

  async takedown(
    user: RequestUser,
    id: string,
    input: ModerationDecisionInput,
    ifMatch: string | undefined,
    client: ClientInfo,
  ): Promise<ModerationView> {
    const reason = formatRejectionReason(input);
    const { row, view } = await this.decide(
      user,
      id,
      ifMatch,
      'REJECTED',
      { reason, reasonCode: input.reasonCode, expect: 'ACTIVE' },
      client,
      async (_row, tx) => {
        const open = await tx.transaction.count({
          where: { listingId: id, status: { notIn: [...TRANSACTION_TERMINAL_STATUSES] } },
        });
        if (open > 0) throw new AppException('LISTING_HAS_OPEN_TRANSACTION');
      },
    );
    await this.notify(row, 'takenDown', reason);
    return view;
  }

  // ------------------------------------------------------------- iç

  private async decide(
    user: RequestUser,
    id: string,
    ifMatch: string | undefined,
    to: ListingStatus,
    rejection: { reason: string; reasonCode: string; expect: ListingStatus } | null,
    client: ClientInfo,
    guard?: (row: ListingRow, tx: TxClient) => void | Promise<void>,
  ): Promise<{ row: ListingRow; view: ModerationView }> {
    return this.listings.adminTx(async (tx) => {
      const row = await this.load(tx, id, true);
      this.listings.assertVersion(row, ifMatch);
      this.assertNoConflictOfInterest(user, row);
      const from = row.status;
      const expected = rejection?.expect ?? 'PENDING_APPROVAL';
      if (from !== expected || !canTransitionListing(from, to, 'MODERATOR')) {
        throw new AppException('LISTING_INVALID_TRANSITION', `${from} → ${to} geçişi yapılamaz`);
      }
      await guard?.(row, tx);

      const data: Prisma.ListingUpdateInput = { status: to, version: { increment: 1 } };
      // İlk yayın tarihi korunur; FR-028 sonrası yeniden onay sıralamayı öne almaz.
      if (to === 'ACTIVE' && !row.publishedAt) data.publishedAt = new Date();
      await tx.listing.update({ where: { id }, data });
      await tx.listingStatusHistory.create({
        data: {
          listingId: id,
          fromStatus: from,
          toStatus: to,
          actorUserId: user.userId,
          reason: rejection?.reason ?? null,
        },
      });
      await this.audit.record(
        {
          actorUserId: user.userId,
          action:
            to === 'ACTIVE'
              ? 'listing.moderation.approve'
              : from === 'ACTIVE'
                ? 'listing.moderation.takedown'
                : 'listing.moderation.reject',
          targetType: 'listing',
          targetId: id,
          before: { status: from, version: row.version },
          after: { status: to, ...(rejection && { reasonCode: rejection.reasonCode }) },
          client,
        },
        tx,
      );
      const updated = await this.load(tx, id);
      return { row: updated, view: await this.view(tx, updated) };
    });
  }

  /** Moderatör kendi ilanını veya üyesi olduğu galerinin ilanını modere edemez. */
  private assertNoConflictOfInterest(user: RequestUser, row: ListingRow): void {
    const own =
      row.ownerUserId === user.userId ||
      (row.organizationId !== null &&
        user.memberships.some((m) => m.organizationId === row.organizationId));
    if (own) {
      throw new AppException(
        'FORBIDDEN',
        'Kendi ilanınızı veya galerinizin ilanını modere edemezsiniz',
      );
    }
  }

  private async load(tx: TxClient, id: string, lock = false): Promise<ListingRow> {
    if (lock) await tx.$queryRaw`SELECT id FROM listings WHERE id = ${id}::uuid FOR UPDATE`;
    const row = await tx.listing.findFirst({
      where: { id, deletedAt: null, status: { not: 'DRAFT' } },
      include: listingInclude,
    });
    if (!row) throw new AppException('NOT_FOUND');
    return row;
  }

  private async view(tx: TxClient, row: ListingRow): Promise<ModerationView> {
    const managed = await this.listings.managedView(tx, row);
    const [owner, previousRejections, dupes] = await Promise.all([
      tx.user.findUniqueOrThrow({
        where: { id: row.ownerUserId },
        select: { createdAt: true, profile: { select: { firstName: true, lastName: true } } },
      }),
      tx.listingStatusHistory.count({ where: { listingId: row.id, toStatus: 'REJECTED' } }),
      this.duplicateMap(tx, [row]),
    ]);
    const { managed: _m, ...rest } = managed;
    void _m;
    return {
      ...rest,
      moderation: true,
      seller: {
        ...managed.seller,
        userId: row.ownerUserId,
        // Soyadının yalnızca baş harfi: moderatörün ihtiyacı kadar kişisel veri.
        name: owner.profile
          ? `${owner.profile.firstName} ${owner.profile.lastName.charAt(0)}.`
          : '—',
        memberSince: owner.createdAt.toISOString(),
        organizationVerified: row.organization
          ? row.organization.verificationStatus === 'VERIFIED'
          : null,
      },
      duplicateVin: dupes.get(row.id) ?? [],
      previousRejections,
    };
  }

  /** AC-051: aynı kör indeksli VIN'e sahip, yayında/onay bekleyen diğer ilanlar. */
  private async duplicateMap(
    tx: TxClient,
    rows: ListingRow[],
  ): Promise<Map<string, DuplicateVinRef[]>> {
    const hashes = [...new Set(rows.map((r) => r.vehicle.vinHash).filter((h) => h !== null))];
    const result = new Map<string, DuplicateVinRef[]>();
    if (!hashes.length) return result;
    const others = await tx.listing.findMany({
      where: {
        deletedAt: null,
        status: { in: VIN_CONFLICT_STATUSES },
        vehicle: { vinHash: { in: hashes } },
      },
      select: { id: true, status: true, vehicle: { select: { vinHash: true } } },
    });
    for (const row of rows) {
      const refs = others
        .filter((o) => o.id !== row.id && o.vehicle.vinHash === row.vehicle.vinHash)
        .map((o) => ({ listingId: o.id, status: o.status }));
      if (refs.length) result.set(row.id, refs);
    }
    return result;
  }

  /** AC-049/050: satıcıya e-posta. Gönderim hatası kararı geri almaz (MailService loglar). */
  private async notify(
    row: ListingRow,
    kind: 'approved' | 'rejected' | 'takenDown',
    reason: string | null,
  ): Promise<void> {
    const owner = await this.listings.adminTx((tx) =>
      tx.user.findUnique({ where: { id: row.ownerUserId }, select: { email: true } }),
    );
    if (!owner) return;
    const title = row.title ?? 'İlanınız';
    const link = new URL(`/ilan/${row.id}/duzenle`, this.env.WEB_ORIGIN).toString();
    const tpl =
      kind === 'approved'
        ? mailTemplates.listingApproved(title, link)
        : mailTemplates.listingRejected(title, reason ?? '', link, kind === 'takenDown');
    await this.mail.send({ to: owner.email, ...tpl });
  }
}
