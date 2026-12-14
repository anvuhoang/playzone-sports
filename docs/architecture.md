# System Architecture

PlayZone is a TypeScript fullstack monorepo managed with **pnpm workspaces** and **Turborepo**. It connects a **Feature-based Next.js 15 Frontend** and a **Modular 3-Layer NestJS 11 Backend** through a shared contract package (`@playzone/shared`) and a **PostgreSQL 16** database modeled with **Prisma Multi-file Schemas**.

---

## 1. Monorepo Package Graph

```mermaid
flowchart TD
  Web["@playzone/web<br/>(Next.js 15 App Router, Tailwind v4, TanStack Query)"]
  Api["@playzone/api<br/>(NestJS 11, Prisma ORM, Swagger OpenAPI, JWT)"]
  Shared["@playzone/shared<br/>(Domain Enums, DTO Types, Zod Validation Schemas)"]
  DB[("PostgreSQL 16<br/>(ACID Transactions & Row Locks)")]

  Web -->|"imports types & Zod schemas"| Shared
  Api -->|"imports types & Zod schemas"| Shared
  Web -->|"REST JSON (/api/v1)"| Api
  Api -->|"Prisma Client"| DB
```

Turborepo (`turbo.json`) enforces topological build ordering (`"dependsOn": ["^build"]`): `@playzone/shared` is always compiled before `@playzone/api` and `@playzone/web` run `dev`, `build`, `typecheck`, or `test`.

---

## 2. Three-Layer Mapping (Boundary — Control — Entity)

In accordance with the **Information System Analysis and Design (IS201 / MSIS5723)** specification, the codebase maps directly to the UML **Boundary — Control — Entity** pattern:

| UML Layer                     | Codebase Location                                                             | Core Responsibilities                                                                                                                                                                                                     |
| :---------------------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Boundary** (`<<boundary>>`) | `apps/web/src/**` (UI Views)<br/>`apps/api/src/modules/*/*.controller.ts`     | Renders user interfaces, defines HTTP routes, validates request payloads via `ZodValidationPipe`, enforces authentication/RBAC guards, and exposes OpenAPI metadata. **Contains zero business logic.**                    |
| **Control** (`<<control>>`)   | `apps/api/src/modules/*/*.service.ts`                                         | Executes all domain rules: dynamic peak/weekend pricing, temporary slot locking, 24-hour cancellation/rescheduling policy, swimming pool capacity checks, loyalty tier upgrades, and `prisma.$transaction` orchestration. |
| **Entity** (`<<entity>>`)     | `apps/api/prisma/schema/*.prisma`<br/>`apps/api/src/prisma/prisma.service.ts` | Defines relational schemas, foreign-key constraints, indexes, and atomic persistence in PostgreSQL.                                                                                                                       |

---

## 3. Request Lifecycle in `@playzone/api`

```mermaid
sequenceDiagram
  participant Client as Next.js Web (@playzone/web)
  participant Guard as JwtAuthGuard + RolesGuard
  participant Pipe as ZodValidationPipe
  participant Ctrl as Feature Controller (Boundary)
  participant Svc as Feature Service (Control)
  participant DB as PrismaService / PostgreSQL (Entity)
  participant Int as TransformResponseInterceptor

  Client->>Guard: HTTP Request + Bearer JWT
  Guard->>Pipe: Verified user attached to req.user
  Pipe->>Ctrl: Validated & typed DTO (@playzone/shared)
  Ctrl->>Svc: Call domain method
  Svc->>DB: Execute query / interactive $transaction
  DB-->>Svc: Persisted entities
  Svc-->>Int: Raw domain result
  Int-->>Client: { success: true, data, timestamp }
```

If any guard, validation pipe, or service throws an exception, `AllExceptionsFilter` intercepts it and returns a uniform `{ success: false, error: { statusCode, message, details, path, timestamp } }` envelope.

---

## 4. Feature-Based Frontend Architecture (`apps/web/src/`)

