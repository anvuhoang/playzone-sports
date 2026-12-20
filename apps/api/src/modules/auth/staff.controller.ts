import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateStaffDto,
  createStaffSchema,
  UpdateStaffDto,
  updateStaffSchema,
  UserRole,
  UserStatus,
} from '@playzone/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { StaffService } from './staff.service';

@ApiTags('Staff Accounts (UC-19)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Get()
  @ApiOperation({ summary: 'UC-19: List all front-desk staff accounts' })
  listStaff() {
    return this.staffService.listStaff();
  }

  @Post()
  @ApiOperation({ summary: 'UC-19: Create a front-desk staff account' })
  createStaff(@Body(new ZodValidationPipe(createStaffSchema)) dto: CreateStaffDto) {
    return this.staffService.createStaff(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'UC-19: Edit a front-desk staff account' })
  updateStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateStaffSchema)) dto: UpdateStaffDto,
  ) {
    return this.staffService.updateStaff(id, dto);
  }

  @Patch(':id/lock')
  @ApiOperation({ summary: 'UC-19: Lock a front-desk staff account immediately' })
  lockStaff(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffService.setStaffStatus(id, UserStatus.LOCKED);
  }

  @Patch(':id/unlock')
  @ApiOperation({ summary: 'UC-19: Unlock a front-desk staff account' })
  unlockStaff(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffService.setStaffStatus(id, UserStatus.ACTIVE);
  }
}
