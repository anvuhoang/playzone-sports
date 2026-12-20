import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import './http.env';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

/** The API over real HTTP: who may call what, and the protections added around signing in. */
describe('HTTP security (PostgreSQL)', () => {
  const run = Date.now();
  const password = 'Secret@123';
  const tokens: Record<string, string> = {};
  let app: INestApplication;
  let url: string;
  let prisma: PrismaService;

  const call = async (
    method: string,
    path: string,
    token?: string,
    body?: unknown,
    visitor?: string,
  ) => {
    const response = await fetch(`${url}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(visitor && { 'X-Forwarded-For': visitor }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = (await response.json().catch(() => null)) as {
      data: { user?: object; accessToken: string };
      error: { message: string };
    };
    return { status: response.status, headers: response.headers, body: json };
  };

  const createUser = async (role: 'MEMBER' | 'STAFF' | 'ADMIN') => {
    const n = ['MEMBER', 'STAFF', 'ADMIN'].indexOf(role);
    const user = await prisma.user.create({
      data: {
        fullName: role,
        email: `http-${run}-${n}@example.test`,
        phone: `http-${run}-${n}`,
        passwordHash: await bcrypt.hash(password, 4),
        role,
      },
    });
    tokens[role] = await app.get(JwtService).signAsync({ sub: user.id, role, ver: 0 });
    return user;
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app);
    await app.listen(0);
    url = `${(await app.getUrl()).replace('[::1]', 'localhost')}/api/v1`;
    prisma = app.get(PrismaService);

    await createUser('MEMBER');
    await createUser('STAFF');
    await createUser('ADMIN');
  }, 60_000);

  afterAll(() => app.close());

  const ID = '00000000-0000-4000-8000-000000000000';
  const routes: [string, string, string[]][] = [
    ['GET', '/auth/me', ['MEMBER', 'STAFF', 'ADMIN']],
    ['GET', '/bookings/mine', ['MEMBER']],
    ['POST', '/bookings/lock', ['MEMBER']],
    ['POST', `/bookings/${ID}/cancel`, ['MEMBER']],
    ['POST', `/tournaments/${ID}/registrations`, ['MEMBER']],
    ['GET', '/loyalty/me', ['MEMBER', 'STAFF', 'ADMIN']],
    ['GET', '/staff-pos/bookings', ['STAFF', 'ADMIN']],
    ['POST', '/staff-pos/walk-in', ['STAFF', 'ADMIN']],
    ['POST', `/staff-pos/bookings/${ID}/checkout`, ['STAFF', 'ADMIN']],
    ['GET', '/tournaments/match-day', ['STAFF', 'ADMIN']],
    ['GET', '/tournaments/admin', ['ADMIN']],
    ['POST', '/tournaments', ['ADMIN']],
    ['GET', '/staff', ['ADMIN']],
    ['POST', '/staff', ['ADMIN']],
    ['PATCH', `/staff/${ID}/lock`, ['ADMIN']],
    ['GET', '/facilities/admin/sports', ['ADMIN']],
    ['POST', '/facilities/admin/courts', ['ADMIN']],
    ['POST', '/facilities/admin/maintenance', ['ADMIN']],
    ['GET', '/facilities/pricing-rules', ['ADMIN']],
    ['GET', '/loyalty/admin/tiers', ['ADMIN']],
    ['POST', '/loyalty/admin/vouchers', ['ADMIN']],
    ['GET', '/reports/revenue', ['ADMIN']],
    ['GET', '/reports/revenue/export', ['ADMIN']],
    ['GET', '/reports/top-members', ['ADMIN']],
  ];

  it.each(routes)('%s %s is open to the right roles only', async (method, path, allowed) => {
    expect((await call(method, path)).status).toBe(401);
    for (const role of ['MEMBER', 'STAFF', 'ADMIN']) {
      const { status } = await call(method, path, tokens[role]);
      // An allowed caller may still get 400 or 404 for the empty body and made-up id.
      if (allowed.includes(role)) expect([401, 403]).not.toContain(status);
      else expect(status).toBe(403);
    }
  });

  it('sends security headers', async () => {
    const { headers } = await call('GET', '/health');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-powered-by')).toBeNull();
  });

  it('registers an email in lower case and finds it in any case', async () => {
    const email = `Upper-${run}@Example.test`;
    const account = {
      fullName: 'Upper Case',
      email,
      phone: `09${String(run).slice(-8)}`,
      password,
      confirmPassword: password,
      role: 'ADMIN',
    };
    const registered = await call('POST', '/auth/register', undefined, account);
    expect(registered.body.data.user).toMatchObject({
      email: email.toLowerCase(),
      role: 'MEMBER',
    });
    const login = { identifier: email.toUpperCase(), password };
    expect((await call('POST', '/auth/login', undefined, login)).status).toBeLessThan(300);
  });

  it('ends older sessions when the password changes, and keeps the new one', async () => {
    const next = 'Changed@456';
    const changed = await call('POST', '/auth/change-password', tokens.MEMBER, {
      currentPassword: password,
      newPassword: next,
      confirmPassword: next,
    });
    expect(changed.status).toBe(200);
    expect((await call('GET', '/auth/me', tokens.MEMBER)).status).toBe(401);
    expect((await call('GET', '/auth/me', changed.body.data.accessToken)).status).toBe(200);
  });

  it('slows down password guessing', async () => {
    const guess = () =>
      call('POST', '/auth/login', undefined, { identifier: 'nobody@example.test', password: 'x1' });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await guess()).status);
    expect(statuses).toContain(429);
    expect(statuses[0]).toBe(401);
    expect((await guess()).body.error.message).toBe('ThrottlerException: Too Many Requests');
  });

  it('counts visitors behind the proxy separately', async () => {
    const guess = (visitor: string) =>
      call(
        'POST',
        '/auth/login',
        undefined,
        { identifier: 'nobody@example.test', password: 'x1' },
        visitor,
      );
    for (let i = 0; i < 6; i++) await guess('203.0.113.1');
    expect((await guess('203.0.113.1')).status).toBe(429);
    expect((await guess('203.0.113.2')).status).toBe(401);
  });
});
