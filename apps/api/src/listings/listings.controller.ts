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
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  createListingSchema,
  IMAGE_VARIANTS,
  imageOrderSchema,
  imageRegisterSchema,
  imageUploadRequestSchema,
  type ImageOrderInput,
  type ImageUploadRequest,
  type ImageVariant,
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
import type { Request, Response } from 'express';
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
import { ListingImagesService, type UploadUrlView } from './listing-images.service.js';
import {
  type ListingSummary,
  ListingsService,
  type ManagedListingView,
  type PublicListingView,
  type StatusHistoryView,
} from './listings.service.js';

const uuid = new ParseUUIDPipe();
const variantPipe = new ZodValidationPipe(z.enum(IMAGE_VARIANTS));
const statusFilter = new ZodValidationPipe(z.enum(LISTING_STATUSES).optional());

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(
    private readonly listings: ListingsService,
    private readonly images: ListingImagesService,
  ) {}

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

  @Post(':id/images/upload-url')
  @Authenticated()
  @HttpCode(200)
  @Throttle({ default: { limit: limit(120), ttl: 60 * 60_000 } })
  @ApiOperation({
    summary:
      'Fotoğraf yükleme adresi: karantinaya 5 dk geçerli imzalı PUT (ADR-017, FR-023); JPEG/PNG/WebP, en fazla 15 MB',
  })
  uploadUrl(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(imageUploadRequestSchema)) body: ImageUploadRequest,
  ): Promise<UploadUrlView> {
    return this.images.createUploadUrl(user, id, body);
  }

  @Post(':id/images')
  @Authenticated()
  @Throttle({ default: { limit: limit(120), ttl: 60 * 60_000 } })
  @ApiOperation({
    summary: 'Yüklenen fotoğrafı kaydet; tarama ve yeniden kodlama için kuyruğa alınır',
  })
  registerImage(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(imageRegisterSchema)) body: { uploadId: string },
    @Req() req: Request,
  ): Promise<ManagedListingView> {
    return this.images.register(user, id, body.uploadId, clientInfo(req));
  }

  @Patch(':id/images/order')
  @Authenticated()
  @ApiOperation({ summary: 'Fotoğraf sırası ve kapak fotoğrafı' })
  reorderImages(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(imageOrderSchema)) body: ImageOrderInput,
  ): Promise<ManagedListingView> {
    return this.images.reorder(user, id, body);
  }

  @Delete(':id/images/:imageId')
  @Authenticated()
  @ApiOperation({ summary: 'Fotoğrafı sil' })
  removeImage(
    @CurrentUser() user: RequestUser,
    @Param('id', uuid) id: string,
    @Param('imageId', uuid) imageId: string,
    @Req() req: Request,
  ): Promise<ManagedListingView> {
    return this.images.remove(user, id, imageId, clientInfo(req));
  }

  @Get(':id/images/:imageId/:variant')
  @PublicWithOptionalUser()
  @Throttle({ default: { limit: limit(600), ttl: 60_000 } })
  @ApiOperation({
    summary: 'İşlenmiş fotoğraf (WebP); yayındaki ilanda herkese, diğerlerinde yöneticilere',
  })
  async image(
    @Req() req: AuthedRequest,
    @Param('id', uuid) id: string,
    @Param('imageId', uuid) imageId: string,
    @Param('variant', variantPipe) variant: ImageVariant,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.images.open(req.user, id, imageId, variant);
    res.setHeader('Cache-Control', file.isPublic ? 'public, max-age=300' : 'private, max-age=300');
    return new StreamableFile(file.body, {
      type: 'image/webp',
      ...(file.size !== undefined && { length: file.size }),
    });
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
