import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Redis } from 'ioredis';
import { APP_ENV, type AppEnv } from '../config/config.module.js';

@Injectable()
export class RedisService implements OnModuleDestroy {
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

  async ping(): Promise<void> {
    const res = await this.client.ping();
    if (res !== 'PONG') throw new Error('Redis yanıtı beklenmedik');
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }
}
