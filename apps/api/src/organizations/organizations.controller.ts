import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  createOrganizationSchema,
  inviteMemberSchema,
  tokenSchema,
  updateMemberSchema,
  updateOrganizationSchema,
  type CreateOrganizationInput,
  type InviteMemberInput,
  type PermissionCode,
  type UpdateOrganizationInput,
} from '@otocheck/shared';
import { clientInfo, CurrentUser, type RequestUser } from '../auth/request-user.js';
import { Authenticated, RequireOrgPolicy } from '../common/auth/policy.decorators.js';
import { ZodValidationPipe } from '../common/validation/zod.pipe.js';
import {
  type InvitationView,
  type MemberView,
  type OrganizationView,
  OrganizationsService,
} from './organizations.service.js';

const uuid = new ParseUUIDPipe();

@ApiTags('organizations')
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Post()
  @Authenticated()
  @ApiOperation({ summary: 'Galeri oluştur (FR-140, AC-027/028); oluşturan ADMIN üye olur' })
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(createOrganizationSchema)) body: CreateOrganizationInput,
    @Req() req: Request,
  ): Promise<OrganizationView> {
    return this.orgs.create(user, body, clientInfo(req));
  }

  @Get(':id')
  @RequireOrgPolicy({ param: 'id', permissions: [], readAnyPermission: 'organization.read.any' })
  @ApiOperation({ summary: 'Organizasyon (üye veya organization.read.any); vergi no maskeli' })
  get(@Param('id', uuid) id: string): Promise<OrganizationView> {
    return this.orgs.get(id);
  }

  @Patch(':id')
  @RequireOrgPolicy({ param: 'id', permissions: ['org.settings.manage'] })
  @ApiOperation({ summary: 'Profil güncelle (FR-140)' })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateOrganizationSchema)) body: UpdateOrganizationInput,
    @Req() req: Request,
  ): Promise<OrganizationView> {
    return this.orgs.update(user, id, body, clientInfo(req));
  }

  @Get(':id/members')
  @RequireOrgPolicy({ param: 'id', permissions: ['org.members.read'] })
  @ApiOperation({ summary: 'Ekip (FR-142)' })
  members(@CurrentUser() user: RequestUser, @Param('id', uuid) id: string): Promise<MemberView[]> {
    return this.orgs.members(user, id);
  }

  @Patch(':id/members/:memberId')
  @RequireOrgPolicy({ param: 'id', permissions: ['org.members.manage'] })
  @HttpCode(204)
  @ApiOperation({ summary: 'Çalışan izin seti (FR-142)' })
  async updateMember(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Param('memberId', uuid) memberId: string,
    @Body(new ZodValidationPipe(updateMemberSchema)) body: { permissions: PermissionCode[] },
    @Req() req: Request,
  ): Promise<void> {
    await this.orgs.updateMemberPermissions(user, id, memberId, body.permissions, clientInfo(req));
  }

  @Delete(':id/members/:memberId')
  @RequireOrgPolicy({ param: 'id', permissions: ['org.members.manage'] })
  @HttpCode(204)
  @ApiOperation({ summary: 'Üyeliği sonlandır (FR-142, INV-O01)' })
  async removeMember(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Param('memberId', uuid) memberId: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.orgs.removeMember(user, id, memberId, clientInfo(req));
  }

  @Post(':id/invitations')
  @RequireOrgPolicy({ param: 'id', permissions: ['org.members.manage'] })
  @ApiOperation({ summary: 'Çalışan davet et (FR-142, AC-033)' })
  invite(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(inviteMemberSchema)) body: InviteMemberInput,
    @Req() req: Request,
  ): Promise<InvitationView> {
    return this.orgs.invite(user, id, body, clientInfo(req));
  }

  @Get(':id/invitations')
  @RequireOrgPolicy({ param: 'id', permissions: ['org.members.manage'] })
  @ApiOperation({ summary: 'Bekleyen davetler' })
  invitations(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
  ): Promise<InvitationView[]> {
    return this.orgs.invitations(user, id);
  }

  @Delete(':id/invitations/:invitationId')
  @RequireOrgPolicy({ param: 'id', permissions: ['org.members.manage'] })
  @HttpCode(204)
  @ApiOperation({ summary: 'Daveti geri al' })
  async revokeInvitation(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Param('invitationId', uuid) invitationId: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.orgs.revokeInvitation(user, id, invitationId, clientInfo(req));
  }
}

/**
 * Davet kabulü. docs/19'daki `/organization-invitations/{token}/accept` yerine
 * token gövdede taşınır: yol parametreleri erişim loglarına düşer (ADR-024).
 */
@ApiTags('organizations')
@Controller('organization-invitations')
export class InvitationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Post('accept')
  @Authenticated()
  @HttpCode(200)
  @ApiOperation({ summary: 'Daveti kabul et (AC-033)' })
  accept(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(tokenSchema)) body: { token: string },
    @Req() req: Request,
  ): Promise<{ organizationId: string }> {
    return this.orgs.accept(user, body.token, clientInfo(req));
  }
}
