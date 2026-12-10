import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Queue, QueueEvents } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { LISTING_IMAGE_JOB, MEDIA_QUEUE } from '../../src/media/media.constants.js';
import { SYSTEM_QUEUE } from '../../src/worker/system.processor.js';
import { WorkerModule } from '../../src/worker/worker.module.js';
import { loadTestEnv } from './test-app.js';

describe('Worker süreci (ADR-001, BullMQ)', () => {
  let worker: INestApplicationContext;
  let queue: Queue;
  let events: QueueEvents;

  beforeAll(async () => {
    loadTestEnv();
    const ref = await Test.createTestingModule({ imports: [WorkerModule] }).compile();
    ref.useLogger(false);
    await ref.init();
    worker = ref;
    const connection = { url: process.env.REDIS_URL! };
    queue = new Queue(SYSTEM_QUEUE, { connection, prefix: 'otc' });
    events = new QueueEvents(SYSTEM_QUEUE, { connection, prefix: 'otc' });
    await events.waitUntilReady();
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await Promise.all([queue.close(), events.close()]);
    await worker.close();
  });

  it('heartbeat işini Redis üzerinden alır ve tamamlar', async () => {
    const job = await queue.add('heartbeat', { sentAt: new Date().toISOString() });
    const result = await job.waitUntilFinished(events, 10_000);
    expect(result).toMatchObject({ ok: true });
  });

  it('bilinmeyen iş başarısız olur (sessizce yutulmaz)', async () => {
    const job = await queue.add('unknown', {}, { attempts: 1 });
    await expect(job.waitUntilFinished(events, 10_000)).rejects.toThrow(/Bilinmeyen iş/);
  });

  it('medya kuyruğunu tüketir: bilinmeyen görsel işi güvenle atlanır', async () => {
    const connection = { url: process.env.REDIS_URL! };
    const media = new Queue(MEDIA_QUEUE, { connection, prefix: 'otc' });
    const mediaEvents = new QueueEvents(MEDIA_QUEUE, { connection, prefix: 'otc' });
    await mediaEvents.waitUntilReady();
    try {
      const job = await media.add(LISTING_IMAGE_JOB, { imageId: randomUUID() });
      await expect(job.waitUntilFinished(mediaEvents, 10_000)).resolves.toBe('SKIPPED');
    } finally {
      await Promise.all([media.close(), mediaEvents.close()]);
    }
  });
});
