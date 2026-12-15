import { DayType, TimeSlotTier } from '@playzone/shared';
import { PricingRulesService } from '../src/modules/facilities/pricing-rules.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('pricing rules (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const service = new PricingRulesService(prisma);
  const run = Date.now();
  const createdIds: string[] = [];
  let sportId: string;

  beforeAll(async () => {
    await prisma.$connect();
    const sport = await prisma.sportCategory.findUniqueOrThrow({
      where: { slug: 'badminton' },
    });
    sportId = sport.id;
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.pricingRule.deleteMany({ where: { id: { in: createdIds } } });
    }
    await prisma.$disconnect();
  });

  it('creates, prevents overlaps, edits, and disables pricing rules without changing bookings', async () => {
    const tier = `UC16-Test-${run}`;

    const first = await service.createRule({
      sportId,
      facilityTier: tier,
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.REGULAR,
      startTime: '06:00',
      endTime: '17:00',
      pricePerHour: 110000,
      depositRate: 0.3,
    });
    createdIds.push(first.id);

    // Overlapping range on the same sport + tier + dayType must fail with 409.
    await expect(
      service.createRule({
        sportId,
        facilityTier: tier,
        dayType: DayType.WEEKDAY,
        timeSlotTier: TimeSlotTier.PEAK,
        startTime: '16:00',
        endTime: '22:00',
        pricePerHour: 160000,
        depositRate: 0.5,
      }),
    ).rejects.toMatchObject({ status: 409 });

    // Adjacent non-overlapping band succeeds.
    const second = await service.createRule({
      sportId,
      facilityTier: tier,
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.PEAK,
      startTime: '17:00',
      endTime: '22:00',
      pricePerHour: 160000,
      depositRate: 0.5,
    });
    createdIds.push(second.id);

    // Editing price succeeds; existing BookingSlots keep their own snapshotted unitPrice.
    const existingSlot = await prisma.bookingSlot.findFirst();
    const updated = await service.updateRule(first.id, { pricePerHour: 125000, depositRate: 0.35 });
    expect(updated.pricePerHour).toBe(125000);
    expect(updated.depositRate).toBe(0.35);

    if (existingSlot) {
      const refetched = await prisma.bookingSlot.findUniqueOrThrow({
        where: { id: existingSlot.id },
      });
      expect(refetched.unitPrice).toBe(existingSlot.unitPrice);
    }

    // Disabling frees the range for a replacement rule.
    const disabled = await service.disableRule(first.id);
    expect(disabled.isActive).toBe(false);

    const replacement = await service.createRule({
      sportId,
      facilityTier: tier,
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.REGULAR,
      startTime: '06:00',
      endTime: '17:00',
      pricePerHour: 130000,
      depositRate: 0.3,
    });
    createdIds.push(replacement.id);
    expect(replacement.isActive).toBe(true);
  });
});
