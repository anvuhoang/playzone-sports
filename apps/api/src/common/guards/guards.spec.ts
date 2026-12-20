import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

const jwt = new JwtService({ secret: 'unit-test-secret' });

function contextFor(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

const bearer = (token: string) => ({ headers: { authorization: `Bearer ${token}` } });

describe('JwtAuthGuard', () => {
  const account = { status: 'ACTIVE', role: 'MEMBER', tokenVersion: 2 };
  const guardFor = (found: object | null) =>
    new JwtAuthGuard(jwt, {
      user: { findUnique: jest.fn().mockResolvedValue(found) },
    } as unknown as PrismaService);
  const token = (payload: object, options?: { expiresIn: number }) =>
    jwt.sign({ sub: 'u1', email: 'a@b.c', role: 'ADMIN', ver: 2, ...payload }, options);

  it('takes the role from the database, not from the token', async () => {
    const request = bearer(token({}));
    await expect(guardFor(account).canActivate(contextFor(request))).resolves.toBe(true);
    expect(request).toMatchObject({ user: { sub: 'u1', role: 'MEMBER' } });
  });

  it.each([
    ['no token', { headers: {} }],
    ['another scheme', { headers: { authorization: 'Basic abc' } }],
    ['a broken token', bearer('not-a-token')],
    [
      'a token signed with another key',
      bearer(new JwtService({ secret: 'x' }).sign({ sub: 'u1' })),
    ],
    ['an expired token', bearer(token({}, { expiresIn: -1 }))],
    ['a token issued before the last password change', bearer(token({ ver: 1 }))],
  ])('rejects %s', async (_case, request) => {
    await expect(guardFor(account).canActivate(contextFor(request))).rejects.toMatchObject({
      status: 401,
    });
  });

  it.each([
    ['locked', { ...account, status: 'LOCKED' }],
    ['deleted', null],
  ])('rejects a %s account', async (_case, found) => {
    await expect(guardFor(found).canActivate(contextFor(bearer(token({}))))).rejects.toMatchObject({
      status: 401,
    });
  });

  it('accepts a token from before versions existed while the version is still 0', async () => {
    const old = jwt.sign({ sub: 'u1' });
    await expect(
      guardFor({ ...account, tokenVersion: 0 }).canActivate(contextFor(bearer(old))),
    ).resolves.toBe(true);
  });
});

describe('RolesGuard', () => {
  const guardRequiring = (roles?: string[]) =>
    new RolesGuard({ getAllAndOverride: () => roles } as unknown as Reflector);

  it('lets anyone through when no role is required', () => {
    expect(guardRequiring(undefined).canActivate(contextFor({}))).toBe(true);
  });

  it('allows only the listed roles', () => {
    const guard = guardRequiring(['STAFF', 'ADMIN']);
    expect(guard.canActivate(contextFor({ user: { role: 'STAFF' } }))).toBe(true);
    expect(guard.canActivate(contextFor({ user: { role: 'MEMBER' } }))).toBe(false);
    expect(guard.canActivate(contextFor({}))).toBe(false);
  });
});
