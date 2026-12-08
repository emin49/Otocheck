import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@otocheck/database';
import type { LoginInput, RegisterInput, RoleCode } from '@otocheck/shared';
import { APP_ENV, type AppEnv } from '../config/config.module.js';
import { AppException } from '../common/errors/app.exception.js';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../infra/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { mailTemplates } from '../mail/templates.js';
import { AuthzService } from './authz.service.js';
import { REFRESH_TTL_MS } from './cookies.js';
import { randomToken, sha256 } from './crypto.util.js';
import { PasswordService } from './password.service.js';
import type { ClientInfo } from './request-user.js';
import { TokenService } from './token.service.js';

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
export const LOCK_THRESHOLD = 10;
const LOCK_BASE_MINUTES = 15;
const LOCK_MAX_MINUTES = 24 * 60;

/**
 * Kayıtta atanan platform rolleri. CORPORATE hesap galeri oluşturduğunda
 * (Faz 4 / Dilim 2) DEALER_ADMIN üyeliği alır; o zamana kadar bireysel
 * alıcı yetkileriyle sınırlıdır (ADR-023 notu).
 */
const DEFAULT_ROLES: Record<RegisterInput['accountType'], RoleCode[]> = {
  INDIVIDUAL: ['INDIVIDUAL_BUYER', 'INDIVIDUAL_SELLER'],
  CORPORATE: ['INDIVIDUAL_BUYER'],
};

export interface IssuedTokens {
  access: string;
  refresh: string;
  userId: string;
}

