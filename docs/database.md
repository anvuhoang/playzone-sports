# Database & Multi-File Prisma Schema

PlayZone uses **PostgreSQL 16** with **Prisma ORM** configured in **Multi-file Schema** mode (`apps/api/prisma/schema/*.prisma`). Splitting the schema by domain prevents Git merge conflicts when multiple teammates evolve different tables in parallel.

---

## 1. Schema File Layout

| File                 | Models / Contents                                                      | Purpose                                                                                                       |
| :------------------- | :--------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| `schema.prisma`      | `generator client`, `datasource db`                                    | Prisma Client generator and PostgreSQL connection entrypoint.                                                 |
| `enums.prisma`       | 15 Domain Enums                                                        | Mirrors `@playzone/shared` enums (`UserRole`, `BookingStatus`, `BookingUnit`, etc.).                          |
| `identity.prisma`    | `User`                                                                 | Credentials (`bcrypt` hash), role (`MEMBER`, `STAFF`, `ADMIN`), status (`ACTIVE`, `LOCKED`), loyalty balance. |
| `loyalty.prisma`     | `MembershipTier`, `PointTransaction`, `PromotionVoucher`               | Tier thresholds/multipliers, point earn/redeem ledger, and promotional discount vouchers.                     |
| `facilities.prisma`  | `SportCategory`, `Facility`, `PricingRule`, `FacilityBlock`            | 7 sports, court vs. pool lane capacity, time/day pricing rules, and maintenance/tournament slot blocks.       |
| `bookings.prisma`    | `Booking`, `BookingSlot`, `Payment`, `Invoice`, `BookingRescheduleLog` | Online & walk-in reservations, temporary slot lock expiry, deposits/refunds, and final checkout invoices.     |
| `pos-addons.prisma`  | `AddonService`, `BookingAddonItem`                                     | Equipment rental & beverage catalog and counter order line items linked to active bookings.                   |
| `tournaments.prisma` | `Tournament`, `TournamentRegistration`                                 | Event headers, organizer details, participant registrations, and on-site tournament check-in status.          |

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
  MembershipTier ||--o{ User : "categorizes"
  User ||--o{ Booking : "books (customer)"
  User ||--o{ Booking : "creates (walk-in staff)"
  User ||--o{ PointTransaction : "earns / redeems"
  User ||--o{ TournamentRegistration : "registers"

  SportCategory ||--o{ Facility : "contains"
  SportCategory ||--o{ PricingRule : "prices"
  SportCategory ||--o{ Tournament : "hosts"

  Facility ||--o{ BookingSlot : "reserved in"
  Facility ||--o{ FacilityBlock : "blocked by"
  Tournament ||--o{ FacilityBlock : "bulk-blocks"
  Tournament ||--o{ TournamentRegistration : "enrolls"

  PromotionVoucher ||--o{ Booking : "discounts"
  Booking ||--|{ BookingSlot : "locks / books"
  Booking ||--o{ Payment : "settles"
  Booking ||--o{ BookingAddonItem : "adds counter items"
  Booking ||--o| Invoice : "generates"
  Booking ||--o{ PointTransaction : "triggers"
  Booking ||--o{ BookingRescheduleLog : "was moved"
  AddonService ||--o{ BookingAddonItem : "catalog item"
```

---

## 3. Core Modeling Decisions

### Single-Court vs. Capacity-Based Swimming Bookings (`BookingUnit`)

PlayZone supports seven sports with two distinct reservation mechanics using a unified `Facility` + `BookingSlot` model:

- **Whole-Court Rental (`SportCategory.bookingUnit = COURT`, `Facility.maxCapacity = 1`):** Used for Badminton, Pickleball, Mini-football, Tennis, Basketball, and Volleyball. Each `BookingSlot` has `quantity = 1`; once booked, no other user can claim that slot.
- **Swimming Lane / Session (`SportCategory.bookingUnit = LANE_SESSION`, `Facility.maxCapacity = N`, e.g. `20`):** Multiple customers can book tickets into the same date + time window until `SUM(active BookingSlot.quantity) == Facility.maxCapacity`.

### Booking Lifecycle (`BookingStatus`)

```mermaid
stateDiagram-v2
  [*] --> LOCKED : Customer locks slot (TTL 10m)
  [*] --> CONFIRMED : Staff creates Walk-in booking
  LOCKED --> CONFIRMED : Deposit paid before lockExpiresAt
  LOCKED --> EXPIRED : lockExpiresAt elapsed without payment
  CONFIRMED --> CANCELLED : Cancelled (>=24h refund / <24h forfeit)
  CONFIRMED --> CHECKED_IN : Staff checks in customer on arrival
  CHECKED_IN --> COMPLETED : Staff processes final check-out & invoice
```

### Unified Slot Blocking (`FacilityBlock`)

Both **Facility Maintenance (`UC-15`)** and **Tournament Bulk-Blocking (`UC-18`)** write to `FacilityBlock` with `reason = MAINTENANCE` or `reason = TOURNAMENT` (with optional `tournamentId`). Availability queries only need to inspect **one** block table alongside active `BookingSlot` rows.

---

## 4. Team Migration Workflow

Whenever you edit any `.prisma` file inside `apps/api/prisma/schema/`:

1. **Validate syntax & relations:**
   ```bash
   pnpm --filter @playzone/api db:validate
   ```
2. **Create a named SQL migration & regenerate Prisma Client:**
   ```bash
   pnpm db:migrate
   # Prisma will prompt for a migration name, e.g. add_reschedule_count_to_booking
   ```
3. **Commit both the `.prisma` change AND the generated `apps/api/prisma/schema/migrations/<timestamp>_<name>/` folder** in the same Pull Request. Never edit an already-merged migration file.
4. **Keep `@playzone/shared` enums in sync:** If you add or rename a Prisma enum value in `enums.prisma`, update `packages/shared/src/enums.ts` in the same commit.
