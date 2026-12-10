import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import {
  type ImageOrderInput,
  type ImageUploadRequest,
  type ImageVariant,
  LISTING_IMAGE_MAX_BYTES,
  LISTING_MAX_IMAGES,
  LISTING_MIN_IMAGES,
} from '@otocheck/shared';
import type { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import type { ClientInfo, RequestUser } from '../auth/request-user.js';
import { AuditService } from '../audit/audit.service.js';
import { AppException } from '../common/errors/app.exception.js';
import { RedisService } from '../infra/redis.service.js';
import { type PresignedUpload, StorageService } from '../infra/storage.service.js';
import {
  LISTING_IMAGE_JOB,
  type ListingImageJob,
  MEDIA_QUEUE,
  quarantineKey,
} from '../media/media.constants.js';
import { ListingsService, type ManagedListingView } from './listings.service.js';

/** Presigned URL 5 dk geçerli; niyet kaydı yüklemenin bitmesi için biraz daha uzun yaşar. */
const PRESIGN_TTL_SECONDS = 300;
const INTENT_TTL_SECONDS = 900;
const intentKey = (uploadId: string) => `upload:listing-image:${uploadId}`;

interface UploadIntent {
  listingId: string;
  userId: string;
  key: string;
  contentType: string;
  sizeBytes: number;
}

export interface UploadUrlView extends PresignedUpload {
  uploadId: string;
  method: 'PUT';
}

/**
 * İlan görselleri (FR-023, ADR-017). Yükleme iki adımdır:
 * 1) `upload-url`: erişim + düzenlenebilirlik + adet sınırı denetlenir, karantina
 *    önekine imzalı PUT adresi üretilir, niyet Redis'e yazılır (tek kullanımlık).
 * 2) `register`: nesnenin varlığı/boyutu doğrulanır, görsel PROCESSING olarak kaydedilir
 *    ve worker kuyruğuna alınır. Görsel ancak tarama + yeniden kodlamadan sonra sunulur.
 */
@Injectable()
export class ListingImagesService {
  private readonly logger = new Logger(ListingImagesService.name);

  constructor(
    private readonly listings: ListingsService,
    private readonly redis: RedisService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    @InjectQueue(MEDIA_QUEUE) private readonly queue: Queue<ListingImageJob>,
  ) {}

  async createUploadUrl(
    user: RequestUser,
    listingId: string,
    input: ImageUploadRequest,
  ): Promise<UploadUrlView> {
    await this.listings.tenant(user, async (tx) => {
      const { row } = await this.listings.access(tx, user, listingId, 'write');
      this.listings.assertEditable(row);
      this.assertCapacity(row.images);
    });
    const uploadId = randomUUID();
    const key = quarantineKey(listingId, uploadId);
    const intent: UploadIntent = {
      listingId,
      userId: user.userId,
      key,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
    };
    await this.redis.client.set(
      intentKey(uploadId),
      JSON.stringify(intent),
      'EX',
      INTENT_TTL_SECONDS,
    );
    const presigned = await this.storage.presignPut(
      key,
      input.contentType,
      input.sizeBytes,
      PRESIGN_TTL_SECONDS,
    );
    return { uploadId, method: 'PUT', ...presigned };
  }

  async register(
    user: RequestUser,
    listingId: string,
    uploadId: string,
    client: ClientInfo,
  ): Promise<ManagedListingView> {
    // Tek kullanımlık: aynı uploadId ikinci kez kaydedilemez.
    const raw = await this.redis.client.getdel(intentKey(uploadId));
    const intent = raw ? (JSON.parse(raw) as UploadIntent) : null;
    if (!intent || intent.listingId !== listingId || intent.userId !== user.userId) {
      throw new AppException('VALIDATION_FAILED', 'Yükleme bulunamadı veya süresi doldu', [
        { field: 'uploadId', code: 'INVALID', message: 'Geçersiz yükleme' },
      ]);
    }
    const head = await this.storage.head(intent.key);
    if (!head || head.size !== intent.sizeBytes || head.size > LISTING_IMAGE_MAX_BYTES) {
      if (head) await this.storage.deleteMany([intent.key]);
      throw new AppException('VALIDATION_FAILED', 'Dosya yüklenmemiş ya da boyutu uyuşmuyor', [
        { field: 'uploadId', code: 'INVALID', message: 'Dosya yüklenmedi' },
      ]);
    }

    let imageId: string;
    try {
      imageId = await this.listings.tenant(user, async (tx) => {
        const { row } = await this.listings.access(tx, user, listingId, 'write', true);
        this.listings.assertEditable(row);
        this.assertCapacity(row.images);
        const maxOrder = row.images.reduce((m, i) => Math.max(m, i.sortOrder), -1);
        const image = await tx.listingImage.create({
          data: {
            listingId,
            storageKey: intent.key,
            sortOrder: maxOrder + 1,
            status: 'PROCESSING',
          },
          select: { id: true },
        });
        await this.audit.record(
          {
            actorUserId: user.userId,
            action: 'listing.image.upload',
            targetType: 'listing',
            targetId: listingId,
            after: { imageId: image.id, contentType: intent.contentType, size: intent.sizeBytes },
            client,
          },
          tx,
        );
        return image.id;
      });
    } catch (err) {
      await this.storage.deleteMany([intent.key]);
      throw err;
    }

    await this.queue.add(
      LISTING_IMAGE_JOB,
      { imageId },
      {
        jobId: imageId,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: 1_000,
        removeOnFail: 5_000,
      },
    );
    return this.listings.getManaged(user, listingId);
  }

  /** Sıralama + kapak. Kimlik listesi, reddedilmemiş görsellerin tamamı olmalıdır. */
  async reorder(
    user: RequestUser,
    listingId: string,
    input: ImageOrderInput,
  ): Promise<ManagedListingView> {
    await this.listings.tenant(user, async (tx) => {
      const { row } = await this.listings.access(tx, user, listingId, 'write', true);
      this.listings.assertEditable(row);
      const active = row.images.filter((i) => i.status !== 'FAILED');
      const ids = new Set(active.map((i) => i.id));
      if (input.imageIds.length !== ids.size || input.imageIds.some((id) => !ids.has(id))) {
        throw new AppException(
          'VALIDATION_FAILED',
          'Görsel listesi güncel değil; sayfayı yenileyin',
          [{ field: 'imageIds', code: 'INVALID', message: 'Görsel listesi eşleşmiyor' }],
        );
      }
      if (input.coverImageId !== undefined) {
        const cover = active.find((i) => i.id === input.coverImageId);
        if (!cover || cover.status !== 'READY') {
          throw new AppException('VALIDATION_FAILED', 'Kapak yalnızca hazır bir görsel olabilir', [
            { field: 'coverImageId', code: 'INVALID', message: 'Görsel hazır değil' },
          ]);
        }
      }
      // sortOrder benzersiz değil; doğrudan yeni sırayı yaz.
      await Promise.all(
        input.imageIds.map((id, index) =>
          tx.listingImage.update({ where: { id }, data: { sortOrder: index } }),
        ),
      );
      if (input.coverImageId !== undefined) {
        // Tek kapak kısmi unique index ile korunur: önce eskisini kaldır.
        await tx.listingImage.updateMany({
          where: { listingId, isCover: true, id: { not: input.coverImageId } },
          data: { isCover: false },
        });
        await tx.listingImage.update({
          where: { id: input.coverImageId },
          data: { isCover: true },
        });
      }
    });
    return this.listings.getManaged(user, listingId);
  }

  async remove(
    user: RequestUser,
    listingId: string,
    imageId: string,
    client: ClientInfo,
  ): Promise<ManagedListingView> {
    const keys = await this.listings.tenant(user, async (tx) => {
      const { row } = await this.listings.access(tx, user, listingId, 'write', true);
      this.listings.assertEditable(row);
      const image = row.images.find((i) => i.id === imageId);
      if (!image) throw new AppException('NOT_FOUND');
      const ready = row.images.filter((i) => i.status === 'READY');
      // Yayındaki ilan BR-001 asgarisinin altına düşürülemez.
      if (
        row.status === 'ACTIVE' &&
        image.status === 'READY' &&
        ready.length <= LISTING_MIN_IMAGES
      ) {
        throw new AppException(
          'LISTING_NOT_EDITABLE',
          `Yayındaki ilanda en az ${LISTING_MIN_IMAGES} fotoğraf bulunmalıdır; önce yenisini ekleyin`,
        );
      }
      await tx.listingImage.delete({ where: { id: imageId } });
      if (image.isCover) {
        const next = ready.find((i) => i.id !== imageId);
        if (next) await tx.listingImage.update({ where: { id: next.id }, data: { isCover: true } });
      }
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'listing.image.delete',
          targetType: 'listing',
          targetId: listingId,
          before: { imageId },
          client,
        },
        tx,
      );
      return [image.storageKey, ...variantKeys(image.variants)];
    });
    // Depolama silme hatası kaydı geri almaz; yetim nesneler temizlik işinde silinir.
    await this.storage.deleteMany(keys).catch((err: unknown) => {
      this.logger.warn(`Görsel nesneleri silinemedi ${imageId}: ${String(err)}`);
    });
    return this.listings.getManaged(user, listingId);
  }

  /**
   * Görsel sunumu: ilan herkese açıksa herkese, değilse yalnızca yönetebilenlere.
   * Bucket hiçbir zaman doğrudan erişime açılmaz (ADR-017).
   */
  async open(
    user: RequestUser | undefined,
    listingId: string,
    imageId: string,
    variant: ImageVariant,
  ): Promise<{ body: Readable; size?: number; isPublic: boolean }> {
    const found = await this.locate(user, listingId, imageId, variant).catch(async (e: unknown) => {
      // Moderatör (tenant dışı) onay bekleyen/yayından kaldırılmış ilanın görsellerini görür.
      if (
        !(e instanceof AppException && e.code === 'NOT_FOUND') ||
        !user?.permissions.includes('listing.moderate')
      )
        throw e;
      return this.listings.adminTx(async (tx) => {
        const row = await tx.listing.findFirst({
          where: { id: listingId, deletedAt: null, status: { not: 'DRAFT' } },
          select: { images: true },
        });
        const image = row?.images.find((i) => i.id === imageId && i.status === 'READY');
        const key = image ? variantKeyMap(image.variants)?.[variant] : undefined;
        if (!key) throw new AppException('NOT_FOUND');
        return { key, isPublic: false };
      });
    });
    const obj = await this.storage.getStream(found.key);
    return { body: obj.body, size: obj.size, isPublic: found.isPublic };
  }

  private locate(
    user: RequestUser | undefined,
    listingId: string,
    imageId: string,
    variant: ImageVariant,
  ): Promise<{ key: string; isPublic: boolean }> {
    return this.listings.tenant(user, async (tx) => {
      let isPublic = false;
      let row = null;
      if (user) {
        row = await this.listings
          .access(tx, user, listingId, 'read')
          .then((a) => a.row)
          .catch((e: unknown) => {
            if (e instanceof AppException && (e.code === 'NOT_FOUND' || e.code === 'FORBIDDEN'))
              return null;
            throw e;
          });
      }
      if (!row) {
        row = await tx.listing.findFirst({
          where: { id: listingId, deletedAt: null },
          select: { status: true, hiddenBySuspension: true, images: true },
        });
        if (!row || !this.listings.isPublic(row)) throw new AppException('NOT_FOUND');
        isPublic = true;
      }
      const image = row.images.find((i) => i.id === imageId && i.status === 'READY');
      const key = image ? variantKeyMap(image.variants)?.[variant] : undefined;
      if (!key) throw new AppException('NOT_FOUND');
      return { key, isPublic };
    });
  }

  private assertCapacity(images: { status: string }[]): void {
    const count = images.filter((i) => i.status !== 'FAILED').length;
    if (count >= LISTING_MAX_IMAGES) {
      throw new AppException(
        'LISTING_IMAGE_LIMIT',
        `Bir ilana en fazla ${LISTING_MAX_IMAGES} fotoğraf eklenebilir`,
      );
    }
  }
}

function variantKeyMap(v: unknown): Partial<Record<ImageVariant, string>> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const out: Partial<Record<ImageVariant, string>> = {};
  for (const k of ['thumb', 'card', 'large'] as const) {
    if (typeof o[k] === 'string') out[k] = o[k];
  }
  return out;
}

function variantKeys(v: unknown): string[] {
  return Object.values(variantKeyMap(v) ?? {});
}
