import { afterEach, describe, expect, it, vi } from 'vitest';
import { loginSchema } from '@playzone/shared';
import { validateForm } from './form';
import { formatDate, formatVnd, todayInVietnam } from './format';

describe('format', () => {
  afterEach(() => vi.useRealTimers());

  it('writes money in dong without decimals', () => {
    expect(formatVnd(120000).replace(/\s/g, ' ')).toBe('120.000 ₫');
  });

  it('writes a date as day/month/year', () => {
    expect(formatDate('2026-12-31')).toBe('31/12/2026');
    expect(formatDate('2026-01-05T00:00:00.000Z')).toBe('05/01/2026');
  });

  it('takes "today" from the clock of the complex, not of the visitor', () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T17:30:00Z') });
    expect(todayInVietnam()).toBe('2027-01-01');
  });
});

describe('validateForm', () => {
  it('returns the parsed data', () => {
    const result = validateForm(loginSchema, {
      identifier: 'Member@PlayZone.vn',
      password: 'PlayZone@2026',
    });
    expect(result.data?.identifier).toBe('member@playzone.vn');
  });

  it('returns one message for each wrong field', () => {
    const result = validateForm(loginSchema, { identifier: '', password: '' });
    expect(Object.keys(result.errors!).sort()).toEqual(['identifier', 'password']);
  });
});
