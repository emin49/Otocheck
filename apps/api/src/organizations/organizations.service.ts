import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma, withTenantContext, type TxClient } from '@otocheck/database';
import {
  maskTaxNumber,
  slugify,
  type CreateOrganizationInput,
  type InviteMemberInput,
  type PermissionCode,
  type UpdateOrganizationInput,
} from '@otocheck/shared';
import { AuditService } from '../audit/audit.service.js';
import { AuthzService, ORG_ADMIN_PERMISSIONS } from '../auth/authz.service.js';
import { randomToken, sha256 } from '../auth/crypto.util.js';
import type { ClientInfo, RequestUser } from '../auth/request-user.js';
import { AppException } from '../common/errors/app.exception.js';
import { APP_ENV, type AppEnv } from '../config/config.module.js';
import { FieldCryptoService } from '../infra/field-crypto.service.js';
import { PrismaService } from '../infra/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { orgMailTemplates } from '../mail/org-templates.js';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TAX_INDEX = 'organization.tax_number';

export interface OrganizationView {
  id: string;
  type: 'DEALER' | 'INSPECTION_PROVIDER';
  slug: string;
  legalName: string;
  displayName: string;
  taxNumberMasked: string;
  taxOffice: string;
  mersisNumber: string | null;
  phone: string | null;
  email: string | null;
  city: string;
  district: string;
  addressLine: string;
  description: string | null;
  verificationStatus: string;
  createdAt: string;
}

export interface MemberView {
  id: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  memberRole: 'ADMIN' | 'EMPLOYEE';
  status: string;
  permissions: PermissionCode[];
  joinedAt: string;
}

export interface InvitationView {
  id: string;
  email: string;
  memberRole: 'ADMIN' | 'EMPLOYEE';
  permissions: string[];
  status: string;
  expiresAt: string;
}

@Injectable()
export class OrganizationsService {
  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    private readonly prisma: PrismaService,
    private readonly crypto: FieldCryptoService,
    private readonly authz: AuthzService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  private inOrg<T>(user: RequestUser, orgId: string, fn: (tx: TxClient) => Promise<T>): Promise<T> {
    return withTenantContext(this.prisma.client, { userId: user.userId, orgIds: [orgId] }, fn);
  }

  // ------------------------------------------------------------- oluşturma

