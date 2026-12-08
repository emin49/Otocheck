import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../errors/app.exception.js';
import { IS_PUBLIC, REQUIRED_POLICY } from './policy.decorators.js';

/**
 * Global yetkilendirme kapısı. Varsayılan: REDDET.
 * - @Public() → geçer.
 * - @RequirePolicy(...) → kimlik doğrulama gerekir. Faz 3'te kimlik doğrulama
 *   modülü henüz yok; bu yüzden tüm korumalı uçlar 401 döner (güvenli varsayılan).
 * - Dekoratörsüz uç → 403 (ayrıca uygulama açılışında PolicyAuditor engeller).
 */
@Injectable()
export class PolicyGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const required = this.reflector.getAllAndOverride<string[]>(REQUIRED_POLICY, targets);
    if (!required) throw new AppException('FORBIDDEN');

    // TODO(Faz 4 / E-01): AuthGuard oturumu doğrulayıp req.user'ı doldurduğunda
    // izin kontrolü burada yapılacak.
    throw new AppException('UNAUTHENTICATED');
  }
}
