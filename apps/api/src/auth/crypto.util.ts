import { createHash, randomBytes } from 'node:crypto';

/** 256-bit rastgele opak token (base64url). Yalnızca kullanıcıya gider; DB'de hash'i tutulur. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
