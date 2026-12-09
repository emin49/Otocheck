import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { catalogRequestSchema, type CatalogRequestInput } from '@otocheck/shared';
import { CurrentUser, type RequestUser } from '../auth/request-user.js';
import { Authenticated, Public } from '../common/auth/policy.decorators.js';
import { limit } from '../common/request/throttle.js';
import { ZodValidationPipe } from '../common/validation/zod.pipe.js';
import {
  type BrandView,
  CatalogService,
  type FeatureView,
  type ModelView,
  type TrimView,
} from './catalog.service.js';

const uuid = new ParseUUIDPipe();

@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('brands')
  @Public()
  @ApiOperation({ summary: 'Aktif markalar (FR-021)' })
  brands(): Promise<BrandView[]> {
    return this.catalog.brands();
  }

  @Get('brands/:id/models')
  @Public()
  @ApiOperation({ summary: 'Markanın aktif modelleri (AC-037)' })
  models(@Param('id', uuid) id: string): Promise<ModelView[]> {
    return this.catalog.models(id);
  }

  @Get('models/:id/trims')
  @Public()
  @ApiOperation({ summary: 'Modelin aktif donanımları; ?year= ile yıla göre süzülür (AC-037)' })
  trims(
    @Param('id', uuid) id: string,
    @Query('year', new ParseIntPipe({ optional: true })) year?: number,
  ): Promise<TrimView[]> {
    return this.catalog.trims(id, year);
  }

  @Get('features')
  @Public()
  @ApiOperation({ summary: 'Donanım/özellik listesi (FR-022)' })
  features(): Promise<FeatureView[]> {
    return this.catalog.features();
  }

  @Post('requests')
  @Authenticated()
  @HttpCode(201)
  @Throttle({ default: { limit: limit(10), ttl: 60 * 60_000 } })
  @ApiOperation({ summary: '"Katalogda yok" talebi (AC-038)' })
  request(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(catalogRequestSchema)) body: CatalogRequestInput,
  ): Promise<{ id: string; status: string }> {
    return this.catalog.request(user, body);
  }
}
