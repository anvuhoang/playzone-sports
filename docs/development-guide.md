# Team Development Guide

This guide walks through **how to build a feature end-to-end** in PlayZone and how to collaborate cleanly via Git & Pull Requests.

---

## 1. Step-by-Step: Adding a New Feature End-to-End

**Copy the working example first.** Login (UC-02) goes through every layer:

| Layer                       | File to read                                           |
| :-------------------------- | :----------------------------------------------------- |
| Shared schema               | `packages/shared/src/schemas/auth.schema.ts`           |
| Controller, service         | `apps/api/src/modules/auth/`                           |
| API test against PostgreSQL | `apps/api/test/auth.int-spec.ts`                       |
| Web API calls               | `apps/web/src/features/auth/api/auth.api.ts`           |
| Form                        | `apps/web/src/features/auth/components/login-view.tsx` |
| Page                        | `apps/web/src/app/(auth)/login/page.tsx`               |

Reuse these instead of writing your own:

- **Forms:** `useZodForm` (from `@/features/auth`) with `Field` and `Alert`.
- **API calls:** `apiFetch` in `lib/api.ts` already sends the token and signs out on `401`.
- **UI:** `Button` (and `buttonClass` for links), `Card`, `Field`, `Select`, `Table`, `Tag`, `Stat`, `PageHeader`, `Alert`,
  `Spinner`, `Modal` in `components/ui/`. Colours and font come from the tokens in `app/globals.css`.
- **Pages:** every screen already has a route and a menu entry. Replace its `ComingSoon` with your feature's view;
  menus are listed in `components/layout/navigation.ts`.
- **Page access:** `(staff)`, `(admin)` and `(customer)/(account)` layouts are already restricted; elsewhere wrap with
  `RequireRole`.
- **API access:** `@UseGuards(JwtAuthGuard, RolesGuard)` with `@Roles(...)`. The web guard alone protects nothing.
- **Booking or blocking a slot:** `SlotService` (export of `BookingsModule`), or `lockFacilities` for blocks.
- **Money and time rules:** `apps/api/src/modules/bookings/domain/`.

Suppose you are implementing **UC-05: Cancel Booking**. Follow the contract-first flow from `@playzone/shared` -> `@playzone/api` -> `@playzone/web`:

### Step 1: Define Shared DTO & Zod Schema (`packages/shared`)

Add the request schema and inferred TypeScript DTO in `packages/shared/src/schemas/booking.schema.ts` (and export it from `packages/shared/src/index.ts`):

```ts
export const cancelBookingSchema = z.object({
  reason: z.string().min(3).max(255).optional(),
});
export type CancelBookingDto = z.infer<typeof cancelBookingSchema>;
```

Build shared types once (or keep `pnpm dev` running, which watches `packages/shared` automatically):

```bash
pnpm --filter @playzone/shared build
```

### Step 2: Update Prisma Schema (Only if DB columns change)

Edit only your domain's `.prisma` file inside `apps/api/prisma/schema/` (e.g., `bookings.prisma`), then validate and generate a migration:

```bash
pnpm --filter @playzone/api db:validate
pnpm db:migrate
```

### Step 3: Implement Backend Service & Controller (`apps/api/src/modules/<domain>`)

1. Put all business logic & `prisma.$transaction` calls inside `bookings.service.ts` (**Control**).
2. Expose the HTTP route in `bookings.controller.ts` (**Boundary**) using `@UseGuards(JwtAuthGuard, RolesGuard)`, `ZodValidationPipe(cancelBookingSchema)`, and `@ApiOperation(...)` so Swagger at `/api/docs` updates automatically.
3. Add a unit test (`bookings.service.spec.ts`) covering normal and exception flows.

### Step 4: Implement Frontend Feature Slice (`apps/web/src/features/<domain>`)

Keep everything for the domain encapsulated inside `apps/web/src/features/bookings/`:

- `api/bookings.api.ts`: Add `cancelBooking: (id: string, dto: CancelBookingDto) => apiFetch(...)` using the exact `CancelBookingDto` imported from `@playzone/shared`.
- `hooks/use-cancel-booking.ts`: Wrap with TanStack Query `useMutation` and invalidate `['bookings']`.
- `components/cancel-booking-dialog.tsx`: Build the UI modal.
- `index.ts`: Export public components/hooks needed by pages.

### Step 5: Wire Thin App Router Page (`apps/web/src/app/...`)

Import the view from `@/features/bookings` in `apps/web/src/app/(customer)/bookings/page.tsx`. Keep `page.tsx` free of business logic.

### Text in Two Languages (Vietnamese and English)

Do not write text straight into a component. The web app is shown in Vietnamese (default) or English.

1. Add the key to `apps/web/src/i18n/en.ts`, then the same key to `vi.ts`. A missing key fails the type check.
2. Read it in a client component: `const t = useT();` and then `{t.booking.title}`.
3. A new or reworded error message (API exception or shared Zod schema) also goes into `apps/web/src/i18n/errors.ts`, which translates by the English text.

Names stored in the database, such as court names, are shown as stored.

---

## 2. Git Workflow & Pull Request Checklist

### 1. Create a feature branch from latest `dev`

```bash
git checkout dev
git pull origin dev
git checkout -b feat/uc05-cancel-booking
```

### 2. Commit using Conventional Commits

Husky + `lint-staged` automatically formats and lints staged files on every `git commit`:

- `feat(bookings): implement UC-05 cancellation and 24h refund policy`
- `fix(staff-pos): recalculate addonSubtotal when item removed`
- `docs(api): document tournament bulk-block conflict payload`
- `test(bookings): add concurrent slot locking spec`

### 3. Run the local CI gate before pushing

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

If all four commands exit `0`, GitHub Actions CI (`.github/workflows/ci.yml`) is guaranteed to pass on your Pull Request.

---

## 3. Installing New Packages in the Monorepo

Always target the specific workspace that needs the dependency instead of installing everything at the root:

```bash
# Add a library to Backend (@playzone/api) - e.g., exceljs for UC-20 export
pnpm --filter @playzone/api add exceljs

# Add a UI library to Frontend (@playzone/web) - e.g., recharts for UC-20 charts
pnpm --filter @playzone/web add recharts

# Add a validation utility to Shared (@playzone/shared)
pnpm --filter @playzone/shared add <pkg>

# Add a repo-wide dev tool at root
pnpm add -D -w <dev-pkg>
```
