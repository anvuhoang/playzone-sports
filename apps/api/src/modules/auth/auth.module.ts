import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

@Module({
  controllers: [AuthController, StaffController],
  providers: [AuthService, StaffService],
  exports: [AuthService, StaffService],
})
export class AuthModule {}
