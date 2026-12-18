import { Module } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { AvailabilityService } from './availability.service';
import { AvailabilityController, BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { SlotService } from './slot.service';

@Module({
  imports: [PaymentsModule],
  // Availability is listed first so that its route wins over BookingsController's ':id'.
  controllers: [AvailabilityController, BookingsController],
  providers: [SlotService, AvailabilityService, BookingsService],
  exports: [SlotService],
})
export class BookingsModule {}
