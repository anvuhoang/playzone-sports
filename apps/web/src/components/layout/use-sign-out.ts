'use client';

import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { setSession } from '@/lib/session';

export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return () => {
    setSession(null);
    queryClient.clear(); // do not show the previous user's cached data
    router.push('/');
  };
}
