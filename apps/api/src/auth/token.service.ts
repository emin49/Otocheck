import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
} from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { errors, jwtVerify, SignJWT } from 'jose';
import { APP_ENV, type AppEnv } from '../config/config.module.js';
import { AppException } from '../common/errors/app.exception.js';

export const ACCESS_TOKEN_TTL_SEC = 15 * 60;

export interface AccessClaims {
  /** Kullanıcı kimliği */
  sub: string;
  /** Oturum ailesi kimliği (refresh rotasyonunda değişmez) */
  sid: string;
  /** Kullanıcının tokenVersion'ı; parola sıfırlama/askıya almada artar */
  ver: number;
}

/** docs/20 §3: EdDSA (Ed25519) imzalı, 15 dk ömürlü access token. */
@Injectable()
export class TokenService {
  private readonly privateKey: KeyObject;
  private readonly publicKey: KeyObject;
  private readonly issuer: string;

  constructor(@Inject(APP_ENV) env: AppEnv) {
    this.issuer = env.JWT_ISSUER;
    if (env.JWT_PRIVATE_KEY) {
      this.privateKey = createPrivateKey(
        Buffer.from(env.JWT_PRIVATE_KEY, 'base64').toString('utf8'),
      );
      if (this.privateKey.asymmetricKeyType !== 'ed25519') {
        throw new Error('JWT_PRIVATE_KEY bir Ed25519 anahtarı olmalı');
      }
    } else {
      // Env şeması üretimde anahtarı zorunlu kılar; buraya yalnızca local/test ulaşır.
      this.privateKey = generateKeyPairSync('ed25519').privateKey;
      new Logger(TokenService.name).warn(
        'JWT_PRIVATE_KEY tanımsız: geçici anahtar üretildi (yeniden başlatınca oturumlar düşer)',
      );
    }
    this.publicKey = createPublicKey(this.privateKey);
  }

  async signAccess(claims: AccessClaims): Promise<string> {
    return new SignJWT({ sid: claims.sid, ver: claims.ver })
      .setProtectedHeader({ alg: 'EdDSA', typ: 'JWT' })
      .setSubject(claims.sub)
      .setIssuer(this.issuer)
      .setAudience('otocheck-api')
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_TOKEN_TTL_SEC}s`)
      .sign(this.privateKey);
  }

  async verifyAccess(token: string): Promise<AccessClaims> {
    try {
      const { payload } = await jwtVerify(token, this.publicKey, {
        issuer: this.issuer,
        audience: 'otocheck-api',
        algorithms: ['EdDSA'],
      });
      if (
        typeof payload.sub !== 'string' ||
        typeof payload.sid !== 'string' ||
        typeof payload.ver !== 'number'
      ) {
        throw new AppException('UNAUTHENTICATED');
      }
      return { sub: payload.sub, sid: payload.sid, ver: payload.ver };
    } catch (err) {
      if (err instanceof errors.JWTExpired) throw new AppException('TOKEN_EXPIRED');
      throw new AppException('UNAUTHENTICATED');
    }
  }
}
