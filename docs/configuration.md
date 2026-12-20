# Environment & Configuration Guide

PlayZone validates backend environment variables at startup using Zod (`apps/api/src/config/env.validation.ts`). If an invalid value is supplied, the API fails immediately with a clear field-by-field diagnostic instead of failing mid-request.

---

## 1. Isolated Environment Files

PlayZone keeps Backend, Frontend, and Docker environment files strictly separated so server secrets (`DATABASE_URL`, `JWT_SECRET`, `PAYOS_CHECKSUM_KEY`) never enter the Frontend workspace:

| Template File           | Target File (Git-ignored) | Consumed By                                          |
| :---------------------- | :------------------------ | :--------------------------------------------------- |
| `apps/api/.env.example` | `apps/api/.env`           | NestJS `ConfigModule` & Prisma CLI (`@playzone/api`) |
| `apps/web/.env.example` | `apps/web/.env.local`     | Next.js 15 App Router (`@playzone/web`)              |
| `.env.docker.example`   | `.env` _(optional)_       | Root `docker-compose.yml` PostgreSQL overrides       |

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

---

## 2. Environment Variable Reference

| Variable                | App          | Default (Dev)                                                                    | Description                                                                              |
| :---------------------- | :----------- | :------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `NODE_ENV`              | `api`, `web` | `development`                                                                    | Runtime mode (`development`, `test`, `production`).                                      |
| `DATABASE_URL`          | `api`        | `postgresql://playzone:playzone_secret@localhost:5432/playzone_db?schema=public` | PostgreSQL connection URI matching `docker-compose.yml`.                                 |
| `API_PORT`              | `api`        | `4000`                                                                           | Port on which NestJS listens (`http://localhost:4000`).                                  |
| `CORS_ORIGIN`           | `api`        | `http://localhost:3000`                                                          | Allowed browser origin for CORS requests.                                                |
| `JWT_SECRET`            | `api`        | _(16+ char dev fallback)_                                                        | HMAC secret used to sign & verify Bearer JWTs. **In production: your own, >= 32 chars.** |
| `JWT_EXPIRES_IN`        | `api`        | `7d`                                                                             | Token lifetime (`15m`, `1d`, `7d`, etc.).                                                |
| `AUTH_RATE_LIMIT`       | `api`        | `10`                                                                             | Login, register and password change attempts per address and minute.                     |
| `TRUST_PROXY`           | `api`        | `0`                                                                              | Reverse proxies in front of the API; `1` on Render.                                      |
| `SWAGGER_ENABLED`       | `api`        | _(on outside production)_                                                        | Set to `true` to serve Swagger UI in production too.                                     |
| `SEED_PASSWORD`         | `api` (seed) | `PlayZone@2026`                                                                  | Password of the seeded accounts. **Required when `NODE_ENV=production`.**                |
| `SLOT_LOCK_TTL_MINUTES` | `api`        | `10`                                                                             | Minutes a `LOCKED` booking and its PayOS QR link remain valid before expiring (`UC-04`). |
| `PAYOS_CLIENT_ID`       | `api`        | `""` _(optional in dev)_                                                         | PayOS Client ID from my.payos.vn channel settings.                                       |
| `PAYOS_API_KEY`         | `api`        | `""` _(optional in dev)_                                                         | PayOS API Key used to create & cancel VietQR payment links.                              |
| `PAYOS_CHECKSUM_KEY`    | `api`        | `""` _(optional in dev)_                                                         | PayOS Checksum Key used to verify signed webhook callbacks.                              |
| `PAYOS_RETURN_URL`      | `api`        | `http://localhost:3000/book?payment=success`                                     | Browser redirect URL after completing hosted PayOS checkout.                             |
| `PAYOS_CANCEL_URL`      | `api`        | `http://localhost:3000/book?payment=cancelled`                                   | Browser redirect URL when cancelling hosted PayOS checkout.                              |
| `NEXT_PUBLIC_API_URL`   | `web`        | `http://localhost:4000/api/v1`                                                   | Base REST API URL consumed by `apiFetch()` in the browser & Next.js server.              |

---

## 3. Local Port Map

| Service                                  | Port   | URL                                                    |
| :--------------------------------------- | :----- | :----------------------------------------------------- |
| **Next.js Web (`@playzone/web`)**        | `3000` | http://localhost:3000                                  |
| **NestJS REST API (`@playzone/api`)**    | `4000` | http://localhost:4000/api/v1                           |
| **Swagger OpenAPI UI**                   | `4000` | http://localhost:4000/api/docs                         |
| **PostgreSQL 16 (`docker-compose.yml`)** | `5432` | `localhost:5432` (`db: playzone_db`, `user: playzone`) |
| **Prisma Studio (on demand)**            | `5555` | http://localhost:5555 (`pnpm db:studio`)               |

---

## 4. Troubleshooting Common Setup Issues

### `'pnpm' is not recognized` on Windows

Node.js 20+ ships with Corepack, but standard non-Admin PowerShell cannot write shims into `C:\Program Files\nodejs`. Install the shim into your user npm directory (which is already on `PATH`):

```powershell
corepack enable --install-directory "$env:APPDATA\npm" pnpm
pnpm -v
```

### Port `5432` already in use

If you have a local Windows PostgreSQL service running on port `5432`, either stop the Windows service (`Stop-Service postgresql*` in Admin PowerShell) or change the host port mapping in `docker-compose.yml` to `"5433:5432"` and update `DATABASE_URL` to `localhost:5433`.

### Resetting the local database completely

To wipe all local tables and re-seed clean sample data:

```bash
pnpm --filter @playzone/api exec prisma migrate reset
```
