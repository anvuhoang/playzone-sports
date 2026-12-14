'use client';

import { ReactNode } from 'react';
import { AccountShell } from '@/components/layout/account-shell';
import { RequireRole } from '@/features/auth';

/** Member screens: any signed-in user, with the account sidebar. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole>
      <AccountShell>{children}</AccountShell>
    </RequireRole>
  );
}
