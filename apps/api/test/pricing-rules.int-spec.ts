import { DayType, TimeSlotTier } from '@playzone/shared';
import { PricingRulesService } from '../src/modules/facilities/pricing-rules.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('pricing rules (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const service = new PricingRulesService(prisma);
  const run = Date.now();
  let sportId: string;
  let facilityId: string;
  let userId: string;
  let bookingId: string;

  beforeAll(async () => {
    await prisma.$connect();
    const sport = await prisma.sportCategory.create({
      data: { name: `UC16-Sport-${run}`, slug: `uc16-sport-${run}` },
    });
    sportId = sport.id;

    const facility = await prisma.facility.create({
      data: {
        sportId,
        name: `UC16 Court ${run}`,
        code: `UC16-${run}`,
        tier: 'Standard',
      },
    });
    facilityId = facility.id;

    const user = await prisma.user.create({
      data: {
        fullName: 'UC16 Tester',
        email: `uc16-${run}@example.test`,
        phone: `0${String(run).slice(-9)}`,
        passwordHash: 'not-used',
      },
    });
    userId = user.id;

    const booking = await prisma.booking.create({
      data: {
        bookingCode: `PZ-UC16-${run}`,
        customerId: userId,
        status: 'CONFIRMED',
        facilitySubtotal: 110000,
        depositRequired: 33000,
        totalAmount: 110000,
        slots: {
          create: {
            facilityId,
            bookingDate: new Date('2026-12-20T00:00:00.000Z'),
            startTime: '08:00',
            endTime: '09:00',
            quantity: 1,
            unitPrice: 110000,
          },
        },
      },
    });
    bookingId = booking.id;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany({ where: { id: bookingId } });
    await prisma.pricingRule.deleteMany({ where: { sportId } });
    await prisma.facility.deleteMany({ where: { id: facilityId } });
    await prisma.sportCategory.deleteMany({ where: { id: sportId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('creates, prevents overlaps, edits, and disables pricing rules without changing bookings', async () => {
    const first = await service.createRule({
      sportId,
      facilityTier: 'Standard',
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.REGULAR,
      startTime: '06:00',
      endTime: '17:00',
      pricePerHour: 110000,
      depositRate: 0.3,
    });

    await expect(
      service.createRule({
        sportId,
        facilityTier: 'Standard',
        dayType: DayType.WEEKDAY,
        timeSlotTier: TimeSlotTier.PEAK,
        startTime: '16:00',
        endTime: '22:00',
        pricePerHour: 160000,
        depositRate: 0.5,
      }),
    ).rejects.toMatchObject({ status: 409 });

    await service.createRule({
      sportId,
      facilityTier: 'Standard',
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.PEAK,
      startTime: '17:00',
      endTime: '22:00',
      pricePerHour: 160000,
      depositRate: 0.5,
    });

    const updated = await service.updateRule(first.id, { pricePerHour: 125000, depositRate: 0.35 });
    expect(updated.pricePerHour).toBe(125000);
    expect(updated.depositRate).toBe(0.35);

    const existingBooking = await prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: { slots: true },
    });
    expect(existingBooking.facilitySubtotal).toBe(110000);
    expect(existingBooking.slots[0]?.unitPrice).toBe(110000);

    const disabled = await service.disableRule(first.id);
    expect(disabled.isActive).toBe(false);

    const replacement = await service.createRule({
      sportId,
      facilityTier: 'Standard',
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.REGULAR,
      startTime: '06:00',
      endTime: '17:00',
      pricePerHour: 130000,
      depositRate: 0.3,
    });
    expect(replacement.isActive).toBe(true);
  });
});
