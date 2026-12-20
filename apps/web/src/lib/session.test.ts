import { beforeEach, describe, expect, it } from 'vitest';
import { UserRole } from '@playzone/shared';
import { getSession, Session, setSession } from './session';

const session: Session = {
  accessToken: 'token',
  user: {
    id: '1',
    fullName: 'Member',
    email: 'member@playzone.vn',
    phone: '0901234567',
    role: UserRole.MEMBER,
    loyaltyPoints: 0,
  },
};

describe('session', () => {
  beforeEach(() => window.localStorage.clear());

  it('is empty before signing in', () => {
    expect(getSession()).toBeNull();
  });

  it('keeps the signed-in user and forgets them on sign out', () => {
    setSession(session);
    expect(getSession()).toEqual(session);

    setSession(null);
    expect(getSession()).toBeNull();
    expect(window.localStorage.getItem('playzone.session')).toBeNull();
  });

  it('returns the same object while the stored text is unchanged', () => {
    setSession(session);
    expect(getSession()).toBe(getSession());
  });

  it('treats damaged stored text as signed out', () => {
    window.localStorage.setItem('playzone.session', '{not json');
    expect(getSession()).toBeNull();
  });
});
