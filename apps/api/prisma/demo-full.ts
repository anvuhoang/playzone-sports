/**
 * Plenty of data for a demonstration: members of every tier, staff, a month of bookings with payments
 * and invoices, customers at the desk today, a tournament today and a maintenance window.
 *
 * Run `pnpm db:seed` first, then `pnpm db:demo`, ideally on the day of the demonstration. It only adds
 * rows, and running it again fills the days that have none yet.
 */
import { BookingStatus, PaymentMethod, Prisma, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const DAY_MS = 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;
const HISTORY_DAYS = 30;
const AHEAD_DAYS = 6;
/** The tournament of the day is played here, so no booking is placed on these courts. */
const TOURNAMENT_SPORT = 'volleyball';

const TODAY = new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
const dateAt = (offset: number) =>
  new Date(new Date(`${TODAY}T00:00:00.000Z`).getTime() + offset * DAY_MS);
/** The moment of `hour` o'clock at the complex on that date. */
const moment = (date: Date, hour: number) =>
  new Date(date.getTime() + hour * 3_600_000 - VN_OFFSET_MS);
const notLater = (time: Date) => (time.getTime() > Date.now() ? new Date() : time);
const hhmm = (hour: number) => `${String(hour).padStart(2, '0')}:00`;
const compact = (date: Date) => date.toISOString().slice(0, 10).replace(/-/g, '');

/** The same "random" numbers on every run, so the data looks alike each time. */
let state = 2026;
const random = (below: number) => {
  state = (state * 48_271) % 2_147_483_647;
  return state % below;
};
const pick = <T>(items: T[]) => items[random(items.length)];

const MEMBERS: [string, string, number][] = [
  ['Le Minh Khoa', 'Platinum', 3450],
  ['Pham Thu Trang', 'Platinum', 3120],
  ['Do Quang Huy', 'Gold', 2210],
  ['Bui Ngoc Anh', 'Gold', 1830],
  ['Hoang Gia Bao', 'Gold', 1620],
  ['Vo Thanh Tam', 'Silver', 980],
  ['Dang Khanh Linh', 'Silver', 760],
  ['Ngo Duc Manh', 'Silver', 540],
  ['Trinh Bao Chau', 'Standard', 310],
  ['Ly Hai Dang', 'Standard', 180],
  ['Mai Phuong Uyen', 'Standard', 90],
  ['Truong Nhat Nam', 'Standard', 40],
];
const GUESTS = ['Anh Tuan', 'Chi Lan', 'Anh Phuc', 'Chi Ngoc', 'Anh Dat', 'Chi Vy', 'Anh Son'];

async function seedPeople(passwordHash: string) {
  const tiers = new Map((await prisma.membershipTier.findMany()).map((t) => [t.name, t.id]));
  const members = [];
  for (const [index, [fullName, tier, loyaltyPoints]] of MEMBERS.entries()) {
    const n = String(index + 1).padStart(2, '0');
    members.push(
      await prisma.user.upsert({
        where: { email: `demo.member${n}@playzone.vn` },
        update: {},
        create: {
          fullName,
          email: `demo.member${n}@playzone.vn`,
          phone: `09090000${n}`,
          passwordHash,
          role: 'MEMBER',
          membershipTierId: tiers.get(tier),
          loyaltyPoints,
        },
      }),
    );
  }

  const staff: [string, 'ACTIVE' | 'LOCKED'][] = [
    ['Nguyen Thi Hoa', 'ACTIVE'],
    ['Tran Van Kiet', 'ACTIVE'],
    ['Pham Quoc Viet', 'LOCKED'],
  ];
  for (const [index, [fullName, status]] of staff.entries()) {
    const email = `demo.staff${index + 1}@playzone.vn`;
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        fullName,
        email,
        phone: `090800000${index + 1}`,
        passwordHash,
        role: 'STAFF',
        status,
      },
    });
  }

  // The demo member gets a Silver card with points to redeem, unless they have moved past it.
  await prisma.user.updateMany({
    where: { email: 'member@playzone.vn', loyaltyPoints: { lt: 500 } },
    data: { loyaltyPoints: 640, membershipTierId: tiers.get('Silver') },
  });
  const demoMember = await prisma.user.findUniqueOrThrow({
    where: { email: 'member@playzone.vn' },
  });
  return [demoMember, ...members];
}

