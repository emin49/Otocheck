import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { APP_ENV, type AppEnv } from '../config/config.module.js';

/**
 * S3 uyumlu nesne depolama (ADR-017). Faz 3: bağlantı + readiness.
 * Presigned yükleme, karantina ve tarama akışı E-07 kapsamında eklenecek.
 */
@Injectable()
export class StorageService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);
  readonly client: S3Client;
  readonly bucket: string;

  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {
    this.bucket = env.S3_BUCKET;
    this.client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
      maxAttempts: 2,
    });
  }

  /** Yalnızca yerel/test ortamında bucket'ı oluşturur; diğer ortamlarda IaC sorumludur. */
  async onModuleInit(): Promise<void> {
    if (this.env.APP_ENV !== 'local' && this.env.APP_ENV !== 'test') return;
    try {
      await this.ping();
    } catch (err) {
      if (err instanceof S3ServiceException && err.$metadata.httpStatusCode === 404) {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Yerel bucket oluşturuldu: ${this.bucket}`);
      } else {
        this.logger.warn('Depolama servisine ulaşılamadı; readiness başarısız olacak');
      }
    }
  }

  async ping(): Promise<void> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
  }

  onModuleDestroy(): void {
    this.client.destroy();
  }
}
