import { Module } from '@nestjs/common';
import { FacilitiesAdminController } from './facilities-admin.controller';
import { FacilitiesAdminService } from './facilities-admin.service';
import { FacilitiesController } from './facilities.controller';
import { FacilitiesService } from './facilities.service';

@Module({
  controllers: [FacilitiesController, FacilitiesAdminController],
  providers: [FacilitiesService, FacilitiesAdminService],
  exports: [FacilitiesService],
})
export class FacilitiesModule {}
