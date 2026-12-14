'use client';

import { ReactNode } from 'react';
import { UserRole } from '@playzone/shared';
import { RequireRole } from '@/features/auth';

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <RequireRole roles={[UserRole.STAFF, UserRole.ADMIN]}>{children}</RequireRole>;
}
