import { Module } from '@nestjs/common';
import {
  ListingsController,
  MyListingsController,
  OrganizationListingsController,
} from './listings.controller.js';
import { ListingsService } from './listings.service.js';

@Module({
  controllers: [ListingsController, MyListingsController, OrganizationListingsController],
  providers: [ListingsService],
})
export class ListingsModule {}
