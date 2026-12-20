import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createTournamentSchema, registerTournamentSchema, UserRole } from '@playzone/shared';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator';
import { localToday } from '../src/modules/bookings/domain/time';
import { SlotService } from '../src/modules/bookings/slot.service';
import { TournamentsController } from '../src/modules/tournaments/tournaments.controller';
import { TournamentsService } from '../src/modules/tournaments/tournaments.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('tournaments (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const tournaments = new TournamentsService(prisma);
  const slots = new SlotService(prisma, new ConfigService());
  const run = `uc18-${Date.now()}`;

  let sportId: string;
  let sequence = 0;

  const day = (offset: number) => localToday(new Date(Date.now() + offset * 86_400_000));
  const asDate = (date: string) => new Date(`${date}T00:00:00.000Z`);

  const createCourt = async () => {
    const code = `${run}-${++sequence}`;
    return prisma.facility.create({ data: { sportId, name: code, code } });
  };

  const createMember = async () => {
    const key = `${run}-${++sequence}`;
    return prisma.user.create({
      data: { fullName: key, email: `${key}@example.test`, phone: key, passwordHash: 'not-used' },
    });
  };

  /** Written straight to the table, so that a test can use any date and status. */
  const seedTournament = (data: { start?: string; end?: string; maxParticipants?: number } = {}) =>
    prisma.tournament.create({
      data: {
        sportId,
        title: `${run}-${++sequence}`,
        organizerName: 'PlayZone',
        organizerPhone: '0900000001',
        startDate: asDate(data.start ?? day(10)),
        endDate: asDate(data.end ?? data.start ?? day(10)),
        maxParticipants: data.maxParticipants ?? 8,
      },
    });

  const input = (facilityIds: string[], changes: Record<string, unknown> = {}) =>
    createTournamentSchema.parse({
      sportId,
      title: `${run}-${++sequence}`,
      organizerName: 'PlayZone',
      organizerPhone: '0900000001',
      startDate: day(20),
      endDate: day(21),
      startTime: '08:00',
      endTime: '18:00',
      facilityIds,
      registrationFee: 0,
      maxParticipants: 8,
      ...changes,
    });

  const entry = { memberNames: [], contactName: 'Nguyen Van A', contactPhone: '0900000003' };
  const slot = (facilityId: string, date: string) => ({
    facilityId,
    date,
    startTime: '09:00',
    endTime: '10:00',
    quantity: 1,
  });

  beforeAll(async () => {
    await prisma.$connect();
    const sport = await prisma.sportCategory.create({ data: { name: run, slug: run } });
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
  });

  afterAll(() => prisma.$disconnect());

  describe('UC-18 scheduling', () => {
    it('creates the tournament and blocks every court on every day', async () => {
      const courts = [await createCourt(), await createCourt()];
      const created = await tournaments.create(input(courts.map((court) => court.id)));
      expect(created.blocks).toHaveLength(4);

      const member = await createMember();
      await expect(slots.holdSlot(member.id, slot(courts[1].id, day(21)))).rejects.toThrow(
        'blocked for tournament',
      );
    });

    it('names the conflicting booking and creates nothing', async () => {
      const courts = [await createCourt(), await createCourt()];
      const member = await createMember();
      const booking = await slots.holdSlot(member.id, slot(courts[1].id, day(21)));
      const dto = input(courts.map((court) => court.id));

      await expect(tournaments.create(dto)).rejects.toMatchObject({
        status: 409,
        message: `Conflicts with bookings: ${booking.bookingCode}`,
      });
      expect(await prisma.tournament.count({ where: { title: dto.title } })).toBe(0);
      expect(
        await prisma.facilityBlock.count({
          where: { facilityId: { in: courts.map((court) => court.id) } },
        }),
      ).toBe(0);
    });

    it.each(['MAINTENANCE', 'TOURNAMENT'] as const)('conflicts with a %s block', async (reason) => {
      const court = await createCourt();
      await prisma.facilityBlock.create({
        data: {
          facilityId: court.id,
          reason,
          blockDate: asDate(day(20)),
          startTime: '17:00',
          endTime: '20:00',
        },
      });
      await expect(tournaments.create(input([court.id]))).rejects.toMatchObject({ status: 409 });
      await expect(
        tournaments.create(input([court.id], { endTime: '17:00' })),
      ).resolves.toBeDefined();
    });

    it('lets only one of two simultaneous tournaments, in any court order, win', async () => {
      const ids = [(await createCourt()).id, (await createCourt()).id];
      const results = await Promise.allSettled([
        tournaments.create(input(ids)),
        tournaments.create(input([...ids].reverse())),
      ]);
      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    });

    it('never lets a tournament and a hold both win the same slot', async () => {
      const court = await createCourt();
      const member = await createMember();
      const results = await Promise.allSettled([
        tournaments.create(input([court.id])),
        slots.holdSlot(member.id, slot(court.id, day(20))),
      ]);
      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    });

    it('rejects closed hours, retired courts, other sports and the past', async () => {
      const court = await createCourt();
      const create = (changes: Record<string, unknown>) =>
        tournaments.create(input([court.id], changes));

      await expect(create({ endTime: '23:00' })).rejects.toMatchObject({ status: 400 });
      await expect(create({ startDate: day(-1) })).rejects.toThrow('in the future');
      await expect(create({ endDate: day(80) })).rejects.toThrow('31 days');

      const other = await prisma.sportCategory.create({
        data: { name: `${run}-other`, slug: `${run}-other` },
      });
      await expect(create({ sportId: other.id })).rejects.toMatchObject({ status: 400 });

      await prisma.facility.update({ where: { id: court.id }, data: { status: 'INACTIVE' } });
      await expect(create({})).rejects.toMatchObject({ status: 409 });
    });
  });

  describe('UC-08 registration', () => {
    it('rejects a second registration of the same member with 409', async () => {
      const tournament = await seedTournament();
      const member = await createMember();
      await tournaments.register(tournament.id, member.id, entry);
      await expect(tournaments.register(tournament.id, member.id, entry)).rejects.toMatchObject({
        status: 409,
        message: 'You are already registered for this tournament',
      });
    });

    it('does not overbook under concurrent requests', async () => {
      const tournament = await seedTournament({ maxParticipants: 3 });
      const members = await Promise.all(Array.from({ length: 8 }, createMember));
      const results = await Promise.allSettled(
        members.map((member) => tournaments.register(tournament.id, member.id, entry)),
      );
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(3);
      for (const result of results) {
        if (result.status === 'rejected') expect(result.reason).toMatchObject({ status: 409 });
      }

      const open = await tournaments.listOpen();
      expect(open.find((item) => item.id === tournament.id)?.placesLeft).toBe(0);
    });

    it('closes registration once the start date has passed', async () => {
      const tournament = await seedTournament({ start: day(-1), end: day(1) });
      const member = await createMember();
      await expect(tournaments.register(tournament.id, member.id, entry)).rejects.toThrow('closed');
      const open = await tournaments.listOpen();
      expect(open.map((item) => item.id)).not.toContain(tournament.id);
    });

    it('reads team members from the comma-separated text of the form', () => {
      const parsed = registerTournamentSchema.parse({ ...entry, memberNames: 'An, Binh,, ' });
      expect(parsed.memberNames).toEqual(['An', 'Binh']);
    });
  });

  describe('UC-13 check-in', () => {
    const registerOn = async (start: string, end = start) => {
      const tournament = await seedTournament({ start, end });
      const member = await createMember();
      return prisma.tournamentRegistration.create({
        data: { tournamentId: tournament.id, userId: member.id },
      });
    };

    it('records checkedInAt once, also when two staff tap at the same time', async () => {
      const registration = await registerOn(day(-1), day(1));
      const results = await Promise.allSettled([
        tournaments.checkIn(registration.id),
        tournaments.checkIn(registration.id),
      ]);
      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);

      const find = { where: { id: registration.id } };
      const first = await prisma.tournamentRegistration.findUniqueOrThrow(find);
      await expect(tournaments.checkIn(registration.id)).rejects.toMatchObject({ status: 409 });
      const later = await prisma.tournamentRegistration.findUniqueOrThrow(find);
      expect(first.checkedInAt).not.toBeNull();
      expect(later.checkedInAt).toEqual(first.checkedInAt);
    });

    it('is closed on other days', async () => {
      const registration = await registerOn(day(2));
      await expect(tournaments.checkIn(registration.id)).rejects.toMatchObject({ status: 400 });
    });

    it('lists the courts and participants of the chosen date only', async () => {
      const court = await createCourt();
      const created = await tournaments.create(input([court.id]));
      const find = async (date: string) =>
        (await tournaments.listMatchDay(date)).find((item) => item.id === created.id);

      expect((await find(day(20)))?.blocks).toHaveLength(1);
      expect(await find(day(22))).toBeUndefined();
    });

    it('is limited to staff and admins', () => {
      const reflector = new Reflector();
      for (const handler of ['checkIn', 'listMatchDay'] as const) {
        expect(reflector.get(ROLES_KEY, TournamentsController.prototype[handler])).toEqual([
          UserRole.STAFF,
          UserRole.ADMIN,
        ]);
      }
    });
  });
});
