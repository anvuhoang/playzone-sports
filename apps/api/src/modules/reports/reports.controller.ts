import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  ExportRevenueReportQueryDto,
  exportRevenueReportQuerySchema,
  RevenueReportQueryDto,
  revenueReportQuerySchema,
  UserRole,
} from '@playzone/shared';
import { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ReportsExportService } from './reports-export.service';
import { ReportsService } from './reports.service';

@ApiTags('Reports (UC-20)')
@ApiBearerAuth()
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly reportsExportService: ReportsExportService,
  ) {}

  @Get('top-members')
  @ApiOperation({ summary: 'UC-20: Members who paid the most this month' })
  getTopMembers() {
    return this.reportsService.getTopMembers();
  }

  @Get('revenue')
  @ApiOperation({
    summary: 'Get revenue, utilization, peak-hour demand, and recent payments (Admin — UC-20)',
  })
  @ApiQuery({ name: 'fromDate', required: false, example: '2026-12-09' })
  @ApiQuery({ name: 'toDate', required: false, example: '2026-12-15' })
  @ApiQuery({ name: 'sportSlug', required: false, example: 'badminton' })
  @ApiQuery({ name: 'sportId', required: false })
  getRevenueReport(
    @Query(new ZodValidationPipe(revenueReportQuerySchema)) query: RevenueReportQueryDto,
  ) {
    return this.reportsService.getRevenueReport(query);
  }

  @Get('revenue/export')
  @ApiOperation({
    summary: 'Export revenue and utilization report as CSV, Excel (.xlsx), or PDF (Admin — UC-20)',
  })
  @ApiProduces(
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/pdf',
  )
  @ApiQuery({ name: 'fromDate', required: false, example: '2026-12-09' })
  @ApiQuery({ name: 'toDate', required: false, example: '2026-12-15' })
  @ApiQuery({ name: 'sportSlug', required: false, example: 'badminton' })
  @ApiQuery({ name: 'sportId', required: false })
  @ApiQuery({ name: 'format', required: false, enum: ['csv', 'xlsx', 'pdf'], example: 'csv' })
  async exportRevenueReport(
    @Query(new ZodValidationPipe(exportRevenueReportQuerySchema))
    query: ExportRevenueReportQueryDto,
    @Res() res: Response,
  ) {
    const report = await this.reportsService.getRevenueReport(query);
    const exported = await this.reportsExportService.export(report, query.format);

    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(exported.buffer);
  }
}