/** Kademeli kilit: 10 hata → 15 dk, sonraki her 10 hata süreyi ikiye katlar (en çok 24 sa). */
export function lockDurationMinutes(failedCount: number): number {
  const level = Math.floor(failedCount / LOCK_THRESHOLD);
  if (level < 1) return 0;
  return Math.min(LOCK_BASE_MINUTES * 2 ** (level - 1), LOCK_MAX_MINUTES);
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly authz: AuthzService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  private webLink(path: string, token?: string): string {
    const url = new URL(path, this.env.WEB_ORIGIN);
    if (token) url.searchParams.set('token', token);
    return url.toString();
  }

  // ---------------------------------------------------------------- kayıt

  /**
   * AC-001…004. Yanıt, e-postanın kayıtlı olup olmamasından bağımsızdır (AC-003);
   * kayıtlı adrese bilgilendirme e-postası gider.
   */
  async register(input: RegisterInput, client: ClientInfo): Promise<void> {
    const passwordHash = await this.passwords.hash(input.password);
    const existing = await this.prisma.client.user.findFirst({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) {
      await this.notifyAlreadyRegistered(input.email);
      return;
    }

    const docs = await this.currentConsentDocuments();
    const verifyToken = randomToken();
    try {
      await this.createRegisteredUser(input, client, docs, passwordHash, verifyToken);
    } catch (err) {
      // Aynı e-postayla eşzamanlı kayıt: unique ihlali kayıtlı adres gibi ele alınır (AC-003).
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        await this.notifyAlreadyRegistered(input.email);
        return;
      }
      throw err;
    }
    await this.mail.send({
      to: input.email,
      ...mailTemplates.verifyEmail(this.webLink('/e-posta-dogrula', verifyToken)),
    });
  }

  private async notifyAlreadyRegistered(email: string): Promise<void> {
    const t = mailTemplates.alreadyRegistered(
      this.webLink('/giris'),
      this.webLink('/parola-sifirla'),
    );
    await this.mail.send({ to: email, ...t });
  }

  private async createRegisteredUser(
    input: RegisterInput,
    client: ClientInfo,
    docs: Record<'KVKK_NOTICE' | 'TERMS_OF_USE' | 'COMMERCIAL_MESSAGE', string>,
    passwordHash: string,
    verifyToken: string,
  ): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      const roles = await tx.role.findMany({
        where: { code: { in: DEFAULT_ROLES[input.accountType] } },
        select: { id: true },
      });
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          accountType: input.accountType,
          profile: { create: { firstName: input.firstName, lastName: input.lastName } },
          roles: { create: roles.map((r) => ({ roleId: r.id })) },
          consents: {
            create: (
              [
                { type: 'KVKK_NOTICE', granted: true, consentDocumentId: docs.KVKK_NOTICE },
                { type: 'TERMS_OF_USE', granted: true, consentDocumentId: docs.TERMS_OF_USE },
                {
                  type: 'COMMERCIAL_MESSAGE',
                  granted: input.consents.commercialMessage,
                  consentDocumentId: docs.COMMERCIAL_MESSAGE,
                },
              ] as const
            ).map((c) => ({ ...c, ip: client.ip, userAgent: client.userAgent })),
          },
          verifications: {
            create: {
              type: 'EMAIL',
              tokenHash: sha256(verifyToken),
              expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
            },
          },
        },
        select: { id: true },
      });
      await this.audit.record(
        {
          actorUserId: created.id,
          action: 'auth.register',
          targetType: 'User',
          targetId: created.id,
          after: { accountType: input.accountType },
          client,
        },
        tx,
      );
    });
  }

  private async currentConsentDocuments(): Promise<
    Record<'KVKK_NOTICE' | 'TERMS_OF_USE' | 'COMMERCIAL_MESSAGE', string>
  > {
    const types = ['KVKK_NOTICE', 'TERMS_OF_USE', 'COMMERCIAL_MESSAGE'] as const;
    const docs = await this.prisma.client.consentDocument.findMany({
      where: { type: { in: [...types] }, publishedAt: { lte: new Date() } },
      orderBy: { publishedAt: 'desc' },
      select: { id: true, type: true },
    });
    const out: Partial<Record<(typeof types)[number], string>> = {};
    for (const d of docs) {
      const t = d.type as (typeof types)[number];
      out[t] ??= d.id;
    }
    for (const t of types) {
      // Rıza belgesi yoksa kayıt alınmaz: rıza kanıtsız saklanamaz.
      if (!out[t]) throw new AppException('SERVICE_UNAVAILABLE', 'Rıza metinleri yüklenmemiş');
    }
    return out as Record<(typeof types)[number], string>;
  }

  // ------------------------------------------------------ e-posta doğrulama

  /** AC-006/007: geçerli token → emailVerifiedAt; tek kullanımlık. */
  async verifyEmail(token: string, client: ClientInfo): Promise<void> {
    const v = await this.prisma.client.userVerification.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!v || v.type !== 'EMAIL' || v.consumedAt) {
      throw new AppException('VALIDATION_FAILED', 'Doğrulama bağlantısı geçersiz');
    }
    if (v.expiresAt < new Date()) {
      throw new AppException('TOKEN_EXPIRED', 'Doğrulama bağlantısının süresi doldu');
    }
    await this.prisma.client.$transaction(async (tx) => {
      const consumed = await tx.userVerification.updateMany({
        where: { id: v.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      if (consumed.count !== 1) {
        throw new AppException('VALIDATION_FAILED', 'Doğrulama bağlantısı geçersiz');
      }
      const user = await tx.user.findUniqueOrThrow({
        where: { id: v.userId },
        select: { status: true },
      });
      await tx.user.update({
        where: { id: v.userId },
        data: {
          emailVerifiedAt: new Date(),
          ...(user.status === 'PENDING_VERIFICATION' ? { status: 'ACTIVE' } : {}),
        },
      });
      await this.audit.record(
        {
          actorUserId: v.userId,
          action: 'auth.email.verified',
          targetType: 'User',
          targetId: v.userId,
          client,
        },
        tx,
      );
    });
    await this.authz.invalidate(v.userId);
  }

  async resendVerification(userId: string): Promise<void> {
    const user = await this.prisma.client.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, emailVerifiedAt: true },
    });
    if (user.emailVerifiedAt) return;
    const token = randomToken();
    await this.prisma.client.$transaction([
      this.prisma.client.userVerification.updateMany({
        where: { userId, type: 'EMAIL', consumedAt: null },
        data: { consumedAt: new Date() },
      }),
      this.prisma.client.userVerification.create({
        data: {
          userId,
          type: 'EMAIL',
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
        },
      }),
    ]);
    await this.mail.send({
      to: user.email,
      ...mailTemplates.verifyEmail(this.webLink('/e-posta-dogrula', token)),
    });
  }

  // ------------------------------------------------------------------ giriş

  /** AC-011…014. Yanlış parola ve olmayan hesap aynı hatayı alır. */
  async login(input: LoginInput, client: ClientInfo): Promise<IssuedTokens> {
    const user = await this.prisma.client.user.findFirst({
      where: { email: input.email },
      select: {
        id: true,
        passwordHash: true,
        status: true,
        failedLoginCount: true,
        lockedUntil: true,
        tokenVersion: true,
      },
    });
    if (!user || user.status === 'DELETED') {
      await this.passwords.verifyDummy(input.password);
      throw new AppException('INVALID_CREDENTIALS');
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const retryAfter = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
      throw new AppException(
        'RATE_LIMITED',
        'Çok sayıda başarısız deneme nedeniyle giriş geçici olarak engellendi',
        undefined,
        { 'Retry-After': String(retryAfter) },
      );
    }

    const ok = await this.passwords.verify(user.passwordHash, input.password);
    if (!ok) {
      const failed = user.failedLoginCount + 1;
      const lockMinutes = failed % LOCK_THRESHOLD === 0 ? lockDurationMinutes(failed) : 0;
      await this.prisma.client.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: failed,
          ...(lockMinutes ? { lockedUntil: new Date(Date.now() + lockMinutes * 60_000) } : {}),
        },
      });
      if (lockMinutes) {
        await this.audit.record({
          actorUserId: user.id,
          action: 'auth.account.locked',
          targetType: 'User',
          targetId: user.id,
          after: { failedLoginCount: failed, lockMinutes },
          client,
        });
      }
      throw new AppException('INVALID_CREDENTIALS');
    }

    if (user.status === 'SUSPENDED') throw new AppException('ACCOUNT_SUSPENDED');

    await this.prisma.client.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    const tokens = await this.startSession(user.id, user.tokenVersion, client);
    await this.audit.record({
      actorUserId: user.id,
      action: 'auth.login',
      targetType: 'User',
      targetId: user.id,
      client,
    });
    return tokens;
  }

  private async startSession(
    userId: string,
    tokenVersion: number,
    client: ClientInfo,
  ): Promise<IssuedTokens> {
    const familyId = crypto.randomUUID();
    const refresh = randomToken();
    await this.prisma.client.userSession.create({
      data: {
        userId,
        familyId,
        refreshTokenHash: sha256(refresh),
        userAgent: client.userAgent,
        ip: client.ip,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });
    const access = await this.tokens.signAccess({ sub: userId, sid: familyId, ver: tokenVersion });
    return { access, refresh, userId };
  }

  // --------------------------------------------------------------- refresh

  /**
   * Rotasyon (NFR-032): her kullanımda yeni refresh token. Rotasyona uğramış
   * token tekrar gelirse çalınma varsayılır ve tüm aile iptal edilir (AC-019).
   */
  async refresh(refreshToken: string, client: ClientInfo): Promise<IssuedTokens> {
    const session = await this.prisma.client.userSession.findUnique({
      where: { refreshTokenHash: sha256(refreshToken) },
      include: { user: { select: { status: true, tokenVersion: true } } },
    });
    if (!session) throw new AppException('UNAUTHENTICATED');

    if (session.revokedAt) {
      if (session.revokeReason === 'rotated') {
        await this.revokeFamilies([session.familyId], 'reuse_detected');
        await this.audit.record({
          actorUserId: session.userId,
          action: 'auth.refresh.reuse_detected',
          targetType: 'UserSession',
          targetId: session.id,
          client,
        });
      }
      throw new AppException('SESSION_REVOKED');
    }
    if (session.expiresAt < new Date()) throw new AppException('TOKEN_EXPIRED');
    if (session.user.status === 'SUSPENDED') throw new AppException('ACCOUNT_SUSPENDED');
    if (session.user.status === 'DELETED') throw new AppException('UNAUTHENTICATED');

    const refresh = randomToken();
    const now = new Date();
    await this.prisma.client.$transaction(async (tx) => {
      // Eşzamanlı iki refresh'ten yalnızca biri kazanır.
      const next = await tx.userSession.create({
        data: {
          userId: session.userId,
          familyId: session.familyId,
          refreshTokenHash: sha256(refresh),
          userAgent: client.userAgent,
          ip: client.ip,
          lastUsedAt: now,
          expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
        },
      });
      const rotated = await tx.userSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'rotated', replacedById: next.id },
      });
      if (rotated.count !== 1) throw new AppException('SESSION_REVOKED');
    });
    const access = await this.tokens.signAccess({
      sub: session.userId,
      sid: session.familyId,
      ver: session.user.tokenVersion,
    });
    return { access, refresh, userId: session.userId };
  }

  // ------------------------------------------------------ oturum sonlandırma

  async revokeFamilies(familyIds: string[], reason: string): Promise<void> {
    if (!familyIds.length) return;
    await this.prisma.client.userSession.updateMany({
      where: { familyId: { in: familyIds }, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
    await this.authz.markFamilyRevoked(familyIds);
  }

  /** AC-015: çıkışta refresh iptal edilir; aynı aileye ait access token da reddedilir. */
  async logout(refreshToken: string | undefined, familyId: string | undefined): Promise<void> {
    let fid = familyId;
    if (!fid && refreshToken) {
      const s = await this.prisma.client.userSession.findUnique({
        where: { refreshTokenHash: sha256(refreshToken) },
        select: { familyId: true },
      });
      fid = s?.familyId;
    }
    if (fid) await this.revokeFamilies([fid], 'logout');
  }

  // ------------------------------------------------------- parola sıfırlama

  /** AC-016: yanıt her zaman aynıdır; e-posta yalnızca kayıtlı hesaba gider. */
  async forgotPassword(email: string, client: ClientInfo): Promise<void> {
    const user = await this.prisma.client.user.findFirst({
      where: { email, status: { in: ['ACTIVE', 'PENDING_VERIFICATION'] } },
      select: { id: true, email: true },
    });
    if (!user) return;
    const token = randomToken();
    await this.prisma.client.$transaction([
      this.prisma.client.userVerification.updateMany({
        where: { userId: user.id, type: 'PASSWORD_RESET', consumedAt: null },
        data: { consumedAt: new Date() },
      }),
      this.prisma.client.userVerification.create({
        data: {
          userId: user.id,
          type: 'PASSWORD_RESET',
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
        },
      }),
    ]);
    await this.audit.record({
      actorUserId: user.id,
      action: 'auth.password.reset_requested',
      targetType: 'User',
      targetId: user.id,
      client,
    });
    await this.mail.send({
      to: user.email,
      ...mailTemplates.passwordReset(this.webLink('/parola-sifirla/yeni', token)),
    });
  }

  /** AC-017: yeni parola sonrası tüm oturumlar iptal, access token'lar `ver` ile reddedilir. */
  async resetPassword(token: string, newPassword: string, client: ClientInfo): Promise<void> {
    const v = await this.prisma.client.userVerification.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!v || v.type !== 'PASSWORD_RESET' || v.consumedAt) {
      throw new AppException('VALIDATION_FAILED', 'Sıfırlama bağlantısı geçersiz');
    }
    if (v.expiresAt < new Date()) {
      throw new AppException('TOKEN_EXPIRED', 'Sıfırlama bağlantısının süresi doldu');
    }
    const passwordHash = await this.passwords.hash(newPassword);
    await this.setPassword(v.userId, passwordHash, 'password_reset', client, v.id);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    keepFamilyId: string,
    client: ClientInfo,
  ): Promise<void> {
    const user = await this.prisma.client.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!(await this.passwords.verify(user.passwordHash, currentPassword))) {
      throw new AppException('INVALID_CREDENTIALS', 'Mevcut parola hatalı');
    }
    const passwordHash = await this.passwords.hash(newPassword);
    // Değişiklikte mevcut oturum dışındaki oturumlar kapatılır.
    const others = await this.prisma.client.userSession.findMany({
      where: { userId, revokedAt: null, familyId: { not: keepFamilyId } },
      select: { familyId: true },
      distinct: ['familyId'],
    });
    await this.prisma.client.user.update({ where: { id: userId }, data: { passwordHash } });
    await this.revokeFamilies(
      others.map((o) => o.familyId),
      'password_change',
    );
    await this.audit.record({
      actorUserId: userId,
      action: 'auth.password.changed',
      targetType: 'User',
      targetId: userId,
      client,
    });
  }

  private async setPassword(
    userId: string,
    passwordHash: string,
    reason: string,
    client: ClientInfo,
    verificationId: string,
  ): Promise<void> {
    const families = await this.prisma.client.$transaction(async (tx) => {
      const consumed = await tx.userVerification.updateMany({
        where: { id: verificationId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      if (consumed.count !== 1) {
        throw new AppException('VALIDATION_FAILED', 'Sıfırlama bağlantısı geçersiz');
      }
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
          failedLoginCount: 0,
          lockedUntil: null,
        },
      });
      const active = await tx.userSession.findMany({
        where: { userId, revokedAt: null },
        select: { familyId: true },
        distinct: ['familyId'],
      });
      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: reason },
      });
      await this.audit.record(
        {
          actorUserId: userId,
          action: `auth.${reason}`,
          targetType: 'User',
          targetId: userId,
          client,
        },
        tx,
      );
      return active.map((a) => a.familyId);
    });
    await this.authz.markFamilyRevoked(families);
    await this.authz.invalidate(userId);
  }
}
