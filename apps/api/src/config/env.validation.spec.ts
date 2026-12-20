import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const secret = 'a'.repeat(32);

  it('works with no settings in development', () => {
    expect(validateEnv({})).toMatchObject({ NODE_ENV: 'development', AUTH_RATE_LIMIT: 10 });
  });

  it.each([
    ['is missing', undefined],
    ['is the built-in default', 'dev-only-secret-change-in-prod-2026'],
    ['is the value from .env.example', 'change-me-to-a-strong-random-secret-in-production'],
    ['is too short', 'a'.repeat(31)],
  ])('refuses to start in production when JWT_SECRET %s', (_case, value) => {
    expect(() => validateEnv({ NODE_ENV: 'production', JWT_SECRET: value })).toThrow('JWT_SECRET');
  });

  it('accepts a long private secret in production', () => {
    expect(validateEnv({ NODE_ENV: 'production', JWT_SECRET: secret }).JWT_SECRET).toBe(secret);
  });
});
