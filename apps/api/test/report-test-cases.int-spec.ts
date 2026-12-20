import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../src/modules/auth/auth.service';
import { BookingsService } from '../src/modules/bookings/bookings.service';
import { SlotService } from '../src/modules/bookings/slot.service';
import { PaymentConfirmationService } from '../src/modules/payments/payment-confirmation.service';
import { PayosService } from '../src/modules/payments/payos.service';
import { StaffPosService } from '../src/modules/staff-pos/staff-pos.service';
import { TournamentsService } from '../src/modules/tournaments/tournaments.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** The test cases of Table 4.3 in the report (TC-01 to TC-09). Use a disposable database. */
describe('report test cases (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const config = new ConfigService();
  const payos = new PayosService(config);
  jest.spyOn(payos, 'isConfigured').mockReturnValue(false);
  const slots = new SlotService(prisma, config);
  const bookings = new BookingsService(
    prisma,
    config,
    slots,
    payos,
    new PaymentConfirmationService(prisma),
  );
  const auth = new AuthService(prisma, new JwtService({ secret: 'test-secret' }));
  const pos = new StaffPosService(prisma, slots);
  const tournaments = new TournamentsService(prisma);
  const run = `tc${Date.now()}`;

  const date = (offset: number) =>
    new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
  const nextSaturday = () => {
    for (let i = 3; ; i++) if (new Date(`${date(i)}T00:00:00Z`).getUTCDay() === 6) return date(i);
  };
  const slot = (facilityId: string, hour: number, quantity = 1) => ({
    facilityId,
    startTime: `${String(hour).padStart(2, '0')}:00`,
    endTime: `${String(hour + 1).padStart(2, '0')}:00`,
    quantity,
  });

  let sportId: string;
  let courtId: string;
  let poolId: string;

  const user = (suffix: string, extra: object = {}) =>
    prisma.user.create({
      data: {
        fullName: 'TC',
        email: `${run}-${suffix}@example.test`,
        phone: `${run}-${suffix}`,
        passwordHash: 'x',
        ...extra,
      },
    });

  async function sport(name: string, bookingUnit: 'COURT' | 'LANE_SESSION') {
    const created = await prisma.sportCategory.create({
      data: { name: `${run}-${name}`, slug: `${run}-${name}`, bookingUnit },
    });
    await prisma.pricingRule.createMany({
      data: (['WEEKDAY', 'WEEKEND'] as const).flatMap((dayType) => [
        {
          sportId: created.id,
          dayType,
          timeSlotTier: 'REGULAR' as const,
          startTime: '00:00',
          endTime: '17:00',
          pricePerHour: 100_000,
          depositRate: 0.3,
        },
        {
          sportId: created.id,
          dayType,
          timeSlotTier: 'PEAK' as const,
          startTime: '17:00',
          endTime: '23:00',
          pricePerHour: dayType === 'WEEKEND' ? 200_000 : 150_000,
          depositRate: 0.5,
        },
      ]),
    });
    return created.id;
  }
  const facility = async (sportOf: string, code: string, maxCapacity = 1) =>
    (
      await prisma.facility.create({
        data: {
          sportId: sportOf,
          name: code,
          code: `${run}-${code}`,
          maxCapacity,
          openTime: '00:00',
          closeTime: '23:00',
        },
      })
    ).id;

  async function paid(memberId: string, on: string, hour: number, court = courtId) {
    const held = await bookings.hold(memberId, { date: on, slots: [slot(court, hour)] });
    return (await bookings.confirm(memberId, { bookingId: held.id, pointsToRedeem: 0 })).booking;
  }

  beforeAll(async () => {
    await prisma.$connect();
    sportId = await sport('court', 'COURT');
    courtId = await facility(sportId, 'C1');
    poolId = await facility(await sport('pool', 'LANE_SESSION'), 'P1', 3);
  });
  afterAll(() => prisma.$disconnect());

  it('TC-01 rejects a duplicate registration', async () => {
    const dto = {
      fullName: 'Dup',
      email: `${run}@dup.test`,
      phone: `09${String(Date.now()).slice(-8)}`,
      password: 'PlayZone@2026',
      confirmPassword: 'PlayZone@2026',
    };
    await auth.register(dto);
    await expect(auth.register(dto)).rejects.toThrow('already registered');
    expect(await prisma.user.count({ where: { email: dto.email } })).toBe(1);
  });

  it('TC-02 rejects a locked account', async () => {
    const locked = await user('locked', {
      status: 'LOCKED',
      passwordHash: await bcrypt.hash('PlayZone@2026', 4),
    });
    await expect(
      auth.login({ identifier: locked.email, password: 'PlayZone@2026' }),
    ).rejects.toThrow('Account is locked');
  });

  it('TC-03 prices a weekend peak slot with a voucher and confirms it', async () => {
    const member = await user('peak');
    const code = `V${Date.now()}`;
    await prisma.promotionVoucher.create({
      data: {
        code,
        description: 'tc',
        discountType: 'FIXED_AMOUNT',
        discountValue: 20_000,
        validFrom: new Date(Date.now() - 86_400_000),
        validTo: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    const held = await bookings.hold(member.id, {
      date: nextSaturday(),
      slots: [slot(courtId, 18)],
    });
    const { booking } = await bookings.confirm(member.id, {
      bookingId: held.id,
      pointsToRedeem: 0,
      voucherCode: code,
    });
    expect(booking.status).toBe('CONFIRMED');
    const row = await prisma.booking.findUniqueOrThrow({ where: { id: held.id } });
    expect([
      row.facilitySubtotal,
      row.discountAmount,
      row.totalAmount,
      row.depositRequired,
    ]).toEqual([200_000, 20_000, 180_000, 90_000]);
  });

  it('TC-04 lets only one of two simultaneous requests take a slot', async () => {
    const [a, b] = [await user('a'), await user('b')];
    const request = slot(courtId, 9);
    const on = date(4);
    const results = await Promise.allSettled(
      [a, b].map((m) => bookings.hold(m.id, { date: on, slots: [request] })),
    );
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(failed.reason.getStatus()).toBe(409);
  });

  it('TC-05 frees an expired hold', async () => {
    const [a, b] = [await user('e1'), await user('e2')];
    const on = date(5);
    const held = await bookings.hold(a.id, { date: on, slots: [slot(courtId, 9)] });
    await prisma.booking.update({
      where: { id: held.id },
      data: { lockExpiresAt: new Date(Date.now() - 1000) },
    });
    await expect(
      bookings.hold(b.id, { date: on, slots: [slot(courtId, 9)] }),
    ).resolves.toMatchObject({ status: 'LOCKED' });
  });

  it('TC-06 fills a pool session to capacity and no further', async () => {
    const [a, b] = [await user('p1'), await user('p2')];
    const on = date(6);
    await bookings.hold(a.id, { date: on, slots: [slot(poolId, 9, 3)] });
    await expect(
      bookings.hold(b.id, { date: on, slots: [slot(poolId, 9, 1)] }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('TC-07 refunds an early cancellation and keeps a late deposit', async () => {
    const member = await user('cancel');
    const early = await paid(member.id, date(7), 9);
    await bookings.cancel(member.id, early.id, false);
    expect(await prisma.payment.count({ where: { bookingId: early.id, type: 'REFUND' } })).toBe(1);

    const soon = new Date(Date.now() + 9 * 3_600_000).toISOString();
    const late = await prisma.booking.create({
      data: {
        bookingCode: `${run}-late`,
        customerId: member.id,
        status: 'CONFIRMED',
        slots: {
          create: {
            facilityId: courtId,
            bookingDate: new Date(`${soon.slice(0, 10)}T00:00:00Z`),
            startTime: `${soon.slice(11, 13)}:00`,
            endTime: `${soon.slice(11, 13)}:59`,
            unitPrice: 100_000,
          },
        },
        payments: {
          create: { type: 'DEPOSIT', method: 'BANK_TRANSFER', status: 'PAID', amount: 30_000 },
        },
      },
    });
    await expect(bookings.cancel(member.id, late.id, false)).rejects.toThrow(
      'forfeits the deposit',
    );
    await expect(bookings.cancel(member.id, late.id, true)).resolves.toMatchObject({
      status: 'CANCELLED',
    });
    expect(await prisma.payment.count({ where: { bookingId: late.id, type: 'REFUND' } })).toBe(0);
  });

  it('TC-08 checks in, adds items, checks out and awards points', async () => {
    const member = await user('pos');
    const booking = await prisma.booking.create({
      data: {
        bookingCode: `${run}-pos`,
        customerId: member.id,
        status: 'CONFIRMED',
        facilitySubtotal: 100_000,
        totalAmount: 100_000,
        slots: {
          create: {
            facilityId: courtId,
            bookingDate: new Date(`${date(0)}T00:00:00Z`),
            startTime: '01:00',
            endTime: '02:00',
            unitPrice: 100_000,
          },
        },
        payments: { create: { type: 'DEPOSIT', method: 'CASH', status: 'PAID', amount: 30_000 } },
      },
    });
    const addon = (name: string, unitPrice: number) =>
      prisma.addonService.create({
        data: { name: `${run}-${name}`, category: 'TC', unitPrice, unit: 'item' },
      });
    const water = await addon('water', 10_000);
    const racket = await addon('racket', 50_000);
    await pos.checkIn(booking.id);
    await pos.upsertAddon(booking.id, { addonId: water.id, quantity: 2 });
    await pos.upsertAddon(booking.id, { addonId: racket.id, quantity: 1 });
    const { invoice, earnedPoints } = await pos.checkout(booking.id, { paymentMethod: 'CASH' });
    expect([
      invoice.addonTotal,
      invoice.grandTotal,
      invoice.depositPaid,
      invoice.finalPaid,
    ]).toEqual([70_000, 170_000, 30_000, 140_000]);
    expect(earnedPoints).toBe(17);
  });

  it('TC-09 refuses a tournament over a confirmed booking', async () => {
    const member = await user('tour');
    const on = date(9);
    const booked = await paid(member.id, on, 10);
    const attempt = tournaments.create({
      sportId,
      title: 'TC cup',
      organizerName: 'TC',
      organizerPhone: '0900000000',
      startDate: on,
      endDate: on,
      startTime: '09:00',
      endTime: '12:00',
      facilityIds: [courtId],
      registrationFee: 0,
      maxParticipants: 8,
    } as never);
    await expect(attempt).rejects.toThrow(booked.bookingCode);
    expect(await prisma.tournament.count({ where: { title: 'TC cup', sportId } })).toBe(0);
  });
});
