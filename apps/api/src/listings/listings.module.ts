import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MEDIA_QUEUE } from '../media/media.constants.js';
import { ListingImagesService } from './listing-images.service.js';
import {
  ListingsController,
  MyListingsController,
  OrganizationListingsController,
} from './listings.controller.js';
import { ListingsService } from './listings.service.js';

@Module({
  imports: [BullModule.registerQueue({ name: MEDIA_QUEUE })],
  controllers: [ListingsController, MyListingsController, OrganizationListingsController],
  providers: [ListingsService, ListingImagesService],
  exports: [ListingsService],
})
export class ListingsModule {}
