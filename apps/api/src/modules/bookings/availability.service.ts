import { Injectable } from '@nestjs/common';
import { Availability, HourAvailability, SlotState } from '@playzone/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  dayTypeOf,
  parseBookingDate,
  slotStartAt,
  splitIntoHours,
  toMinutes,
  toTime,
} from './domain/time';

/** UC-03: what each court offers on one day, hour by hour. */
@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async forDate(date: string): Promise<Availability> {
    const bookingDate = parseBookingDate(date);
    const now = new Date();

    const [sports, rules, slots, blocks] = await Promise.all([
      this.prisma.sportCategory.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
        include: {
          facilities: { where: { status: { not: 'INACTIVE' } }, orderBy: { code: 'asc' } },
        },
      }),
      this.prisma.pricingRule.findMany({ where: { dayType: dayTypeOf(date), isActive: true } }),
      this.prisma.bookingSlot.findMany({
        where: {
          bookingDate,
          booking: {
            OR: [
              { status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] } },
              { status: 'LOCKED', lockExpiresAt: { gt: now } },
            ],
          },
        },
        include: { booking: { select: { status: true } } },
      }),
      this.prisma.facilityBlock.findMany({ where: { blockDate: bookingDate } }),
    ]);

    return {
      date,
      sports: sports
        .filter((sport) => sport.facilities.length > 0)
        .map((sport) => ({
          id: sport.id,
          name: sport.name,
          slug: sport.slug,
          bookingUnit: sport.bookingUnit,
          facilities: sport.facilities.map((facility) => {
            const hours = splitIntoHours({
              startTime: toTime(Math.ceil(toMinutes(facility.openTime) / 60) * 60),
              endTime: toTime(Math.floor(toMinutes(facility.closeTime) / 60) * 60),
            }).map(({ startTime, endTime }): HourAvailability => {
              const overlaps = (item: { facilityId: string; startTime: string; endTime: string }) =>
                item.facilityId === facility.id &&
                item.startTime < endTime &&
                item.endTime > startTime;
              const rule = rules.find(
                (r) =>
                  r.sportId === sport.id &&
                  r.facilityTier === facility.tier &&
                  r.startTime <= startTime &&
                  endTime <= r.endTime,
              );
              const taken = slots.filter(overlaps);
              const seats = taken.reduce((sum, slot) => sum + slot.quantity, 0);
              const remaining = Math.max(0, facility.maxCapacity - seats);
              const block = blocks.find(overlaps);

              let state: SlotState = 'AVAILABLE';
              if (facility.status === 'MAINTENANCE' || block?.reason === 'MAINTENANCE') {
                state = 'MAINTENANCE';
              } else if (block) {
                state = 'TOURNAMENT';
              } else if (remaining === 0) {
                state = taken.some((slot) => slot.booking.status !== 'LOCKED')
                  ? 'BOOKED'
                  : 'LOCKED';
              } else if (!rule || slotStartAt(date, startTime) <= now) {
                state = 'CLOSED';
              }

              return {
                startTime,
                endTime,
                state,
                price: rule?.pricePerHour ?? 0,
                peak: rule?.timeSlotTier === 'PEAK',
                depositRate: rule?.depositRate ?? 0,
                remaining: state === 'AVAILABLE' ? remaining : 0,
              };
            });
            return {
              id: facility.id,
              name: facility.name,
              tier: facility.tier,
              maxCapacity: facility.maxCapacity,
              hours,
            };
          }),
        })),
    };
  }
}
