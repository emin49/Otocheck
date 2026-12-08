import { Controller, Get, HttpCode, Inject, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { APP_ENV, type AppEnv } from '../config/config.module.js';
import { Public } from '../common/auth/policy.decorators.js';
import { PrismaService } from '../infra/prisma.service.js';
import { RedisService } from '../infra/redis.service.js';
import { StorageService } from '../infra/storage.service.js';

type CheckStatus = 'up' | 'down';
export interface ReadinessResponse {
  status: 'ok' | 'error';
  checks: Record<'database' | 'redis' | 'storage', { status: CheckStatus; latencyMs: number }>;
}

const CHECK_TIMEOUT_MS = 2_000;

async function timed(fn: () => Promise<void>): Promise<{ status: CheckStatus; latencyMs: number }> {
  const start = performance.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), CHECK_TIMEOUT_MS);
      }),
    ]);
    return { status: 'up', latencyMs: Math.round(performance.now() - start) };
  } catch {
    // Hata ayrıntısı (host, kimlik bilgisi vb.) yanıta konmaz.
    return { status: 'down', latencyMs: Math.round(performance.now() - start) };
  } finally {
    clearTimeout(timer);
  }
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly storage: StorageService,
  ) {}

  @Public()
  @Get('live')
  @HttpCode(200)
  @ApiOperation({ summary: 'Süreç ayakta mı (bağımlılık kontrolü yok)' })
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Bağımlılıklar hazır mı (DB, Redis, depolama)' })
  async ready(@Res({ passthrough: true }) res: Response): Promise<ReadinessResponse> {
    const [database, redis, storage] = await Promise.all([
      timed(() => this.prisma.ping()),
      timed(() => this.redis.ping()),
      timed(() => this.storage.ping()),
    ]);
    const checks = { database, redis, storage };
    const ok = Object.values(checks).every((c) => c.status === 'up');
    res.status(ok ? 200 : 503);
    return { status: ok ? 'ok' : 'error', checks };
  }

  @Public()
  @Get('info')
  @ApiOperation({ summary: 'Sürüm ve herkese açık özellik bayrakları' })
  info(): { version: string; environment: string; features: { publicListings: boolean } } {
    return {
      version: process.env.OTOCHECK_VERSION ?? '0.0.0-dev',
      environment: this.env.APP_ENV,
      features: { publicListings: this.env.PUBLIC_LISTINGS_ENABLED },
    };
  }
}