async function load() {
  const courts = await prisma.facility.findMany({
    where: { status: 'AVAILABLE' },
    include: { sport: true },
    orderBy: { code: 'asc' },
  });
  const rules = await prisma.pricingRule.findMany({ where: { isActive: true } });
  const addons = await prisma.addonService.findMany({ where: { isActive: true } });

  /** "courtId|date|hour" of every hour already booked or blocked. */
  const taken = new Set<string>();
  const keep = (facilityId: string, date: Date, from: string, to: string) => {
    for (let h = Number(from.slice(0, 2)); h < Number(to.slice(0, 2)); h++) {
      taken.add(`${facilityId}|${compact(date)}|${h}`);
    }
  };
  const slots = await prisma.bookingSlot.findMany({
    where: { booking: { status: { notIn: ['CANCELLED', 'EXPIRED'] } } },
  });
  for (const s of slots) keep(s.facilityId, s.bookingDate, s.startTime, s.endTime);
  for (const b of await prisma.facilityBlock.findMany()) {
    keep(b.facilityId, b.blockDate, b.startTime, b.endTime);
  }
  return { courts, rules, addons, taken };
}

type Data = Awaited<ReturnType<typeof load>>;
type Member = Awaited<ReturnType<typeof seedPeople>>[number];

interface Wanted {
  code: string;
  offset: number;
  status: BookingStatus;
  from: number;
  hours: number;
  member?: Member;
}

