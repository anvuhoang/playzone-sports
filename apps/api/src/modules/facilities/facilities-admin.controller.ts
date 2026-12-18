import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CreateFacilityDto,
  createFacilitySchema,
  CreateMaintenanceDto,
  createMaintenanceSchema,
  CreateSportDto,
  createSportSchema,
  UpdateFacilityDto,
  updateFacilitySchema,
  UpdateSportDto,
  updateSportSchema,
  UserRole,
} from '@playzone/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { FacilitiesAdminService } from './facilities-admin.service';

@ApiTags('Facilities Admin (UC-14, UC-15)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('facilities/admin')
export class FacilitiesAdminController {
  constructor(private readonly facilitiesAdminService: FacilitiesAdminService) {}

  @Get('sports')
  @ApiOperation({ summary: 'UC-14: List every sport, retired ones included' })
  listSports() {
    return this.facilitiesAdminService.listSports();
  }

  @Post('sports')
  @ApiOperation({ summary: 'UC-14: Create a sport' })
  createSport(@Body(new ZodValidationPipe(createSportSchema)) dto: CreateSportDto) {
    return this.facilitiesAdminService.createSport(dto);
  }

  @Patch('sports/:id')
  @ApiOperation({ summary: 'UC-14: Rename, retire or reopen a sport' })
  updateSport(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateSportSchema)) dto: UpdateSportDto,
  ) {
    return this.facilitiesAdminService.updateSport(id, dto);
  }

  @Get('courts')
  @ApiOperation({ summary: 'UC-14: List every court, retired ones included' })
  listFacilities() {
    return this.facilitiesAdminService.listFacilities();
  }

  @Post('courts')
  @ApiOperation({ summary: 'UC-14: Create a court or pool session' })
  createFacility(@Body(new ZodValidationPipe(createFacilitySchema)) dto: CreateFacilityDto) {
    return this.facilitiesAdminService.createFacility(dto);
  }

  @Patch('courts/:id')
  @ApiOperation({ summary: 'UC-14, UC-15: Edit a court or change its status' })
  updateFacility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateFacilitySchema)) dto: UpdateFacilityDto,
  ) {
    return this.facilitiesAdminService.updateFacility(id, dto);
  }

  @Get('maintenance')
  @ApiOperation({ summary: 'UC-15: List current and upcoming maintenance' })
  listMaintenance() {
    return this.facilitiesAdminService.listMaintenance();
  }

  @Post('maintenance')
  @ApiOperation({
    summary: 'UC-15: Close a court for maintenance; 409 with booking codes unless confirmConflicts',
  })
  createMaintenance(
    @Body(new ZodValidationPipe(createMaintenanceSchema)) dto: CreateMaintenanceDto,
  ) {
    return this.facilitiesAdminService.createMaintenance(dto);
  }

  @Delete('maintenance/:id')
  @ApiOperation({ summary: 'UC-15: Remove a maintenance block' })
  removeMaintenance(@Param('id', ParseUUIDPipe) id: string) {
    return this.facilitiesAdminService.removeMaintenance(id);
  }
}
