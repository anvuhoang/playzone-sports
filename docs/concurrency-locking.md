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

## 3. Use `SlotService`, do not re-implement it

The transaction lives in `apps/api/src/modules/bookings/slot.service.ts`:

- `holdSlot(customerId, request)` creates a `LOCKED` booking (UC-04).
- `checkAndPrice(tx, request, { excludeBookingId })` checks and prices inside **your** transaction
  (UC-06, UC-09). Write the booking with the same `tx`.

It first calls `lockFacilities(tx, ids)` (`SELECT ... FOR UPDATE` on the facility rows), reads the clock after
the lock, and checks capacity **hour by hour** so back-to-back pool bookings are not added together. Code that
blocks slots (UC-15, UC-18) must call `lockFacilities` before looking for bookings.

A deposit is confirmed only while the hold is still valid and the amount matches
(`payment-confirmation.service.ts`). Late money is stored with `failureReason = LATE_PAYMENT` for a refund.

---

## 4. Tournament Bulk-Blocking (`UC-18`)

When an Admin schedules a tournament across multiple facilities and dates:

1. Run inside `prisma.$transaction`.
2. Lock all target `Facility` rows sorted by `id` ascending (sorting lock order prevents PostgreSQL deadlocks!).
3. Query all overlapping active `BookingSlot` records across the requested `(facilityId[], dateRange, startTime, endTime)`.
4. If **any** active bookings exist, abort the transaction and return `409 Conflict` with the list of conflicting `bookingCode`s so the Admin can adjust courts/times (`UC-18` Exception Flow `3a`).
5. Otherwise, create the `Tournament` record and `createMany` all `FacilityBlock` records atomically.
