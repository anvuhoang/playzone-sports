import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LoyaltyAdminService } from './loyalty-admin.service';

@ApiTags('Loyalty (UC-07, UC-17)')
@Controller('loyalty/tiers')
export class TiersController {
  constructor(private readonly tiers: LoyaltyAdminService) {}

  @Get()
  @ApiOperation({ summary: 'Membership tiers, for the public membership page' })
  list() {
    return this.tiers.listTiers();
  }
}
