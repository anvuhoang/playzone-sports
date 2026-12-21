# PlayZone - Sports Field Management & Booking System

[![CI](https://github.com/anvuhoang/playzone-sports/actions/workflows/ci.yml/badge.svg)](https://github.com/anvuhoang/playzone-sports/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)

PlayZone runs the bookings of a multi-sport complex: **badminton, pickleball, mini-football, tennis,
basketball, volleyball and swimming**. Members book and pay a deposit online, staff serve walk-in
customers at the front desk, and administrators manage courts, prices and revenue. Everyone works on one
schedule, so the same hour cannot be sold twice.

The interface is available in Vietnamese and English.

Course project for **MSIS5723 - Information System Analysis and Design**, Group 07, University of
Information Technology (UIT).

![Home page](docs/images/home.jpg)

|                                                 |                                               |
| :---------------------------------------------: | :-------------------------------------------: |
|    ![Court booking](docs/images/booking.jpg)    |   ![Front desk](docs/images/front-desk.jpg)   |
|           **Member:** live court grid           | **Staff:** today's schedule and counter sales |
| ![Reports dashboard](docs/images/dashboard.jpg) |                                               |
|   **Admin:** revenue and utilisation reports    |                                               |

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Testing and Quality](#testing-and-quality)
- [Security](#security)
- [Deployment](#deployment)
- [Project Structure](#project-structure)
- [Documentation](#documentation)
- [Scope and Known Limits](#scope-and-known-limits)
- [Team](#team)

## Features

**Members**

- Register and sign in with an email or phone number.
- See free hours on a live court grid and hold the chosen ones for 10 minutes.
- Pay the deposit by **PayOS VietQR**, with tier discounts, vouchers or points.
- Cancel or reschedule. From 24 hours ahead the deposit is refunded; later it is kept.
- Follow the membership tier and point history, and register for tournaments.

**Front desk**

- Book walk-in customers on the same schedule as online members.
- Check customers in, add rentals and drinks, check them out and issue the invoice.
- Check in tournament participants.

**Administration**

- Manage sports, courts, opening hours, maintenance and pricing (regular or peak, weekday or weekend).
- Manage membership tiers, vouchers and staff accounts.
- Schedule tournaments, which block their courts.
- Follow revenue and court utilisation, and export them to CSV, Excel or PDF.

## Architecture

```mermaid
flowchart LR
  Web["Web app<br/>Next.js · apps/web · :3000"]
  Api["REST API<br/>NestJS · apps/api · :4000"]
  Shared["@playzone/shared<br/>enums, types, Zod schemas"]
  DB[("PostgreSQL 16")]
  PayOS["PayOS"]

  Web -->|"JSON over HTTP, JWT"| Api
  Api -->|"Prisma, row locks"| DB
  Api -->|"payment links"| PayOS
  PayOS -->|"signed webhook"| Api
  Web -.-> Shared
  Api -.-> Shared
```

- **One contract.** The web app and the API validate with the same Zod schemas.
- **Layered API.** Controllers handle HTTP and roles, services hold the business rules, Prisma stores.
- **No double booking.** Courts are locked in a database transaction before a slot is checked and saved.
  See [Concurrency and slot locking](docs/concurrency-locking.md).

## Tech Stack

| Area     | Technology                                                                  |
| :------- | :-------------------------------------------------------------------------- |
| Web      | Next.js 15 (App Router), React 19, Tailwind CSS v4, TanStack Query v5       |
| API      | NestJS 11, Zod, Swagger / OpenAPI                                           |
| Data     | PostgreSQL 16, Prisma 6                                                     |
| Sign-in  | JWT, bcrypt, role guards (`MEMBER`, `STAFF`, `ADMIN`), rate limit, Helmet   |
| Payments | PayOS VietQR with a signed webhook                                          |
| Monorepo | pnpm workspaces, Turborepo                                                  |
| Quality  | ESLint 9, Prettier, Husky, Jest, Vitest, Playwright, GitHub Actions, Docker |

## Getting Started

### Prerequisites

- **Node.js** 20 or later (CI uses 22)
- **pnpm** 9, through Corepack: `corepack enable pnpm`
  (Windows without administrator rights:
  `corepack enable --install-directory "$env:APPDATA\npm" pnpm`)
- **Docker Desktop**, for PostgreSQL

### Run it locally

```bash
git clone https://github.com/anvuhoang/playzone-sports.git
cd playzone-sports

cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

pnpm install
pnpm db:up          # start PostgreSQL
pnpm db:generate    # generate the Prisma client
pnpm db:deploy      # apply the migrations
pnpm db:seed        # demo accounts and sample data
pnpm dev            # web and API
```

| Service      | Address                             |
| :----------- | :---------------------------------- |
| Web app      | http://localhost:3000               |
| API          | http://localhost:4000/api/v1        |
| Swagger UI   | http://localhost:4000/api/docs      |
| Health check | http://localhost:4000/api/v1/health |

The settings are described in [Configuration](docs/configuration.md). With empty PayOS keys, payment is
simulated and no money moves.

### Demo accounts

| Role   | Email                | Password        | Lands on     |
| :----- | :------------------- | :-------------- | :----------- |
| Admin  | `admin@playzone.vn`  | `PlayZone@2026` | `/dashboard` |
| Staff  | `staff@playzone.vn`  | `PlayZone@2026` | `/pos`       |
| Member | `member@playzone.vn` | `PlayZone@2026` | `/book`      |

These passwords are public and for development only; in production the seed requires `SEED_PASSWORD`.
The seed also creates the membership tiers, courts, sample prices, counter items, vouchers, bookings and
tournaments.

### Commands

| Command                    | What it does                                 |
| :------------------------- | :------------------------------------------- |
| `pnpm dev`                 | Run the web app and the API                  |
| `pnpm dev:web` / `dev:api` | Run only one of them                         |
| `pnpm build`               | Build every package for production           |
| `pnpm lint` / `typecheck`  | Check the code                               |
| `pnpm format`              | Format with Prettier                         |
| `pnpm db:migrate`          | Create a migration after changing the schema |
| `pnpm db:studio`           | Browse the database                          |
| `pnpm db:down`             | Stop PostgreSQL                              |

## Testing and Quality

| Level           | Tool              | Command         | Needs                                   |
| :-------------- | :---------------- | :-------------- | :-------------------------------------- |
| Unit (API, web) | Jest, Vitest      | `pnpm test`     | Nothing else                            |
| Integration     | Jest + PostgreSQL | `pnpm test:int` | A disposable database in `DATABASE_URL` |
| End to end      | Playwright        | `pnpm test:e2e` | `E2E_DATABASE_URL` and Chromium         |

The end-to-end tests cover registration and sign-in, online booking, the front desk and administration.
Setup is in the [Testing guide](docs/testing.md).

Every push and pull request to `dev` or `main` runs
[GitHub Actions](.github/workflows/ci.yml): migration check, formatting, lint, type check, all three test
levels, the production build and both Docker images.

## Security

- Passwords are hashed with bcrypt and need 8 - 72 characters with a letter and a number.
- Sign-in, registration and password change are rate limited.
- Changing the password signs out the other sessions.
- Every protected endpoint checks the role on the server.
- Production refuses to start without its own `JWT_SECRET`, and turns Swagger off by default.
- The PayOS webhook is accepted only with a valid signature.

## Deployment

The web app is set up for **Vercel** ([vercel.json](apps/web/vercel.json)) and the API with its database
for **Render** ([render.yaml](render.yaml)). Follow the [deployment guide](docs/deployment.md), which also
lists the limits of the free plans.

Both apps have a Dockerfile, built from the repository root:

```bash
docker build -f apps/api/Dockerfile -t playzone-api .
docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://<api>/api/v1 -t playzone-web .
```

## Project Structure

```text
playzone-sports/
├── apps/
│   ├── api/                  NestJS REST API
│   │   ├── prisma/           Schema (one file per domain), migrations, seed
│   │   ├── src/modules/      auth, bookings, facilities, loyalty, payments,
│   │   │                     reports, staff-pos, tournaments, health
│   │   └── test/             Integration tests
│   └── web/                  Next.js web app
│       ├── src/app/          Pages, grouped by role
│       ├── src/features/     One folder per domain
│       ├── src/i18n/         Vietnamese and English texts
│       └── e2e/              Playwright tests
├── packages/shared/          Types and validation used by both apps
├── docs/                     Project documentation
└── docker-compose.yml        Local PostgreSQL
```

## Documentation

| Document                                       | About                               |
| :--------------------------------------------- | :---------------------------------- |
| [Architecture](docs/architecture.md)           | Layers and how the packages fit     |
| [Database](docs/database.md)                   | Schema and relationships            |
| [Use cases](docs/use-cases.md)                 | Each feature mapped to the code     |
| [Business rules](docs/business-rules.md)       | Prices, deposits, points, time zone |
| [REST API](docs/api.md)                        | Conventions and endpoints           |
| [Concurrency](docs/concurrency-locking.md)     | How slots are locked                |
| [Configuration](docs/configuration.md)         | Environment variables               |
| [Development guide](docs/development-guide.md) | How to add a feature                |
| [Testing](docs/testing.md)                     | How to run and write tests          |
| [Deployment](docs/deployment.md)               | Vercel and Render                   |
| [Contributing](CONTRIBUTING.md)                | Branches, commits and pull requests |

## Scope and Known Limits

- Online deposits and reschedule differences go through PayOS; counter payments are recorded as cash or
  bank transfer.
- Tournaments cover scheduling, court blocking, registration and check-in, not brackets or live scores.
- Rentals and drinks are billed to a booking being played; there is no separate shop.
- There is no "forgot password", because the system sends no email.
- The sign-in token is kept in the browser's local storage, not in an `httpOnly` cookie.
- All prices are sample values.

## Team

| Member             | Area                                            |
| :----------------- | :---------------------------------------------- |
| Vũ Hoàng Ân (lead) | Architecture, accounts, online booking          |
| Ngô Hồng Ân        | Membership and the front desk                   |
| Nguyễn Vũ Hiếu     | Courts, maintenance and tournaments             |
| Trần Hữu Thắng     | Pricing, promotions, staff accounts and reports |
