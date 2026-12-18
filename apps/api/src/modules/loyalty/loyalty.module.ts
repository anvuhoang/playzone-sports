import { Module } from '@nestjs/common';
import { LoyaltyAdminController } from './loyalty-admin.controller';
import { LoyaltyAdminService } from './loyalty-admin.service';
import { LoyaltyController } from './loyalty.controller';
import { LoyaltyService } from './loyalty.service';

@Module({
  controllers: [LoyaltyController, LoyaltyAdminController],
  providers: [LoyaltyService, LoyaltyAdminService],
  exports: [LoyaltyService, LoyaltyAdminService],
})
export class LoyaltyModule {}
