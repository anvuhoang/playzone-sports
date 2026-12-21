# REST API & Conventions

- **Base URL:** `http://localhost:4000/api/v1`
- **Interactive Swagger UI:** `http://localhost:4000/api/docs`
- **Raw OpenAPI JSON:** `http://localhost:4000/api/docs-json`

---

## 1. Uniform JSON Response Envelopes

### Success Envelope (`TransformResponseInterceptor`)

Every `2xx` controller return value is automatically wrapped in a consistent envelope:

```json
{
  "success": true,
  "data": {
    "id": "b1f2c3d4-...",
    "bookingCode": "PZ-20261214-0042",
    "status": "CONFIRMED"
  },
  "timestamp": "2026-12-14T05:30:00.000Z"
}
```

> **Frontend consumption:** `apiFetch<T>(path)` in `apps/web/src/lib/api.ts` automatically unwraps `payload.data` and returns `Promise<T>`, throwing a clean `Error(payload.error.message)` when `success === false`.

### Error Envelope (`AllExceptionsFilter`)

All HTTP exceptions, Zod validation failures, and unexpected runtime errors are normalized:

```json
{
  "success": false,
  "error": {
    "statusCode": 400,
    "message": "Validation failed",
    "details": {
      "phone": ["Invalid Vietnamese phone number format"],
      "confirmPassword": ["Passwords do not match"]
    },
    "path": "/api/v1/auth/register",
    "timestamp": "2026-12-14T05:30:00.000Z"
  }
}
```

---

## 2. Standard HTTP Status Codes

| Status                   | NestJS Exception        | When to Use in PlayZone                                                                                                             |
| :----------------------- | :---------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `200 OK` / `201 Created` | -                       | Standard read/update (`200`) or resource creation (`201`).                                                                          |
| `400 Bad Request`        | `BadRequestException`   | Zod schema failure, invalid time range (`startTime >= endTime`), expired voucher, or policy violation (e.g., rescheduling `< 24h`). |
| `401 Unauthorized`       | `UnauthorizedException` | Missing/expired Bearer JWT, invalid login credentials, or `LOCKED` user account.                                                    |
| `403 Forbidden`          | `ForbiddenException`    | Authenticated user lacks required role (e.g., `MEMBER` calling `/staff-pos/*` or `/admin/*`).                                       |
| `404 Not Found`          | `NotFoundException`     | Facility, booking code, voucher, or tournament ID does not exist.                                                                   |
| `409 Conflict`           | `ConflictException`     | **Slot double-booking conflict**, swimming lane capacity exceeded, duplicate email/phone, or tournament bulk-block conflict.        |

---

## 3. Authentication & RBAC Pattern

Pass the JWT returned by `POST /api/v1/auth/login` in the `Authorization` header:

```http
Authorization: Bearer <accessToken>
```

### Protecting Endpoints in NestJS Controllers

```ts
import { Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@playzone/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';

@ApiTags('Staff POS (UC-09..UC-12)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STAFF, UserRole.ADMIN)
@Controller('staff-pos')
export class StaffPosController {
  @Post('check-in')
  checkIn() {
    // Only STAFF or ADMIN can reach here
  }
}
```

---

## 4. Payload Validation with Shared Zod Schemas

Never duplicate validation decorators in NestJS classes when a Zod schema already exists in `@playzone/shared`. Bind `ZodValidationPipe` directly to `@Body()` or `@Query()`:

```ts
import { Body, Post } from '@nestjs/common';
import { LockSlotDto, lockSlotSchema } from '@playzone/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

@Post('lock')
lockSlot(@Body(new ZodValidationPipe(lockSlotSchema)) dto: LockSlotDto) {
  return this.bookingsService.lockSlot(dto);
}
```

---

## 5. Implemented Starter Endpoints & Planned Module Prefixes

| Prefix                | Status                | Endpoints / Scope                                                                                                                                             |
| :-------------------- | :-------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/api/v1/health`      | **Implemented**       | `GET /` - Verifies API uptime and PostgreSQL `SELECT 1` connectivity.                                                                                         |
| `/api/v1/auth`        | **Implemented**       | `POST /register` (`UC-01`), `POST /login` (`UC-02`), `GET /me`, `PATCH /me`, `POST /change-password` (`UC-02`).                                               |
| `/api/v1/payments`    | **Starter ready**     | `POST /payos/webhook` - Public HMAC-verified PayOS webhook confirming `DEPOSIT` / settlement payments; late or wrong-amount money is recorded, not confirmed. |
| `/api/v1/facilities`  | **Starter ready**     | `GET /sports`, `GET /?sportSlug=...` (`UC-03`); `/admin/sports`, `/admin/courts`, `/admin/maintenance` (`UC-14`, `UC-15`, Admin only); pricing (`UC-16`).     |
| `/api/v1/bookings`    | **Module scaffolded** | Availability grid (`UC-03`), slot lock & deposit confirm (`UC-04`), cancel (`UC-05`), reschedule (`UC-06`).                                                   |
| `/api/v1/staff-pos`   | **Module scaffolded** | Walk-in booking (`UC-09`), check-in (`UC-10`), counter add-ons (`UC-11`), check-out & invoice (`UC-12`).                                                      |
| `/api/v1/loyalty`     | **Module scaffolded** | Member tier & point redemption (`UC-07`), Admin tier & voucher management (`UC-17`).                                                                          |
| `/api/v1/tournaments` | **Implemented**       | `GET /`, `/:id/registrations`, `/registrations/me` (`UC-08`); `/match-day`, `/registrations/:id/check-in` (`UC-13`); `GET /admin`, `POST /` (`UC-18`).        |
| `/api/v1/reports`     | **Module scaffolded** | Revenue & facility utilization analytics + CSV/Excel/PDF export (`UC-20`).                                                                                    |
