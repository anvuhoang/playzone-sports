'use client';

import { use } from 'react';
import { UserRole } from '@playzone/shared';
import { RequireRole } from '@/features/auth';
import { CheckoutView } from '@/features/bookings';

/** UC-04 */
export default function CheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequireRole roles={[UserRole.MEMBER]}>
      <CheckoutView id={id} />
    </RequireRole>
  );
}
