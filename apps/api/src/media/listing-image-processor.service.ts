import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@otocheck/database';
import { IMAGE_VARIANTS, LISTING_IMAGE_MAX_BYTES, type ImageVariant } from '@otocheck/shared';
import sharp, { type Metadata } from 'sharp';
import { AuditService } from '../audit/audit.service.js';
import { MalwareScannerService } from '../infra/malware-scanner.service.js';
import { PrismaService } from '../infra/prisma.service.js';
import { ObjectTooLargeError, StorageService } from '../infra/storage.service.js';
import { mediaKey, VARIANT_WIDTHS } from './media.constants.js';

const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);
/** Sıkıştırma bombalarına karşı piksel sınırı (~50 MP). */
const MAX_PIXELS = 50_000_000;

export type ProcessOutcome = 'READY' | 'FAILED' | 'SKIPPED';

export interface StoredVariants {
  thumb: string;
  card: string;
  large: string;
  /** Tarama sonucu: CLEAN veya SKIPPED (tarayıcı yapılandırmada kapalı). */
  scan: 'CLEAN' | 'SKIPPED';
}

/**
 * İlan görseli işleme (docs/20 §9, FR-023, AC-043). Worker tarafından çağrılır:
 * boyut sınırı → magic-byte biçim doğrulaması → zararlı yazılım taraması →
 * EXIF yönüne göre döndürme + yeniden kodlama (tüm metadata, GPS dahil, atılır) →
 * varyantlar `media/` önekine → karantina nesnesi silinir.
 * Geçici hatalarda (depolama, tarayıcıya ulaşılamaması) hata fırlatır; iş yeniden denenir.
 */
@Injectable()
export class ListingImageProcessorService {
  private readonly logger = new Logger(ListingImageProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly scanner: MalwareScannerService,
    private readonly audit: AuditService,
  ) {}

  async process(imageId: string): Promise<ProcessOutcome> {
    const image = await this.prisma.client.listingImage.findUnique({ where: { id: imageId } });
    if (!image || image.status !== 'PROCESSING') return 'SKIPPED';

    let input: Buffer;
    try {
      input = await this.storage.getBuffer(image.storageKey, LISTING_IMAGE_MAX_BYTES);
    } catch (err) {
      if (err instanceof ObjectTooLargeError) return this.reject(image, 'too_large');
      throw err;
    }

    let meta: Metadata;
    try {
      meta = await sharp(input, { limitInputPixels: MAX_PIXELS }).metadata();
    } catch {
      return this.reject(image, 'not_an_image');
    }
    if (!meta.format || !ACCEPTED_FORMATS.has(meta.format)) {
      return this.reject(image, 'unsupported_format');
    }

    const scan = await this.scanner.scan(input);
    if (scan.status === 'INFECTED') {
      await this.audit.record({
        action: 'media.infected',
        targetType: 'listing_image',
        targetId: image.id,
        after: { signature: scan.signature, listingId: image.listingId },
      });
      return this.reject(image, 'infected');
    }

    const keys = {} as Record<ImageVariant, string>;
    let size = { width: 0, height: 0 };
    try {
      for (const variant of IMAGE_VARIANTS) {
        // sharp varsayılan olarak metadata yazmaz: EXIF/GPS/XMP/ICC dışı her şey atılır.
        const { data, info } = await sharp(input, { limitInputPixels: MAX_PIXELS })
          .rotate()
          .resize({ width: VARIANT_WIDTHS[variant], withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer({ resolveWithObject: true });
        keys[variant] = mediaKey(image.listingId, image.id, variant);
        await this.storage.put(keys[variant], data, 'image/webp');
        if (variant === 'large') size = { width: info.width, height: info.height };
      }
    } catch (err) {
      // Bozuk/kesik dosya: sharp kod çözme hatası kalıcıdır
      if (
        err instanceof Error &&
        /Input|corrupt|unsupported|VipsJpeg|pngload|webpload/i.test(err.message)
      ) {
        await this.storage.deleteMany(Object.values(keys));
        return this.reject(image, 'decode_failed');
      }
      throw err;
    }

    const variants: StoredVariants = { ...keys, scan: scan.status };
    const updated = await this.prisma.client.listingImage.updateMany({
      where: { id: image.id, status: 'PROCESSING' },
      data: { status: 'READY', variants: variants as unknown as Prisma.InputJsonValue, ...size },
    });
    if (updated.count === 0) {
      // Görsel işleme sırasında silindiyse üretilen varyantları da temizle. Başka bir
      // deneme aynı görseli zaten tamamladıysa (aynı anahtarlar) dokunulmaz.
      const still = await this.prisma.client.listingImage.findUnique({
        where: { id: image.id },
        select: { id: true },
      });
      if (!still) await this.storage.deleteMany([image.storageKey, ...Object.values(keys)]);
      return 'SKIPPED';
    }
    await this.storage.deleteMany([image.storageKey]);
    await this.ensureCover(image.listingId);
    return 'READY';
  }

  /** İlanda kapak yoksa sıradaki ilk hazır görsel kapak olur (tek kapak: kısmi unique index). */
  async ensureCover(listingId: string): Promise<void> {
    const hasCover = await this.prisma.client.listingImage.count({
      where: { listingId, isCover: true },
    });
    if (hasCover) return;
    const first = await this.prisma.client.listingImage.findFirst({
      where: { listingId, status: 'READY' },
      orderBy: { sortOrder: 'asc' },
      select: { id: true },
    });
    if (!first) return;
    try {
      await this.prisma.client.listingImage.update({
        where: { id: first.id },
        data: { isCover: true },
      });
    } catch (err) {
      // Eşzamanlı işlenen başka görsel kapağı zaten atadı
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }
  }

  /** Yeniden deneme hakkı bitmiş iş: görsel kullanıcıya hata olarak gösterilir. */
  async failPermanently(imageId: string, reason: string): Promise<void> {
    const image = await this.prisma.client.listingImage.findUnique({ where: { id: imageId } });
    if (image) await this.reject(image, reason);
  }

  private async reject(
    image: { id: string; storageKey: string },
    reason: string,
  ): Promise<ProcessOutcome> {
    this.logger.warn(`Görsel reddedildi ${image.id}: ${reason}`);
    await this.prisma.client.listingImage.updateMany({
      where: { id: image.id, status: 'PROCESSING' },
      data: { status: 'FAILED', variants: { rejectReason: reason } },
    });
    await this.storage.deleteMany([image.storageKey]);
    return 'FAILED';
  }
}
