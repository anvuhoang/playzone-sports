import { ConfigService } from '@nestjs/config';
import { AvailabilityService } from '../src/modules/bookings/availability.service';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import { SlotService } from '../src/modules/bookings/slot.service';
import { PaymentConfirmationService } from '../src/modules/payments/payment-confirmation.service';
import { PayosService } from '../src/modules/payments/payos.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('member bookings (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const config = new ConfigService();
  const payos = new PayosService(config);
  jest.spyOn(payos, 'isConfigured').mockReturnValue(false);
  const service = new BookingsService(
    prisma,
    config,
    new SlotService(prisma, config),
    payos,
    new PaymentConfirmationService(prisma),
  );
  const availability = new AvailabilityService(prisma);
  const run = `mb-${Date.now()}`;

  let memberId: string;
  let otherId: string;
  let courtId: string;
  let secondCourtId: string;
  let voucherCode: string;
  let dayOffset = 5;

  const localDate = (offset: number) =>
    new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
  /** A fresh future date per test, so tests never share a slot. */
  const nextDate = () => localDate(dayOffset++);

  const slot = (facilityId: string, hour: number) => ({
    facilityId,
    startTime: `${String(hour).padStart(2, '0')}:00`,
    endTime: `${String(hour + 1).padStart(2, '0')}:00`,
    quantity: 1,
  });

  const hold = (date: string, hour = 9, facilityId = courtId) =>
    service.hold(memberId, { date, slots: [slot(facilityId, hour)] });

  async function book(date: string, hour = 9, discounts: { pointsToRedeem?: number } = {}) {
    const held = await hold(date, hour);
    const { booking } = await service.confirm(memberId, {
      bookingId: held.id,
      pointsToRedeem: 0,
      ...discounts,
    });
    return booking;
  }

  const member = () => prisma.user.findUniqueOrThrow({ where: { id: memberId } });

  beforeAll(async () => {
    await prisma.$connect();
    const createUser = (suffix: string) =>
      prisma.user.create({
        data: {
          fullName: 'Booking Tester',
          email: `${run}-${suffix}@example.test`,
          phone: `${run}-${suffix}`,
          passwordHash: 'not-used',
          loyaltyPoints: 500,
        },
      });
    memberId = (await createUser('a')).id;
    otherId = (await createUser('b')).id;

    const sport = await prisma.sportCategory.create({ data: { name: run, slug: run } });
    await prisma.pricingRule.createMany({
      data: (['WEEKDAY', 'WEEKEND'] as const).flatMap((dayType) => [
        {
          sportId: sport.id,
          dayType,
          timeSlotTier: 'REGULAR' as const,
          startTime: '06:00',
          endTime: '17:00',
          pricePerHour: 100_000,
          depositRate: 0.3,
        },
        {
          sportId: sport.id,
          dayType,
          timeSlotTier: 'PEAK' as const,
          startTime: '17:00',
          endTime: '22:00',
          pricePerHour: 200_000,
          depositRate: 0.5,
        },
      ]),
    });
    const createCourt = (suffix: string) =>
      prisma.facility.create({
        data: { sportId: sport.id, name: `Court ${suffix}`, code: `${run}-${suffix}` },
      });
    courtId = (await createCourt('1')).id;
    secondCourtId = (await createCourt('2')).id;

    voucherCode = `T${Date.now()}`;
    await prisma.promotionVoucher.create({
      data: {
        code: voucherCode,
        description: 'test',
        discountType: 'FIXED_AMOUNT',
        discountValue: 20_000,
        usageLimit: 1,
        validFrom: new Date(Date.now() - 86_400_000),
        validTo: new Date(Date.now() + 86_400_000),
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('shows a court as locked while held and booked once paid', async () => {
    const date = nextDate();
    const state = async () => {
      const { sports } = await availability.forDate(date);
      const facility = sports.flatMap((s) => s.facilities).find((f) => f.id === courtId)!;
      return facility.hours.find((hour) => hour.startTime === '09:00')!.state;
    };

    await expect(state()).resolves.toBe('AVAILABLE');
    const held = await hold(date);
    await expect(state()).resolves.toBe('LOCKED');
    await service.confirm(memberId, { bookingId: held.id, pointsToRedeem: 0 });
    await expect(state()).resolves.toBe('BOOKED');
  });

  it('releases the previous hold when the member chooses again', async () => {
    const date = nextDate();
    const first = await hold(date);
    await hold(date);
    await expect(service.detail(memberId, first.id)).resolves.toMatchObject({ status: 'EXPIRED' });
  });

  it('takes the voucher and the points once, when the deposit is paid', async () => {
    const before = (await member()).loyaltyPoints;
    const held = await hold(nextDate());
    const discounts = { voucherCode: voucherCode.toLowerCase(), pointsToRedeem: 10 };

    await expect(service.quote(memberId, held.id, discounts)).resolves.toMatchObject({
      voucherDiscount: 20_000,
      pointsDiscount: 10_000,
      netFacilityAmount: 70_000,
      depositRequired: 21_000,
    });
    expect((await member()).loyaltyPoints).toBe(before);

    const { booking } = await service.confirm(memberId, { bookingId: held.id, ...discounts });
    expect(booking).toMatchObject({ status: 'CONFIRMED', depositPaid: 21_000 });
    expect((await member()).loyaltyPoints).toBe(before - 10);
    await expect(
      prisma.promotionVoucher.findUniqueOrThrow({ where: { code: voucherCode } }),
    ).resolves.toMatchObject({ usedCount: 1 });
    await expect(
      service.confirm(memberId, { bookingId: held.id, pointsToRedeem: 0 }),
    ).rejects.toThrow('Booking has changed');

    // Cancelling well ahead gives the deposit, the voucher and the points back.
    const cancelled = await service.cancel(memberId, held.id, false);
    expect(cancelled.status).toBe('CANCELLED');
    expect((await member()).loyaltyPoints).toBe(before);
    await expect(
      prisma.payment.findFirst({ where: { bookingId: held.id, type: 'REFUND' } }),
    ).resolves.toMatchObject({ amount: 21_000, status: 'PAID' });
    await expect(
      prisma.promotionVoucher.findUniqueOrThrow({ where: { code: voucherCode } }),
    ).resolves.toMatchObject({ usedCount: 0 });
  });

  it('keeps the deposit of a late cancellation, only after the member agrees', async () => {
    const booking = await book(nextDate());
    // Move the booking to later today or early tomorrow, inside the 24-hour window.
    const soon = new Date(Date.now() + 7 * 3_600_000 + 3 * 3_600_000).toISOString();
    const hour = `${soon.slice(11, 13)}:00`;
    await prisma.bookingSlot.updateMany({
      where: { bookingId: booking.id },
      data: {
        bookingDate: new Date(`${soon.slice(0, 10)}T00:00:00.000Z`),
        startTime: hour,
        endTime: hour.replace(/^\d\d/, (h) => String(Number(h) + 1).padStart(2, '0')),
      },
    });

    await expect(service.cancel(memberId, booking.id, false)).rejects.toThrow('forfeits');
    await service.cancel(memberId, booking.id, true);
    await expect(
      prisma.payment.count({ where: { bookingId: booking.id, type: 'REFUND' } }),
    ).resolves.toBe(0);
  });

  it('hides a booking from other members', async () => {
    const booking = await book(nextDate());
    await expect(service.cancel(otherId, booking.id, true)).rejects.toThrow('Booking not found');
    await expect(service.detail(otherId, booking.id)).rejects.toThrow('Booking not found');
  });

  it('reschedules to a peak hour, collecting the difference and keeping a log', async () => {
    const booking = await book(nextDate(), 9);
    const date = nextDate();
    const move = { date, slots: [slot(secondCourtId, 18)] };

    await expect(
      service.reschedule(memberId, booking.id, { ...move, preview: true }),
    ).resolves.toMatchObject({ depositPaid: 30_000, extraDeposit: 70_000, totalAmount: 200_000 });
    expect((await service.detail(memberId, booking.id)).slots[0].startTime).toBe('09:00');

    const result = await service.reschedule(memberId, booking.id, { ...move, preview: false });
    expect(result.booking.slots).toMatchObject([{ date, startTime: '18:00' }]);
    expect(result.booking.depositPaid).toBe(100_000);
    await expect(
      prisma.bookingRescheduleLog.findFirst({ where: { bookingId: booking.id } }),
    ).resolves.toMatchObject({ priceDelta: 100_000 });
  });

  it('keeps the booking as it was when the new slot is taken', async () => {
    const date = nextDate();
    const booking = await book(date, 9);
    await prisma.booking.create({
      data: {
        bookingCode: `${run}-taken`,
        status: 'CONFIRMED',
        slots: {
          create: {
            facilityId: courtId,
            bookingDate: new Date(`${date}T00:00:00.000Z`),
            startTime: '11:00',
            endTime: '12:00',
            unitPrice: 100_000,
          },
        },
      },
    });

    await expect(
      service.reschedule(memberId, booking.id, {
        date,
        slots: [slot(courtId, 11)],
        preview: false,
      }),
    ).rejects.toThrow('already been booked');
    await expect(
      service.reschedule(memberId, booking.id, {
        date,
        slots: [slot(courtId, 12), slot(courtId, 13)],
        preview: false,
      }),
    ).rejects.toThrow('same number of hours');
    expect((await service.detail(memberId, booking.id)).slots[0].startTime).toBe('09:00');
  });

  it('confirms a PayOS payment by asking PayOS, without the webhook', async () => {
    const configured = jest.spyOn(payos, 'isConfigured').mockReturnValue(true);
    const create = jest.spyOn(payos, 'createPaymentLink').mockResolvedValue({
      paymentLinkId: `${run}-link`,
      checkoutUrl: 'https://pay.example.test/checkout',
      qrCode: 'qr',
    } as Awaited<ReturnType<PayosService['createPaymentLink']>>);
    const status = jest.spyOn(payos, 'getPaymentLink');
    const answer = (state: string, amountPaid: number) =>
      status.mockResolvedValue({
        status: state,
        amountPaid,
        transactions: [],
      } as unknown as Awaited<ReturnType<PayosService['getPaymentLink']>>);

    try {
      answer('PENDING', 0);
      const held = await hold(nextDate());
      const { checkoutUrl } = await service.confirm(memberId, {
        bookingId: held.id,
        pointsToRedeem: 0,
      });
      expect(checkoutUrl).toBe('https://pay.example.test/checkout');
      expect(create.mock.calls[0][0].description).toHaveLength(9);
      await expect(service.detail(memberId, held.id)).resolves.toMatchObject({ status: 'LOCKED' });

      answer('PAID', 30_000);
      await expect(service.detail(memberId, held.id)).resolves.toMatchObject({
        status: 'CONFIRMED',
        depositPaid: 30_000,
      });
    } finally {
      configured.mockReturnValue(false);
      create.mockRestore();
      status.mockRestore();
    }
  });

  it('lists upcoming bookings and history apart', async () => {
    const upcoming = await service.list(memberId, { scope: 'upcoming', page: 1, limit: 2 });
    expect(upcoming.items).toHaveLength(2);
    expect(upcoming.meta.total).toBeGreaterThan(2);
    const history = await service.list(memberId, { scope: 'history', page: 1, limit: 50 });
    expect(history.items.every((booking) => booking.status === 'CANCELLED')).toBe(true);
  });
});
