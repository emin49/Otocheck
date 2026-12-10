import { Module } from '@nestjs/common';
import { ListingsModule } from '../listings/listings.module.js';
import { AdminListingsController } from './admin-listings.controller.js';
import { AdminListingsService } from './admin-listings.service.js';

/** Platform personeli uçları (docs/19 §5.x `/admin`); her uç açık izin ister. */
@Module({
  imports: [ListingsModule],
  controllers: [AdminListingsController],
  providers: [AdminListingsService],
})
export class AdminModule {}
