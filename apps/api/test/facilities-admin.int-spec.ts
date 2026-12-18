import { ConfigService } from '@nestjs/config';
import {
  BookingUnit,
  createFacilitySchema,
  createMaintenanceSchema,
  FacilityStatus,
} from '@playzone/shared';
import { localToday } from '../src/modules/bookings/domain/time';
import { SlotService } from '../src/modules/bookings/slot.service';
import { FacilitiesAdminService } from '../src/modules/facilities/facilities-admin.service';
import { FacilitiesService } from '../src/modules/facilities/facilities.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('sports, courts and maintenance (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const admin = new FacilitiesAdminService(prisma);
  const slots = new SlotService(prisma, new ConfigService());
  const run = Date.now();
  const slug = `uc14-${run}`;

  let memberId: string;
  let sportId: string;
  let sequence = 0;

  const day = (offset: number) => localToday(new Date(Date.now() + offset * 86_400_000));
  const hour = (value: number) => `${String(value).padStart(2, '0')}:00`;

  const courtInput = () => ({
    sportId,
    name: 'Test court',
    code: `UC14-${run}-${++sequence}`,
    tier: 'Standard',
    maxCapacity: 1,
    openTime: '06:00',
    closeTime: '22:00',
  });

  const book = (
    facilityId: string,
    date: string,
    from = 9,
    status: 'CONFIRMED' | 'CANCELLED' = 'CONFIRMED',
  ) =>
    prisma.booking.create({
      data: {
        bookingCode: `PZ-UC15-${run}-${++sequence}`,
        customerId: memberId,
        status,
        slots: {
          create: {
            facilityId,
            bookingDate: new Date(`${date}T00:00:00.000Z`),
            startTime: hour(from),
            endTime: hour(from + 1),
            unitPrice: 100_000,
          },
        },
      },
    });

  const maintenance = (facilityId: string, startDate: string, endDate = startDate) => ({
    facilityId,
    startDate,
    endDate,
    startTime: '08:00',
    endTime: '12:00',
    confirmConflicts: false,
  });

  beforeAll(async () => {
    await prisma.$connect();
    const sport = await admin.createSport({
      name: `UC14 ${run}`,
      slug,
      bookingUnit: BookingUnit.COURT,
    });
    sportId = sport.id;
    await prisma.pricingRule.createMany({
      data: (['WEEKDAY', 'WEEKEND'] as const).map((dayType) => ({
        sportId,
        dayType,
        timeSlotTier: 'REGULAR' as const,
        startTime: '06:00',
        endTime: '22:00',
        pricePerHour: 100_000,
      })),
    });
    const member = await prisma.user.create({
      data: {
        fullName: 'UC14 Member',
        email: `${slug}@example.test`,
        phone: slug,
        passwordHash: 'not-used',
      },
    });
    memberId = member.id;
  });

  afterAll(() => prisma.$disconnect());

  it('rejects duplicate sports and court codes', async () => {
    await expect(
      admin.createSport({ name: `Other ${run}`, slug, bookingUnit: BookingUnit.COURT }),
    ).rejects.toMatchObject({ status: 409 });

    const input = courtInput();
    await admin.createFacility(input);
    await expect(admin.createFacility(input)).rejects.toMatchObject({ status: 409 });
    const other = await admin.createFacility(courtInput());
    await expect(
      admin.updateFacility(other.id, { code: input.code, confirmConflicts: false }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('rejects opening after closing, also when only one of them changes', async () => {
    const input = { ...courtInput(), openTime: '22:00', closeTime: '06:00' };
    expect(createFacilitySchema.safeParse(input).success).toBe(false);

    const court = await admin.createFacility(courtInput());
    await expect(
      admin.updateFacility(court.id, { openTime: '22:00', confirmConflicts: false }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('keeps the capacity of a court at 1', async () => {
    await expect(admin.createFacility({ ...courtInput(), maxCapacity: 2 })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('warns before retiring a booked court, then retires it and keeps the booking', async () => {
    const court = await admin.createFacility(courtInput());
    const booking = await book(court.id, day(5));
    const status = FacilityStatus.INACTIVE;

    await expect(
      admin.updateFacility(court.id, { status, confirmConflicts: false }),
    ).rejects.toThrow(booking.bookingCode);
    await admin.updateFacility(court.id, { status, confirmConflicts: true });

    const saved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(saved.status).toBe('CONFIRMED');
    const offered = await new FacilitiesService(prisma).listFacilities(slug);
    expect(offered.map((item) => item.id)).not.toContain(court.id);
    const all = await admin.listFacilities();
    expect(all.map((item) => item.id)).toContain(court.id);
  });

  it('warns only about bookings outside the new opening hours', async () => {
    const court = await admin.createFacility(courtInput());
    await book(court.id, day(5), 9);
    const late = await book(court.id, day(5), 20);

    await expect(
      admin.updateFacility(court.id, { closeTime: '20:00', confirmConflicts: false }),
    ).rejects.toMatchObject({
      response: { errors: [expect.objectContaining({ bookingCode: late.bookingCode })] },
    });
    await expect(
      admin.updateFacility(court.id, { closeTime: '21:00', confirmConflicts: false }),
    ).resolves.toMatchObject({ closeTime: '21:00' });
  });

  it('warns about a confirmed booking under maintenance and creates nothing', async () => {
    const court = await admin.createFacility(courtInput());
    const booking = await book(court.id, day(6), 9);
    await book(court.id, day(6), 10, 'CANCELLED');
    const input = maintenance(court.id, day(5), day(7));

    await expect(admin.createMaintenance(input)).rejects.toMatchObject({
      status: 409,
      message: `Conflicts with bookings: ${booking.bookingCode}`,
    });
    expect(await prisma.facilityBlock.count({ where: { facilityId: court.id } })).toBe(0);

    const result = await admin.createMaintenance({ ...input, confirmConflicts: true });
    expect(result.blocks).toHaveLength(3);
    expect(result.affectedBookings).toHaveLength(1);
  });

  it('stops new bookings during maintenance until it is removed', async () => {
    const court = await admin.createFacility(courtInput());
    const { blocks } = await admin.createMaintenance(maintenance(court.id, day(5)));
    const request = {
      facilityId: court.id,
      date: day(5),
      startTime: '09:00',
      endTime: '10:00',
      quantity: 1,
    };

    await expect(slots.holdSlot(memberId, request)).rejects.toThrow('blocked for maintenance');
    await admin.removeMaintenance(blocks[0].id);
    await expect(slots.holdSlot(memberId, request)).resolves.toBeDefined();
  });

  it('never lets a hold and a maintenance block both win the same slot', async () => {
    const court = await admin.createFacility(courtInput());
    const results = await Promise.allSettled([
      admin.createMaintenance(maintenance(court.id, day(8))),
      slots.holdSlot(memberId, {
        facilityId: court.id,
        date: day(8),
        startTime: '09:00',
        endTime: '10:00',
        quantity: 1,
      }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
  });

  it('does not touch tournament blocks', async () => {
    const court = await admin.createFacility(courtInput());
    const block = await prisma.facilityBlock.create({
      data: {
        facilityId: court.id,
        reason: 'TOURNAMENT',
        blockDate: new Date(`${day(5)}T00:00:00.000Z`),
        startTime: '07:00',
        endTime: '21:00',
      },
    });
    await expect(admin.removeMaintenance(block.id)).rejects.toMatchObject({ status: 404 });
    await expect(admin.createMaintenance(maintenance(court.id, day(5)))).rejects.toMatchObject({
      status: 409,
    });
  });

  it('rejects maintenance in the past, reversed or longer than 90 days', async () => {
    const court = await admin.createFacility(courtInput());
    await expect(admin.createMaintenance(maintenance(court.id, day(-1)))).rejects.toThrow(
      'in the past',
    );
    await expect(admin.createMaintenance(maintenance(court.id, day(1), day(91)))).rejects.toThrow(
      '90 days',
    );
    const reversed = maintenance(court.id, day(3), day(2));
    expect(createMaintenanceSchema.safeParse(reversed).success).toBe(false);
  });

  it('warns before retiring a sport with upcoming bookings', async () => {
    const court = await admin.createFacility(courtInput());
    const booking = await book(court.id, day(9));
    await expect(
      admin.updateSport(sportId, { isActive: false, confirmConflicts: false }),
    ).rejects.toThrow(booking.bookingCode);
  });
});
