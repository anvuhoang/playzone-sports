import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  BookingStatus,
  BookingUnit,
  FacilityStatus,
  PaymentMethod,
  PaymentType,
  RevenueReport,
  RevenueReportQueryDto,
  TopMember,
} from '@playzone/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { computeRevenueReport, resolveReportDateRange } from './domain/report-calculator';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** UC-20: the members who paid the most this calendar month (refunds taken off). */
  async getTopMembers(limit = 6): Promise<TopMember[]> {
    const { toDate } = resolveReportDateRange();
    const payments = await this.prisma.payment.findMany({
      where: {
        status: 'PAID',
        paidAt: { gte: new Date(`${toDate.slice(0, 7)}-01T00:00:00.000+07:00`) },
        booking: { customerId: { not: null } },
      },
      select: {
        bookingId: true,
        type: true,
        amount: true,
        booking: {
          select: {
            customer: {
              select: { id: true, fullName: true, membershipTier: { select: { name: true } } },
            },
          },
        },
      },
    });

    const members = new Map<string, TopMember & { bookings: Set<string> }>();
    for (const payment of payments) {
      const customer = payment.booking.customer;
      if (!customer) continue;
      const member = members.get(customer.id) ?? {
        id: customer.id,
        fullName: customer.fullName,
        tier: customer.membershipTier?.name ?? null,
        bookingCount: 0,
        spent: 0,
        bookings: new Set<string>(),
      };
      member.spent += payment.type === 'REFUND' ? -payment.amount : payment.amount;
      member.bookings.add(payment.bookingId);
      members.set(customer.id, member);
    }

    return [...members.values()]
      .filter((member) => member.spent > 0)
      .sort((a, b) => b.spent - a.spent)
      .slice(0, limit)
      .map(({ bookings, ...member }) => ({ ...member, bookingCount: bookings.size }));
  }

  async getRevenueReport(query: RevenueReportQueryDto): Promise<RevenueReport> {
    const range = resolveReportDateRange(query.fromDate, query.toDate);
    if (range.dates.length > 366) {
      throw new BadRequestException('Date range cannot exceed 366 days');
    }

    let sportFilter: { id: string; name: string; slug: string } | null = null;
    if (query.sportId || query.sportSlug) {
      const sport = await this.prisma.sportCategory.findFirst({
        where: query.sportId ? { id: query.sportId } : { slug: query.sportSlug },
        select: { id: true, name: true, slug: true },
      });
      if (!sport) {
        throw new NotFoundException('Sport category not found');
      }
      sportFilter = sport;
    }

    const [sports, facilities, maintenanceBlocks, bookingSlots, payments] = await Promise.all([
      this.prisma.sportCategory.findMany({
        where: sportFilter ? { id: sportFilter.id } : { isActive: true },
        select: { id: true, name: true, slug: true, bookingUnit: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.facility.findMany({
        where: {
          ...(sportFilter ? { sportId: sportFilter.id } : {}),
          status: { not: 'INACTIVE' },
        },
        select: {
          id: true,
          sportId: true,
          name: true,
          maxCapacity: true,
          openTime: true,
          closeTime: true,
          status: true,
        },
      }),
      this.prisma.facilityBlock.findMany({
        where: {
          reason: 'MAINTENANCE',
          blockDate: { gte: range.fromDateDb, lte: range.toDateDb },
          ...(sportFilter ? { facility: { sportId: sportFilter.id } } : {}),
        },
        select: {
          facilityId: true,
          blockDate: true,
          startTime: true,
          endTime: true,
        },
      }),
      this.prisma.bookingSlot.findMany({
        where: {
          bookingDate: { gte: range.fromDateDb, lte: range.toDateDb },
          booking: { status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] } },
          ...(sportFilter ? { facility: { sportId: sportFilter.id } } : {}),
        },
        select: {
          bookingId: true,
          facilityId: true,
          bookingDate: true,
          startTime: true,
          endTime: true,
          quantity: true,
          booking: { select: { status: true } },
          facility: { select: { sportId: true } },
        },
      }),
      this.prisma.payment.findMany({
        where: {
          status: 'PAID',
          paidAt: { gte: range.periodStartUtc, lt: range.periodEndExclusiveUtc },
          ...(sportFilter
            ? { booking: { slots: { some: { facility: { sportId: sportFilter.id } } } } }
            : {}),
        },
        orderBy: { paidAt: 'desc' },
        select: {
          id: true,
          bookingId: true,
          type: true,
          method: true,
          amount: true,
          paidAt: true,
          booking: {
            select: {
              bookingCode: true,
              status: true,
              walkInName: true,
              customer: { select: { fullName: true } },
              slots: {
                take: 1,
                select: {
                  facility: {
                    select: {
                      name: true,
                      sportId: true,
                      sport: { select: { name: true, slug: true } },
                    },
                  },
                },
              },
              payments: {
                where: { type: 'REFUND', status: 'PAID' },
                select: { id: true },
                take: 1,
              },
            },
          },
        },
      }),
    ]);

    return computeRevenueReport({
      fromDate: range.fromDate,
      toDate: range.toDate,
      dates: range.dates,
      sportFilter,
      generatedAt: new Date(),
      sports: sports.map((sport) => ({
        id: sport.id,
        name: sport.name,
        slug: sport.slug,
        bookingUnit: sport.bookingUnit as BookingUnit,
      })),
      facilities: facilities.map((facility) => ({
        id: facility.id,
        sportId: facility.sportId,
        name: facility.name,
        maxCapacity: facility.maxCapacity,
        openTime: facility.openTime,
        closeTime: facility.closeTime,
        status: facility.status as FacilityStatus,
      })),
      maintenanceBlocks: maintenanceBlocks.map((block) => ({
        facilityId: block.facilityId,
        blockDate: block.blockDate.toISOString().slice(0, 10),
        startTime: block.startTime,
        endTime: block.endTime,
      })),
      bookingSlots: bookingSlots.map((slot) => ({
        bookingId: slot.bookingId,
        bookingStatus: slot.booking.status as BookingStatus,
        facilityId: slot.facilityId,
        sportId: slot.facility.sportId,
        bookingDate: slot.bookingDate.toISOString().slice(0, 10),
        startTime: slot.startTime,
        endTime: slot.endTime,
        quantity: slot.quantity,
      })),
      payments: payments.map((payment) => {
        const firstFacility = payment.booking.slots[0]?.facility;
        return {
          id: payment.id,
          bookingId: payment.bookingId,
          bookingCode: payment.booking.bookingCode,
          bookingStatus: payment.booking.status as BookingStatus,
          hasPaidRefund: payment.booking.payments.length > 0,
          customerName:
            payment.booking.customer?.fullName ?? payment.booking.walkInName ?? 'Walk-in Guest',
          sportId: firstFacility?.sportId ?? null,
          sportName: firstFacility?.sport.name ?? '',
          sportSlug: firstFacility?.sport.slug ?? '',
          facilityName: firstFacility?.name ?? '',
          type: payment.type as PaymentType,
          method: payment.method as PaymentMethod,
          amount: payment.amount,
          paidAt: payment.paidAt ?? new Date(),
        };
      }),
    });
  }
}
