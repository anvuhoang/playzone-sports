import { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { AuthService } from '../src/modules/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('authentication (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const jwt = new JwtService({ secret: 'integration-test-secret' });
  const auth = new AuthService(prisma, jwt);
  const guard = new JwtAuthGuard(jwt, prisma);

  const run = Date.now();
  const account = (n: number) => ({
    fullName: 'Auth Tester',
    email: `auth-${run}-${n}@example.test`,
    phone: `0${String(run + n).slice(-9)}`,
    password: 'Secret@123',
    confirmPassword: 'Secret@123',
  });

  const contextFor = (token: string) => {
    const request = { headers: { authorization: `Bearer ${token}` } };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('rejects a second account with the same email', async () => {
    await auth.register(account(1));
    await expect(auth.register(account(1))).rejects.toMatchObject({ status: 409 });
  });

  it('rejects changing the phone to one already in use', async () => {
    await auth.register(account(2));
    const { user } = await auth.register(account(3));
    await expect(auth.updateProfile(user.id, { phone: account(2).phone })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('changes the password only with the current one', async () => {
    const data = account(4);
    const { user } = await auth.register(data);
    const next = { newPassword: 'Another@123', confirmPassword: 'Another@123' };

    await expect(
      auth.changePassword(user.id, { ...next, currentPassword: 'wrong' }),
    ).rejects.toMatchObject({ status: 400 });
    await auth.changePassword(user.id, { ...next, currentPassword: data.password });
    await expect(
      auth.login({ identifier: data.email, password: next.newPassword }),
    ).resolves.toHaveProperty('accessToken');
  });

  it('stops accepting a token as soon as the account is locked', async () => {
    const data = account(5);
    const { user } = await auth.register(data);
    const { accessToken } = await auth.login({ identifier: data.email, password: data.password });

    await expect(guard.canActivate(contextFor(accessToken))).resolves.toBe(true);
    await prisma.user.update({ where: { id: user.id }, data: { status: 'LOCKED' } });
    await expect(guard.canActivate(contextFor(accessToken))).rejects.toMatchObject({ status: 401 });
  });
});
