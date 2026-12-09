import { Injectable } from '@nestjs/common';
import type { CatalogRequestInput } from '@otocheck/shared';
import type { RequestUser } from '../auth/request-user.js';
import { AppException } from '../common/errors/app.exception.js';
import { PrismaService } from '../infra/prisma.service.js';

export interface BrandView {
  id: string;
  name: string;
  slug: string;
  isDemo: boolean;
}
export interface ModelView extends BrandView {
  brandId: string;
  bodyType: string;
}
export interface TrimView {
  id: string;
  modelId: string;
  name: string;
  yearFrom: number;
  yearTo: number | null;
  fuelType: string;
  transmission: string;
  engineCc: number | null;
  powerHp: number | null;
  drivetrain: string | null;
  isDemo: boolean;
}
export interface FeatureView {
  id: string;
  code: string;
  name: string;
  category: string;
}

/**
 * Araç kataloğu okuma (FR-021, AC-037). Yalnızca aktif kayıtlar döner. `isDemo`
 * alanı istemciye iletilir; demo katalog UI'da "Demo veri" rozetiyle gösterilir (BR-010).
 */
@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  brands(): Promise<BrandView[]> {
    return this.prisma.client.brand.findMany({
      where: { isActive: true },
      select: { id: true, name: true, slug: true, isDemo: true },
      orderBy: { name: 'asc' },
    });
  }

  async models(brandId: string): Promise<ModelView[]> {
    const brand = await this.prisma.client.brand.findFirst({
      where: { id: brandId, isActive: true },
      select: { id: true },
    });
    if (!brand) throw new AppException('NOT_FOUND');
    return this.prisma.client.vehicleModel.findMany({
      where: { brandId, isActive: true },
      select: { id: true, brandId: true, name: true, slug: true, bodyType: true, isDemo: true },
      orderBy: { name: 'asc' },
    });
  }

  async trims(modelId: string, year?: number): Promise<TrimView[]> {
    const model = await this.prisma.client.vehicleModel.findFirst({
      where: { id: modelId, isActive: true, brand: { isActive: true } },
      select: { id: true },
    });
    if (!model) throw new AppException('NOT_FOUND');
    return this.prisma.client.trim.findMany({
      where: {
        modelId,
        isActive: true,
        ...(year !== undefined && {
          yearFrom: { lte: year },
          OR: [{ yearTo: null }, { yearTo: { gte: year } }],
        }),
      },
      select: {
        id: true,
        modelId: true,
        name: true,
        yearFrom: true,
        yearTo: true,
        fuelType: true,
        transmission: true,
        engineCc: true,
        powerHp: true,
        drivetrain: true,
        isDemo: true,
      },
      orderBy: [{ name: 'asc' }, { yearFrom: 'desc' }],
    });
  }

  features(): Promise<FeatureView[]> {
    return this.prisma.client.feature.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true, category: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  /** AC-038: "katalogda yok" talebi admin kuyruğuna düşer; ilan taslakta kalır. */
  async request(
    user: RequestUser,
    input: CatalogRequestInput,
  ): Promise<{ id: string; status: string }> {
    const open = await this.prisma.client.catalogRequest.count({
      where: { requestedBy: user.userId, status: 'OPEN' },
    });
    if (open >= 20) {
      throw new AppException('RATE_LIMITED', 'Açık katalog talebi sınırına ulaştınız');
    }
    const { listingId, ...rest } = input;
    const created = await this.prisma.client.catalogRequest.create({
      data: { requestedBy: user.userId, payload: { ...rest, listingId: listingId ?? null } },
      select: { id: true, status: true },
    });
    return created;
  }
}