To allow multiple developers to work concurrently across 20 Use Cases without merge conflicts in global folders, the frontend uses **Feature-based Architecture** paired with thin Next.js App Router routes:

```text
apps/web/src/
├── app/                     # 1. THIN ROUTING LAYER ONLY
│   ├── (auth)/              # Public authentication routes (/login, /register)
│   ├── (customer)/          # Guest & Member routes (/book; (account): /bookings, /membership, ...)
│   ├── (staff)/             # Front-desk staff routes (/pos)
│   ├── (admin)/             # Complex manager routes (/dashboard, /facilities, /pricing, ...)
│   ├── layout.tsx           # Root shell (AppProviders + SiteHeader)
│   └── page.tsx             # Landing page
├── features/                # 2. DOMAIN FEATURE SLICES (1-to-1 with Backend modules)
│   ├── auth/                # api/, components/, hooks/, index.ts
│   ├── facilities/          # api/, components/, hooks/, index.ts
│   ├── bookings/            # api/, components/, hooks/, index.ts
│   ├── staff-pos/           # api/, components/, hooks/, index.ts
│   ├── loyalty/             # api/, components/, hooks/, index.ts
│   ├── tournaments/         # api/, components/, hooks/, index.ts
│   └── reports/             # api/, components/, hooks/, index.ts
├── components/              # 3. SHARED DOMAIN-AGNOSTIC UI
│   ├── ui/                  # Pure primitives (Button, Card, Modal, Badge, Input, Table)
│   └── layout/              # App-level chrome (SiteHeader, Sidebar)
├── providers/               # React context providers (TanStack QueryClientProvider)
└── lib/                     # Pure technical helpers (apiFetch, currency/date formatters)
```

### Strict Dependency Rules on the Frontend

1. **`app/` imports from `features/`, never vice versa.** A `page.tsx` file should be 5–15 lines long and simply render a view exported by `@/features/<domain>`.
2. **Encapsulate features via `index.ts`.** Outside a feature folder, always import from `@/features/bookings` (its barrel `index.ts`), never deep-import `@/features/bookings/components/internal-slot-cell`.
3. **`components/ui/` must remain domain-free.** Do not import `Booking` or `Tournament` business objects into `components/ui/`; keep domain components inside their own `features/<domain>/components/`.

---

## 5. 1-to-1 Backend & Frontend Domain Alignment

Every domain slice uses the exact same folder name on both sides of the stack and maps cleanly to its own Prisma schema file:

| Business Domain                  | Shared Schemas (`packages/shared/src/`)    | Prisma Schema (`apps/api/prisma/schema/`) | Backend Module (`apps/api/src/modules/`) | Frontend Feature (`apps/web/src/features/`) |
| :------------------------------- | :----------------------------------------- | :---------------------------------------- | :--------------------------------------- | :------------------------------------------ |
| **Identity & Auth**              | `schemas/auth.schema.ts`                   | `identity.prisma`                         | `auth/`                                  | `auth/`                                     |
| **Sports, Facilities & Pricing** | `schemas/facility.schema.ts` _(planned)_   | `facilities.prisma`                       | `facilities/`                            | `facilities/`                               |
| **Availability & Bookings**      | `schemas/booking.schema.ts`                | `bookings.prisma`                         | `bookings/`                              | `bookings/`                                 |
| **Front-Desk Counter POS**       | `schemas/staff-pos.schema.ts` _(planned)_  | `pos-addons.prisma`, `bookings.prisma`    | `staff-pos/`                             | `staff-pos/`                                |
| **Loyalty & Promotions**         | `schemas/loyalty.schema.ts` _(planned)_    | `loyalty.prisma`                          | `loyalty/`                               | `loyalty/`                                  |
| **Tournaments & Events**         | `schemas/tournament.schema.ts` _(planned)_ | `tournaments.prisma`, `facilities.prisma` | `tournaments/`                           | `tournaments/`                              |
| **Analytics & Reports**          | `schemas/report.schema.ts` _(planned)_     | _(read-only queries)_                     | `reports/`                               | `reports/`                                  |
