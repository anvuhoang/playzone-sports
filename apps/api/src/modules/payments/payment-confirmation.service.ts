import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { consumeDiscounts } from '../bookings/domain/discounts';
import { lockFacilities } from '../bookings/domain/locks';

export interface ReceivedPayment {
  orderCode: bigint;
  amount: number;
  reference: string;
}

export type ConfirmationResult = 'CONFIRMED' | 'IGNORED' | 'AMOUNT_MISMATCH' | 'REFUND_REQUIRED';

@Injectable()
export class PaymentConfirmationService {
  private readonly logger = new Logger(PaymentConfirmationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Records money reported by a verified webhook. Safe to call again for the same order. */
  async confirm(received: ReceivedPayment): Promise<ConfirmationResult> {
    const payment = await this.prisma.payment.findUnique({
      where: { orderCode: received.orderCode },
      include: { booking: { include: { slots: true } } },
    });
    if (!payment || payment.status === 'PAID') return 'IGNORED';

    if (received.amount !== payment.amount) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          reference: received.reference,
          failureReason: `AMOUNT_MISMATCH: expected ${payment.amount}, received ${received.amount}`,
        },
      });
      this.logger.warn(`Amount mismatch for orderCode=${received.orderCode}`);
      return 'AMOUNT_MISMATCH';
    }

    return this.prisma.$transaction(
      async (tx) => {
        await lockFacilities(
          tx,
          payment.booking.slots.map((slot) => slot.facilityId),
        );
        const now = new Date();

        const claimed = await tx.payment.updateMany({
          where: { id: payment.id, status: { not: 'PAID' } },
          data: { status: 'PAID', reference: received.reference, paidAt: now, failureReason: null },
        });
        if (claimed.count === 0) return 'IGNORED';
        if (payment.type !== 'DEPOSIT') return 'CONFIRMED';

        const confirmed = await tx.booking.updateMany({
          where: { id: payment.bookingId, status: 'LOCKED', lockExpiresAt: { gt: now } },
          data: { status: 'CONFIRMED', lockExpiresAt: null },
        });
        if (confirmed.count === 1) {
          await consumeDiscounts(tx, payment.bookingId);
          return 'CONFIRMED';
        }

        const booking = await tx.booking.findUniqueOrThrow({ where: { id: payment.bookingId } });
        // An extra deposit after rescheduling arrives on an already confirmed booking.
        if (booking.status === 'CONFIRMED' || booking.status === 'CHECKED_IN') return 'CONFIRMED';

        // The hold ran out, so the slot may belong to someone else now. Keep the money on record.
        await tx.booking.updateMany({
          where: { id: booking.id, status: 'LOCKED' },
          data: { status: 'EXPIRED', lockExpiresAt: null },
        });
        await tx.payment.update({
          where: { id: payment.id },
          data: { failureReason: 'LATE_PAYMENT: refund the customer by bank transfer' },
        });
        this.logger.warn(`Late payment needs a refund, orderCode=${received.orderCode}`);
        return 'REFUND_REQUIRED';
      },
      { timeout: 10_000 },
    );
  }
}
