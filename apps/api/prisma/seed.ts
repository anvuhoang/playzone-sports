import { PrismaClient, BookingUnit, DayType, TimeSlotTier, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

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
  const defaultPasswordHash = await bcrypt.hash('PlayZone@2026', 10);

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

  // 3. 7 Sport Categories (per Chapter 1 & 2 docs)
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

    // Seed sample facility for each sport
    const isSwimming = s.slug === 'swimming';
    await prisma.facility.upsert({
      where: { code: `${s.slug.toUpperCase()}-01` },
      update: {},
      create: {
        sportId: sport.id,
        name: isSwimming ? 'Olympic Pool Session (25m)' : `${s.name} Court 01`,
        code: `${s.slug.toUpperCase()}-01`,
        tier: 'Standard',
        maxCapacity: isSwimming ? 20 : 1,
        openTime: '06:00',
        closeTime: '22:00',
      },
    });

    // Regular and peak pricing for weekdays and weekends (sample prices).
    const prices = {
      [DayType.WEEKDAY]: isSwimming ? [50000, 70000] : [100000, 150000],
      [DayType.WEEKEND]: isSwimming ? [60000, 80000] : [120000, 180000],
    };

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
          where: { sportId: sport.id, dayType, timeSlotTier: band.timeSlotTier },
        });
        if (!existing) {
          await prisma.pricingRule.create({ data: { sportId: sport.id, dayType, ...band } });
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
