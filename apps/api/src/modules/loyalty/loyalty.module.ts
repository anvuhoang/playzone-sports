import { Module } from '@nestjs/common';
import { LoyaltyAdminController } from './loyalty-admin.controller';
import { LoyaltyAdminService } from './loyalty-admin.service';
import { LoyaltyController } from './loyalty.controller';
import { LoyaltyService } from './loyalty.service';
import { TiersController } from './tiers.controller';

@Module({
  controllers: [LoyaltyController, LoyaltyAdminController, TiersController],
  providers: [LoyaltyService, LoyaltyAdminService],
  exports: [LoyaltyService, LoyaltyAdminService],
})
export class LoyaltyModule {}
