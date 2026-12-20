import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService.login', () => {
  const jwt = new JwtService({ secret: 'unit-test-secret' });
  const user = {
    id: 'u1',
    email: 'a@b.c',
    phone: '0900000000',
    fullName: 'A',
    role: 'MEMBER',
    status: 'ACTIVE',
    loyaltyPoints: 0,
    tokenVersion: 3,
    passwordHash: bcrypt.hashSync('Secret@123', 4),
  };
  const serviceFor = (found: object | null) =>
    new AuthService(
      { user: { findFirst: jest.fn().mockResolvedValue(found) } } as unknown as PrismaService,
      jwt,
    );
  const login = (found: object | null, password = 'Secret@123') =>
    serviceFor(found).login({ identifier: user.email, password });

  it('puts the token version in the token and keeps the hash out of the answer', async () => {
    const result = await login(user);
    expect(jwt.verify(result.accessToken)).toMatchObject({ sub: 'u1', ver: 3 });
    expect(JSON.stringify(result)).not.toContain(user.passwordHash);
  });

  it('gives the same answer for an unknown account and a wrong password', async () => {
    const unknown = await login(null).catch((error) => error);
    const wrong = await login(user, 'nope').catch((error) => error);
    expect(unknown.status).toBe(401);
    expect(wrong.message).toBe(unknown.message);
  });

  it('refuses a locked account even with the right password', async () => {
    await expect(login({ ...user, status: 'LOCKED' })).rejects.toMatchObject({ status: 401 });
  });
});
