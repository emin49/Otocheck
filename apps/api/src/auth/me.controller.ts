import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { changePasswordSchema } from '@otocheck/shared';
import { Authenticated } from '../common/auth/policy.decorators.js';
import { AppException } from '../common/errors/app.exception.js';
import { ZodValidationPipe } from '../common/validation/zod.pipe.js';
import { PrismaService } from '../infra/prisma.service.js';
import { AuthService } from './auth.service.js';
import { clientInfo, CurrentUser, type RequestUser } from './request-user.js';

export interface MeResponse {
  id: string;
  email: string;
  accountType: 'INDIVIDUAL' | 'CORPORATE';
  status: RequestUser['status'];
  emailVerified: boolean;
  phoneVerified: boolean;
  profile: { firstName: string; lastName: string; city: string | null } | null;
  roles: string[];
  permissions: string[];
  memberships: {
    organizationId: string;
    displayName: string;
    memberRole: string;
    permissions: string[];
  }[];
}

export interface SessionView {
  id: string;
  current: boolean;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastUsedAt: string;
}

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  @Get()
  @Authenticated()
  @ApiOperation({ summary: 'Profil + roller + izinler + org üyelikleri (FR-008)' })
  async me(@CurrentUser() user: RequestUser): Promise<MeResponse> {
    const u = await this.prisma.client.user.findUniqueOrThrow({
      where: { id: user.userId },
      select: {
        id: true,
        email: true,
        accountType: true,
        profile: { select: { firstName: true, lastName: true, city: true } },
      },
    });
    // Üyelikler yetki önbelleğinden (RLS bağlamında okunmuş) gelir; org adları ayrıca.
    const orgs = await this.prisma.client.organization.findMany({
      where: { id: { in: user.memberships.map((m) => m.organizationId) } },
      select: { id: true, displayName: true },
    });
    const names = new Map(orgs.map((o) => [o.id, o.displayName]));
    return {
      id: u.id,
      email: u.email,
      accountType: u.accountType,
      status: user.status,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      profile: u.profile,
      roles: user.roles,
      permissions: user.permissions,
      memberships: user.memberships.map((m) => ({
        organizationId: m.organizationId,
        displayName: names.get(m.organizationId) ?? '',
        memberRole: m.memberRole,
        permissions: m.permissions,
      })),
    };
  }

  @Post('password/change')
  @Authenticated()
  @HttpCode(204)
  @ApiOperation({ summary: 'Parola değiştirme (FR-008). Diğer oturumlar kapanır.' })
  async changePassword(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: { currentPassword: string; newPassword: string },
    @Req() req: Request,
  ): Promise<void> {
    await this.auth.changePassword(
      user.userId,
      body.currentPassword,
      body.newPassword,
      user.sessionFamilyId,
      clientInfo(req),
    );
  }

  @Get('sessions')
  @Authenticated()
  @ApiOperation({ summary: 'Aktif oturumlar (FR-007)' })
  async sessions(@CurrentUser() user: RequestUser): Promise<SessionView[]> {
    const rows = await this.prisma.client.userSession.findMany({
      where: { userId: user.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
      select: { familyId: true, userAgent: true, ip: true, createdAt: true, lastUsedAt: true },
    });
    // Oturum kimliği olarak aile kimliği döner (rotasyonda değişmez).
    return rows.map((r) => ({
      id: r.familyId,
      current: r.familyId === user.sessionFamilyId,
      userAgent: r.userAgent,
      ip: r.ip,
      createdAt: r.createdAt.toISOString(),
      lastUsedAt: r.lastUsedAt.toISOString(),
    }));
  }

  @Delete('sessions/:id')
  @Authenticated()
  @HttpCode(204)
  @ApiOperation({ summary: 'Bir oturumu sonlandır (FR-007, AC-018)' })
  async revokeOne(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    // Sahiplik kontrolü: başka kullanıcının oturumu "bulunamadı" görünür.
    const owned = await this.prisma.client.userSession.findFirst({
      where: { familyId: id, userId: user.userId },
      select: { id: true },
    });
    if (!owned) throw new AppException('NOT_FOUND');
    await this.auth.revokeFamilies([id], 'user_revoked');
  }

  @Delete('sessions')
  @Authenticated()
  @HttpCode(204)
  @ApiOperation({ summary: 'Mevcut oturum dışındaki tüm oturumları sonlandır (FR-007)' })
  async revokeOthers(@CurrentUser() user: RequestUser): Promise<void> {
    const others = await this.prisma.client.userSession.findMany({
      where: { userId: user.userId, revokedAt: null, familyId: { not: user.sessionFamilyId } },
      select: { familyId: true },
      distinct: ['familyId'],
    });
    await this.auth.revokeFamilies(
      others.map((o) => o.familyId),
      'user_revoked_others',
    );
  }
}
