/**
 * Sample vouchers, bookings and tournaments, so that the use cases that read them (cancel, check-in,
 * check-out, reports, tournament day) can be built before online booking works.
 *
 * Dates are counted from the day of the first seeding, and existing rows are never changed. For fresh
 * dates, reset the database and seed again.
 */
import { BookingSource, BookingStatus, PaymentMethod, PrismaClient } from '@prisma/client';

const DAY_MS = 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;

/** The calendar date `offset` days from today in Vietnam, as stored in a @db.Date column. */
function dateFromToday(offset: number): Date {
  const local = new Date(Date.now() + VN_OFFSET_MS + offset * DAY_MS);
  return new Date(`${local.toISOString().slice(0, 10)}T00:00:00.000Z`);
}

const hour = (value: number) => `${String(value).padStart(2, '0')}:00`;

interface DemoBooking {
  code: string;
  court: string;
  day: number;
  from: number;
  to: number;
  status: BookingStatus;
  walkIn?: { name: string; phone: string };
}

const BOOKINGS: DemoBooking[] = [
  { code: 'UPCOMING', court: 'BADMINTON-02', day: 3, from: 18, to: 20, status: 'CONFIRMED' },
  { code: 'LATER', court: 'TENNIS-01', day: 10, from: 8, to: 9, status: 'CONFIRMED' },
  { code: 'PLAYED', court: 'MINI-FOOTBALL-01', day: -7, from: 17, to: 18, status: 'COMPLETED' },
  { code: 'CANCELLED', court: 'SWIMMING-01', day: 5, from: 9, to: 10, status: 'CANCELLED' },
  { code: 'PLAYING', court: 'BADMINTON-01', day: 0, from: 10, to: 12, status: 'CHECKED_IN' },
  {
    code: 'ARRIVING',
    court: 'PICKLEBALL-01',
    day: 0,
    from: 19,
    to: 21,
    status: 'CONFIRMED',
    walkIn: { name: 'Tran Thi B', phone: '0912345678' },
  },
];

async function priceOfHour(prisma: PrismaClient, courtCode: string, date: Date, start: number) {
  const court = await prisma.facility.findUniqueOrThrow({ where: { code: courtCode } });
  const weekend = [0, 6].includes(date.getUTCDay());
  const rule = await prisma.pricingRule.findFirstOrThrow({
    where: {
      sportId: court.sportId,
      facilityTier: court.tier,
      dayType: weekend ? 'WEEKEND' : 'WEEKDAY',
      timeSlotTier: start >= 17 ? 'PEAK' : 'REGULAR',
    },
  });
  return { facilityId: court.id, price: rule.pricePerHour, depositRate: rule.depositRate };
}

