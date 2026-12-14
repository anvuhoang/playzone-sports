# PlayZone — Sports Field Management & Booking System

> **Course Project:** MSIS5723 / IS201 — Information System Analysis and Design (Group 07, UIT)

PlayZone is a centralized multi-sport facility management and reservation platform operating across **seven sports** (**Badminton, Pickleball, Mini-football, Tennis, Basketball, Volleyball, and Swimming**). It unifies online customer bookings, front-desk counter POS operations, loyalty rewards, and tournament court scheduling on a single real-time schedule with atomic double-booking protection.

|                        |                                                                                                                                                                                                                                                                                                                                                                                                                       |
| :--------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Web Application**    | `http://localhost:3000` (Next.js 15 App Router, Feature-based architecture)                                                                                                                                                                                                                                                                                                                                           |
| **REST API & Swagger** | `http://localhost:4000/api/v1` · Interactive OpenAPI UI at `http://localhost:4000/api/docs`                                                                                                                                                                                                                                                                                                                           |
| **Documentation**      | [Architecture](docs/architecture.md) · [Database & Schema](docs/database.md) · [20 Use Cases](docs/use-cases.md) · [Business Rules & Formulas](docs/business-rules.md) · [REST API](docs/api.md) · [Concurrency & Slot Locking](docs/concurrency-locking.md) · [Configuration](docs/configuration.md) · [Development Guide](docs/development-guide.md) · [Testing](docs/testing.md) · [Contributing](CONTRIBUTING.md) |

---

## Contents

