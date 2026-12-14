'use client';

import { ReactNode } from 'react';
import { UserRole } from '@playzone/shared';
import { OfficeShell } from '@/components/layout/office-shell';
import { RequireRole } from '@/features/auth';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireRole roles={[UserRole.ADMIN]}>
      <OfficeShell area="admin">{children}</OfficeShell>
    </RequireRole>
  );
}
