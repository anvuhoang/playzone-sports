import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { FacilitiesService } from './facilities.service';

@ApiTags('Facilities (UC-03, UC-14)')
@Controller('facilities')
export class FacilitiesController {
  constructor(private readonly facilitiesService: FacilitiesService) {}

  @Get('sports')
  @ApiOperation({ summary: 'List active sport categories' })
  listSports() {
    return this.facilitiesService.listSports();
  }

  @Get()
  @ApiOperation({ summary: 'List courts and swimming lanes (optionally filtered by sportSlug)' })
  listFacilities(@Query('sportSlug') sportSlug?: string) {
    return this.facilitiesService.listFacilities(sportSlug);
  }
}
