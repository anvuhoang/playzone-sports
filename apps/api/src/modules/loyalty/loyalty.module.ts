import { Module } from '@nestjs/common';
import { LoyaltyAdminController } from './loyalty-admin.controller';
import { LoyaltyAdminService } from './loyalty-admin.service';

@Module({
  controllers: [LoyaltyAdminController],
  providers: [LoyaltyAdminService],
  exports: [LoyaltyAdminService],
})
export class LoyaltyModule {}
