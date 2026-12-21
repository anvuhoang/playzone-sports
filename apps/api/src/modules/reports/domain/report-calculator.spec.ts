import {
  BookingStatus,
  BookingUnit,
  FacilityStatus,
  PaymentMethod,
  PaymentType,
} from '@playzone/shared';
import {
  buildRevenueReportCsv,
  clipAndMergeIntervals,
  computeRevenueReport,
  resolveReportDateRange,
  toPdfAscii,
} from './report-calculator';

describe('report-calculator (UC-20)', () => {
  describe('resolveReportDateRange', () => {
    it('defaults to the last 7 calendar days in Asia/Ho_Chi_Minh (UTC+7)', () => {
      // 2026-12-15T17:30:00Z is 2026-12-16 00:30 +07:00 in Vietnam
      const now = new Date('2026-12-15T17:30:00.000Z');
      const range = resolveReportDateRange(undefined, undefined, now);

      expect(range.fromDate).toBe('2026-12-10');
      expect(range.toDate).toBe('2026-12-16');
      expect(range.dates).toHaveLength(7);
      expect(range.periodStartUtc.toISOString()).toBe('2026-12-09T17:00:00.000Z');
      expect(range.periodEndExclusiveUtc.toISOString()).toBe('2026-12-16T17:00:00.000Z');
    });
  });

  describe('clipAndMergeIntervals', () => {
    it('clips intervals to operating hours and merges overlapping maintenance blocks', () => {
      const merged = clipAndMergeIntervals(
        [
          [300, 480], // 05:00-08:00 -> clipped to 06:00-08:00 (360-480)
          [420, 540], // 07:00-09:00 -> merges to 06:00-09:00 (360-540)
          [600, 660], // 10:00-11:00
          [660, 720], // 11:00-12:00 -> touching, merges to 10:00-12:00 (600-720)
        ],
        360, // 06:00
        1320, // 22:00
      );

      expect(merged).toEqual([
        [360, 540],
        [600, 720],
      ]);
    });
  });

  describe('computeRevenueReport', () => {
    it('computes net revenue, forfeited deposits, and local UTC+7 day buckets', () => {
      const report = computeRevenueReport({
        fromDate: '2026-12-10',
        toDate: '2026-12-11',
        dates: ['2026-12-10', '2026-12-11'],
        sportFilter: null,
        generatedAt: new Date('2026-12-11T10:00:00.000Z'),
        sports: [
          {
            id: 'sport-badminton',
            name: 'Badminton',
            slug: 'badminton',
            bookingUnit: BookingUnit.COURT,
          },
        ],
        facilities: [
          {
            id: 'fac-1',
            sportId: 'sport-badminton',
            name: 'Court 1',
            maxCapacity: 1,
            openTime: '06:00',
            closeTime: '22:00',
            status: FacilityStatus.AVAILABLE,
          },
        ],
        maintenanceBlocks: [],
        bookingSlots: [
          {
            bookingId: 'b-completed',
            bookingStatus: BookingStatus.COMPLETED,
            facilityId: 'fac-1',
            sportId: 'sport-badminton',
            bookingDate: '2026-12-10',
            startTime: '18:00',
            endTime: '20:00',
            quantity: 1,
          },
          {
            // Cancelled bookings must NOT count in bookingCount or utilization
            bookingId: 'b-forfeited',
            bookingStatus: BookingStatus.CANCELLED,
            facilityId: 'fac-1',
            sportId: 'sport-badminton',
            bookingDate: '2026-12-11',
            startTime: '09:00',
            endTime: '10:00',
            quantity: 1,
          },
        ],
        payments: [
          // Completed booking: 100k deposit + 250k final settlement (incl. add-ons) on Dec 10 VN
          {
            id: 'p1',
            bookingId: 'b-completed',
            bookingCode: 'PZ-20261210-0001',
            bookingStatus: BookingStatus.COMPLETED,
            hasPaidRefund: false,
            customerName: 'Nguyen Van A',
            sportId: 'sport-badminton',
            sportName: 'Badminton',
            sportSlug: 'badminton',
            facilityName: 'Court 1',
            type: PaymentType.DEPOSIT,
            method: PaymentMethod.PAYOS_QR,
            amount: 100_000,
            paidAt: new Date('2026-12-10T03:00:00.000Z'), // 10:00 VN on Dec 10
          },
          {
            id: 'p2',
            bookingId: 'b-completed',
            bookingCode: 'PZ-20261210-0001',
            bookingStatus: BookingStatus.COMPLETED,
            hasPaidRefund: false,
            customerName: 'Nguyen Van A',
            sportId: 'sport-badminton',
            sportName: 'Badminton',
            sportSlug: 'badminton',
            facilityName: 'Court 1',
            type: PaymentType.FINAL_SETTLEMENT,
            method: PaymentMethod.CASH,
            amount: 250_000,
            paidAt: new Date('2026-12-10T13:00:00.000Z'), // 20:00 VN on Dec 10
          },
          // Late-cancelled (<24h) forfeited deposit paid at 18:30Z -> 01:30 +07:00 on Dec 11!
          {
            id: 'p3',
            bookingId: 'b-forfeited',
            bookingCode: 'PZ-20261211-0002',
            bookingStatus: BookingStatus.CANCELLED,
            hasPaidRefund: false,
            customerName: 'Tran Thi B',
            sportId: 'sport-badminton',
            sportName: 'Badminton',
            sportSlug: 'badminton',
            facilityName: 'Court 1',
            type: PaymentType.DEPOSIT,
            method: PaymentMethod.PAYOS_QR,
            amount: 60_000,
            paidAt: new Date('2026-12-10T18:30:00.000Z'), // 01:30 VN on Dec 11
          },
          // Cancelled >=24h with full refund: net 0, forfeited 0
          {
            id: 'p4',
            bookingId: 'b-refunded',
            bookingCode: 'PZ-20261211-0003',
            bookingStatus: BookingStatus.CANCELLED,
            hasPaidRefund: true,
            customerName: 'Le Van C',
            sportId: 'sport-badminton',
            sportName: 'Badminton',
            sportSlug: 'badminton',
            facilityName: 'Court 1',
            type: PaymentType.DEPOSIT,
            method: PaymentMethod.PAYOS_QR,
            amount: 80_000,
            paidAt: new Date('2026-12-11T02:00:00.000Z'),
          },
          {
            id: 'p5',
            bookingId: 'b-refunded',
            bookingCode: 'PZ-20261211-0003',
            bookingStatus: BookingStatus.CANCELLED,
            hasPaidRefund: true,
            customerName: 'Le Van C',
            sportId: 'sport-badminton',
            sportName: 'Badminton',
            sportSlug: 'badminton',
            facilityName: 'Court 1',
            type: PaymentType.REFUND,
            method: PaymentMethod.BANK_TRANSFER,
            amount: 80_000,
            paidAt: new Date('2026-12-11T04:00:00.000Z'),
          },
        ],
      });

      // Net = (100k + 250k + 60k + 80k) - 80k = 410k
      expect(report.summary.grossPaid).toBe(490_000);
      expect(report.summary.refundedAmount).toBe(80_000);
      expect(report.summary.netRevenue).toBe(410_000);
      expect(report.summary.forfeitedDeposits).toBe(60_000);
      expect(report.summary.bookingCount).toBe(1);

      expect(report.dailyRevenue).toEqual([
        {
          date: '2026-12-10',
          netRevenue: 350_000,
          grossPaid: 350_000,
          refundedAmount: 0,
          bookingCount: 1,
        },
        {
          date: '2026-12-11',
          netRevenue: 60_000,
          grossPaid: 140_000,
          refundedAmount: 80_000,
          bookingCount: 0,
        },
      ]);
    });

    it('implements exact COURT and LANE_SESSION utilization formulas excluding maintenance hours', () => {
      const report = computeRevenueReport({
        fromDate: '2026-12-15',
        toDate: '2026-12-15',
        dates: ['2026-12-15'],
        sportFilter: null,
        generatedAt: new Date('2026-12-15T10:00:00.000Z'),
        sports: [
          {
            id: 'sport-tennis',
            name: 'Tennis',
            slug: 'tennis',
            bookingUnit: BookingUnit.COURT,
          },
          {
            id: 'sport-swim',
            name: 'Swimming',
            slug: 'swimming',
            bookingUnit: BookingUnit.LANE_SESSION,
          },
        ],
        facilities: [
          {
            id: 'court-1',
            sportId: 'sport-tennis',
            name: 'Tennis 1',
            maxCapacity: 1,
            openTime: '06:00',
            closeTime: '16:00', // 10 open hours
            status: FacilityStatus.AVAILABLE,
          },
          {
            // Whole facility under maintenance -> 0 available hours
            id: 'court-maint',
            sportId: 'sport-tennis',
            name: 'Tennis 2',
            maxCapacity: 1,
            openTime: '06:00',
            closeTime: '16:00',
            status: FacilityStatus.MAINTENANCE,
          },
          {
            // Inactive facility -> ignored completely
            id: 'court-inactive',
            sportId: 'sport-tennis',
            name: 'Tennis 3',
            maxCapacity: 1,
            openTime: '06:00',
            closeTime: '16:00',
            status: FacilityStatus.INACTIVE,
          },
          {
            id: 'pool-1',
            sportId: 'sport-swim',
            name: '25m Pool',
            maxCapacity: 20,
            openTime: '06:00',
            closeTime: '16:00', // 10 open hours
            status: FacilityStatus.AVAILABLE,
          },
        ],
        maintenanceBlocks: [
          // 2h maintenance on court-1 (overlapping blocks 08:00-09:30 & 09:00-10:00 -> 2h total)
          // Net available on court-1 = 10 - 2 = 8h
          { facilityId: 'court-1', blockDate: '2026-12-15', startTime: '08:00', endTime: '09:30' },
          { facilityId: 'court-1', blockDate: '2026-12-15', startTime: '09:00', endTime: '10:00' },
          // 2h maintenance on pool-1 -> Net available = (10 - 2) * 20 = 160 swimmer-hours
          { facilityId: 'pool-1', blockDate: '2026-12-15', startTime: '12:00', endTime: '14:00' },
        ],
        bookingSlots: [
          // 4 booked hours on court-1 -> 4 / 8 = 50%
          {
            bookingId: 'b-t1',
            bookingStatus: BookingStatus.CONFIRMED,
            facilityId: 'court-1',
            sportId: 'sport-tennis',
            bookingDate: '2026-12-15',
            startTime: '10:00',
            endTime: '12:00',
            quantity: 1,
          },
          {
            bookingId: 'b-t2',
            bookingStatus: BookingStatus.CHECKED_IN,
            facilityId: 'court-1',
            sportId: 'sport-tennis',
            bookingDate: '2026-12-15',
            startTime: '14:00',
            endTime: '16:00',
            quantity: 1,
          },
          // LOCKED slot must be ignored
          {
            bookingId: 'b-locked',
            bookingStatus: BookingStatus.LOCKED,
            facilityId: 'court-1',
            sportId: 'sport-tennis',
            bookingDate: '2026-12-15',
            startTime: '06:00',
            endTime: '07:00',
            quantity: 1,
          },
          // 2 hours * 20 swimmers = 40 swimmer-hours on pool-1 -> 40 / 160 = 25%
          {
            bookingId: 'b-p1',
            bookingStatus: BookingStatus.COMPLETED,
            facilityId: 'pool-1',
            sportId: 'sport-swim',
            bookingDate: '2026-12-15',
            startTime: '14:00',
            endTime: '16:00',
            quantity: 20,
          },
        ],
        payments: [],
      });

      const tennis = report.utilizationBySport.find((s) => s.sportSlug === 'tennis')!;
      const swim = report.utilizationBySport.find((s) => s.sportSlug === 'swimming')!;

      expect(tennis.availableCapacityHours).toBe(8);
      expect(tennis.bookedCapacityHours).toBe(4);
      expect(tennis.utilizationPercent).toBe(50);

      expect(swim.availableCapacityHours).toBe(160);
      expect(swim.bookedCapacityHours).toBe(40);
      expect(swim.utilizationPercent).toBe(25);

      // Mixed overall: (4 + 40/20) / (8 + 8) = 6 / 16 = 37.5%
      expect(report.summary.utilizationPercent).toBe(37.5);
      // Peak hour is 14:00 and 15:00 (both court-1 and pool-1 are 100% full -> 100%)
      expect(report.peakHours.peakPercent).toBe(100);
      expect(report.peakHours.fromHour).toBe(14);
      expect(report.peakHours.toHour).toBe(16);
    });
  });

  describe('export format helpers', () => {
    it('builds UTF-8 BOM CSV matching report numbers and escaping special characters', () => {
      const report = computeRevenueReport({
        fromDate: '2026-12-15',
        toDate: '2026-12-15',
        dates: ['2026-12-15'],
        sportFilter: null,
        generatedAt: new Date('2026-12-15T10:00:00.000Z'),
        sports: [
          {
            id: 'sport-1',
            name: 'Badminton',
            slug: 'badminton',
            bookingUnit: BookingUnit.COURT,
          },
        ],
        facilities: [
          {
            id: 'fac-1',
            sportId: 'sport-1',
            name: 'Court "A", Hall 1',
            maxCapacity: 1,
            openTime: '06:00',
            closeTime: '22:00',
            status: FacilityStatus.AVAILABLE,
          },
        ],
        maintenanceBlocks: [],
        bookingSlots: [],
        payments: [
          {
            id: 'pay-1',
            bookingId: 'b-1',
            bookingCode: 'PZ-20261215-0001',
            bookingStatus: BookingStatus.CONFIRMED,
            hasPaidRefund: false,
            customerName: '=HYPERLINK("bad")',
            sportId: 'sport-1',
            sportName: 'Badminton',
            sportSlug: 'badminton',
            facilityName: 'Court "A", Hall 1',
            type: PaymentType.DEPOSIT,
            method: PaymentMethod.PAYOS_QR,
            amount: 120_000,
            paidAt: new Date('2026-12-15T05:00:00.000Z'),
          },
        ],
      });

      const csv = buildRevenueReportCsv(report);
      expect(csv.startsWith('\uFEFF')).toBe(true);
      expect(csv).toContain('Net Recognized Revenue (VND),120000');
      expect(csv).toContain('"Court ""A"", Hall 1"');
      expect(csv).toContain('"\'=HYPERLINK(""bad"")"');
    });

    it('transliterates Vietnamese text cleanly for PDF Helvetica font', () => {
      expect(toPdfAscii('Nguyễn Đặng Phương Thảo \u2014 Hồ bơi 25 m')).toBe(
        'Nguyen Dang Phuong Thao   Ho boi 25 m',
      );
    });
  });
});