async function seedBooking(prisma: PrismaClient, demo: DemoBooking, memberId: string) {
  const bookingCode = `PZ-DEMO-${demo.code}`;
  if (await prisma.booking.findUnique({ where: { bookingCode } })) return;

  const date = dateFromToday(demo.day);
  const slots = [];
  let subtotal = 0;
  let depositRate = 0;
  for (let start = demo.from; start < demo.to; start++) {
    const slot = await priceOfHour(prisma, demo.court, date, start);
    subtotal += slot.price;
    depositRate = Math.max(depositRate, slot.depositRate);
    slots.push({
      facilityId: slot.facilityId,
      bookingDate: date,
      startTime: hour(start),
      endTime: hour(start + 1),
      unitPrice: slot.price,
    });
  }

  const deposit = Math.round(subtotal * depositRate);
  const completed = demo.status === 'COMPLETED';
  const cancelled = demo.status === 'CANCELLED';
  const method: PaymentMethod = demo.walkIn ? 'CASH' : 'PAYOS_QR';
  const source: BookingSource = demo.walkIn ? 'WALK_IN' : 'ONLINE';
  const paid = { status: 'PAID' as const, method, paidAt: new Date() };

  await prisma.booking.create({
    data: {
      bookingCode,
      source,
      status: demo.status,
      customerId: demo.walkIn ? null : memberId,
      walkInName: demo.walkIn?.name,
      walkInPhone: demo.walkIn?.phone,
      facilitySubtotal: subtotal,
      depositRequired: deposit,
      totalAmount: subtotal,
      cancelledAt: cancelled ? new Date() : null,
      checkedInAt: demo.status === 'CHECKED_IN' || completed ? new Date() : null,
      checkedOutAt: completed ? new Date() : null,
      slots: { create: slots },
      payments: {
        create: [
          { type: 'DEPOSIT', amount: deposit, ...paid },
          ...(completed
            ? [{ type: 'FINAL_SETTLEMENT' as const, amount: subtotal - deposit, ...paid }]
            : []),
          ...(cancelled ? [{ type: 'REFUND' as const, amount: deposit, ...paid }] : []),
        ],
      },
      ...(completed && {
        invoice: {
          create: {
            invoiceNumber: `INV-DEMO-${demo.code}`,
            facilityTotal: subtotal,
            addonTotal: 0,
            discountTotal: 0,
            depositPaid: deposit,
            finalPaid: subtotal - deposit,
            grandTotal: subtotal,
          },
        },
        pointTransactions: {
          create: {
            userId: memberId,
            type: 'EARN' as const,
            points: Math.floor(subtotal / 10_000),
            description: `Booking ${bookingCode}`,
          },
        },
      }),
    },
  });
}

interface DemoTournament {
  title: string;
  sport: string;
  day: number;
  fee: number;
  maxParticipants: number;
  registerMember: boolean;
}

const TOURNAMENTS: DemoTournament[] = [
  {
    title: 'PlayZone Badminton Open',
    sport: 'badminton',
    day: 14,
    fee: 200_000,
    maxParticipants: 32,
    registerMember: false,
  },
  {
    title: 'Pickleball Doubles Night',
    sport: 'pickleball',
    day: 21,
    fee: 150_000,
    maxParticipants: 16,
    registerMember: true,
  },
];

async function seedTournament(prisma: PrismaClient, demo: DemoTournament, memberId: string) {
  if (await prisma.tournament.findFirst({ where: { title: demo.title } })) return;

  const date = dateFromToday(demo.day);
  const sport = await prisma.sportCategory.findUniqueOrThrow({
    where: { slug: demo.sport },
    include: { facilities: true },
  });

  await prisma.tournament.create({
    data: {
      sportId: sport.id,
      title: demo.title,
      organizerName: 'PlayZone',
      organizerPhone: '0900000001',
      startDate: date,
      endDate: date,
      registrationFee: demo.fee,
      maxParticipants: demo.maxParticipants,
      // A scheduled tournament holds every court of its sport (UC-18).
      blocks: {
        create: sport.facilities.map((court) => ({
          facilityId: court.id,
          reason: 'TOURNAMENT' as const,
          blockDate: date,
          startTime: '07:00',
          endTime: '21:00',
        })),
      },
      registrations: demo.registerMember
        ? { create: { userId: memberId, teamName: 'Smash Bros', contactPhone: '0900000003' } }
        : undefined,
    },
  });
}

export async function seedDemoData(prisma: PrismaClient) {
  const member = await prisma.user.findUniqueOrThrow({ where: { email: 'member@playzone.vn' } });

  const vouchers = [
    {
      code: 'WELCOME10',
      description: '10% off, up to 50,000 VND',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      maxDiscount: 50_000,
    },
    {
      code: 'NOON30K',
      description: '30,000 VND off',
      discountType: 'FIXED_AMOUNT',
      discountValue: 30_000,
      maxDiscount: null,
    },
  ] as const;
  for (const voucher of vouchers) {
    await prisma.promotionVoucher.upsert({
      where: { code: voucher.code },
      update: {},
      create: { ...voucher, validFrom: dateFromToday(-1), validTo: dateFromToday(180) },
    });
  }

  for (const booking of BOOKINGS) await seedBooking(prisma, booking, member.id);
  for (const tournament of TOURNAMENTS) await seedTournament(prisma, tournament, member.id);
}