  /** AC-027/028: kurumsal kullanıcı galeri oluşturur, ADMIN üye olur; vergi no tekil. */
  async create(
    user: RequestUser,
    input: CreateOrganizationInput,
    client: ClientInfo,
  ): Promise<OrganizationView> {
    const account = await this.prisma.client.user.findUniqueOrThrow({
      where: { id: user.userId },
      select: { accountType: true },
    });
    if (account.accountType !== 'CORPORATE') {
      throw new AppException('FORBIDDEN', 'Galeri yalnızca kurumsal hesapla oluşturulabilir');
    }
    if (!user.emailVerified) {
      throw new AppException(
        'ACCOUNT_NOT_VERIFIED',
        'Galeri oluşturmak için e-posta adresinizi doğrulayın',
      );
    }
    const taxNumberHash = this.crypto.blindIndex(TAX_INDEX, input.taxNumber);
    if (
      await this.prisma.client.organization.findUnique({
        where: { taxNumberHash },
        select: { id: true },
      })
    ) {
      throw new AppException('ORGANIZATION_ALREADY_EXISTS');
    }
    const id = randomUUID();
    const slug = await this.uniqueSlug(input.displayName);

    try {
      await withTenantContext(
        this.prisma.client,
        { userId: user.userId, orgIds: [id] },
        async (tx) => {
          await tx.organization.create({
            data: {
              id,
              type: 'DEALER',
              slug,
              legalName: input.legalName,
              displayName: input.displayName,
              taxNumberEncrypted: this.crypto.encrypt(input.taxNumber),
              taxNumberHash,
              taxOffice: input.taxOffice,
              mersisNumber: input.mersisNumber,
              phone: input.phone,
              email: input.email,
              city: input.city,
              district: input.district,
              addressLine: input.addressLine,
              description: input.description,
            },
          });
          await tx.organizationMember.create({
            data: { organizationId: id, userId: user.userId, memberRole: 'ADMIN' },
          });
          await this.audit.record(
            {
              actorUserId: user.userId,
              action: 'organization.created',
              targetType: 'Organization',
              targetId: id,
              after: { slug, displayName: input.displayName },
              client,
            },
            tx,
          );
        },
      );
    } catch (err) {
      // Eşzamanlı aynı vergi no ile oluşturma: unique ihlali.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppException('ORGANIZATION_ALREADY_EXISTS');
      }
      throw err;
    }
    await this.authz.invalidate(user.userId);
    return this.get(id);
  }

  private async uniqueSlug(name: string): Promise<string> {
    const base = slugify(name) || 'galeri';
    for (let i = 0; i < 5; i++) {
      const candidate = i === 0 ? base : `${base}-${randomToken().slice(0, 4).toLowerCase()}`;
      const taken = await this.prisma.client.organization.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!taken) return candidate;
    }
    return `${base}-${randomUUID().slice(0, 8)}`;
  }

  // -------------------------------------------------------------- okuma/güncelleme

  async get(orgId: string): Promise<OrganizationView> {
    const o = await this.prisma.client.organization.findFirst({
      where: { id: orgId, deletedAt: null },
    });
    if (!o) throw new AppException('NOT_FOUND');
    return {
      id: o.id,
      type: o.type,
      slug: o.slug,
      legalName: o.legalName,
      displayName: o.displayName,
      taxNumberMasked: maskTaxNumber(this.crypto.decrypt(o.taxNumberEncrypted)),
      taxOffice: o.taxOffice,
      mersisNumber: o.mersisNumber,
      phone: o.phone,
      email: o.email,
      city: o.city,
      district: o.district,
      addressLine: o.addressLine,
      description: o.description,
      verificationStatus: o.verificationStatus,
      createdAt: o.createdAt.toISOString(),
    };
  }

  /** Ticari unvan ve vergi bilgisi burada değişmez (yeniden doğrulama gerektirir). */
  async update(
    user: RequestUser,
    orgId: string,
    input: UpdateOrganizationInput,
    client: ClientInfo,
  ): Promise<OrganizationView> {
    const before = await this.get(orgId);
    await this.prisma.client.organization.update({ where: { id: orgId }, data: input });
    await this.audit.record({
      actorUserId: user.userId,
      action: 'organization.updated',
      targetType: 'Organization',
      targetId: orgId,
      before: Object.fromEntries(
        Object.keys(input).map((k) => [k, before[k as keyof OrganizationView]]),
      ),
      after: input,
      client,
    });
    return this.get(orgId);
  }

  // ----------------------------------------------------------------- üyeler

  async members(user: RequestUser, orgId: string): Promise<MemberView[]> {
    const rows = await this.inOrg(user, orgId, (tx) =>
      tx.organizationMember.findMany({
        where: { organizationId: orgId, status: 'ACTIVE' },
        orderBy: { joinedAt: 'asc' },
        select: {
          id: true,
          userId: true,
          memberRole: true,
          status: true,
          joinedAt: true,
          user: {
            select: { email: true, profile: { select: { firstName: true, lastName: true } } },
          },
          permissions: { select: { permission: { select: { code: true } } } },
        },
      }),
    );
    return rows.map((m) => ({
      id: m.id,
      userId: m.userId,
      firstName: m.user.profile?.firstName ?? null,
      lastName: m.user.profile?.lastName ?? null,
      email: m.user.email,
      memberRole: m.memberRole,
      status: m.status,
      permissions:
        m.memberRole === 'ADMIN'
          ? ORG_ADMIN_PERMISSIONS
          : (m.permissions.map((p) => p.permission.code) as PermissionCode[]),
      joinedAt: m.joinedAt.toISOString(),
    }));
  }

  private async permissionIds(tx: TxClient, codes: readonly string[]): Promise<string[]> {
    if (!codes.length) return [];
    const rows = await tx.permission.findMany({
      where: { code: { in: [...codes] } },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async updateMemberPermissions(
    user: RequestUser,
    orgId: string,
    memberId: string,
    permissions: PermissionCode[],
    client: ClientInfo,
  ): Promise<void> {
    const targetUserId = await this.inOrg(user, orgId, async (tx) => {
      const m = await tx.organizationMember.findFirst({
        where: { id: memberId, organizationId: orgId, status: 'ACTIVE' },
        include: { permissions: { select: { permission: { select: { code: true } } } } },
      });
      if (!m) throw new AppException('NOT_FOUND');
      if (m.memberRole === 'ADMIN') {
        throw new AppException('VALIDATION_FAILED', 'Yönetici üyelerin izinleri sabittir');
      }
      const ids = await this.permissionIds(tx, permissions);
      await tx.memberPermission.deleteMany({ where: { memberId } });
      if (ids.length) {
        await tx.memberPermission.createMany({
          data: ids.map((permissionId) => ({ memberId, permissionId })),
        });
      }
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'organization.member.permissions_changed',
          targetType: 'OrganizationMember',
          targetId: memberId,
          before: { permissions: m.permissions.map((p) => p.permission.code) },
          after: { permissions },
          client,
        },
        tx,
      );
      return m.userId;
    });
    await this.authz.invalidate(targetUserId); // anında etkili
  }

  /** INV-O01 / AC-035: son ADMIN çıkarılamaz. AC-036: erişim anında kesilir. */
  async removeMember(
    user: RequestUser,
    orgId: string,
    memberId: string,
    client: ClientInfo,
  ): Promise<void> {
    const targetUserId = await this.inOrg(user, orgId, async (tx) => {
      const m = await tx.organizationMember.findFirst({
        where: { id: memberId, organizationId: orgId, status: 'ACTIVE' },
      });
      if (!m) throw new AppException('NOT_FOUND');
      if (m.memberRole === 'ADMIN') {
        // Satırları kilitleyerek eşzamanlı iki admin çıkarmayı önle.
        const admins = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM organization_members
          WHERE organization_id = ${orgId}::uuid AND member_role = 'ADMIN' AND status = 'ACTIVE'
          FOR UPDATE`;
        if (admins.length <= 1) throw new AppException('LAST_ADMIN');
      }
      await tx.memberPermission.deleteMany({ where: { memberId } });
      await tx.organizationMember.update({
        where: { id: memberId },
        data: { status: 'REMOVED', removedAt: new Date() },
      });
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'organization.member.removed',
          targetType: 'OrganizationMember',
          targetId: memberId,
          before: { memberRole: m.memberRole },
          client,
        },
        tx,
      );
      return m.userId;
    });
    await this.authz.invalidate(targetUserId);
  }

  // ---------------------------------------------------------------- davetler

  /** AC-033: izin setiyle davet; e-posta gider. Aynı adrese açık davet yenilenir. */
  async invite(
    user: RequestUser,
    orgId: string,
    input: InviteMemberInput,
    client: ClientInfo,
  ): Promise<InvitationView> {
    const org = await this.get(orgId);
    const token = randomToken();
    const invitation = await this.inOrg(user, orgId, async (tx) => {
      const existing = await tx.organizationMember.findFirst({
        where: { organizationId: orgId, status: 'ACTIVE', user: { email: input.email } },
        select: { id: true },
      });
      if (existing) throw new AppException('MEMBER_ALREADY_EXISTS');
      await tx.organizationInvitation.updateMany({
        where: { organizationId: orgId, email: input.email, status: 'PENDING' },
        data: { status: 'REVOKED' },
      });
      const inv = await tx.organizationInvitation.create({
        data: {
          organizationId: orgId,
          email: input.email,
          memberRole: input.memberRole,
          permissionCodes: input.memberRole === 'ADMIN' ? [] : input.permissions,
          tokenHash: sha256(token),
          invitedBy: user.userId,
          expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
        },
      });
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'organization.invitation.created',
          targetType: 'OrganizationInvitation',
          targetId: inv.id,
          after: { memberRole: inv.memberRole, permissions: inv.permissionCodes },
          client,
        },
        tx,
      );
      return inv;
    });
    const link = new URL('/davet', this.env.WEB_ORIGIN);
    link.searchParams.set('token', token);
    await this.mail.send({
      to: input.email,
      ...orgMailTemplates.invitation(org.displayName, link.toString()),
    });
    return this.invitationView(invitation);
  }

  private invitationView(i: {
    id: string;
    email: string;
    memberRole: 'ADMIN' | 'EMPLOYEE';
    permissionCodes: string[];
    status: string;
    expiresAt: Date;
  }): InvitationView {
    return {
      id: i.id,
      email: i.email,
      memberRole: i.memberRole,
      permissions: i.permissionCodes,
      status: i.status,
      expiresAt: i.expiresAt.toISOString(),
    };
  }

  async invitations(user: RequestUser, orgId: string): Promise<InvitationView[]> {
    const rows = await this.inOrg(user, orgId, (tx) =>
      tx.organizationInvitation.findMany({
        where: { organizationId: orgId, status: 'PENDING', expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
      }),
    );
    return rows.map((r) => this.invitationView(r));
  }

  async revokeInvitation(
    user: RequestUser,
    orgId: string,
    invitationId: string,
    client: ClientInfo,
  ): Promise<void> {
    await this.inOrg(user, orgId, async (tx) => {
      const res = await tx.organizationInvitation.updateMany({
        where: { id: invitationId, organizationId: orgId, status: 'PENDING' },
        data: { status: 'REVOKED' },
      });
      if (res.count !== 1) throw new AppException('NOT_FOUND');
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'organization.invitation.revoked',
          targetType: 'OrganizationInvitation',
          targetId: invitationId,
          client,
        },
        tx,
      );
    });
  }

  /**
   * Daveti kabul et. Davetli henüz üye olmadığından RLS daveti göstermez;
   * `app_invitation_org` (SECURITY DEFINER) yalnızca token hash'i bilen çağırana
   * organizasyon kimliğini verir, ardından işlem o org bağlamında yürür.
   */
  async accept(
    user: RequestUser,
    token: string,
    client: ClientInfo,
  ): Promise<{ organizationId: string }> {
    const tokenHash = sha256(token);
    const [row] = await this.prisma.client.$queryRaw<{ org: string | null }[]>`
      SELECT app_invitation_org(${tokenHash}) AS org`;
    const orgId = row?.org;
    if (!orgId) throw new AppException('VALIDATION_FAILED', 'Davet bağlantısı geçersiz');
    if (!user.emailVerified) {
      throw new AppException(
        'ACCOUNT_NOT_VERIFIED',
        'Daveti kabul etmek için e-posta adresinizi doğrulayın',
      );
    }
    const me = await this.prisma.client.user.findUniqueOrThrow({
      where: { id: user.userId },
      select: { email: true },
    });

    await this.inOrg(user, orgId, async (tx) => {
      const inv = await tx.organizationInvitation.findUnique({ where: { tokenHash } });
      if (!inv || inv.status !== 'PENDING') {
        throw new AppException('VALIDATION_FAILED', 'Davet bağlantısı geçersiz veya kullanılmış');
      }
      if (inv.expiresAt < new Date()) {
        await tx.organizationInvitation.update({
          where: { id: inv.id },
          data: { status: 'EXPIRED' },
        });
        throw new AppException('TOKEN_EXPIRED', 'Davetin süresi dolmuş');
      }
      if (inv.email.toLowerCase() !== me.email.toLowerCase()) {
        throw new AppException('FORBIDDEN', 'Bu davet başka bir e-posta adresine gönderilmiş');
      }
      const existing = await tx.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId: orgId, userId: user.userId } },
      });
      if (existing?.status === 'ACTIVE') throw new AppException('MEMBER_ALREADY_EXISTS');
      const member = existing
        ? await tx.organizationMember.update({
            where: { id: existing.id },
            data: {
              status: 'ACTIVE',
              memberRole: inv.memberRole,
              removedAt: null,
              joinedAt: new Date(),
            },
          })
        : await tx.organizationMember.create({
            data: { organizationId: orgId, userId: user.userId, memberRole: inv.memberRole },
          });
      await tx.memberPermission.deleteMany({ where: { memberId: member.id } });
      const ids = await this.permissionIds(tx, inv.permissionCodes);
      if (ids.length) {
        await tx.memberPermission.createMany({
          data: ids.map((permissionId) => ({ memberId: member.id, permissionId })),
        });
      }
      await tx.organizationInvitation.update({
        where: { id: inv.id },
        data: { status: 'ACCEPTED' },
      });
      await this.audit.record(
        {
          actorUserId: user.userId,
          action: 'organization.invitation.accepted',
          targetType: 'OrganizationMember',
          targetId: member.id,
          after: { memberRole: inv.memberRole, permissions: inv.permissionCodes },
          client,
        },
        tx,
      );
    });
    await this.authz.invalidate(user.userId);
    return { organizationId: orgId };
  }
}
