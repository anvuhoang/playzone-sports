import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { lockFacilities } from './domain/locks';
import { calculateQuote } from './domain/pricing';
import { dayTypeOf, parseBookingDate, slotStartAt, splitIntoHours, TimeRange } from './domain/time';

export interface SlotRequest {
  facilityId: string;
  /** "YYYY-MM-DD", local to the complex. */
  date: string;
  startTime: string;
  endTime: string;
  /** Swimmers for a pool session; always 1 for a court. */
  quantity: number;
}

export interface PricedSlots {
  lines: {
    facilityId: string;
    bookingDate: Date;
    startTime: string;
    endTime: string;
    quantity: number;
    unitPrice: number;
  }[];
  subtotal: number;
  depositRate: number;
}

const CODE_ATTEMPTS = 3;

@Injectable()
export class SlotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Checks that the slot is free and prices it. Call inside a transaction, then write the booking
   * with the same `tx`. Pass excludeBookingId when rescheduling so a booking does not block itself.
   */
  async checkAndPrice(
    tx: Prisma.TransactionClient,
    request: SlotRequest,
    options: { excludeBookingId?: string } = {},
  ): Promise<PricedSlots> {
    const { facilityId, date, quantity } = request;
    const { bookingDate, hours } = this.parse(request);

    await lockFacilities(tx, [facilityId]);
    // Read the clock after the lock: a waiting transaction must not use a stale "now".
    const now = new Date();

    const facility = await tx.facility.findUnique({
      where: { id: facilityId },
      include: { sport: true },
    });
    if (!facility) throw new NotFoundException('Facility not found');
    if (facility.status !== 'AVAILABLE' || !facility.sport.isActive) {
      throw new ConflictException('Facility is currently unavailable');
    }
    if (facility.sport.bookingUnit === 'COURT' && quantity !== 1) {
      throw new BadRequestException('A court is booked as a whole; quantity must be 1');
    }
    if (request.startTime < facility.openTime || request.endTime > facility.closeTime) {
      throw new BadRequestException(
        `Facility is open from ${facility.openTime} to ${facility.closeTime}`,
      );
    }
    if (slotStartAt(date, request.startTime) <= now) {
      throw new BadRequestException('This time slot has already started');
    }

    const block = await tx.facilityBlock.findFirst({
      where: {
        facilityId,
        blockDate: bookingDate,
        startTime: { lt: request.endTime },
        endTime: { gt: request.startTime },
      },
    });
    if (block) {
      throw new ConflictException(`Slot is blocked for ${block.reason.toLowerCase()}`);
    }

    const rules = await tx.pricingRule.findMany({
      where: {
        sportId: facility.sportId,
        facilityTier: facility.tier,
        dayType: dayTypeOf(date),
        isActive: true,
      },
    });

    const lines: PricedSlots['lines'] = [];
    let depositRate = 0;
    for (const hour of hours) {
      // Capacity is checked hour by hour: two back-to-back bookings must not be added together.
      const taken = await this.takenSeats(tx, facilityId, bookingDate, hour, now, options);
      if (taken + quantity > facility.maxCapacity) {
        throw new ConflictException(
          facility.maxCapacity === 1
            ? `The ${hour.startTime} slot has already been booked or held by another customer`
            : `Only ${Math.max(0, facility.maxCapacity - taken)} places left at ${hour.startTime}`,
        );
      }

      const rule = rules.find((r) => r.startTime <= hour.startTime && hour.endTime <= r.endTime);
      if (!rule) {
        throw new ConflictException(`No price is configured for ${date} at ${hour.startTime}`);
      }
      depositRate = Math.max(depositRate, rule.depositRate);
      lines.push({ facilityId, bookingDate, ...hour, quantity, unitPrice: rule.pricePerHour });
    }

    const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
    return { lines, subtotal, depositRate };
  }

  /**
   * Holds one or more slots for a member while they pay: creates a LOCKED booking that stops
   * counting once lockExpiresAt passes. Vouchers and points are applied later, when UC-04 confirms
   * the booking.
   */
  async holdSlot(customerId: string, request: SlotRequest | SlotRequest[]) {
    const requests = Array.isArray(request) ? request : [request];
    const ttlMinutes = this.config.get<number>('SLOT_LOCK_TTL_MINUTES', 10);

    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const priced = await this.checkAndPriceAll(tx, requests);
            const customer = await tx.user.findUniqueOrThrow({
              where: { id: customerId },
              include: { membershipTier: true },
            });
            const quote = calculateQuote({
              facilitySubtotal: priced.subtotal,
              depositRate: priced.depositRate,
              tierDiscountPercent: customer.membershipTier?.discountPercent,
            });

            return tx.booking.create({
              data: {
                bookingCode: this.bookingCode(),
                customerId,
                status: 'LOCKED',
                lockExpiresAt: new Date(Date.now() + ttlMinutes * 60_000),
                facilitySubtotal: quote.facilitySubtotal,
                discountAmount: quote.discountAmount,
                depositRequired: quote.depositRequired,
                totalAmount: quote.netFacilityAmount,
                slots: { create: priced.lines },
              },
              include: { slots: true },
            });
          },
          { timeout: 10_000 },
        );
      } catch (error) {
        const duplicateCode =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
        if (!duplicateCode || attempt >= CODE_ATTEMPTS) throw error;
      }
    }
  }

  /** checkAndPrice for several slots of one booking, which must not overlap each other. */
  async checkAndPriceAll(
    tx: Prisma.TransactionClient,
    requests: SlotRequest[],
    options: { excludeBookingId?: string } = {},
  ): Promise<PricedSlots> {
    const overlap = requests.some((a, i) =>
      requests.some(
        (b, j) =>
          i < j &&
          a.facilityId === b.facilityId &&
          a.date === b.date &&
          a.startTime < b.endTime &&
          b.startTime < a.endTime,
      ),
    );
    if (overlap) throw new BadRequestException('The same time slot was chosen twice');

    // All locks are taken together, in one order, so two multi-court bookings cannot deadlock.
    await lockFacilities(
      tx,
      requests.map((request) => request.facilityId),
    );

    const priced: PricedSlots = { lines: [], subtotal: 0, depositRate: 0 };
    for (const request of requests) {
      const one = await this.checkAndPrice(tx, request, options);
      priced.lines.push(...one.lines);
      priced.subtotal += one.subtotal;
      priced.depositRate = Math.max(priced.depositRate, one.depositRate);
    }
    return priced;
  }

  private parse(request: SlotRequest): { bookingDate: Date; hours: TimeRange[] } {
    if (!Number.isInteger(request.quantity) || request.quantity < 1) {
      throw new BadRequestException('Quantity must be a positive whole number');
    }
    try {
      return { bookingDate: parseBookingDate(request.date), hours: splitIntoHours(request) };
    } catch (error) {
      if (error instanceof RangeError) throw new BadRequestException(error.message);
      throw error;
    }
  }

  private async takenSeats(
    tx: Prisma.TransactionClient,
    facilityId: string,
    bookingDate: Date,
    hour: TimeRange,
    now: Date,
    options: { excludeBookingId?: string },
  ): Promise<number> {
    const result = await tx.bookingSlot.aggregate({
      _sum: { quantity: true },
      where: {
        facilityId,
        bookingDate,
        startTime: { lt: hour.endTime },
        endTime: { gt: hour.startTime },
        booking: {
          id: options.excludeBookingId ? { not: options.excludeBookingId } : undefined,
          OR: [
            { status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] } },
            { status: 'LOCKED', lockExpiresAt: { gt: now } },
          ],
        },
      },
    });
    return result._sum.quantity ?? 0;
  }

  /** PZ-YYYYMMDD-XXXX, dated in the complex's timezone. */
  private bookingCode(): string {
    const day = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return `PZ-${day.replaceAll('-', '')}-${String(randomInt(10_000)).padStart(4, '0')}`;
  }
}
