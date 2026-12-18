import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateFacilityDto,
  CreateMaintenanceDto,
  CreateSportDto,
  UpdateFacilityDto,
  UpdateSportDto,
} from '@playzone/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { bookingConflictException, findActiveBookings } from '../bookings/domain/conflicts';
import { lockFacilities } from '../bookings/domain/locks';
import { datesBetween, localToday, parseBookingDate } from '../bookings/domain/time';

const MAX_MAINTENANCE_DAYS = 90;

/**
 * UC-14 and UC-15. Nothing here deletes a sport or a court: they are retired, so their history stays.
 * A change that would leave customers without their court is refused with the booking codes until the
 * admin sends `confirmConflicts`; the bookings themselves are never changed.
 */
@Injectable()
export class FacilitiesAdminService {
  constructor(private readonly prisma: PrismaService) {}

  listSports() {
    return this.prisma.sportCategory.findMany({
      include: { _count: { select: { facilities: true } } },
      orderBy: { name: 'asc' },
    });
  }

  listFacilities() {
    return this.prisma.facility.findMany({ include: { sport: true }, orderBy: { code: 'asc' } });
  }

  createSport(dto: CreateSportDto) {
    return this.rejectDuplicates(
      this.prisma.sportCategory.create({ data: dto }),
      'Sport name or slug already exists',
    );
  }

  updateSport(id: string, { confirmConflicts, ...changes }: UpdateSportDto) {
    return this.rejectDuplicates(
      this.prisma.$transaction(async (tx) => {
        const sport = await tx.sportCategory.findUnique({
          where: { id },
          include: { facilities: { select: { id: true } } },
        });
        if (!sport) throw new NotFoundException('Sport not found');

        if (sport.isActive && changes.isActive === false) {
          const facilityIds = sport.facilities.map((facility) => facility.id);
          await lockFacilities(tx, facilityIds);
          const affected = await findActiveBookings(tx, {
            facilityId: { in: facilityIds },
            bookingDate: { gte: parseBookingDate(localToday()) },
          });
          if (affected.length > 0 && !confirmConflicts) throw bookingConflictException(affected);
        }

        return tx.sportCategory.update({ where: { id }, data: changes });
      }),
      'Sport name or slug already exists',
    );
  }

  async createFacility(dto: CreateFacilityDto) {
    const sport = await this.prisma.sportCategory.findUnique({ where: { id: dto.sportId } });
    if (!sport) throw new NotFoundException('Sport not found');
    this.checkCapacity(sport.bookingUnit, dto.maxCapacity);

    return this.rejectDuplicates(
      this.prisma.facility.create({ data: dto, include: { sport: true } }),
      'Court code already exists',
    );
  }

  updateFacility(id: string, { confirmConflicts, ...changes }: UpdateFacilityDto) {
    return this.rejectDuplicates(
      this.prisma.$transaction(async (tx) => {
        await lockFacilities(tx, [id]);
        const current = await tx.facility.findUnique({ where: { id }, include: { sport: true } });
        if (!current) throw new NotFoundException('Facility not found');

        const openTime = changes.openTime ?? current.openTime;
        const closeTime = changes.closeTime ?? current.closeTime;
        if (openTime >= closeTime) {
          throw new BadRequestException('Closing time must be after opening time');
        }
        this.checkCapacity(current.sport.bookingUnit, changes.maxCapacity ?? current.maxCapacity);

        const status = changes.status ?? current.status;
        const closing = status !== 'AVAILABLE' && status !== current.status;
        const shorterDay = openTime > current.openTime || closeTime < current.closeTime;
        if ((closing || shorterDay) && !confirmConflicts) {
          const upcoming = await findActiveBookings(tx, {
            facilityId: id,
            bookingDate: { gte: parseBookingDate(localToday()) },
          });
          const affected = upcoming.filter(
            (slot) => closing || slot.startTime < openTime || slot.endTime > closeTime,
          );
          if (affected.length > 0) throw bookingConflictException(affected);
        }

        return tx.facility.update({ where: { id }, data: changes, include: { sport: true } });
      }),
      'Court code already exists',
    );
  }

  /** Today's and later maintenance. */
  listMaintenance() {
    return this.prisma.facilityBlock.findMany({
      where: { reason: 'MAINTENANCE', blockDate: { gte: parseBookingDate(localToday()) } },
      include: { facility: { select: { id: true, code: true, name: true } } },
      orderBy: [{ blockDate: 'asc' }, { startTime: 'asc' }, { facility: { code: 'asc' } }],
    });
  }

  /** Blocks the same hours on every day of the period, all or nothing. */
  async createMaintenance(dto: CreateMaintenanceDto) {
    const dates = this.parsePeriod(dto.startDate, dto.endDate);
    const window = { startTime: { lt: dto.endTime }, endTime: { gt: dto.startTime } };

    return this.prisma.$transaction(async (tx) => {
      await lockFacilities(tx, [dto.facilityId]);
      const facility = await tx.facility.findUnique({ where: { id: dto.facilityId } });
      if (!facility) throw new NotFoundException('Facility not found');

      const block = await tx.facilityBlock.findFirst({
        where: { facilityId: dto.facilityId, blockDate: { in: dates }, ...window },
        orderBy: { blockDate: 'asc' },
      });
      if (block) {
        const date = block.blockDate.toISOString().slice(0, 10);
        throw new ConflictException(
          `${facility.code} is already blocked for ${block.reason.toLowerCase()} on ${date}`,
        );
      }

      const affected = await findActiveBookings(tx, {
        facilityId: dto.facilityId,
        bookingDate: { in: dates },
        ...window,
      });
      if (affected.length > 0 && !dto.confirmConflicts) throw bookingConflictException(affected);

      const blocks = await tx.facilityBlock.createManyAndReturn({
        data: dates.map((blockDate) => ({
          facilityId: dto.facilityId,
          reason: 'MAINTENANCE' as const,
          note: dto.note || null,
          blockDate,
          startTime: dto.startTime,
          endTime: dto.endTime,
        })),
      });
      return { blocks, affectedBookings: affected };
    });
  }

  /** Past maintenance stays, because the utilization report (UC-20) counts it. */
  async removeMaintenance(id: string) {
    const { count } = await this.prisma.facilityBlock.deleteMany({
      where: { id, reason: 'MAINTENANCE', blockDate: { gte: parseBookingDate(localToday()) } },
    });
    if (count === 0) throw new NotFoundException('Maintenance block not found');
    return { id };
  }

  private parsePeriod(startDate: string, endDate: string): Date[] {
    if (startDate < localToday()) {
      throw new BadRequestException('Maintenance cannot start in the past');
    }
    try {
      return datesBetween(startDate, endDate, MAX_MAINTENANCE_DAYS);
    } catch (error) {
      if (error instanceof RangeError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  /** A court with room for two bookings would be double-booked. */
  private checkCapacity(bookingUnit: string, maxCapacity: number) {
    if (bookingUnit === 'COURT' && maxCapacity !== 1) {
      throw new BadRequestException('A court is booked as a whole; capacity must be 1');
    }
  }

  private async rejectDuplicates<T>(write: Promise<T>, message: string): Promise<T> {
    try {
      return await write;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(message);
      }
      throw error;
    }
  }
}
