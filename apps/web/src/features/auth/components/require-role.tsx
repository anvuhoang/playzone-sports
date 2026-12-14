'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { UserRole } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/i18n/locale-provider';
import { useSession } from '@/lib/session';

/**
 * Hides a page from the wrong users. This is for usability only: the API must still protect its
 * endpoints with JwtAuthGuard + RolesGuard.
 */
export function RequireRole({ roles, children }: { roles?: UserRole[]; children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    if (session === null) router.replace('/login');
  }, [session, router]);

  if (!session) return <Spinner />;
  if (roles && !roles.includes(session.user.role)) {
    return (
      <div className="mx-auto max-w-md space-y-4 px-6 py-16">
        <Alert tone="error">{t.access.denied}</Alert>
        <Link href="/" className="text-sm font-medium text-emerald-600 hover:underline">
          {t.common.backHome}
        </Link>
      </div>
    );
  }
  return children;
}
