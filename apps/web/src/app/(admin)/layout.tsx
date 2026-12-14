'use client';

import { ReactNode } from 'react';
import { UserRole } from '@playzone/shared';
import { RequireRole } from '@/features/auth';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <RequireRole roles={[UserRole.ADMIN]}>{children}</RequireRole>;
}
