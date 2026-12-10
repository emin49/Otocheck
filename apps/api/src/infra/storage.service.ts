import type { Readable } from 'node:stream';
import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  NotFound,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { APP_ENV, type AppEnv } from '../config/config.module.js';

export interface PresignedUpload {
  url: string;
  /** İstemcinin PUT isteğinde aynen göndermesi gereken başlıklar (imzaya dahil). */
  headers: Record<string, string>;
  expiresAt: string;
}

export class ObjectTooLargeError extends Error {
  constructor() {
    super('Nesne izin verilen boyuttan büyük');
    this.name = 'ObjectTooLargeError';
  }
}

/**
 * S3 uyumlu nesne depolama (ADR-017). Bucket özeldir; istemci yalnızca kısa ömürlü
 * presigned PUT ile karantina önekine yükler, okuma her zaman API üzerinden yapılır.
 */
@Injectable()
export class StorageService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);
  readonly client: S3Client;
  /** Presigned URL'ler tarayıcının erişebildiği adresle imzalanır. */
  private readonly presignClient: S3Client;
  readonly bucket: string;

  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {
    this.bucket = env.S3_BUCKET;
    const base: S3ClientConfig = {
      region: env.S3_REGION,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
      maxAttempts: 2,
      // SDK varsayılanı presigned URL'e CRC32 sağlama toplamı ekler; tarayıcı bunu
      // hesaplamadığı için yükleme reddedilir. Yalnızca gerektiğinde hesaplanır.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    };
    this.client = new S3Client({ ...base, endpoint: env.S3_ENDPOINT });
    this.presignClient = new S3Client({
      ...base,
      endpoint: env.S3_PUBLIC_ENDPOINT ?? env.S3_ENDPOINT,
    });
  }

  /**
   * Yalnızca yerel/test ortamında ve yalnızca API sürecinde bucket ile CORS kuralını kurar;
   * diğer ortamlarda IaC sorumludur. Worker ve CLI dokunmaz: farklı `WEB_ORIGIN` ile
   * çalışan bir süreç, API'nin kurduğu CORS kuralını ezip tarayıcı yüklemesini bozabilir.
   */
  async onModuleInit(): Promise<void> {
    if (this.env.APP_ENV !== 'local' && this.env.APP_ENV !== 'test') return;
    const proc = process.env.OTOCHECK_PROCESS;
    if (proc !== undefined && proc !== 'api') return;
    try {
      await this.ping();
    } catch (err) {
      if (err instanceof S3ServiceException && err.$metadata.httpStatusCode === 404) {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Yerel bucket oluşturuldu: ${this.bucket}`);
      } else {
        this.logger.warn('Depolama servisine ulaşılamadı; readiness başarısız olacak');
        return;
      }
    }
    try {
      await this.client.send(
        new PutBucketCorsCommand({
          Bucket: this.bucket,
          CORSConfiguration: {
            CORSRules: [
              {
                AllowedOrigins: [this.env.WEB_ORIGIN],
                AllowedMethods: ['PUT'],
                AllowedHeaders: ['content-type', 'content-length'],
                MaxAgeSeconds: 600,
              },
            ],
          },
        }),
      );
    } catch {
      this.logger.warn('Yerel bucket CORS kuralı yazılamadı; tarayıcıdan yükleme çalışmayabilir');
    }
  }

  async ping(): Promise<void> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
  }

  /** Boyut ve içerik türü imzaya dahildir; farklı dosya gönderilirse depolama reddeder. */
  async presignPut(
    key: string,
    contentType: string,
    sizeBytes: number,
    expiresInSec = 300,
  ): Promise<PresignedUpload> {
    const url = await getSignedUrl(
      this.presignClient,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: sizeBytes,
      }),
      { expiresIn: expiresInSec, signableHeaders: new Set(['content-type', 'content-length']) },
    );
    return {
      url,
      headers: { 'content-type': contentType },
      expiresAt: new Date(Date.now() + expiresInSec * 1000).toISOString(),
    };
  }

  async head(key: string): Promise<{ size: number; contentType: string | undefined } | null> {
    try {
      const res = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { size: res.ContentLength ?? 0, contentType: res.ContentType };
    } catch (err) {
      if (err instanceof NotFound) return null;
      if (err instanceof S3ServiceException && err.$metadata.httpStatusCode === 404) return null;
      throw err;
    }
  }

  /** Nesneyi belleğe okur; `maxBytes` aşılırsa okumayı keser. */
  async getBuffer(key: string, maxBytes: number): Promise<Buffer> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if ((res.ContentLength ?? 0) > maxBytes) throw new ObjectTooLargeError();
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of res.Body as Readable) {
      total += (chunk as Buffer).length;
      if (total > maxBytes) {
        (res.Body as Readable).destroy();
        throw new ObjectTooLargeError();
      }
      chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks);
  }

  async getStream(key: string): Promise<{ body: Readable; contentType?: string; size?: number }> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return { body: res.Body as Readable, contentType: res.ContentType, size: res.ContentLength };
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }),
    );
  }

  async deleteMany(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.client.send(
      new DeleteObjectsCommand({
        Bucket: this.bucket,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    );
  }

  onModuleDestroy(): void {
    this.client.destroy();
    this.presignClient.destroy();
  }
}
