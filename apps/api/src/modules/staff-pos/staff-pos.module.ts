import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { StaffPosController } from './staff-pos.controller';
import { StaffPosService } from './staff-pos.service';

@Module({
  imports: [BookingsModule],
  controllers: [StaffPosController],
  providers: [StaffPosService],
  exports: [StaffPosService],
})
export class StaffPosModule {}
