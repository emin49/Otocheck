import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTH_COOKIES, type PermissionCode } from '@otocheck/shared';
import { AuthzService } from '../../auth/authz.service.js';
import { assertCsrf, readCookie } from '../../auth/cookies.js';
import type { AuthedRequest } from '../../auth/request-user.js';
import { TokenService } from '../../auth/token.service.js';
import { AppException } from '../errors/app.exception.js';
import {
  IS_PUBLIC,
  OPTIONAL_USER,
  ORG_POLICY,
  type OrgPolicyMeta,
  REQUIRED_POLICY,
} from './policy.decorators.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Global kimlik + yetki kapısı (docs/20 §4.1, katman 1–2). Varsayılan: REDDET.
 * - @Public() → geçer.
 * - @Authenticated() / @RequirePolicy(...) → geçerli access cookie, açık oturum
 *   ailesi, güncel tokenVersion, askıda olmayan hesap; durum değiştiren
 *   isteklerde CSRF; istenen tüm platform izinleri.
 * - Dekoratörsüz uç → 403 (ayrıca PolicyAuditor açılışı engeller).
 * Organizasyon bağlamlı izinler ve kaynak politikaları servis katmanındadır.
 */
@Injectable()
export class PolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly authz: AuthzService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      if (
        this.reflector.getAllAndOverride<boolean>(OPTIONAL_USER, targets) &&
        SAFE_METHODS.has(req.method)
      ) {
        await this.authenticate(req).then(
          ({ snap, sid }) => (req.user = { ...snap, sessionFamilyId: sid }),
          () => undefined, // geçersiz/eksik oturum → anonim
        );
      }
      return true;
    }

    const required = this.reflector.getAllAndOverride<PermissionCode[]>(REQUIRED_POLICY, targets);
    if (!required) throw new AppException('FORBIDDEN');

    const { snap, sid } = await this.authenticate(req);

    if (!SAFE_METHODS.has(req.method)) assertCsrf(req);

    const granted = new Set(snap.permissions);
    if (required.some((p) => !granted.has(p))) throw new AppException('FORBIDDEN');

    req.user = { ...snap, sessionFamilyId: sid };

    const orgPolicy = this.reflector.getAllAndOverride<OrgPolicyMeta>(ORG_POLICY, targets);
    if (orgPolicy) {
      const orgId = (req.params as Record<string, string | undefined>)[orgPolicy.param];
      if (!orgId || !UUID.test(orgId)) throw new AppException('NOT_FOUND');
      const membership = snap.memberships.find((m) => m.organizationId === orgId);
      if (!membership) {
        const canReadAny =
          orgPolicy.readAnyPermission !== undefined &&
          SAFE_METHODS.has(req.method) &&
          granted.has(orgPolicy.readAnyPermission);
        if (!canReadAny) throw new AppException('NOT_FOUND');
      } else {
        const orgGranted = new Set(membership.permissions);
        if (orgPolicy.permissions.some((p) => !orgGranted.has(p))) {
          throw new AppException('FORBIDDEN');
        }
        req.orgMembership = membership;
      }
    }
    return true;
  }

  private async authenticate(req: AuthedRequest) {
    const token = readCookie(req, AUTH_COOKIES.access);
    if (!token) throw new AppException('UNAUTHENTICATED');

    const claims = await this.tokens.verifyAccess(token);
    if (await this.authz.isFamilyRevoked(claims.sid)) throw new AppException('SESSION_REVOKED');

    const snap = await this.authz.snapshot(claims.sub);
    if (!snap || snap.status === 'DELETED') throw new AppException('UNAUTHENTICATED');
    if (snap.tokenVersion !== claims.ver) throw new AppException('SESSION_REVOKED');
    if (snap.status === 'SUSPENDED') throw new AppException('ACCOUNT_SUSPENDED');
    return { snap, sid: claims.sid };
  }
}
