# Concurrency & Anti-Double-Booking Design

Preventing double-booking between concurrent online customers (`UC-04`), front-desk walk-in bookings (`UC-09`), maintenance closures (`UC-15`), and tournament bulk-blocks (`UC-18`) is the **#1 non-functional requirement** of PlayZone.

---

## 1. Time-Slot Overlap Condition

All times (`startTime`, `endTime`, `openTime`, `closeTime`) use zero-padded 24-hour `"HH:mm"` strings (e.g. `"06:00"`, `"17:00"`, `"21:00"`), where lexicographical comparison matches chronological comparison.

Two half-open intervals `[startA, endA)` and `[startB, endB)` on the same calendar date overlap **if and only if**:

```text
startA < endB  AND  endA > startB
```

For example:

- `["17:00", "18:00")` and `["18:00", "19:00")` do **not** overlap (`"17:00" < "19:00"` is true, `"18:00" > "18:00"` is **false**).
- `["17:00", "19:00")` and `["18:00", "20:00")` **do** overlap (`"17:00" < "20:00"` and `"19:00" > "18:00"`).

---

## 2. Three Sources of Unavailable Capacity

Inside an interactive database transaction, a requested slot `(facilityId, date, startTime, endTime, requestedQty)` must check:

1. **Facility operational status & hours:**
   - `facility.status === 'AVAILABLE'`
   - `startTime >= facility.openTime && endTime <= facility.closeTime && startTime < endTime`
2. **Maintenance & Tournament Blocks (`FacilityBlock`):**
   - Zero overlapping rows in `FacilityBlock` for `(facilityId, blockDate = date)` where `block.startTime < endTime && block.endTime > startTime`.
3. **Active Reservations (`BookingSlot` joined with `Booking`):**
   - An existing `BookingSlot` counts toward occupied capacity if its parent `Booking` satisfies:
     - `booking.status IN ('CONFIRMED', 'CHECKED_IN', 'COMPLETED')`, **OR**
     - `booking.status === 'LOCKED' && booking.lockExpiresAt > NOW()`
   - Note: Expired locks (`status === 'LOCKED' && lockExpiresAt <= NOW()`) and `CANCELLED` / `EXPIRED` bookings **do not** block new reservations!

---

## 3. Reference Prisma Transaction Pattern (Row-Level Lock)

To serialize concurrent requests targeting the **same** facility without locking unrelated courts, acquire a PostgreSQL row lock (`SELECT id FROM "Facility" WHERE id = $1 FOR UPDATE`) at the start of `prisma.$transaction`:

```ts
import { BadRequestException, ConflictException } from '@nestjs/common';

async lockFacilitySlot(dto: LockSlotDto, userId: string) {
  const lockTtlMinutes = this.config.get<number>('SLOT_LOCK_TTL_MINUTES', 10);
  const bookingDate = new Date(`${dto.date}T00:00:00.000Z`);

  return this.prisma.$transaction(async (tx) => {
    // 1. Serialize concurrent attempts on this exact facility row
    const lockedRows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Facility" WHERE id = ${dto.facilityId} FOR UPDATE
    `;
    if (lockedRows.length === 0) {
      throw new BadRequestException('Facility not found');
    }

    const facility = await tx.facility.findUniqueOrThrow({
      where: { id: dto.facilityId },
    });

    if (facility.status !== 'AVAILABLE') {
      throw new ConflictException('Facility is currently unavailable');
    }

    // 2. Check Maintenance & Tournament blocks (UC-15, UC-18)
    const conflictingBlock = await tx.facilityBlock.findFirst({
      where: {
        facilityId: dto.facilityId,
        blockDate: bookingDate,
        startTime: { lt: dto.endTime },
        endTime: { gt: dto.startTime },
      },
    });

    if (conflictingBlock) {
      throw new ConflictException(
        `Slot is blocked due to ${conflictingBlock.reason.toLowerCase()}`,
      );
    }

    // 3. Sum occupied capacity across confirmed & non-expired locked bookings
    const now = new Date();
    const activeAggregate = await tx.bookingSlot.aggregate({
      _sum: { quantity: true },
      where: {
        facilityId: dto.facilityId,
        bookingDate,
        startTime: { lt: dto.endTime },
        endTime: { gt: dto.startTime },
        booking: {
          OR: [
            { status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] } },
            { status: 'LOCKED', lockExpiresAt: { gt: now } },
          ],
        },
      },
    });

    const occupied = activeAggregate._sum.quantity ?? 0;
    if (occupied + dto.quantity > facility.maxCapacity) {
      throw new ConflictException(
        facility.maxCapacity === 1
          ? 'This court slot has already been reserved or locked by another customer'
          : `Insufficient swimming session capacity (${facility.maxCapacity - occupied} remaining)`,
      );
    }

    // 4. Create temporary LOCKED booking
    const lockExpiresAt = new Date(now.getTime() + lockTtlMinutes * 60_000);
    // ... compute pricing & insert tx.booking.create(...)
  });
}
```

---

## 4. Tournament Bulk-Blocking (`UC-18`)

When an Admin schedules a tournament across multiple facilities and dates:

1. Run inside `prisma.$transaction`.
2. Lock all target `Facility` rows sorted by `id` ascending (sorting lock order prevents PostgreSQL deadlocks!).
3. Query all overlapping active `BookingSlot` records across the requested `(facilityId[], dateRange, startTime, endTime)`.
4. If **any** active bookings exist, abort the transaction and return `409 Conflict` with the list of conflicting `bookingCode`s so the Admin can adjust courts/times (`UC-18` Exception Flow `3a`).
5. Otherwise, create the `Tournament` record and `createMany` all `FacilityBlock` records atomically.
