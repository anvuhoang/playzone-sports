'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@playzone/shared';
import { Button } from '@/components/ui/button';
import { setSession, useSession } from '@/lib/session';

const NAV = [
  { href: '/book', label: 'Book Court', roles: null },
  { href: '/pos', label: 'Front-Desk POS', roles: [UserRole.STAFF, UserRole.ADMIN] },
  { href: '/dashboard', label: 'Admin', roles: [UserRole.ADMIN] },
];

export function SiteHeader() {
  const session = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();

  function signOut() {
    setSession(null);
    queryClient.clear(); // do not show the previous user's cached data
    router.push('/');
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="text-lg font-bold tracking-tight text-slate-900">
          PlayZone<span className="text-emerald-600">.vn</span>
        </Link>

        <nav className="flex items-center gap-5 text-sm font-medium text-slate-600">
          {NAV.filter(
            (item) => !item.roles || (session && item.roles.includes(session.user.role)),
          ).map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-emerald-600">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex min-h-9 items-center gap-3">
          {session && (
            <>
              <Link href="/profile" className="text-sm font-medium hover:text-emerald-600">
                {session.user.fullName}
              </Link>
              <Button variant="outline" onClick={signOut}>
                Sign out
              </Button>
            </>
          )}
          {session === null && (
            <>
              <Link
                href="/login"
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
