import { describe, expect, it } from 'vitest';
import { changePasswordSchema, registerSchema } from '@playzone/shared';
import { DEFAULT_LOCALE, toLocale } from './config';
import { en } from './en';
import { translateToVietnamese } from './errors';
import { vi } from './vi';

/** Every key of a dictionary, such as "booking.tiers.Gold". */
const keys = (value: unknown, path = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => keys(child, `${path}.${key}`))
    : [path];

describe('languages', () => {
  it('falls back to Vietnamese', () => {
    expect(toLocale(undefined)).toBe(DEFAULT_LOCALE);
    expect(toLocale('fr')).toBe('vi');
    expect(toLocale('en')).toBe('en');
  });

  it('has the same entries in both dictionaries', () => {
    // The court map's labels exist only to replace the English ones drawn in the picture.
    const shared = (dictionary: unknown) =>
      keys(dictionary).filter((key) => !key.startsWith('.pages.planLabels'));

    expect(shared(vi)).toEqual(shared(en));
  });

  it('translates every message of the account forms', () => {
    const wrong = { email: 'x', phone: '1', password: 'a', confirmPassword: 'b', fullName: '' };
    const messages = [
      registerSchema.safeParse(wrong),
      changePasswordSchema.safeParse({
        currentPassword: '',
        newPassword: 'abc',
        confirmPassword: 'abd',
      }),
    ].flatMap((result) => result.error!.issues.map((issue) => issue.message));

    expect(messages.filter((message) => translateToVietnamese(message) === message)).toEqual([]);
  });

  it('translates messages that carry a value', () => {
    expect(translateToVietnamese('Only 3 places left at 18:00')).toBe('Chỉ còn 3 chỗ lúc 18:00');
  });

  it('leaves an unknown message as it is', () => {
    expect(translateToVietnamese('Something new')).toBe('Something new');
  });
});
