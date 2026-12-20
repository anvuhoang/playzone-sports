import { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserStatus } from '@playzone/shared';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { AuthService } from '../src/modules/auth/auth.service';
import { StaffService } from '../src/modules/auth/staff.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('staff account management (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const jwt = new JwtService({ secret: 'integration-test-secret' });
  const auth = new AuthService(prisma, jwt);
  const staffService = new StaffService(prisma);
  const guard = new JwtAuthGuard(jwt, prisma);
  const run = Date.now();
  const createdIds: string[] = [];

  const contextFor = (token: string) => {
    const request = { headers: { authorization: `Bearer ${token}` } };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };

  beforeAll(() => prisma.$connect());

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdIds } } });
    }
    await prisma.$disconnect();
  });

  it('creates staff, rejects duplicates, never returns passwordHash, and immediately blocks locked sessions', async () => {
    const email = `uc19-${run}@example.test`;
    const phone = `09${String(run).slice(-8)}`;

    const created = await staffService.createStaff({
      fullName: 'Front Desk Tester',
      email,
      phone,
    });
    createdIds.push(created.staff.id);

    expect(created.temporaryPassword).toBeTruthy();
    expect('passwordHash' in created.staff).toBe(false);

    // Duplicate email or phone must be rejected with 409.
    await expect(
      staffService.createStaff({
        fullName: 'Dup Email',
        email,
        phone: `08${String(run).slice(-8)}`,
      }),
    ).rejects.toMatchObject({ status: 409 });

    await expect(
      staffService.createStaff({
        fullName: 'Dup Phone',
        email: `uc19-dup-${run}@example.test`,
        phone,
      }),
    ).rejects.toMatchObject({ status: 409 });

    // Staff can sign in with the generated temporary password and use the token.
    const loginRes = await auth.login({ identifier: email, password: created.temporaryPassword! });
    await expect(guard.canActivate(contextFor(loginRes.accessToken))).resolves.toBe(true);

    // Locking immediately invalidates active tokens and prevents signing in again.
    const locked = await staffService.setStaffStatus(created.staff.id, UserStatus.LOCKED);
    expect(locked.status).toBe(UserStatus.LOCKED);
    expect('passwordHash' in locked).toBe(false);

    await expect(guard.canActivate(contextFor(loginRes.accessToken))).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      auth.login({ identifier: email, password: created.temporaryPassword! }),
    ).rejects.toMatchObject({ status: 401 });

    // Unlocking restores access.
    const unlocked = await staffService.setStaffStatus(created.staff.id, UserStatus.ACTIVE);
    expect(unlocked.status).toBe(UserStatus.ACTIVE);
    await expect(guard.canActivate(contextFor(loginRes.accessToken))).resolves.toBe(true);
  });
});
