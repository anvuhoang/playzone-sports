'use client';

import { setSession } from '@/lib/session';

export function useSignOut() {
  return () => {
    setSession(null);
    // A full load, not router.push: a guarded page reacts to the lost session by sending the
    // visitor to /login, which would win. It also drops the previous user's cached data.
    window.location.assign('/');
  };
}
