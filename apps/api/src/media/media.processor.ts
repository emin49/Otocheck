import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import {
  ListingImageProcessorService,
  type ProcessOutcome,
} from './listing-image-processor.service.js';
import { LISTING_IMAGE_JOB, type ListingImageJob, MEDIA_QUEUE } from './media.constants.js';

/** Medya kuyruğu tüketicisi. Görsel işleme CPU yoğun olduğu için eşzamanlılık düşük tutulur. */
@Processor(MEDIA_QUEUE, { concurrency: 2 })
export class MediaProcessor extends WorkerHost {
  private readonly logger = new Logger(MediaProcessor.name);

  constructor(private readonly images: ListingImageProcessorService) {
    super();
  }

  async process(job: Job<ListingImageJob>): Promise<ProcessOutcome> {
    if (job.name !== LISTING_IMAGE_JOB) throw new Error(`Bilinmeyen iş: ${job.name}`);
    return this.images.process(job.data.imageId);
  }

  /** Tüm denemeler tükendiyse görsel PROCESSING'de asılı kalmaz: FAILED'a çekilir. */
  @OnWorkerEvent('failed')
  async onFailed(job: Job<ListingImageJob> | undefined, err: Error): Promise<void> {
    if (!job) return;
    this.logger.warn(`Medya işi başarısız ${job.id} (deneme ${job.attemptsMade}): ${err.message}`);
    if (job.attemptsMade >= (job.opts.attempts ?? 1)) {
      await this.images.failPermanently(job.data.imageId, 'processing_error');
    }
  }
}
