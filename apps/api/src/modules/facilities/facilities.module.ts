import { Module } from '@nestjs/common';
import { FacilitiesAdminController } from './facilities-admin.controller';
import { FacilitiesAdminService } from './facilities-admin.service';
import { FacilitiesController } from './facilities.controller';
import { FacilitiesService } from './facilities.service';
import { PricingRulesController } from './pricing-rules.controller';
import { PricingRulesService } from './pricing-rules.service';

@Module({
  controllers: [FacilitiesController, FacilitiesAdminController, PricingRulesController],
  providers: [FacilitiesService, FacilitiesAdminService, PricingRulesService],
  exports: [FacilitiesService, PricingRulesService],
})
export class FacilitiesModule {}