/** Books a free court for the wanted hours; gives up quietly when none is free. */
async function book(data: Data, wanted: Wanted) {
  const date = dateAt(wanted.offset);
  const hours = Array.from({ length: wanted.hours }, (_, i) => wanted.from + i);
  const free = data.courts.filter(
    (court) =>
      !(wanted.offset === 0 && court.sport.slug === TOURNAMENT_SPORT) &&
      hours.every((h) => !data.taken.has(`${court.id}|${compact(date)}|${h}`)),
  );
  if (free.length === 0) return;
  const court = pick(free);

  const weekend = [0, 6].includes(date.getUTCDay());
  let subtotal = 0;
  let depositRate = 0.3;
  const slotRows = [];
  for (const h of hours) {
    const rule = data.rules.find(
      (r) =>
        r.sportId === court.sportId &&
        r.facilityTier === court.tier &&
        r.dayType === (weekend ? 'WEEKEND' : 'WEEKDAY') &&
        r.timeSlotTier === (h >= 17 ? 'PEAK' : 'REGULAR'),
    );
    if (!rule) return;
    subtotal += rule.pricePerHour;
    depositRate = rule.depositRate;
    slotRows.push({
      facilityId: court.id,
      bookingDate: date,
      startTime: hhmm(h),
      endTime: hhmm(h + 1),
      unitPrice: rule.pricePerHour,
    });
  }

  const walkIn = !wanted.member;
  const method: PaymentMethod = walkIn ? pick(['CASH', 'CASH', 'BANK_TRANSFER']) : 'PAYOS_QR';
  const deposit = Math.round(subtotal * depositRate);
  const completed = wanted.status === 'COMPLETED';
  const cancelled = wanted.status === 'CANCELLED';
  const arrived = completed || wanted.status === 'CHECKED_IN';
  // Paid a day or two before playing, and never in the future.
  const paidAt = notLater(moment(dateAt(Math.min(wanted.offset, 0) - random(3)), 9 + random(10)));
  const playedAt = notLater(moment(date, wanted.from + wanted.hours));
  const refunded = cancelled && random(3) > 0;

  const items =
    completed && random(2) === 0
      ? [pick(data.addons)].map((addon) => {
          const quantity = 1 + random(3);
          return {
            addonServiceId: addon.id,
            quantity,
            unitPrice: addon.unitPrice,
            lineTotal: addon.unitPrice * quantity,
          };
        })
      : [];
  const addonTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const total = subtotal + addonTotal;

  const payments: Prisma.PaymentCreateWithoutBookingInput[] = [
    { type: 'DEPOSIT', method, status: 'PAID', amount: deposit, paidAt },
  ];
  if (completed) {
    payments.push({
      type: 'FINAL_SETTLEMENT',
      method: pick(['CASH', 'BANK_TRANSFER']),
      status: 'PAID',
      amount: total - deposit,
      paidAt: playedAt,
    });
  }
  if (refunded) {
    payments.push({ type: 'REFUND', method, status: 'PAID', amount: deposit, paidAt });
  }

  await prisma.booking.create({
    data: {
      bookingCode: wanted.code,
      source: walkIn ? 'WALK_IN' : 'ONLINE',
      status: wanted.status,
      customerId: wanted.member?.id ?? null,
      walkInName: walkIn ? pick(GUESTS) : null,
      walkInPhone: walkIn ? `0907${String(100000 + random(899999))}` : null,
      facilitySubtotal: subtotal,
      depositRequired: deposit,
      addonSubtotal: addonTotal,
      totalAmount: total,
      createdAt: paidAt,
      cancelledAt: cancelled ? paidAt : null,
      cancelReason: cancelled ? 'Change of plans' : null,
      checkedInAt: arrived ? notLater(moment(date, wanted.from)) : null,
      checkedOutAt: completed ? playedAt : null,
      slots: { create: slotRows },
      payments: { create: payments },
      addonItems: { create: items },
      ...(completed && {
        invoice: {
          create: {
            invoiceNumber: `INV-${wanted.code}`,
            facilityTotal: subtotal,
            addonTotal,
            discountTotal: 0,
            depositPaid: deposit,
            finalPaid: total - deposit,
            grandTotal: total,
            issuedAt: playedAt,
          },
        },
        ...(wanted.member && {
          pointTransactions: {
            create: {
              userId: wanted.member.id,
              type: 'EARN',
              points: Math.floor(total / 10_000),
              description: `Booking ${wanted.code}`,
              createdAt: playedAt,
            },
          },
        }),
      }),
    },
  });

  if (!cancelled) {
    for (const h of hours) data.taken.add(`${court.id}|${compact(date)}|${h}`);
  }
}

const exists = async (prefix: string) =>
  (await prisma.booking.count({ where: { bookingCode: { startsWith: prefix } } })) > 0;

/** Past days are played or cancelled, coming days are confirmed. Today is filled separately. */
async function seedCalendar(data: Data, members: Member[]) {
  for (let offset = -HISTORY_DAYS; offset <= AHEAD_DAYS; offset++) {
    const prefix = `PZ-SHOW-${compact(dateAt(offset))}-`;
    if (offset === 0 || (await exists(prefix))) continue;
    const weekend = [0, 6].includes(dateAt(offset).getUTCDay());
    const count = (weekend ? 32 : 22) + random(8) - (offset > 0 ? 12 : 0);
    for (let n = 1; n <= count; n++) {
      const cancelled = offset < 0 && random(10) === 0;
      await book(data, {
        code: `${prefix}${n}`,
        offset,
        status: offset > 0 ? 'CONFIRMED' : cancelled ? 'CANCELLED' : 'COMPLETED',
        // More people play in the evening.
        from: random(3) === 0 ? 7 + random(9) : 17 + random(4),
        hours: 1 + (random(4) === 0 ? 1 : 0),
        member: random(3) === 0 ? undefined : pick(members),
      });
    }
  }
}

