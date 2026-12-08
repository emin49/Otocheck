import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

export const SYSTEM_QUEUE = 'system';

/**
 * Altyapı kuyruğu. Faz 3'te yalnızca `heartbeat` işi: worker'ın Redis üzerinden
 * iş alıp tamamlayabildiğini kanıtlar. Outbox yayıncısı (ADR-010) E-00/E-04'te eklenecek.
 */
@Processor(SYSTEM_QUEUE)
export class SystemProcessor extends WorkerHost {
  private readonly logger = new Logger(SystemProcessor.name);

  async process(job: Job<{ sentAt: string }>): Promise<{ ok: true; processedAt: string }> {
    if (job.name !== 'heartbeat') throw new Error(`Bilinmeyen iş: ${job.name}`);
    this.logger.debug(`heartbeat ${job.id}`);
    return { ok: true, processedAt: new Date().toISOString() };
  }
}
