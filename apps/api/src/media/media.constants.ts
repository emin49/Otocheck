import type { ImageVariant } from '@otocheck/shared';

/** Medya işleme kuyruğu (worker). İş kimliği = görsel kimliği (tekrarlı kuyruklamayı önler). */
export const MEDIA_QUEUE = 'media';
export const LISTING_IMAGE_JOB = 'listing-image';

export interface ListingImageJob {
  imageId: string;
}

/** Karantina: yalnızca presigned PUT ile yazılır, asla doğrudan sunulmaz (ADR-017). */
export const quarantineKey = (listingId: string, uploadId: string) =>
  `quarantine/listings/${listingId}/${uploadId}`;

/** İşlenmiş (taranmış, yeniden kodlanmış, metadata'sız) varyantlar. */
export const mediaKey = (listingId: string, imageId: string, variant: ImageVariant) =>
  `media/listings/${listingId}/${imageId}/${variant}.webp`;

/** Varyant genişlikleri (px); oran korunur, küçük görsel büyütülmez. */
export const VARIANT_WIDTHS: Record<ImageVariant, number> = { thumb: 320, card: 800, large: 1600 };
