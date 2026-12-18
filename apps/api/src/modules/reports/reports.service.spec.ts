import { NotFoundException } from '@nestjs/common';
import { BookingUnit, PaymentMethod, PaymentType, RevenueReport, UserRole } from '@playzone/shared';
import ExcelJS from 'exceljs';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ReportsController } from './reports.controller';
import { ReportsExportService } from './reports-export.service';
import { ReportsService } from './reports.service';

const sampleReport: RevenueReport = {
  filters: {
    fromDate: '2026-12-10',
    toDate: '2026-12-12',
    days: 3,
    sportId: '11111111-1111-1111-1111-111111111111',
    sportSlug: 'badminton',
    sportName: 'Badminton',
  },
  generatedAt: '2026-12-12T10:00:00.000Z',
  summary: {
    netRevenue: 450_000,
    grossPaid: 500_000,
    refundedAmount: 50_000,
    forfeitedDeposits: 40_000,
    bookingCount: 3,
    utilizationPercent: 37.5,
    bookedCapacityHours: 18,
    availableCapacityHours: 48,
  },
  dailyRevenue: [
    {
      date: '2026-12-10',
      netRevenue: 150_000,
      grossPaid: 150_000,
      refundedAmount: 0,
      bookingCount: 1,
    },
    {
      date: '2026-12-11',
      netRevenue: 200_000,
      grossPaid: 250_000,
      refundedAmount: 50_000,
      bookingCount: 1,
    },
    {
      date: '2026-12-12',
      netRevenue: 100_000,
      grossPaid: 100_000,
      refundedAmount: 0,
      bookingCount: 1,
    },
  ],
  utilizationBySport: [
    {
      sportId: '11111111-1111-1111-1111-111111111111',
      sportName: 'Badminton',
      sportSlug: 'badminton',
      bookingUnit: BookingUnit.COURT,
      utilizationPercent: 37.5,
      bookedCapacityHours: 18,
      availableCapacityHours: 48,
      netRevenue: 450_000,
      bookingCount: 3,
    },
  ],
  demandByHour: [
    {
      hour: 18,
      label: '18:00',
      utilizationPercent: 75,
      bookedCapacityHours: 6,
      availableCapacityHours: 8,
    },
  ],
  peakHours: {
    fromHour: 18,
    toHour: 19,
    peakHour: 18,
    peakPercent: 75,
  },
  recentPayments: [
    {
      id: 'pay-1',
      bookingId: 'bk-1',
      bookingCode: 'PZ-20261212-0001',
      customerName: 'Nguyễn Đặng Minh Khôi',
      sportName: 'Badminton',
      sportSlug: 'badminton',
      facilityName: 'Sân 1',
      type: PaymentType.FINAL_SETTLEMENT,
      method: PaymentMethod.CASH,
      amount: 100_000,
      paidAt: '2026-12-12T08:00:00.000Z',
    },
  ],
};

describe('ReportsService & ReportsExportService (UC-20)', () => {
  it('restricts ReportsController to ADMIN role', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, ReportsController);
    expect(roles).toEqual([UserRole.ADMIN]);
  });

  it('throws NotFoundException when sportSlug does not exist', async () => {
    const prisma = {
      sportCategory: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;

    const service = new ReportsService(prisma);
    await expect(service.getRevenueReport({ sportSlug: 'unknown-sport' })).rejects.toThrow(
      NotFoundException,
    );
  });

  describe('ReportsExportService', () => {
    const exportService = new ReportsExportService();

    it('exports CSV with matching report figures and content headers', async () => {
      const file = await exportService.export(sampleReport, 'csv');

      expect(file.contentType).toBe('text/csv; charset=utf-8');
      expect(file.filename).toBe('playzone-revenue-2026-12-10-to-2026-12-12-badminton.csv');
      const content = file.buffer.toString('utf8');
      expect(content.startsWith('\uFEFF')).toBe(true);
      expect(content).toContain('Net Recognized Revenue (VND),450000');
      expect(content).toContain('Overall Utilization (%),37.5');
      expect(content).toContain('PZ-20261212-0001');
    });

    it('exports a readable multi-sheet Excel workbook whose values match the report', async () => {
      const file = await exportService.export(sampleReport, 'xlsx');

      expect(file.contentType).toBe(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      expect(file.filename).toBe('playzone-revenue-2026-12-10-to-2026-12-12-badminton.xlsx');
      // XLSX is a ZIP archive starting with PK
      expect(file.buffer.subarray(0, 2).toString('ascii')).toBe('PK');

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(file.buffer as unknown as ArrayBuffer);
      expect(workbook.worksheets.map((ws) => ws.name)).toEqual([
        'Summary',
        'Daily Revenue',
        'Sport Utilization',
        'Hourly Demand',
        'Latest Payments',
      ]);

      const summarySheet = workbook.getWorksheet('Summary')!;
      expect(summarySheet.getCell('B6').value).toBe(450_000);
      expect(summarySheet.getCell('B9').value).toBe(40_000);
      expect(summarySheet.getCell('B11').value).toBe(37.5);
    });

    it('exports a valid PDF document with %PDF header', async () => {
      const file = await exportService.export(sampleReport, 'pdf');

      expect(file.contentType).toBe('application/pdf');
      expect(file.filename).toBe('playzone-revenue-2026-12-10-to-2026-12-12-badminton.pdf');
      expect(file.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(file.buffer.length).toBeGreaterThan(1000);
    });
  });
});
