import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  createListingSchema,
  damagesInputSchema,
  featuresInputSchema,
  LISTING_STATUSES,
  listingTransitionSchema,
  updateListingSchema,
  vehicleInputSchema,
  type CreateListingInput,
  type DamagesInput,
  type FeaturesInput,
  type ListingStatus,
  type ListingTransitionInput,
  type UpdateListingInput,
  type VehicleInput,
} from '@otocheck/shared';
import type { Request } from 'express';
import { z } from 'zod';
import {
  type AuthedRequest,
  clientInfo,
  CurrentUser,
  type RequestUser,
} from '../auth/request-user.js';
import {
  Authenticated,
  PublicWithOptionalUser,
  RequireOrgPolicy,
} from '../common/auth/policy.decorators.js';
import { limit } from '../common/request/throttle.js';
import { ZodValidationPipe } from '../common/validation/zod.pipe.js';
import {
  type ListingSummary,
  ListingsService,
  type ManagedListingView,
  type PublicListingView,
  type StatusHistoryView,
} from './listings.service.js';

const uuid = new ParseUUIDPipe();
const statusFilter = new ZodValidationPipe(z.enum(LISTING_STATUSES).optional());

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Post()
  @Authenticated()
  @Throttle({ default: { limit: limit(30), ttl: 60 * 60_000 } })
  @ApiOperation({
    summary: 'Taslak ilan oluştur (FR-020, FR-033); organizationId ile galeri adına',
  })
  create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(createListingSchema)) body: CreateListingInput,
    @Req() req: Request,
  ): Promise<ManagedListingView> {
    return this.listings.create(user, body, clientInfo(req));
  }

  @Get(':id')
  @PublicWithOptionalUser()
  @ApiOperation({
    summary:
      'İlan detayı: yayındaki ilan herkese, diğerleri sahibine/galeriye; VIN/plaka asla dönmez',
  })
  get(
    @Req() req: AuthedRequest,
    @Param('id', uuid) id: string,
  ): Promise<PublicListingView | ManagedListingView> {
    return this.listings.getForViewer(req.user, id);
  }

  @Patch(':id')
  @Authenticated()
  @ApiOperation({
    summary: 'İlan alanları (başlık, açıklama, fiyat, konum); If-Match ile sürüm kontrolü',
  })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(updateListingSchema)) body: UpdateListingInput,
    @Headers('if-match') ifMatch: string | undefined,
    @Req() req: Request,
  ): Promise<ManagedListingView> {
    return this.listings.update(user, id, body, ifMatch, clientInfo(req));
  }

  @Delete(':id')
  @Authenticated()
  @HttpCode(204)
  @ApiOperation({ summary: 'Taslak ilanı sil (FR-029; yalnızca DRAFT)' })
  async remove(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.listings.remove(user, id, clientInfo(req));
  }

  @Put(':id/vehicle')
  @Authenticated()
  @ApiOperation({ summary: 'Araç bilgileri; VIN/plaka yalnızca yazılır (FR-022, FR-025)' })
  putVehicle(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(vehicleInputSchema)) body: VehicleInput,
    @Headers('if-match') ifMatch: string | undefined,
    @Req() req: Request,
  ): Promise<ManagedListingView> {
    return this.listings.putVehicle(user, id, body, ifMatch, clientInfo(req));
  }

  @Put(':id/damages')
  @Authenticated()
  @ApiOperation({ summary: 'Parça bazında hasar beyanı (FR-022)' })
  putDamages(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(damagesInputSchema)) body: DamagesInput,
    @Headers('if-match') ifMatch: string | undefined,
    @Req() req: Request,
  ): Promise<ManagedListingView> {
    return this.listings.putDamages(user, id, body, ifMatch, clientInfo(req));
  }

  @Put(':id/features')
  @Authenticated()
  @ApiOperation({ summary: 'Donanım seçimi (FR-022)' })
  putFeatures(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(featuresInputSchema)) body: FeaturesInput,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<ManagedListingView> {
    return this.listings.putFeatures(user, id, body.featureIds, ifMatch);
  }

  @Post(':id/transitions')
  @Authenticated()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Durum geçişi: onaya gönder, geri çek, taslağa al, arşivle, satıldı (FR-026, FR-029)',
  })
  transition(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(listingTransitionSchema)) body: ListingTransitionInput,
    @Headers('if-match') ifMatch: string | undefined,
    @Req() req: Request,
  ): Promise<ManagedListingView> {
    return this.listings.transition(user, id, body, ifMatch, clientInfo(req));
  }

  @Get(':id/status-history')
  @Authenticated()
  @ApiOperation({ summary: 'Durum geçmişi (FR-030)' })
  history(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
  ): Promise<StatusHistoryView[]> {
    return this.listings.statusHistory(user, id);
  }
}

@ApiTags('listings')
@Controller('me/listings')
export class MyListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Get()
  @Authenticated()
  @ApiOperation({ summary: 'Bireysel ilanlarım (?status=)' })
  mine(
    @CurrentUser() user: RequestUser,
    @Query('status', statusFilter) status?: ListingStatus,
  ): Promise<ListingSummary[]> {
    return this.listings.mine(user, status);
  }
}

@ApiTags('listings')
@Controller('organizations/:id/listings')
export class OrganizationListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Get()
  @RequireOrgPolicy({ param: 'id', permissions: [] })
  @ApiOperation({ summary: 'Galeri envanteri (FR-143; üye)' })
  list(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Query('status', statusFilter) status?: ListingStatus,
  ): Promise<ListingSummary[]> {
    return this.listings.forOrganization(user, id, status);
  }
}
