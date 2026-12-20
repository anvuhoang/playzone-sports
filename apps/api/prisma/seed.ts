import { PrismaClient, BookingUnit, DayType, TimeSlotTier, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { seedDemoData } from './demo-data';

const prisma = new PrismaClient();

const COURT_COUNT: Record<string, number> = {
  badminton: 6,
  pickleball: 4,
  tennis: 2,
  basketball: 2,
  volleyball: 2,
};

/** The courts of the complex. Mini-football pitches come in two sizes, which are priced apart. */
function facilitiesOf(slug: string, sportName: string) {
  if (slug === 'swimming') {
    return [{ name: 'Olympic Pool Session (25m)', tier: 'Standard', maxCapacity: 20 }];
  }
  if (slug === 'mini-football') {
    return [
      { pitch: 'A', tier: '5-a-side' },
      { pitch: 'B', tier: '5-a-side' },
      { pitch: 'C', tier: '7-a-side' },
      { pitch: 'D', tier: '7-a-side' },
    ].map(({ pitch, tier }) => ({ name: `${sportName} Pitch ${pitch}`, tier, maxCapacity: 1 }));
  }
  return Array.from({ length: COURT_COUNT[slug] }, (_, index) => ({
    name: `${sportName} Court ${String(index + 1).padStart(2, '0')}`,
    tier: 'Standard',
    maxCapacity: 1,
  }));
}

/** [regular, peak] price per hour in VND; for swimming, per swimmer. */
function pricesOf(slug: string, tier: string): Record<DayType, [number, number]> {
  if (slug === 'swimming') return { WEEKDAY: [50000, 70000], WEEKEND: [60000, 80000] };
  if (tier === '7-a-side') return { WEEKDAY: [200000, 300000], WEEKEND: [240000, 360000] };
  return { WEEKDAY: [100000, 150000], WEEKEND: [120000, 180000] };
}

async function main() {
  console.log('Seeding PlayZone database...');

  // 1. Membership Tiers
  const tiers = [
    { name: 'Standard', minPoints: 0, discountPercent: 0, pointMultiplier: 1.0 },
    { name: 'Silver', minPoints: 500, discountPercent: 5, pointMultiplier: 1.2 },
    { name: 'Gold', minPoints: 1500, discountPercent: 10, pointMultiplier: 1.5 },
    { name: 'Platinum', minPoints: 3000, discountPercent: 15, pointMultiplier: 2.0 },
  ];

  for (const tier of tiers) {
    await prisma.membershipTier.upsert({
      where: { name: tier.name },
      update: tier,
      create: tier,
    });
  }

  const standardTier = await prisma.membershipTier.findUniqueOrThrow({
    where: { name: 'Standard' },
  });

  // 2. Demo Accounts (Admin, Staff, Member)
  // The demo password is public, so a production database needs its own.
  if (process.env.NODE_ENV === 'production' && !process.env.SEED_PASSWORD) {
    throw new Error('Set SEED_PASSWORD before seeding a production database');
  }
  const defaultPasswordHash = await bcrypt.hash(process.env.SEED_PASSWORD || 'PlayZone@2026', 10);

  await prisma.user.upsert({
    where: { email: 'admin@playzone.vn' },
    update: {},
    create: {
      fullName: 'PlayZone Admin',
      email: 'admin@playzone.vn',
      phone: '0900000001',
      passwordHash: defaultPasswordHash,
      role: UserRole.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'staff@playzone.vn' },
    update: {},
    create: {
      fullName: 'Front-Desk Staff',
      email: 'staff@playzone.vn',
      phone: '0900000002',
      passwordHash: defaultPasswordHash,
      role: UserRole.STAFF,
    },
  });

  await prisma.user.upsert({
    where: { email: 'member@playzone.vn' },
    update: {},
    create: {
      fullName: 'Nguyen Van A',
      email: 'member@playzone.vn',
      phone: '0900000003',
      passwordHash: defaultPasswordHash,
      role: UserRole.MEMBER,
      membershipTierId: standardTier.id,
      loyaltyPoints: 120,
    },
  });

  // 3. 7 Sport Categories (per Chapter 1 & 2 docs), their courts and prices
  const sportsData = [
    { name: 'Badminton', slug: 'badminton', bookingUnit: BookingUnit.COURT },
    { name: 'Pickleball', slug: 'pickleball', bookingUnit: BookingUnit.COURT },
    { name: 'Mini-football', slug: 'mini-football', bookingUnit: BookingUnit.COURT },
    { name: 'Tennis', slug: 'tennis', bookingUnit: BookingUnit.COURT },
    { name: 'Basketball', slug: 'basketball', bookingUnit: BookingUnit.COURT },
    { name: 'Volleyball', slug: 'volleyball', bookingUnit: BookingUnit.COURT },
    { name: 'Swimming', slug: 'swimming', bookingUnit: BookingUnit.LANE_SESSION },
  ];

  for (const s of sportsData) {
    const sport = await prisma.sportCategory.upsert({
      where: { slug: s.slug },
      update: s,
      create: s,
    });

    // The code is the stable identity of a court, so seeding again never duplicates one.
    const facilities = facilitiesOf(s.slug, s.name);
    for (const [index, facility] of facilities.entries()) {
      const code = `${s.slug.toUpperCase()}-${String(index + 1).padStart(2, '0')}`;
      await prisma.facility.upsert({
        where: { code },
        update: facility,
        create: { sportId: sport.id, code, openTime: '06:00', closeTime: '22:00', ...facility },
      });
    }

    // Regular and peak pricing for weekdays and weekends, per facility tier (sample prices).
    for (const facilityTier of new Set(facilities.map((facility) => facility.tier))) {
      const prices = pricesOf(s.slug, facilityTier);
      for (const dayType of [DayType.WEEKDAY, DayType.WEEKEND]) {
        const [regularPrice, peakPrice] = prices[dayType];
        const bands = [
          {
            timeSlotTier: TimeSlotTier.REGULAR,
            startTime: '06:00',
            endTime: '17:00',
            pricePerHour: regularPrice,
            depositRate: 0.3,
          },
          {
            timeSlotTier: TimeSlotTier.PEAK,
            startTime: '17:00',
            endTime: '22:00',
            pricePerHour: peakPrice,
            depositRate: 0.5,
          },
        ];
        for (const band of bands) {
          const existing = await prisma.pricingRule.findFirst({
            where: { sportId: sport.id, facilityTier, dayType, timeSlotTier: band.timeSlotTier },
          });
          if (!existing) {
            await prisma.pricingRule.create({
              data: { sportId: sport.id, facilityTier, dayType, ...band },
            });
          }
        }
      }
    }
  }

  // 4. Add-on Counter Services (UC-11)
  const addons = [
    {
      name: 'Badminton Racket Rental',
      category: 'EQUIPMENT_RENTAL',
      unitPrice: 30000,
      unit: 'hour',
    },
    {
      name: 'Shuttlecock Tube (12 pcs)',
      category: 'EQUIPMENT_RENTAL',
      unitPrice: 180000,
      unit: 'tube',
    },
    { name: 'Mineral Water (500ml)', category: 'BEVERAGE', unitPrice: 10000, unit: 'bottle' },
    { name: 'Electrolyte Sports Drink', category: 'BEVERAGE', unitPrice: 20000, unit: 'bottle' },
  ];

  for (const addon of addons) {
    await prisma.addonService.upsert({
      where: { name: addon.name },
      update: addon,
      create: addon,
    });
  }

  // 5. Sample vouchers, bookings and tournaments
  await seedDemoData(prisma);

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
