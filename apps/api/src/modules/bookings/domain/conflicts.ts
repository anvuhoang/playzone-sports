import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { slotStartAt } from './time';

export interface BookingConflict {
  bookingCode: string;
  facilityCode: string;
  date: string;
  startTime: string;
  endTime: string;
}

/**
 * The slots matching `where` that still hold a court: paid bookings and holds that have not expired.
 * Slots that are already over are left out. Call lockFacilities first, in the same transaction.
 */
export async function findActiveBookings(
  tx: Prisma.TransactionClient,
  where: Omit<Prisma.BookingSlotWhereInput, 'booking'>,
): Promise<BookingConflict[]> {
  // Read the clock after the lock, as SlotService does.
  const now = new Date();
  const slots = await tx.bookingSlot.findMany({
    where: {
      ...where,
      booking: {
        OR: [
          { status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] } },
          { status: 'LOCKED', lockExpiresAt: { gt: now } },
        ],
      },
    },
    select: {
      bookingDate: true,
      startTime: true,
      endTime: true,
      booking: { select: { bookingCode: true } },
      facility: { select: { code: true } },
    },
    orderBy: [{ bookingDate: 'asc' }, { startTime: 'asc' }],
  });

  return slots
    .map((slot) => ({
      bookingCode: slot.booking.bookingCode,
      facilityCode: slot.facility.code,
      date: slot.bookingDate.toISOString().slice(0, 10),
      startTime: slot.startTime,
      endTime: slot.endTime,
    }))
    .filter((slot) => slotStartAt(slot.date, slot.endTime) > now);
}

/** 409 that names the booking codes; `error.details` carries the court and time of each slot. */
export function bookingConflictException(conflicts: BookingConflict[]): ConflictException {
  const codes = [...new Set(conflicts.map((conflict) => conflict.bookingCode))];
  return new ConflictException({
    message: `Conflicts with bookings: ${codes.join(', ')}`,
    errors: conflicts,
  });
}
