import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_ENV, type AppEnv } from '../config/config.module.js';

const VERSION = 1;
const IV_LEN = 12;
const TAG_LEN = 16;

/**
 * Alan düzeyi şifreleme ve blind index (docs/20 §5, INV-O02).
 * - Şifreleme: AES-256-GCM; biçim `[sürüm(1)][iv(12)][tag(16)][şifreli metin]`.
 * - Blind index: HMAC-SHA256 — tekillik/arama için, düz değeri açığa çıkarmaz.
 * Anahtarlar FIELD_ENCRYPTION_KEY'den HKDF ile ayrı amaçlar için türetilir.
 * Bilinen eksik: anahtar rotasyonu/KMS (sürüm baytı bunun için ayrıldı).
 */
@Injectable()
export class FieldCryptoService {
  private readonly encKey: Buffer;
  private readonly indexKey: Buffer;

  constructor(@Inject(APP_ENV) env: AppEnv) {
    const ikm = Buffer.from(env.FIELD_ENCRYPTION_KEY, 'utf8');
    const salt = Buffer.from('otocheck-field-crypto');
    this.encKey = Buffer.from(hkdfSync('sha256', ikm, salt, 'otocheck:field-enc:v1', 32));
    this.indexKey = Buffer.from(hkdfSync('sha256', ikm, salt, 'otocheck:blind-index:v1', 32));
  }

  encrypt(plain: string): Uint8Array<ArrayBuffer> {
    const iv = randomBytes(IV_LEN);
    const cipher = createCipheriv('aes-256-gcm', this.encKey, iv);
    const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const out = Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), ct]);
    return new Uint8Array(out);
  }

  decrypt(data: Uint8Array): string {
    const buf = Buffer.from(data);
    if (buf[0] !== VERSION) throw new Error('Desteklenmeyen şifreleme sürümü');
    const iv = buf.subarray(1, 1 + IV_LEN);
    const tag = buf.subarray(1 + IV_LEN, 1 + IV_LEN + TAG_LEN);
    const decipher = createDecipheriv('aes-256-gcm', this.encKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(buf.subarray(1 + IV_LEN + TAG_LEN)),
      decipher.final(),
    ]).toString('utf8');
  }

  /** `purpose` farklı alanların aynı değerinin eşleşmesini önler. */
  blindIndex(purpose: string, value: string): string {
    return createHmac('sha256', this.indexKey).update(`${purpose}:${value}`).digest('hex');
  }
}
