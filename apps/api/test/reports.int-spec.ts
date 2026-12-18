import { BookingUnit, PaymentType } from '@playzone/shared';
import { ReportsExportService } from '../src/modules/reports/reports-export.service';
import { ReportsService } from '../src/modules/reports/reports.service';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Self-contained UC-20 PostgreSQL integration test.
 * Creates its own isolated sports, facilities, maintenance blocks, bookings, and payments
 * so it passes on an empty migrated database in CI (without running `pnpm db:seed`).
 */
describe('ReportsService UC-20 revenue and utilization (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const reportsService = new ReportsService(prisma);
  const reportsExportService = new ReportsExportService();
  const run = `it-rep-${Date.now()}`;
  const reportDate = '2026-07-15';
  const reportDateDb = new Date(`${reportDate}T00:00:00.000Z`);

  let memberId: string;
  let courtSportId: string;
  let poolSportId: string;
  let courtId: string;
  let inactiveCourtId: string;
  let poolId: string;
  const bookingIds: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();

    const member = await prisma.user.create({
      data: {
        fullName: 'Report Test Member',
        email: `${run}@example.test`,
        phone: `09${String(Date.now()).slice(-8)}`,
        passwordHash: 'not-used',
      },
    });
    memberId = member.id;

    const courtSport = await prisma.sportCategory.create({
      data: {
        name: `Court Sport ${run}`,
        slug: `${run}-court`,
        bookingUnit: BookingUnit.COURT,
      },
    });
    courtSportId = courtSport.id;

    const poolSport = await prisma.sportCategory.create({
      data: {
        name: `Pool Sport ${run}`,
        slug: `${run}-pool`,
        bookingUnit: BookingUnit.LANE_SESSION,
      },
    });
    poolSportId = poolSport.id;

    const court = await prisma.facility.create({
      data: {
        sportId: courtSportId,
        name: 'Test Court 1',
        code: `${run}-C1`,
        maxCapacity: 1,
        openTime: '06:00',
        closeTime: '16:00', // 10h open
        status: 'AVAILABLE',
      },
    });
    courtId = court.id;

    const inactiveCourt = await prisma.facility.create({
      data: {
        sportId: courtSportId,
        name: 'Inactive Court',
        code: `${run}-C2`,
        maxCapacity: 1,
        openTime: '06:00',
        closeTime: '16:00',
        status: 'INACTIVE',
      },
    });
    inactiveCourtId = inactiveCourt.id;

    const pool = await prisma.facility.create({
      data: {
        sportId: poolSportId,
        name: 'Test 25m Pool',
        code: `${run}-P1`,
        maxCapacity: 20,
        openTime: '06:00',
        closeTime: '16:00', // 10h open
        status: 'AVAILABLE',
      },
    });
    poolId = pool.id;

    // 2h maintenance block on court -> 8h available
    await prisma.facilityBlock.create({
      data: {
        facilityId: courtId,
        reason: 'MAINTENANCE',
        blockDate: reportDateDb,
        startTime: '08:00',
        endTime: '10:00',
        note: 'Floor repaint',
      },
    });

    // 1. Completed court booking: 2h (10:00-12:00), 100k deposit + 200k final settlement = 300k
    const completedBooking = await prisma.booking.create({
      data: {
        bookingCode: `${run}-B1`,
        customerId: memberId,
        status: 'COMPLETED',
        facilitySubtotal: 250_000,
        addonSubtotal: 50_000,
        depositRequired: 100_000,
        totalAmount: 300_000,
        slots: {
          create: [
            {
              facilityId: courtId,
              bookingDate: reportDateDb,
              startTime: '10:00',
              endTime: '12:00',
              quantity: 1,
              unitPrice: 125_000,
            },
          ],
        },
        payments: {
          create: [
            {
              type: 'DEPOSIT',
              method: 'PAYOS_QR',
              status: 'PAID',
              amount: 100_000,
              paidAt: new Date(`${reportDate}T09:00:00.000+07:00`),
            },
            {
              type: 'FINAL_SETTLEMENT',
              method: 'CASH',
              status: 'PAID',
              amount: 200_000,
              paidAt: new Date(`${reportDate}T12:15:00.000+07:00`),
            },
            {
              // PENDING payment must NOT be counted
              type: 'FINAL_SETTLEMENT',
              method: 'PAYOS_QR',
              status: 'PENDING',
              amount: 999_000,
              paidAt: null,
            },
          ],
        },
      },
    });
    bookingIds.push(completedBooking.id);

    // 2. Late-cancelled (<24h) forfeited deposit: 60k retained, no REFUND
    const forfeitedBooking = await prisma.booking.create({
      data: {
        bookingCode: `${run}-B2`,
        customerId: memberId,
        status: 'CANCELLED',
        facilitySubtotal: 200_000,
        depositRequired: 60_000,
        totalAmount: 200_000,
        cancelledAt: new Date(`${reportDate}T13:00:00.000+07:00`),
        slots: {
          create: [
            {
              facilityId: courtId,
              bookingDate: reportDateDb,
              startTime: '14:00',
              endTime: '15:00',
              quantity: 1,
              unitPrice: 200_000,
            },
          ],
        },
        payments: {
          create: [
            {
              type: 'DEPOSIT',
              method: 'PAYOS_QR',
              status: 'PAID',
              amount: 60_000,
              paidAt: new Date(`${reportDate}T10:00:00.000+07:00`),
            },
          ],
        },
      },
    });
    bookingIds.push(forfeitedBooking.id);

    // 3. Early-cancelled (>=24h) refunded booking: 80k deposit - 80k refund = 0 net, 0 forfeited
    const refundedBooking = await prisma.booking.create({
      data: {
        bookingCode: `${run}-B3`,
        customerId: memberId,
        status: 'CANCELLED',
        facilitySubtotal: 160_000,
        depositRequired: 80_000,
        totalAmount: 160_000,
        cancelledAt: new Date(`${reportDate}T11:00:00.000+07:00`),
        slots: {
          create: [
            {
              facilityId: courtId,
              bookingDate: reportDateDb,
              startTime: '15:00',
              endTime: '16:00',
              quantity: 1,
              unitPrice: 160_000,
            },
          ],
        },
        payments: {
          create: [
            {
              type: 'DEPOSIT',
              method: 'PAYOS_QR',
              status: 'PAID',
              amount: 80_000,
              paidAt: new Date(`${reportDate}T08:00:00.000+07:00`),
            },
            {
              type: 'REFUND',
              method: 'BANK_TRANSFER',
              status: 'PAID',
              amount: 80_000,
              paidAt: new Date(`${reportDate}T11:00:00.000+07:00`),
            },
          ],
        },
      },
    });
    bookingIds.push(refundedBooking.id);

    // 4. Confirmed swimming session: 2h * 10 swimmers = 20 swimmer-hours out of 10h * 20 = 200 -> 10%
    const swimBooking = await prisma.booking.create({
      data: {
        bookingCode: `${run}-B4`,
        customerId: memberId,
        status: 'CONFIRMED',
        facilitySubtotal: 500_000,
        depositRequired: 150_000,
        totalAmount: 500_000,
        slots: {
          create: [
            {
              facilityId: poolId,
              bookingDate: reportDateDb,
              startTime: '14:00',
              endTime: '16:00',
              quantity: 10,
              unitPrice: 25_000,
            },
          ],
        },
        payments: {
          create: [
            {
              type: 'DEPOSIT',
              method: 'PAYOS_QR',
              status: 'PAID',
              amount: 150_000,
              paidAt: new Date(`${reportDate}T13:30:00.000+07:00`),
            },
          ],
        },
      },
    });
    bookingIds.push(swimBooking.id);
  });

  afterAll(async () => {
    await prisma.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.bookingSlot.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    await prisma.facilityBlock.deleteMany({ where: { facilityId: { in: [courtId, poolId] } } });
    await prisma.facility.deleteMany({
      where: { id: { in: [courtId, inactiveCourtId, poolId] } },
    });
    await prisma.sportCategory.deleteMany({ where: { id: { in: [courtSportId, poolSportId] } } });
    await prisma.user.deleteMany({ where: { id: memberId } });
    await prisma.$disconnect();
  });

  it('aggregates court net revenue, forfeited deposits, and maintenance-adjusted utilization', async () => {
    const report = await reportsService.getRevenueReport({
      fromDate: reportDate,
      toDate: reportDate,
      sportId: courtSportId,
    });

    // Net = 100k + 200k + 60k + 80k - 80k = 360k; Forfeited = 60k
    expect(report.summary.grossPaid).toBe(440_000);
    expect(report.summary.refundedAmount).toBe(80_000);
    expect(report.summary.netRevenue).toBe(360_000);
    expect(report.summary.forfeitedDeposits).toBe(60_000);
    expect(report.summary.bookingCount).toBe(1);
    // 2 booked hours / (10 open - 2 maintenance) = 25%
    expect(report.summary.availableCapacityHours).toBe(8);
    expect(report.summary.bookedCapacityHours).toBe(2);
    expect(report.summary.utilizationPercent).toBe(25);
    expect(report.recentPayments.some((p) => p.type === PaymentType.REFUND)).toBe(true);

    // Exports must match the same computed figures
    const [csv, xlsx, pdf] = await Promise.all([
      reportsExportService.export(report, 'csv'),
      reportsExportService.export(report, 'xlsx'),
      reportsExportService.export(report, 'pdf'),
    ]);
    expect(csv.buffer.toString('utf8')).toContain('Net Recognized Revenue (VND),360000');
    expect(xlsx.buffer.subarray(0, 2).toString('ascii')).toBe('PK');
    expect(pdf.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  it('computes capacity-based utilization for LANE_SESSION swimming pool', async () => {
    const report = await reportsService.getRevenueReport({
      fromDate: reportDate,
      toDate: reportDate,
      sportId: poolSportId,
    });

    expect(report.summary.netRevenue).toBe(150_000);
    expect(report.summary.bookingCount).toBe(1);
    // 2h * 10 swimmers / (10h * 20 capacity) = 20 / 200 = 10%
    expect(report.summary.bookedCapacityHours).toBe(20);
    expect(report.summary.availableCapacityHours).toBe(200);
    expect(report.summary.utilizationPercent).toBe(10);
  });
});
