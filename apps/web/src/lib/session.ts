'use client';

import { useSyncExternalStore } from 'react';
import { UserRole } from '@playzone/shared';

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  loyaltyPoints: number;
}

export interface Session {
  accessToken: string;
  user: SessionUser;
}

const STORAGE_KEY = 'playzone.session';
const listeners = new Set<() => void>();

// useSyncExternalStore needs the same object back while the stored text is unchanged.
let cachedRaw: string | null = null;
let cachedSession: Session | null = null;

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedSession = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      cachedSession = null;
    }
  }
  return cachedSession;
}

export function setSession(session: Session | null): void {
  if (session) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } else {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener); // other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** `undefined` while the server renders and before hydration, `null` when signed out. */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore<Session | null | undefined>(subscribe, getSession, () => undefined);
}
