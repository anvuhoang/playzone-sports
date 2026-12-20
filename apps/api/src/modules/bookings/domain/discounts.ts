import { Prisma } from '@prisma/client';

const discountFields = {
  bookingCode: true,
  customerId: true,
  voucherId: true,
  pointsRedeemed: true,
} satisfies Prisma.BookingSelect;

/**
 * Takes the voucher use and the points of a booking once its deposit is paid. Until then nothing is
 * taken, so a hold that expires costs the member nothing. Call it only in the transaction that
 * moves the booking to CONFIRMED.
 */
export async function consumeDiscounts(tx: Prisma.TransactionClient, bookingId: string) {
  const booking = await tx.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: discountFields,
  });

  if (booking.voucherId) {
    await tx.promotionVoucher.update({
      where: { id: booking.voucherId },
      data: { usedCount: { increment: 1 } },
    });
  }

  if (booking.customerId && booking.pointsRedeemed > 0) {
    await tx.user.update({
      where: { id: booking.customerId },
      data: { loyaltyPoints: { decrement: booking.pointsRedeemed } },
    });
    await tx.pointTransaction.create({
      data: {
        userId: booking.customerId,
        bookingId,
        type: 'REDEEM',
        points: -booking.pointsRedeemed,
        description: `Points used for booking ${booking.bookingCode}`,
      },
    });
  }
}

/** Gives the voucher use and the points back when a paid booking is cancelled in time (UC-05). */
export async function restoreDiscounts(tx: Prisma.TransactionClient, bookingId: string) {
  const booking = await tx.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: discountFields,
  });

  if (booking.voucherId) {
    await tx.promotionVoucher.updateMany({
      where: { id: booking.voucherId, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  }
  if (booking.customerId && booking.pointsRedeemed > 0) {
    await returnPoints(tx, {
      userId: booking.customerId,
      bookingId,
      points: booking.pointsRedeemed,
      description: `Points returned for booking ${booking.bookingCode}`,
    });
  }
}

export async function returnPoints(
  tx: Prisma.TransactionClient,
  entry: { userId: string; bookingId: string; points: number; description: string },
) {
  await tx.user.update({
    where: { id: entry.userId },
    data: { loyaltyPoints: { increment: entry.points } },
  });
  await tx.pointTransaction.create({ data: { ...entry, type: 'ADJUST' } });
}
