import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import {
  BookingPage,
  BookingQuote,
  BookingSummary,
  BookingView,
  ConfirmBookingDto,
  ConfirmBookingResult,
  ListBookingsDto,
  LockSlotDto,
  QuoteBookingDto,
  RescheduleBookingDto,
  RescheduleResult,
} from '@playzone/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentConfirmationService } from '../payments/payment-confirmation.service';
import { PayosService } from '../payments/payos.service';
import {
  BookingRecord,
  bookingInclude,
  depositPaidOf,
  effectiveStatus,
  firstSlotStart,
  toBookingView,
} from './booking.view';
import { consumeDiscounts, restoreDiscounts, returnPoints } from './domain/discounts';
import { lockFacilities } from './domain/locks';
import { canReschedule, cancellationOutcome } from './domain/policy';
import { calculateQuote, isVoucherUsable } from './domain/pricing';
import { dayTypeOf, localToday, parseBookingDate, splitIntoHours } from './domain/time';
import { SlotService } from './slot.service';

/** Online booking by members: UC-04 (pay the deposit), UC-05 (cancel), UC-06 (reschedule). */
@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly slots: SlotService,
    private readonly payos: PayosService,
    private readonly confirmation: PaymentConfirmationService,
  ) {}

  async hold(customerId: string, dto: LockSlotDto): Promise<BookingView> {
    // A member keeps one unpaid hold at a time, so going back to change it does not block them.
    const previous = await this.prisma.booking.findMany({
      where: { customerId, status: 'LOCKED' },
      include: { payments: true },
    });
    if (previous.length > 0) {
      await this.prisma.booking.updateMany({
        where: { id: { in: previous.map((booking) => booking.id) }, status: 'LOCKED' },
        data: { status: 'EXPIRED', lockExpiresAt: null },
      });
      await this.cancelPendingPayments(previous.flatMap((booking) => booking.payments));
    }

    const held = await this.slots.holdSlot(
      customerId,
      dto.slots.map((slot) => ({ ...slot, date: dto.date })),
    );
    return this.view(customerId, held!.id);
  }

  async detail(customerId: string, id: string): Promise<BookingView> {
    await this.syncPayments({ id, customerId });
    return this.view(customerId, id);
  }

  async list(customerId: string, query: ListBookingsDto): Promise<BookingPage> {
    const { scope, page, limit } = query;
    const now = new Date();

    await this.syncPayments({ customerId });
    // Prisma cannot order by a booking's first slot, so one member's bookings are sorted here.
    const bookings = await this.prisma.booking.findMany({
      where: this.scopeWhere(customerId, scope),
      include: bookingInclude,
    });
    bookings.sort((a, b) => firstSlotStart(a).getTime() - firstSlotStart(b).getTime());
    if (scope === 'history') bookings.reverse();

    return {
      items: bookings
        .slice((page - 1) * limit, page * limit)
        .map((booking) => toBookingView(booking, now)),
      meta: { page, limit, total: bookings.length, totalPages: Math.ceil(bookings.length / limit) },
    };
  }

  async summary(customerId: string): Promise<BookingSummary> {
    const [upcoming, history, completed, member] = await Promise.all([
      this.prisma.booking.count({ where: this.scopeWhere(customerId, 'upcoming') }),
      this.prisma.booking.count({ where: this.scopeWhere(customerId, 'history') }),
      this.prisma.booking.findMany({
        where: { customerId, status: 'COMPLETED' },
        include: { slots: true },
      }),
      this.prisma.user.findUniqueOrThrow({ where: { id: customerId } }),
    ]);

    return {
      upcoming,
      history,
      hoursPlayed: completed
        .flatMap((booking) => booking.slots)
        .reduce((sum, slot) => sum + splitIntoHours(slot).length, 0),
      courtSpend: completed.reduce((sum, booking) => sum + booking.totalAmount, 0),
      loyaltyPoints: member.loyaltyPoints,
    };
  }

  async quote(customerId: string, id: string, dto: QuoteBookingDto): Promise<BookingQuote> {
    const booking = await this.held(this.prisma, customerId, id);
    return (await this.priceHold(this.prisma, booking, dto)).quote;
  }

  /**
   * Applies the discounts to a hold and collects the deposit. With PayOS keys the member pays on the
   * PayOS page and the webhook confirms; without them the payment is simulated here.
   */
  async confirm(customerId: string, dto: ConfirmBookingDto): Promise<ConfirmBookingResult> {
    const online = this.payos.isConfigured();
    const orderCode = this.payos.generateOrderCode();

    const { booking, amount } = await this.prisma.$transaction(async (tx) => {
      const found = await this.held(tx, customerId, dto.bookingId);
      await lockFacilities(
        tx,
        found.slots.map((slot) => slot.facilityId),
      );
      const booking = await this.held(tx, customerId, dto.bookingId);
      const { quote, voucherId } = await this.priceHold(tx, booking, dto);

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          voucherId,
          discountAmount: quote.facilitySubtotal - quote.netFacilityAmount,
          pointsRedeemed: quote.pointsUsed,
          depositRequired: quote.depositRequired,
          totalAmount: quote.netFacilityAmount,
        },
      });
      await tx.payment.updateMany({
        where: { bookingId: booking.id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      // Discounts that cover the whole fee leave nothing to pay.
      if (quote.depositRequired === 0) {
        await tx.booking.update({
          where: { id: booking.id },
          data: { status: 'CONFIRMED', lockExpiresAt: null },
        });
        await consumeDiscounts(tx, booking.id);
        return { booking, amount: 0 };
      }

      await tx.payment.create({
        data: {
          bookingId: booking.id,
          type: 'DEPOSIT',
          method: online ? 'PAYOS_QR' : 'BANK_TRANSFER',
          amount: quote.depositRequired,
          orderCode: BigInt(orderCode),
          expiresAt: booking.lockExpiresAt,
        },
      });
      return { booking, amount: quote.depositRequired };
    });

    await this.cancelLinks(booking.payments);
    let checkoutUrl: string | null = null;
    if (amount > 0 && online) {
      checkoutUrl = await this.createLink(
        orderCode,
        amount,
        booking,
        `/book/checkout/${booking.id}`,
        booking.lockExpiresAt ?? undefined,
      );
    } else if (amount > 0) {
      const result = await this.confirmation.confirm({
        orderCode: BigInt(orderCode),
        amount,
        reference: 'SIMULATED',
      });
      if (result !== 'CONFIRMED') throw new ConflictException('Your hold has expired');
    }

    return { booking: await this.view(customerId, booking.id), checkoutUrl };
  }

  async cancel(customerId: string, id: string, confirmForfeit: boolean): Promise<BookingView> {
    const payments = await this.prisma.$transaction(async (tx) => {
      const found = await this.owned(tx, customerId, id);
      await lockFacilities(
        tx,
        found.slots.map((slot) => slot.facilityId),
      );
      const booking = await this.owned(tx, customerId, id);
      const now = new Date();
      const outcome = cancellationOutcome(
        effectiveStatus(booking, now),
        firstSlotStart(booking),
        now,
      );

      if (outcome === 'NOT_ALLOWED') {
        throw new BadRequestException('This booking can no longer be cancelled');
      }
      if (outcome === 'FORFEIT' && !confirmForfeit) {
        throw new BadRequestException(
          'Cancelling less than 24 hours before the start forfeits the deposit',
        );
      }

      // Conditional, so a booking that was checked in meanwhile is not cancelled.
      const cancelled = await tx.booking.updateMany({
        where: { id, status: booking.status },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          lockExpiresAt: null,
          cancelReason:
            outcome === 'FORFEIT' ? 'Cancelled late, deposit kept' : 'Cancelled by member',
        },
      });
      if (cancelled.count === 0) throw new ConflictException('Booking has changed, please reload');
      await tx.payment.updateMany({
        where: { bookingId: id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      if (outcome === 'REFUND') {
        const paid = depositPaidOf(booking);
        if (paid > 0) {
          // PayOS cannot send money back, so staff transfer it; this row is the record of it.
          await tx.payment.create({
            data: {
              bookingId: id,
              type: 'REFUND',
              method: 'BANK_TRANSFER',
              status: 'PAID',
              amount: paid,
              paidAt: now,
            },
          });
        }
        await restoreDiscounts(tx, id);
      }
      return booking.payments;
    });

    await this.cancelLinks(payments);
    return this.view(customerId, id);
  }

  /** Moves a paid booking to other hours or courts of the same sport, keeping its length. */
  async reschedule(
    customerId: string,
    id: string,
    dto: RescheduleBookingDto,
  ): Promise<RescheduleResult> {
    const online = this.payos.isConfigured();
    const orderCode = this.payos.generateOrderCode();

    const change = await this.prisma.$transaction(
      async (tx) => {
        const found = await this.owned(tx, customerId, id);
        const requests = dto.slots.map((slot) => ({ ...slot, date: dto.date }));
        await lockFacilities(tx, [
          ...found.slots.map((slot) => slot.facilityId),
          ...requests.map((request) => request.facilityId),
        ]);
        const booking = await this.owned(tx, customerId, id);
        if (!canReschedule(booking.status, firstSlotStart(booking), new Date())) {
          throw new BadRequestException(
            'Only confirmed bookings can be rescheduled, at least 24 hours before the start',
          );
        }

        const priced = await this.slots.checkAndPriceAll(tx, requests, { excludeBookingId: id });
        this.assertSameLength(booking, priced.lines);
        const sportId = booking.slots[0].facility.sportId;
        const targets = await tx.facility.findMany({
          where: { id: { in: requests.map((request) => request.facilityId) } },
        });
        if (targets.some((facility) => facility.sportId !== sportId)) {
          throw new BadRequestException('You can only move to a court of the same sport');
        }

        const customer = await tx.user.findUniqueOrThrow({
          where: { id: customerId },
          include: { membershipTier: true },
        });
        const voucher = booking.voucherId
          ? await tx.promotionVoucher.findUnique({ where: { id: booking.voucherId } })
          : null;
        // The voucher and points were already granted, so they are not checked again.
        const quote = calculateQuote({
          facilitySubtotal: priced.subtotal,
          depositRate: priced.depositRate,
          tierDiscountPercent: customer.membershipTier?.discountPercent,
          voucher: voucher ?? undefined,
          pointsToRedeem: booking.pointsRedeemed,
          pointsBalance: booking.pointsRedeemed,
        });
        const paid = depositPaidOf(booking);
        const extra = Math.max(0, quote.depositRequired - paid);
        const result = {
          depositRequired: quote.depositRequired,
          depositPaid: paid,
          extraDeposit: extra,
          totalAmount: quote.netFacilityAmount,
          record: booking,
        };
        if (dto.preview) return result;

        await tx.bookingSlot.deleteMany({ where: { bookingId: id } });
        await tx.booking.update({
          where: { id },
          data: {
            facilitySubtotal: quote.facilitySubtotal,
            discountAmount: quote.discountAmount,
            pointsRedeemed: quote.pointsUsed,
            depositRequired: quote.depositRequired,
            totalAmount: quote.netFacilityAmount,
            slots: { create: priced.lines },
          },
        });
        // A cheaper slot can leave points that no longer fit under the 50% cap.
        const unused = booking.pointsRedeemed - quote.pointsUsed;
        if (unused > 0) {
          await returnPoints(tx, {
            userId: customerId,
            bookingId: id,
            points: unused,
            description: `Points returned for booking ${booking.bookingCode}`,
          });
        }
        await tx.bookingRescheduleLog.create({
          data: {
            bookingId: id,
            changedById: customerId,
            fromSlots: toBookingView(booking).slots as unknown as Prisma.InputJsonValue,
            toSlots: priced.lines.map((line) => ({
              ...line,
              bookingDate: line.bookingDate.toISOString().slice(0, 10),
            })),
            priceDelta: quote.netFacilityAmount - booking.totalAmount,
          },
        });
        if (extra > 0) {
          // Without PayOS the top-up is simulated. With it, anything unpaid is settled at check-out.
          await tx.payment.create({
            data: {
              bookingId: id,
              type: 'DEPOSIT',
              method: online ? 'PAYOS_QR' : 'BANK_TRANSFER',
              status: online ? 'PENDING' : 'PAID',
              paidAt: online ? null : new Date(),
              reference: online ? null : 'SIMULATED',
              amount: extra,
              orderCode: BigInt(orderCode),
            },
          });
        }
        return result;
      },
      { timeout: 10_000 },
    );

    const { record, ...amounts } = change;
    let checkoutUrl: string | null = null;
    if (!dto.preview && online && amounts.extraDeposit > 0) {
      // The move is already saved; if PayOS is down the difference is collected at check-out.
      checkoutUrl = await this.createLink(
        orderCode,
        amounts.extraDeposit,
        record,
        '/bookings',
      ).catch((error: Error) => {
        this.logger.warn(`No payment link for ${record.bookingCode}: ${error.message}`);
        return null;
      });
    }
    return { ...amounts, booking: await this.view(customerId, id), checkoutUrl };
  }

  private async view(customerId: string, id: string): Promise<BookingView> {
    return toBookingView(await this.owned(this.prisma, customerId, id));
  }

  /**
   * Asks PayOS about unpaid links, so a payment is recorded even when the webhook cannot reach this
   * server (on a developer's machine, for one). The answer comes from PayOS, never from the browser.
   */
  private async syncPayments(booking: Prisma.BookingWhereInput) {
    if (!this.payos.isConfigured()) return;
    const pending = await this.prisma.payment.findMany({
      where: { status: 'PENDING', paymentLinkId: { not: null }, booking },
    });
    for (const payment of pending) {
      try {
        const link = await this.payos.getPaymentLink(Number(payment.orderCode));
        if (link.status !== 'PAID') continue;
        await this.confirmation.confirm({
          orderCode: payment.orderCode!,
          amount: link.amountPaid,
          reference: link.transactions[0]?.reference ?? 'PAYOS',
        });
      } catch (error) {
        this.logger.warn(`Could not check order ${payment.orderCode}: ${(error as Error).message}`);
      }
    }
  }

  private scopeWhere(
    customerId: string,
    scope: ListBookingsDto['scope'],
  ): Prisma.BookingWhereInput {
    const today = parseBookingDate(localToday());
    const paid: Prisma.BookingWhereInput = { status: { in: ['CONFIRMED', 'CHECKED_IN'] } };

    if (scope === 'upcoming') {
      return {
        customerId,
        slots: { some: { bookingDate: { gte: today } } },
        OR: [paid, { status: 'LOCKED', lockExpiresAt: { gt: new Date() } }],
      };
    }
    return {
      customerId,
      slots: { some: {} },
      OR: [
        { status: { in: ['COMPLETED', 'CANCELLED'] } },
        { ...paid, slots: { every: { bookingDate: { lt: today } } } },
      ],
    };
  }

  /** Another member's booking is reported as missing, not as forbidden. */
  private async owned(
    db: Prisma.TransactionClient,
    customerId: string,
    id: string,
  ): Promise<BookingRecord> {
    const booking = await db.booking.findFirst({
      where: { id, customerId },
      include: bookingInclude,
    });
    if (!booking || booking.slots.length === 0) throw new NotFoundException('Booking not found');
    return booking;
  }

  private async held(db: Prisma.TransactionClient, customerId: string, id: string) {
    const booking = await this.owned(db, customerId, id);
    const status = effectiveStatus(booking, new Date());
    if (status === 'EXPIRED') throw new ConflictException('Your hold has expired');
    if (status !== 'LOCKED') throw new ConflictException('Booking has changed, please reload');
    return booking;
  }

  private async priceHold(
    db: Prisma.TransactionClient,
    booking: BookingRecord,
    dto: QuoteBookingDto,
  ): Promise<{ quote: BookingQuote; voucherId: string | null }> {
    const customer = await db.user.findUniqueOrThrow({
      where: { id: booking.customerId! },
      include: { membershipTier: true },
    });
    const code = dto.voucherCode?.toUpperCase();
    const voucher = code ? await db.promotionVoucher.findUnique({ where: { code } }) : null;
    if (code && !(voucher && isVoucherUsable(voucher, booking.facilitySubtotal, new Date()))) {
      throw new BadRequestException('This voucher cannot be used for this booking');
    }

    const depositRate = await this.depositRateOf(db, booking);
    const quote = calculateQuote({
      facilitySubtotal: booking.facilitySubtotal,
      depositRate,
      tierDiscountPercent: customer.membershipTier?.discountPercent,
      voucher: voucher ?? undefined,
      pointsToRedeem: dto.pointsToRedeem,
      pointsBalance: customer.loyaltyPoints,
    });

    return {
      voucherId: voucher?.id ?? null,
      quote: {
        facilitySubtotal: quote.facilitySubtotal,
        tierName: customer.membershipTier?.name ?? null,
        tierPercent: customer.membershipTier?.discountPercent ?? 0,
        tierDiscount: quote.tierDiscount,
        voucherCode: voucher?.code ?? null,
        voucherDiscount: quote.voucherDiscount,
        pointsDiscount: quote.pointsDiscount,
        pointsUsed: quote.pointsUsed,
        pointsBalance: customer.loyaltyPoints,
        netFacilityAmount: quote.netFacilityAmount,
        depositRate,
        depositRequired: quote.depositRequired,
        simulated: !this.payos.isConfigured(),
      },
    };
  }

  /** The highest deposit rate among the held hours (business rules, section 3). */
  private async depositRateOf(db: Prisma.TransactionClient, booking: BookingRecord) {
    const rules = await db.pricingRule.findMany({
      where: { sportId: booking.slots[0].facility.sportId, isActive: true },
    });
    const rates = booking.slots.map((slot) => {
      const date = slot.bookingDate.toISOString().slice(0, 10);
      const rule = rules.find(
        (r) =>
          r.facilityTier === slot.facility.tier &&
          r.dayType === dayTypeOf(date) &&
          r.startTime <= slot.startTime &&
          slot.endTime <= r.endTime,
      );
      if (!rule) {
        throw new ConflictException(`No price is configured for ${date} at ${slot.startTime}`);
      }
      return rule.depositRate;
    });
    return Math.max(...rates);
  }

  /** The same number of hours and of swimmers as before; only the time and court may change. */
  private assertSameLength(booking: BookingRecord, lines: { quantity: number }[]) {
    const before = booking.slots.flatMap((slot) => splitIntoHours(slot).map(() => slot.quantity));
    const after = lines.map((line) => line.quantity);
    if (before.sort().join() !== after.sort().join()) {
      throw new BadRequestException('A rescheduled booking must keep the same number of hours');
    }
  }

  private async createLink(
    orderCode: number,
    amount: number,
    booking: BookingRecord,
    path: string,
    expiresAt?: Date,
  ): Promise<string> {
    const webUrl = this.config.get<string>('CORS_ORIGIN', 'http://localhost:3000').split(',')[0];
    const request = {
      orderCode,
      amount,
      // At most 9 characters for banks not linked through PayOS: "P" + month, day and number.
      description: `P${booking.bookingCode.replaceAll('-', '').slice(-8)}`,
      returnUrl: `${webUrl}${path}`,
      cancelUrl: `${webUrl}${path}`,
      ...(expiresAt ? { expiredAt: Math.floor(expiresAt.getTime() / 1000) } : {}),
    };
    const link = await this.payos.createPaymentLink(request).catch((error: Error) => {
      this.logger.error(`PayOS refused order ${orderCode}: ${error.message}`);
      throw new ServiceUnavailableException(
        'PayOS could not create the payment. Please try again.',
      );
    });
    await this.prisma.payment.update({
      where: { orderCode: BigInt(orderCode) },
      data: {
        paymentLinkId: link.paymentLinkId,
        checkoutUrl: link.checkoutUrl,
        qrCode: link.qrCode,
      },
    });
    return link.checkoutUrl;
  }

  private async cancelPendingPayments(payments: BookingRecord['payments']) {
    const pending = payments.filter((payment) => payment.status === 'PENDING');
    await this.prisma.payment.updateMany({
      where: { id: { in: pending.map((payment) => payment.id) }, status: 'PENDING' },
      data: { status: 'CANCELLED' },
    });
    await this.cancelLinks(pending);
  }

  /** Stops an unpaid QR from being scanned. A failure here must not undo the change already made. */
  private async cancelLinks(payments: BookingRecord['payments']) {
    for (const payment of payments) {
      if (payment.status !== 'PENDING' || !payment.paymentLinkId) continue;
      await this.payos
        .cancelPaymentLink(Number(payment.orderCode), 'Replaced or cancelled')
        .catch((error: Error) =>
          this.logger.warn(`Could not cancel link ${payment.orderCode}: ${error.message}`),
        );
    }
  }
}
