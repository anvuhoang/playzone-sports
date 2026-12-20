# Testing Guide

PlayZone aligns its automated and manual testing strategy directly with **Chapter 4 (Implementation and Testing)** of the IS201 / MSIS5723 report.

---

## 1. Running Tests

```bash
# Unit tests: Jest for the API, Vitest for the web app
pnpm test

# Run NestJS unit tests in watch mode during TDD
pnpm --filter @playzone/api test:watch

# Integration tests: need a migrated, disposable PostgreSQL in DATABASE_URL (they insert rows)
pnpm test:int

# End-to-end tests: Playwright drives a browser against the built API and web app
pnpm --filter @playzone/web exec playwright install chromium   # once
E2E_DATABASE_URL="postgresql://playzone:playzone_secret@localhost:5432/playzone_db" pnpm test:e2e
# PowerShell: $env:E2E_DATABASE_URL="postgresql://..."; pnpm test:e2e

# Generate Jest test coverage report for @playzone/api
pnpm --filter @playzone/api test:cov
```

The end-to-end tests live in `apps/web/e2e/`. Each run creates a new schema (`e2e_<time>`) in
`E2E_DATABASE_URL`, migrates and seeds it, and leaves the other schemas alone. They start their own API
(port 4100) and web build (port 3100), with PayOS simulated.

---

## 2. Backend Unit Testing Pattern (`@playzone/api`)

Every `.service.ts` or `.controller.ts` in `apps/api/src/modules/<domain>/` should have a co-located `.spec.ts` file (see `apps/api/src/modules/health/health.controller.spec.ts` for a working example).

Mock `PrismaService` via NestJS `Test.createTestingModule` so unit tests run fast without requiring a live Docker database:

```ts
const mockPrisma = {
  user: { findFirst: jest.fn(), create: jest.fn() },
  membershipTier: { findUnique: jest.fn() },
};

const module = await Test.createTestingModule({
  providers: [
    AuthService,
    { provide: PrismaService, useValue: mockPrisma },
    { provide: JwtService, useValue: { signAsync: jest.fn() } },
  ],
}).compile();
```

---

## 3. Core Acceptance Test Scenarios (Chapter 4 Matrix)

When implementing domain modules, ensure the following high-priority business scenarios are covered by unit tests and documented with screenshots for the final report:

| Test ID   | Use Case          | Scenario                                                         | Expected Result                                                                                                                |
| :-------- | :---------------- | :--------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| **TC-01** | `UC-01`           | Register with existing email or phone                            | Rejects with `409 Conflict`; no duplicate `User` created.                                                                      |
| **TC-02** | `UC-02`           | Login with `LOCKED` staff/member account                         | Rejects with `401 Unauthorized` (`Account is locked`).                                                                         |
| **TC-03** | `UC-04`           | Book available court during peak weekend hours                   | Applies peak weekend `PricingRule`, calculates required deposit, transitions `LOCKED -> CONFIRMED`.                            |
| **TC-04** | `UC-04` / `UC-09` | Two users attempt to lock the same court & slot simultaneously   | First transaction succeeds (`LOCKED`); second fails atomically with `409 Conflict` (zero double-booking).                      |
| **TC-05** | `UC-04`           | Lock expires (`> SLOT_LOCK_TTL_MINUTES`) without deposit payment | Another customer can immediately lock and book that same slot.                                                                 |
| **TC-06** | `UC-04`           | Book swimming session (`LANE_SESSION`) up to `maxCapacity`       | Succeeds while `occupied + qty <= maxCapacity`; rejects `qty` exceeding remaining capacity (`409`).                            |
| **TC-07** | `UC-05`           | Cancel confirmed booking `>= 24h` vs. `< 24h` before start time  | `>= 24h` creates `REFUND` payment record; `< 24h` forfeits deposit per policy.                                                 |
| **TC-08** | `UC-10`..`UC-12`  | Front-desk check-in -> add racket rental & drinks -> check-out   | Final `Invoice` sums court balance + add-ons minus deposit; credits `PointTransaction` and upgrades tier if threshold reached. |
| **TC-09** | `UC-18`           | Schedule tournament overlapping an already `CONFIRMED` booking   | Transaction aborts with `409 Conflict` listing the conflicting `bookingCode`; no partial `FacilityBlock` rows inserted.        |
