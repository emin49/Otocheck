import { Module } from '@nestjs/common';
import { InvitationsController, OrganizationsController } from './organizations.controller.js';
import { OrganizationsService } from './organizations.service.js';

@Module({
  controllers: [OrganizationsController, InvitationsController],
  providers: [OrganizationsService],
})
export class OrganizationsModule {}