1. [What It Does](#what-it-does)
2. [Tech Stack](#tech-stack)
3. [How It Fits Together](#how-it-fits-together)
4. [Quick Start](#quick-start)
5. [Seeded Demo Accounts & Sample Data](#seeded-demo-accounts--sample-data)
6. [Project Structure](#project-structure)
7. [Command Reference](#command-reference)
8. [CI/CD & Docker Containers](#cicd--docker-containers)
9. [Project Scope & Known Limits](#project-scope--known-limits)

---

## What It Does

> **Current state:** this is the team's starting framework. Only **UC-01** and **UC-02** work end to end. Shared
> slot locking, pricing and payment confirmation are ready for the booking use cases. The list below is the
> **target** scope; per-use-case status is in [docs/use-cases.md](docs/use-cases.md).

**Customers (Guests & Members — `UC-01` to `UC-08`)**

- Browse seven sport categories and inspect a real-time **Time-Slot Grid** color-coded by status (`Available`, `Locked`, `Booked`, `Maintenance`, `Tournament`), supporting both whole-court rentals and capacity-based swimming pool sessions.
- Temporarily lock selected slots during checkout, apply membership tier discounts, promotional vouchers, or redeemed loyalty points, and confirm bookings via **PayOS VietQR** bank transfer (with synchronized 10-minute QR & slot lock expiry).
- Cancel or reschedule upcoming reservations within complex policy windows (`>= 24h` deposit refund / free reschedule; `< 24h` deposit forfeiture).
- Track membership tiers (`Standard`, `Silver`, `Gold`, `Platinum`), point transaction history, and register for open tournaments/events.

**Front-Desk Staff (`UC-09` to `UC-13`)**

- Create walk-in reservations on the exact same centralized schedule as online customers to eliminate peak-hour double-booking.
- Perform customer arrival check-in, attach counter add-on services (racket/ball/swim gear rentals and beverages) to active sessions, and process final check-out settlements with automated invoice generation and loyalty point accrual.
- View tournament court allocations and check in registered event participants on site.

**Administrators (`UC-14` to `UC-20`)**

- Manage sport categories, courts/lanes, operating hours, facility maintenance closures, and dynamic pricing rules (regular vs. peak hours, weekdays vs. weekends).
- Configure membership tier thresholds, point multipliers, promotional voucher codes, and front-desk staff accounts (`ACTIVE` / `LOCKED`).
- Schedule multi-day tournaments with atomic bulk-blocking across multiple courts/lanes, and generate revenue & court utilization reports with CSV / Excel / PDF export.

---

## Tech Stack

| Layer                     | Technology                                                                                                                                                   |
| :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monorepo & Build**      | `pnpm` workspaces (`v9.15.0`) + **Turborepo** (`turbo.json`)                                                                                                 |
| **Shared Contracts**      | `@playzone/shared` — TypeScript Enums, DTO types, and **Zod** validation schemas                                                                             |
| **Frontend (`apps/web`)** | **Next.js 15** (App Router), **React 19**, TypeScript, **Tailwind CSS v4**, **TanStack Query v5**, Lucide Icons                                              |
| **Backend (`apps/api`)**  | **NestJS 11** (Modular 3-Layer Boundary–Control–Entity), **Swagger / OpenAPI**, Zod Pipe, Global Envelope Interceptor & Exception Filter                     |
| **Database & ORM**        | **PostgreSQL 16** + **Prisma ORM v6** (Multi-file domain schema in `apps/api/prisma/schema/*.prisma`)                                                        |
| **Auth & Payments**       | Bearer **JWT** (`@nestjs/jwt`), **bcrypt**, Role Guards (`MEMBER`, `STAFF`, `ADMIN`), **PayOS VietQR** (`@payos/node` + `qrcode.react`, signed HMAC webhook) |
| **Quality & CI**          | **ESLint 9** (Flat Config), **Prettier**, **Husky + lint-staged**, **Jest**, **GitHub Actions CI**, Multi-stage **Dockerfiles**                              |

---

## How It Fits Together

```mermaid
flowchart LR
  subgraph Client["Browser"]
    Web["Next.js 15 Web App<br/>(apps/web — Port 3000)"]
  end

  subgraph SharedPkg["Compile-Time Contract"]
    Shared["@playzone/shared<br/>(Enums + DTOs + Zod)"]
  end

  subgraph Server["Backend & Persistence"]
    Api["NestJS 11 REST API<br/>(apps/api — Port 4000)"]
    PG[("PostgreSQL 16<br/>(Docker — Port 5432)")]
  end

  Web -.->|"shared types & validation"| Shared
  Api -.->|"shared types & validation"| Shared
  Web -->|"HTTP JSON /api/v1/*"| Api
  Api -->|"Prisma Client + Row Locks"| PG
```

---

## Quick Start

### 1. Prerequisites

- **Node.js** `>= 20` (v22 LTS or v24 recommended)
- **pnpm** `>= 9` — enable via Node's built-in Corepack:
  ```bash
  # macOS / Linux / Windows Admin Terminal:
  corepack enable pnpm

  # Windows standard PowerShell (no Admin required):
  corepack enable --install-directory "$env:APPDATA\npm" pnpm
  ```
- **Docker Desktop** (for running PostgreSQL 16 locally)

### 2. Configure Environment & Install Dependencies

```bash
# macOS / Linux / Git Bash:
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# (Or in Windows PowerShell: Copy-Item apps\api\.env.example apps\api\.env; Copy-Item apps\web\.env.example apps\web\.env.local)

pnpm install
```

### 3. Start PostgreSQL, Run Migrations & Seed Sample Data

```bash
pnpm db:up
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

### 4. Start Development Servers

```bash
pnpm dev
```

- **Website:** http://localhost:3000
- **Swagger API Docs:** http://localhost:4000/api/docs
- **Health Check:** http://localhost:4000/api/v1/health

---

## Seeded Demo Accounts & Sample Data

Running `pnpm db:seed` (`apps/api/prisma/seed.ts`) populates the database with:

- **4 Membership Tiers:** `Standard` (0 pts), `Silver` (500 pts, 5% off), `Gold` (1,500 pts, 10% off), `Platinum` (3,000 pts, 15% off).
- **7 Sports & Facilities:** badminton ×6, pickleball ×4, mini-football ×4 (two 5-a-side, two 7-a-side), tennis, basketball and volleyball ×2 each (`maxCapacity = 1`), and one 25 m pool session (`maxCapacity = 20`), with regular (`06:00–17:00`) and peak (`17:00–22:00`) pricing rules. 7-a-side pitches have their own, higher prices. All prices are samples.
- **4 Counter Add-on Items:** Racket rental, shuttlecock tube, mineral water, and electrolyte drink.
- **Sample vouchers, bookings and tournaments** (`prisma/demo-data.ts`): upcoming, played and cancelled bookings of the demo member, a court in play and a walk-in for today, and two tournaments. Dates count from the first seeding.
- **3 Demo Accounts** (all using password **`PlayZone@2026`**):

| Role       | Email                | Phone        | Password        | Portal Route |
| :--------- | :------------------- | :----------- | :-------------- | :----------- |
| **Admin**  | `admin@playzone.vn`  | `0900000001` | `PlayZone@2026` | `/dashboard` |
| **Staff**  | `staff@playzone.vn`  | `0900000002` | `PlayZone@2026` | `/pos`       |
| **Member** | `member@playzone.vn` | `0900000003` | `PlayZone@2026` | `/book`      |

---

## Project Structure

```text
playzone-sports/
├── .github/
│   ├── workflows/ci.yml             # Automated CI: Prisma validate, format, lint, typecheck, test, build
│   └── PULL_REQUEST_TEMPLATE.md     # PR checklist mapped to UC-01..UC-20
├── .husky/pre-commit                # Runs lint-staged (ESLint + Prettier) before every git commit
├── .vscode/                         # Shared Format-on-Save settings & recommended extensions
├── apps/
│   ├── api/                         # @playzone/api — NestJS 11 Backend
│   │   ├── prisma/
│   │   │   ├── schema/              # Multi-file Prisma schema (8 domain .prisma files)
│   │   │   └── seed.ts              # Idempotent database seeder
│   │   ├── src/
│   │   │   ├── common/              # JwtAuthGuard, RolesGuard, ZodValidationPipe, Filters, Interceptors
│   │   │   ├── config/              # Zod startup environment validation
│   │   │   ├── modules/             # Feature modules: auth, facilities, bookings, staff-pos, loyalty, tournaments, reports, health
│   │   │   ├── prisma/              # Global PrismaModule & PrismaService
│   │   │   ├── app.module.ts
│   │   │   └── main.ts              # Bootstrap, CORS, /api/v1 prefix, Swagger /api/docs
│   │   └── Dockerfile               # Multi-stage production container
│   └── web/                         # @playzone/web — Next.js 15 Frontend
│       ├── src/
│       │   ├── app/                 # Thin App Router pages grouped by (auth), (customer), (staff), (admin)
│       │   ├── features/            # Domain slices (1-to-1 with API): auth, facilities, bookings, staff-pos, loyalty, tournaments, reports
│       │   ├── components/          # Shared UI primitives (ui/) & app shell (layout/)
│       │   ├── providers/           # TanStack QueryClientProvider
│       │   └── lib/                 # Typed apiFetch envelope client & VND formatters
│       └── Dockerfile               # Multi-stage standalone production container
├── packages/
│   └── shared/                      # @playzone/shared — Shared TypeScript Enums, DTOs & Zod schemas
├── docs/                            # Complete technical & team documentation suite
├── docker-compose.yml               # Local PostgreSQL 16 service
├── eslint.config.mjs                # Root ESLint 9 flat configuration
├── pnpm-workspace.yaml              # Workspace package discovery
├── tsconfig.base.json               # Shared strict TypeScript compiler options
└── turbo.json                       # Turborepo task pipeline & build cache configuration
```

---

## Command Reference

| Command                       | Description                                                                                |
| :---------------------------- | :----------------------------------------------------------------------------------------- |
| `pnpm dev`                    | Start `@playzone/shared` (watch), `@playzone/api` (`:4000`), and `@playzone/web` (`:3000`) |
| `pnpm dev:api`                | Run only the NestJS backend (and shared types)                                             |
| `pnpm dev:web`                | Run only the Next.js frontend (and shared types)                                           |
| `pnpm build`                  | Production build across `shared` -> `api` & `web` via Turborepo                            |
| `pnpm lint`                   | Run ESLint 9 across all TypeScript/React source files (`--max-warnings=0`)                 |
| `pnpm typecheck`              | Run `tsc --noEmit` across all workspaces                                                   |
| `pnpm test`                   | Run unit tests across all workspaces via Turborepo                                         |
| `pnpm format`                 | Format all `.ts`, `.tsx`, `.json`, `.md`, and `.yml` files with Prettier                   |
| `pnpm db:up` / `pnpm db:down` | Start or stop the local PostgreSQL 16 Docker container                                     |
| `pnpm db:generate`            | Regenerate Prisma Client from `apps/api/prisma/schema/*.prisma`                            |
| `pnpm db:migrate`             | Create and apply a new Prisma SQL migration in development                                 |
| `pnpm db:seed`                | Seed default tiers, demo accounts, 7 sports, pricing rules, and add-ons                    |
| `pnpm db:studio`              | Launch Prisma Studio GUI at `http://localhost:5555`                                        |

---

## CI/CD & Docker Containers

- **Continuous Integration (`.github/workflows/ci.yml`):** Triggered on every push and Pull Request targeting `dev` or `main`. Runs `pnpm install --frozen-lockfile`, `prisma validate`, `prisma generate`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:int`, and `pnpm build`, then builds both Docker images.
- **Production Container Builds:** Multi-stage Dockerfiles are provided for both apps and must be built from the **monorepo root** context:
  ```bash
  docker build -f apps/api/Dockerfile -t playzone-api .
  docker build -f apps/web/Dockerfile -t playzone-web .
  ```

---

## Project Scope & Known Limits

Aligned with **Chapter 1 (Scope & Limitations)** of the IS201 / MSIS5723 report:

- **PayOS VietQR & Dev Fallback:** Online deposits (`UC-04`), peak-reschedule deltas (`UC-06`), and counter QR settlements (`UC-12`) integrate with live **PayOS VietQR** links and signed webhooks (`/api/v1/payments/payos/webhook`), while still supporting cash/manual transfer when PayOS keys are left blank in local development.
- **Facility-Focused Tournament Module:** Tournament support covers event creation, atomic multi-court bulk-blocking (`UC-18`), member registration (`UC-08`), and on-site check-in (`UC-13`); automated bracket trees and live match scoring are out of scope.
- **Counter POS Add-ons Only:** Equipment rental and beverage billing are tied to active court/pool bookings (`UC-11`) rather than operating as a standalone e-commerce storefront or Gym/PT subscription system.
