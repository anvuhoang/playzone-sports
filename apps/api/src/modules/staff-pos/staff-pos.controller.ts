import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CheckoutDto,
  checkoutSchema,
  CreateWalkInDto,
  createWalkInSchema,
  UpsertAddonDto,
  upsertAddonSchema,
  UserRole,
} from '@playzone/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { StaffPosService } from './staff-pos.service';

@ApiTags('Staff POS (UC-09, UC-10, UC-11, UC-12)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STAFF, UserRole.ADMIN)
@Controller('staff-pos')
export class StaffPosController {
  constructor(private readonly staffPosService: StaffPosService) {}

  @Get('bookings')
  @ApiOperation({ summary: 'UC-10: Search bookings by code, name, or phone (defaults to today)' })
  searchBookings(@Query('q') q?: string, @Query('date') date?: string) {
    return this.staffPosService.searchBookings(q, date);
  }

  @Post('bookings/:id/check-in')
  @ApiOperation({ summary: 'UC-10: Check in a CONFIRMED booking' })
  checkIn(@Param('id') id: string) {
    return this.staffPosService.checkIn(id);
  }

  @Post('walk-in')
  @ApiOperation({ summary: 'UC-09: Create walk-in booking and confirm immediately' })
  createWalkIn(@Body(new ZodValidationPipe(createWalkInSchema)) dto: CreateWalkInDto) {
    return this.staffPosService.createWalkIn(dto);
  }

  @Get('addons')
  @ApiOperation({ summary: 'UC-11: List active add-on services' })
  listAddons() {
    return this.staffPosService.listAddons();
  }

  @Put('bookings/:id/addons')
  @ApiOperation({ summary: 'UC-11: Add, update, or remove add-on item on CHECKED_IN booking' })
  upsertAddon(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(upsertAddonSchema)) dto: UpsertAddonDto,
  ) {
    return this.staffPosService.upsertAddon(id, dto);
  }

  @Get('bookings/:id/checkout-preview')
  @ApiOperation({ summary: 'UC-12: Preview final bill before check-out' })
  getCheckoutPreview(@Param('id') id: string) {
    return this.staffPosService.getCheckoutPreview(id);
  }

  @Post('bookings/:id/checkout')
  @ApiOperation({ summary: 'UC-12: Process check-out, create invoice & award points' })
  checkout(@Param('id') id: string, @Body(new ZodValidationPipe(checkoutSchema)) dto: CheckoutDto) {
    return this.staffPosService.checkout(id, dto);
  }
}
