import { changePasswordSchema, loginSchema, registerSchema } from '@playzone/shared';

describe('auth input rules', () => {
  const account = {
    fullName: 'Tester',
    email: '  Mixed.Case@Example.COM ',
    phone: '0912345678',
    password: 'Secret@123',
    confirmPassword: 'Secret@123',
  };
  const register = (password: string) =>
    registerSchema.safeParse({ ...account, password, confirmPassword: password }).success;

  it('stores and looks up emails in lower case', () => {
    expect(registerSchema.parse(account).email).toBe('mixed.case@example.com');
    expect(loginSchema.parse({ identifier: account.email, password: 'x' }).identifier).toBe(
      'mixed.case@example.com',
    );
  });

  it('needs 8 to 72 characters with a letter and a number', () => {
    expect(register('Secret@123')).toBe(true);
    expect(register('Ab1')).toBe(false);
    expect(register('onlyletters')).toBe(false);
    expect(register('1234567890')).toBe(false);
    expect(register(`a1${'x'.repeat(71)}`)).toBe(false);
  });

  it('applies the same rule to a new password', () => {
    const change = { currentPassword: 'x', newPassword: 'weak', confirmPassword: 'weak' };
    expect(changePasswordSchema.safeParse(change).success).toBe(false);
  });

  it('drops fields a visitor is not allowed to set', () => {
    expect(registerSchema.parse({ ...account, role: 'ADMIN' })).not.toHaveProperty('role');
  });
});
