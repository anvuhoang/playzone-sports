import { Prisma } from '@prisma/client';
import { BookingView } from '@playzone/shared';
import { canReschedule, cancellationOutcome } from './domain/policy';
import { slotStartAt } from './domain/time';

export const bookingInclude = {
  slots: {
    include: { facility: { include: { sport: true } } },
    orderBy: [{ bookingDate: 'asc' }, { startTime: 'asc' }],
  },
  payments: true,
} satisfies Prisma.BookingInclude;

export type BookingRecord = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

const dateText = (date: Date) => date.toISOString().slice(0, 10);

/** When the booking's first hour begins; the 24-hour rules count from here. */
export function firstSlotStart(booking: BookingRecord): Date {
  const first = booking.slots[0];
  return slotStartAt(dateText(first.bookingDate), first.startTime);
}

/** A hold that ran out keeps the LOCKED status in the database, so it is decided on reading. */
export function effectiveStatus(booking: BookingRecord, now: Date) {
  const lapsed =
    booking.status === 'LOCKED' && (!booking.lockExpiresAt || booking.lockExpiresAt <= now);
  return lapsed ? 'EXPIRED' : booking.status;
}

export function depositPaidOf(booking: BookingRecord): number {
  return booking.payments
    .filter((payment) => payment.type === 'DEPOSIT' && payment.status === 'PAID')
    .reduce((sum, payment) => sum + payment.amount, 0);
}

export function toBookingView(booking: BookingRecord, now = new Date()): BookingView {
  const status = effectiveStatus(booking, now);
  const start = firstSlotStart(booking);
  const outcome = cancellationOutcome(status, start, now);
  const sport = booking.slots[0].facility.sport;

  return {
    id: booking.id,
    bookingCode: booking.bookingCode,
    status,
    sport: { id: sport.id, name: sport.name, slug: sport.slug, bookingUnit: sport.bookingUnit },
    slots: booking.slots.map((slot) => ({
      facilityId: slot.facilityId,
      facilityName: slot.facility.name,
      date: dateText(slot.bookingDate),
      startTime: slot.startTime,
      endTime: slot.endTime,
      quantity: slot.quantity,
      unitPrice: slot.unitPrice,
    })),
    lockExpiresAt: status === 'LOCKED' ? booking.lockExpiresAt!.toISOString() : null,
    facilitySubtotal: booking.facilitySubtotal,
    discountAmount: booking.discountAmount,
    pointsRedeemed: booking.pointsRedeemed,
    depositRequired: booking.depositRequired,
    depositPaid: depositPaidOf(booking),
    totalAmount: booking.totalAmount,
    canCancel: outcome !== 'NOT_ALLOWED',
    forfeitsDeposit: outcome === 'FORFEIT',
    canReschedule: canReschedule(status, start, now),
  };
}
