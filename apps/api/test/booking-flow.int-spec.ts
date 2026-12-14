import { ConfigService } from '@nestjs/config';
import { SlotService } from '../src/modules/bookings/slot.service';
import { PaymentConfirmationService } from '../src/modules/payments/payment-confirmation.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('slot holding and payment confirmation (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const slots = new SlotService(prisma, new ConfigService());
  const payments = new PaymentConfirmationService(prisma);
  const run = `it-${Date.now()}`;

  let memberId: string;
  let courtId: string;
  let poolId: string;
  let dayOffset = 7;

  /** A fresh future date per test, so tests never share a slot. */
  const nextDate = () => new Date(Date.now() + dayOffset++ * 86_400_000).toISOString().slice(0, 10);

  async function createFacility(suffix: string, unit: 'COURT' | 'LANE_SESSION', capacity: number) {
    const sport = await prisma.sportCategory.create({
      data: { name: `${run}-${suffix}`, slug: `${run}-${suffix}`, bookingUnit: unit },
    });
    await prisma.pricingRule.createMany({
      data: (['WEEKDAY', 'WEEKEND'] as const).map((dayType) => ({
        sportId: sport.id,
        dayType,
        timeSlotTier: 'REGULAR' as const,
        startTime: '06:00',
        endTime: '22:00',
        pricePerHour: 100_000,
      })),
    });
    const facility = await prisma.facility.create({
      data: { sportId: sport.id, name: suffix, code: `${run}-${suffix}`, maxCapacity: capacity },
    });
    return facility.id;
  }

  const request = (facilityId: string, date: string, quantity = 1, hour = 9) => ({
    facilityId,
    date,
    startTime: `${String(hour).padStart(2, '0')}:00`,
    endTime: `${String(hour + 1).padStart(2, '0')}:00`,
    quantity,
  });

  async function payFor(bookingId: string, amount: number) {
    const orderCode = BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000));
    await prisma.payment.create({
      data: { bookingId, type: 'DEPOSIT', method: 'PAYOS_QR', amount, orderCode },
    });
    return orderCode;
  }

  const expire = (bookingId: string) =>
    prisma.booking.update({
      where: { id: bookingId },
      data: { lockExpiresAt: new Date(Date.now() - 1000) },
    });

  beforeAll(async () => {
    await prisma.$connect();
    const member = await prisma.user.create({
      data: {
        fullName: 'Integration Member',
        email: `${run}@example.test`,
        phone: run,
        passwordHash: 'not-used',
      },
    });
    memberId = member.id;
    courtId = await createFacility('court', 'COURT', 1);
    poolId = await createFacility('pool', 'LANE_SESSION', 20);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('lets only one of two simultaneous requests hold the same court', async () => {
    const slot = request(courtId, nextDate());
    const results = await Promise.allSettled([
      slots.holdSlot(memberId, slot),
      slots.holdSlot(memberId, slot),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('frees the slot once the hold expires', async () => {
    const slot = request(courtId, nextDate());
    const first = await slots.holdSlot(memberId, slot);
    await expire(first.id);
    await expect(slots.holdSlot(memberId, slot)).resolves.toBeDefined();
  });

  it('fills a pool session up to capacity and no further', async () => {
    const date = nextDate();
    await slots.holdSlot(memberId, request(poolId, date, 15));
    await expect(slots.holdSlot(memberId, request(poolId, date, 6))).rejects.toThrow('5 places');
    await expect(slots.holdSlot(memberId, request(poolId, date, 5))).resolves.toBeDefined();
  });

  it('does not add back-to-back pool bookings together', async () => {
    const date = nextDate();
    await slots.holdSlot(memberId, request(poolId, date, 12, 9));
    await slots.holdSlot(memberId, request(poolId, date, 12, 10));
    await expect(
      slots.holdSlot(memberId, { ...request(poolId, date, 8), endTime: '11:00' }),
    ).resolves.toBeDefined();
  });

  it('confirms a booking paid in time, once', async () => {
    const booking = await slots.holdSlot(memberId, request(courtId, nextDate()));
    const orderCode = await payFor(booking.id, booking.depositRequired);
    const received = { orderCode, amount: booking.depositRequired, reference: 'ref' };

    await expect(payments.confirm(received)).resolves.toBe('CONFIRMED');
    await expect(payments.confirm(received)).resolves.toBe('IGNORED');
    const saved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(saved.status).toBe('CONFIRMED');
  });

  it('does not confirm when the amount is wrong', async () => {
    const booking = await slots.holdSlot(memberId, request(courtId, nextDate()));
    const orderCode = await payFor(booking.id, booking.depositRequired);

    await expect(payments.confirm({ orderCode, amount: 1000, reference: 'ref' })).resolves.toBe(
      'AMOUNT_MISMATCH',
    );
    const saved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(saved.status).toBe('LOCKED');
  });

  it('records a late payment for refund instead of double-booking', async () => {
    const slot = request(courtId, nextDate());
    const late = await slots.holdSlot(memberId, slot);
    const orderCode = await payFor(late.id, late.depositRequired);
    await expire(late.id);
    await slots.holdSlot(memberId, slot);

    await expect(
      payments.confirm({ orderCode, amount: late.depositRequired, reference: 'ref' }),
    ).resolves.toBe('REFUND_REQUIRED');
    const saved = await prisma.booking.findUniqueOrThrow({
      where: { id: late.id },
      include: { payments: true },
    });
    expect(saved.status).toBe('EXPIRED');
    expect(saved.payments[0].status).toBe('PAID');
    expect(saved.payments[0].failureReason).toContain('LATE_PAYMENT');
  });
});
