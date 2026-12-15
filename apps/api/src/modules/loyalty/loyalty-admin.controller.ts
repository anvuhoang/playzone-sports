import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateVoucherDto,
  createVoucherSchema,
  ToggleVoucherStatusDto,
  toggleVoucherStatusSchema,
  UpdateMembershipTiersDto,
  updateMembershipTiersSchema,
  UpdateSingleTierDto,
  updateSingleTierSchema,
  UserRole,
} from '@playzone/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { LoyaltyAdminService } from './loyalty-admin.service';

@ApiTags('Loyalty Admin (UC-17)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('loyalty/admin')
export class LoyaltyAdminController {
  constructor(private readonly loyaltyAdminService: LoyaltyAdminService) {}

  @Get('tiers')
  @ApiOperation({ summary: 'UC-17: List membership tiers ordered by threshold' })
  listTiers() {
    return this.loyaltyAdminService.listTiers();
  }

  @Put('tiers')
  @ApiOperation({ summary: 'UC-17: Update membership tier thresholds, discounts, and multipliers' })
  updateTiers(
    @Body(new ZodValidationPipe(updateMembershipTiersSchema)) dto: UpdateMembershipTiersDto,
  ) {
    return this.loyaltyAdminService.updateTiers(dto);
  }

  @Patch('tiers/:id')
  @ApiOperation({ summary: 'UC-17: Update a single membership tier' })
  updateSingleTier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateSingleTierSchema)) dto: UpdateSingleTierDto,
  ) {
    return this.loyaltyAdminService.updateSingleTier(id, dto);
  }

  @Get('vouchers')
  @ApiOperation({ summary: 'UC-17: List all promotion vouchers' })
  listVouchers() {
    return this.loyaltyAdminService.listVouchers();
  }

  @Post('vouchers')
  @ApiOperation({ summary: 'UC-17: Create a new promotion voucher' })
  createVoucher(@Body(new ZodValidationPipe(createVoucherSchema)) dto: CreateVoucherDto) {
    return this.loyaltyAdminService.createVoucher(dto);
  }

  @Patch('vouchers/:id/status')
  @ApiOperation({ summary: 'UC-17: Enable or disable a promotion voucher' })
  setVoucherStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(toggleVoucherStatusSchema)) dto: ToggleVoucherStatusDto,
  ) {
    return this.loyaltyAdminService.setVoucherStatus(id, dto.isActive);
  }

  @Patch('vouchers/:id/enable')
  @ApiOperation({ summary: 'UC-17: Enable a promotion voucher' })
  enableVoucher(@Param('id', ParseUUIDPipe) id: string) {
    return this.loyaltyAdminService.setVoucherStatus(id, true);
  }

  @Patch('vouchers/:id/disable')
  @ApiOperation({ summary: 'UC-17: Disable a promotion voucher' })
  disableVoucher(@Param('id', ParseUUIDPipe) id: string) {
    return this.loyaltyAdminService.setVoucherStatus(id, false);
  }
}