/** Customers who have left, are playing and are still to arrive, around the current hour. */
async function seedToday(data: Data, members: Member[]) {
  const prefix = `PZ-NOW-${compact(dateAt(0))}-`;
  if (await exists(prefix)) return;
  const now = new Date(Date.now() + VN_OFFSET_MS).getUTCHours();
  const hourWithin = (h: number) => Math.min(21, Math.max(6, h));
  const plan: [BookingStatus, number, number][] = [
    ['COMPLETED', 4, -3],
    ['CHECKED_IN', 3, -1],
    ['CONFIRMED', 5, 1],
  ];
  let n = 0;
  for (const [status, count, shift] of plan) {
    for (let i = 0; i < count; i++) {
      n++;
      await book(data, {
        code: `${prefix}${n}`,
        offset: 0,
        status,
        from: hourWithin(now + shift + (status === 'CONFIRMED' ? i % 3 : 0)),
        hours: 1,
        member: i % 2 === 0 ? members[n % members.length] : undefined,
      });
    }
  }
}

async function seedEvents(data: Data, members: Member[]) {
  const sport = await prisma.sportCategory.findUniqueOrThrow({
    where: { slug: TOURNAMENT_SPORT },
    include: { facilities: true },
  });
  const title = `PlayZone Match Day ${TODAY}`;
  if (!(await prisma.tournament.findFirst({ where: { title } }))) {
    await prisma.tournament.create({
      data: {
        sportId: sport.id,
        title,
        organizerName: 'PlayZone',
        organizerPhone: '0900000001',
        startDate: dateAt(0),
        endDate: dateAt(0),
        registrationFee: 200_000,
        maxParticipants: 16,
        status: 'ONGOING',
        blocks: {
          create: sport.facilities.map((court) => ({
            facilityId: court.id,
            reason: 'TOURNAMENT' as const,
            blockDate: dateAt(0),
            startTime: '07:00',
            endTime: '21:00',
          })),
        },
        registrations: {
          create: members.slice(0, 8).map((member, index) => ({
            userId: member.id,
            teamName: `Team ${index + 1}`,
            contactName: member.fullName,
            contactPhone: member.phone,
            checkedIn: index < 3,
            checkedInAt: index < 3 ? new Date() : null,
          })),
        },
      },
    });
  }

  const court = data.courts.find((c) => c.code === 'TENNIS-02');
  const planned = await prisma.facilityBlock.count({
    where: { reason: 'MAINTENANCE', blockDate: { gt: dateAt(0) } },
  });
  const date = dateAt(2);
  if (
    court &&
    planned === 0 &&
    [8, 9, 10].every((h) => !data.taken.has(`${court.id}|${compact(date)}|${h}`))
  ) {
    await prisma.facilityBlock.create({
      data: {
        facilityId: court.id,
        reason: 'MAINTENANCE',
        note: 'Net and surface check',
        blockDate: date,
        startTime: '08:00',
        endTime: '11:00',
      },
    });
  }
}

async function main() {
  // A database on another machine is a real one: its accounts must not get the public password.
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? '');
  if (!local && process.env.DATABASE_URL && !process.env.SEED_PASSWORD) {
    throw new Error('Set SEED_PASSWORD before loading demo data into an online database');
  }
  if (!(await prisma.user.findUnique({ where: { email: 'member@playzone.vn' } }))) {
    throw new Error('Run "pnpm db:seed" first');
  }

  const passwordHash = await bcrypt.hash(process.env.SEED_PASSWORD || 'PlayZone@2026', 10);
  const members = await seedPeople(passwordHash);
  const data = await load();
  await seedCalendar(data, members);
  await seedToday(data, members);
  await seedEvents(data, members);

  console.log(
    `Demo data ready for ${TODAY}: ${await prisma.booking.count()} bookings, ` +
      `${await prisma.user.count()} accounts.`,
  );
}

main()
  .catch((error) => {
    console.error('Demo data failed:', error.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
