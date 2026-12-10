import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { moderationDecisionSchema, type ModerationDecisionInput } from '@otocheck/shared';
import type { Request } from 'express';
import { clientInfo, CurrentUser, type RequestUser } from '../auth/request-user.js';
import { RequirePolicy } from '../common/auth/policy.decorators.js';
import { ZodValidationPipe } from '../common/validation/zod.pipe.js';
import {
  AdminListingsService,
  type ModerationQueueItem,
  type ModerationView,
} from './admin-listings.service.js';

const uuid = new ParseUUIDPipe();
const decision = new ZodValidationPipe(moderationDecisionSchema);

@ApiTags('admin')
@Controller('admin/listings')
export class AdminListingsController {
  constructor(private readonly moderation: AdminListingsService) {}

  @Get('moderation-queue')
  @RequirePolicy('listing.moderate')
  @ApiOperation({ summary: 'Onay bekleyen ilanlar, en eski gönderim önce (FR-222, AC-051)' })
  queue(): Promise<ModerationQueueItem[]> {
    return this.moderation.queue();
  }

  @Get(':id')
  @RequirePolicy('listing.moderate')
  @ApiOperation({ summary: 'Moderasyon görünümü: tüm görseller, satıcı özeti, yinelenen VIN' })
  get(@Param('id', uuid) id: string): Promise<ModerationView> {
    return this.moderation.get(id);
  }

  @Post(':id/approve')
  @RequirePolicy('listing.moderate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Onayla → ACTIVE (FR-027, AC-049); If-Match ile sürüm kontrolü' })
  approve(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Req() req: Request,
  ): Promise<ModerationView> {
    return this.moderation.approve(user, id, ifMatch, clientInfo(req));
  }

  @Post(':id/reject')
  @RequirePolicy('listing.moderate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Gerekçeyle reddet → REJECTED (FR-027, AC-050)' })
  reject(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(decision) body: ModerationDecisionInput,
    @Headers('if-match') ifMatch: string | undefined,
    @Req() req: Request,
  ): Promise<ModerationView> {
    return this.moderation.reject(user, id, body, ifMatch, clientInfo(req));
  }

  @Post(':id/takedown')
  @RequirePolicy('listing.moderate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Yayındaki ilanı gerekçeyle kaldır → REJECTED (FR-222, ADR-026)' })
  takedown(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(decision) body: ModerationDecisionInput,
    @Headers('if-match') ifMatch: string | undefined,
    @Req() req: Request,
  ): Promise<ModerationView> {
    return this.moderation.takedown(user, id, body, ifMatch, clientInfo(req));
  }
}
