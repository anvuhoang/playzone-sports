import { Module } from '@nestjs/common';
import { FacilitiesController } from './facilities.controller';
import { FacilitiesService } from './facilities.service';
import { PricingRulesController } from './pricing-rules.controller';
import { PricingRulesService } from './pricing-rules.service';

@Module({
  controllers: [FacilitiesController, PricingRulesController],
  providers: [FacilitiesService, PricingRulesService],
  exports: [FacilitiesService, PricingRulesService],
})
export class FacilitiesModule {}
