import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { Redis } from 'ioredis';
import { APP_ENV, type AppEnv } from '../config/config.module.js';

const READY_TIMEOUT_MS = 5_000;

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  readonly client: Redis;

  constructor(@Inject(APP_ENV) env: AppEnv) {
    this.client = new Redis(env.REDIS_URL, {
      lazyConnect: false,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
    });
    // Bağlantı hataları readiness kontrolünde raporlanır; süreç çökmez.
    this.client.on('error', () => undefined);
  }

  /**
   * Çevrimdışı kuyruk kapalı olduğundan, bağlantı kurulmadan gelen komutlar hata verir.
   * Açılışta bağlantının hazır olmasını kısa süre bekler; Redis yoksa açılışı engellemez
   * (durum readiness kontrolünde raporlanır).
   */
  async onModuleInit(): Promise<void> {
    if (this.client.status === 'ready') return;
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.client.off('ready', done);
        resolve();
      };
      const timer = setTimeout(done, READY_TIMEOUT_MS);
      this.client.once('ready', done);
    });
  }

  async ping(): Promise<void> {
    const res = await this.client.ping();
    if (res !== 'PONG') throw new Error('Redis yanıtı beklenmedik');
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }
}
