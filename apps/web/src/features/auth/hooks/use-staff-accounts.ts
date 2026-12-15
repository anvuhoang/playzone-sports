'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { staffApi } from '../api/staff.api';

const STAFF_KEY = ['staff', 'accounts'] as const;

export function useStaffAccounts() {
  return useQuery({
    queryKey: STAFF_KEY,
    queryFn: staffApi.list,
  });
}

export function useLockStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => staffApi.lock(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: STAFF_KEY });
    },
  });
}

export function useUnlockStaff() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => staffApi.unlock(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: STAFF_KEY });
    },
  });
}
