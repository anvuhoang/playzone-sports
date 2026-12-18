import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateTournamentDto, RegisterTournamentDto } from '@playzone/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { bookingConflictException, findActiveBookings } from '../bookings/domain/conflicts';
import { lockFacilities } from '../bookings/domain/locks';
import { datesBetween, localToday, parseBookingDate, slotStartAt } from '../bookings/domain/time';

const MAX_TOURNAMENT_DAYS = 31;
const SPORT = { select: { id: true, name: true, slug: true } };

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** UC-08: tournaments that members can still join, with the places left. */
  async listOpen() {
    const tournaments = await this.prisma.tournament.findMany({
      where: { status: 'OPEN_REGISTRATION', startDate: { gte: parseBookingDate(localToday()) } },
      include: { sport: SPORT, _count: { select: { registrations: true } } },
      orderBy: [{ startDate: 'asc' }, { title: 'asc' }],
    });
    return tournaments.map(({ _count, ...tournament }) => ({
      ...tournament,
      placesLeft: Math.max(0, tournament.maxParticipants - _count.registrations),
    }));
  }

  listMyRegistrations(userId: string) {
    return this.prisma.tournamentRegistration.findMany({
      where: { userId },
      include: { tournament: { include: { sport: SPORT } } },
      orderBy: { tournament: { startDate: 'desc' } },
    });
  }

  /** UC-08: the lock on the tournament row makes requests for the last place wait in line. */
  register(tournamentId: string, userId: string, dto: RegisterTournamentDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tournament" WHERE id = ${tournamentId} FOR UPDATE`;
      const tournament = await tx.tournament.findUnique({
        where: { id: tournamentId },
        include: { _count: { select: { registrations: true } } },
      });
      if (!tournament) throw new NotFoundException('Tournament not found');

      const registered = await tx.tournamentRegistration.findUnique({
        where: { tournamentId_userId: { tournamentId, userId } },
      });
      if (registered) {
        throw new ConflictException('You are already registered for this tournament');
      }
      if (
        tournament.status !== 'OPEN_REGISTRATION' ||
        tournament.startDate < parseBookingDate(localToday())
      ) {
        throw new ConflictException('Registration for this tournament is closed');
      }
      if (tournament._count.registrations >= tournament.maxParticipants) {
        throw new ConflictException('This tournament is full');
      }

      return tx.tournamentRegistration.create({
        data: {
          tournamentId,
          userId,
          teamName: dto.teamName || null,
          memberNames: dto.memberNames,
          contactName: dto.contactName,
          contactPhone: dto.contactPhone,
        },
      });
    });
  }

  /** UC-13: the tournaments played on a date, with that day's courts and everyone registered. */
  listMatchDay(date = localToday()) {
    const day = this.parseDate(date);
    return this.prisma.tournament.findMany({
      where: { status: { not: 'CANCELLED' }, startDate: { lte: day }, endDate: { gte: day } },
      include: {
        sport: SPORT,
        blocks: {
          where: { blockDate: day },
          include: { facility: { select: { code: true, name: true } } },
          orderBy: { facility: { code: 'asc' } },
        },
        registrations: {
          include: { user: { select: { fullName: true, phone: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { title: 'asc' },
    });
  }

  /** UC-13: the condition in the update keeps the first check-in time when two staff tap at once. */
  async checkIn(registrationId: string) {
    const registration = await this.prisma.tournamentRegistration.findUnique({
      where: { id: registrationId },
      include: { tournament: true },
    });
    if (!registration) throw new NotFoundException('Registration not found');

    const { status, startDate, endDate } = registration.tournament;
    const today = parseBookingDate(localToday());
    if (status === 'CANCELLED' || today < startDate || today > endDate) {
      throw new BadRequestException('Check-in is only open on the days of the tournament');
    }

    const { count } = await this.prisma.tournamentRegistration.updateMany({
      where: { id: registrationId, checkedIn: false },
      data: { checkedIn: true, checkedInAt: new Date() },
    });
    if (count === 0) throw new ConflictException('This participant is already checked in');

    return this.prisma.tournamentRegistration.findUniqueOrThrow({ where: { id: registrationId } });
  }

  /** UC-18: every tournament, newest first, with the courts it holds. */
  async listAll() {
    const tournaments = await this.prisma.tournament.findMany({
      include: {
        sport: SPORT,
        blocks: { include: { facility: { select: { code: true } } } },
        _count: { select: { registrations: true } },
      },
      orderBy: [{ startDate: 'desc' }, { title: 'asc' }],
    });
    return tournaments.map(({ blocks, _count, ...tournament }) => ({
      ...tournament,
      registrationCount: _count.registrations,
      startTime: blocks[0]?.startTime ?? null,
      endTime: blocks[0]?.endTime ?? null,
      courts: [...new Set(blocks.map((block) => block.facility.code))].sort(),
    }));
  }

  /** UC-18: see section 4 of docs/concurrency-locking.md. Creates everything or nothing. */
  async create(dto: CreateTournamentDto) {
    const dates = this.parsePeriod(dto);
    const facilityIds = [...new Set(dto.facilityIds)];
    const window = {
      facilityId: { in: facilityIds },
      startTime: { lt: dto.endTime },
      endTime: { gt: dto.startTime },
    };

    return this.prisma.$transaction(
      async (tx) => {
        await lockFacilities(tx, facilityIds);
        const courts = await tx.facility.findMany({
          where: { id: { in: facilityIds } },
          include: { sport: true },
          orderBy: { code: 'asc' },
        });
        if (courts.length !== facilityIds.length) throw new NotFoundException('Facility not found');
        for (const court of courts) {
          if (court.sportId !== dto.sportId) {
            throw new BadRequestException(`${court.code} does not belong to the chosen sport`);
          }
          if (court.status !== 'AVAILABLE' || !court.sport.isActive) {
            throw new ConflictException(`${court.code} is not in use`);
          }
          if (dto.startTime < court.openTime || dto.endTime > court.closeTime) {
            throw new BadRequestException(
              `${court.code} is open from ${court.openTime} to ${court.closeTime}`,
            );
          }
        }

        const bookings = await findActiveBookings(tx, { ...window, bookingDate: { in: dates } });
        if (bookings.length > 0) throw bookingConflictException(bookings);

        const block = await tx.facilityBlock.findFirst({
          where: { ...window, blockDate: { in: dates } },
          include: { facility: { select: { code: true } } },
          orderBy: { blockDate: 'asc' },
        });
        if (block) {
          const date = block.blockDate.toISOString().slice(0, 10);
          throw new ConflictException(
            `${block.facility.code} is already blocked for ${block.reason.toLowerCase()} on ${date}`,
          );
        }

        return tx.tournament.create({
          data: {
            sportId: dto.sportId,
            title: dto.title,
            description: dto.description || null,
            organizerName: dto.organizerName,
            organizerPhone: dto.organizerPhone,
            startDate: dates[0],
            endDate: dates[dates.length - 1],
            registrationFee: dto.registrationFee,
            maxParticipants: dto.maxParticipants,
            blocks: {
              createMany: {
                data: dates.flatMap((blockDate) =>
                  facilityIds.map((facilityId) => ({
                    facilityId,
                    blockDate,
                    reason: 'TOURNAMENT' as const,
                    note: dto.title,
                    startTime: dto.startTime,
                    endTime: dto.endTime,
                  })),
                ),
              },
            },
          },
          include: { blocks: true },
        });
      },
      { timeout: 10_000 },
    );
  }

  private parsePeriod(dto: CreateTournamentDto): Date[] {
    try {
      const dates = datesBetween(dto.startDate, dto.endDate, MAX_TOURNAMENT_DAYS);
      if (slotStartAt(dto.startDate, dto.startTime) <= new Date()) {
        throw new RangeError('A tournament must start in the future');
      }
      return dates;
    } catch (error) {
      if (error instanceof RangeError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  private parseDate(date: string): Date {
    try {
      return parseBookingDate(date);
    } catch (error) {
      if (error instanceof RangeError) throw new BadRequestException(error.message);
      throw error;
    }
  }
}
