import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CancelBookingDto,
  cancelBookingSchema,
  CheckAvailabilityDto,
  checkAvailabilitySchema,
  ConfirmBookingDto,
  confirmBookingSchema,
  ListBookingsDto,
  listBookingsSchema,
  LockSlotDto,
  lockSlotSchema,
  QuoteBookingDto,
  quoteBookingSchema,
  RescheduleBookingDto,
  rescheduleBookingSchema,
  UserRole,
} from '@playzone/shared';
import { Request } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser, JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AvailabilityService } from './availability.service';
import { BookingsService } from './bookings.service';

type MemberRequest = Request & { user: AuthenticatedUser };

@ApiTags('Availability (UC-03)')
@Controller('bookings/availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get()
  @ApiOperation({ summary: 'UC-03: Courts and their hourly state on a date (public)' })
  forDate(@Query(new ZodValidationPipe(checkAvailabilitySchema)) query: CheckAvailabilityDto) {
    return this.availability.forDate(query.date);
  }
}

@ApiTags('Member bookings (UC-04, UC-05, UC-06)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.MEMBER)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post('lock')
  @ApiOperation({ summary: 'UC-04: Hold the chosen slots while the member pays' })
  lock(@Req() req: MemberRequest, @Body(new ZodValidationPipe(lockSlotSchema)) dto: LockSlotDto) {
    return this.bookings.hold(req.user.sub, dto);
  }

  @Post('confirm')
  @ApiOperation({ summary: 'UC-04: Apply discounts and pay the deposit' })
  confirm(
    @Req() req: MemberRequest,
    @Body(new ZodValidationPipe(confirmBookingSchema)) dto: ConfirmBookingDto,
  ) {
    return this.bookings.confirm(req.user.sub, dto);
  }

  @Get('mine')
  @ApiOperation({ summary: "UC-05/06: The member's bookings" })
  list(
    @Req() req: MemberRequest,
    @Query(new ZodValidationPipe(listBookingsSchema)) query: ListBookingsDto,
  ) {
    return this.bookings.list(req.user.sub, query);
  }

  @Get('summary')
  @ApiOperation({ summary: "UC-05/06: Totals shown above the member's bookings" })
  summary(@Req() req: MemberRequest) {
    return this.bookings.summary(req.user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One booking of the signed-in member' })
  detail(@Req() req: MemberRequest, @Param('id') id: string) {
    return this.bookings.detail(req.user.sub, id);
  }

  @Post(':id/quote')
  @ApiOperation({ summary: 'UC-04: Price a hold with a voucher and points, without saving' })
  quote(
    @Req() req: MemberRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(quoteBookingSchema)) dto: QuoteBookingDto,
  ) {
    return this.bookings.quote(req.user.sub, id, dto);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'UC-05: Cancel a booking' })
  cancel(
    @Req() req: MemberRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(cancelBookingSchema)) dto: CancelBookingDto,
  ) {
    return this.bookings.cancel(req.user.sub, id, dto.confirmForfeit);
  }

  @Post(':id/reschedule')
  @ApiOperation({ summary: 'UC-06: Move a booking to another time or court' })
  reschedule(
    @Req() req: MemberRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(rescheduleBookingSchema)) dto: RescheduleBookingDto,
  ) {
    return this.bookings.reschedule(req.user.sub, id, dto);
  }
}
