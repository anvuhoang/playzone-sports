'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UpdateMembershipTiersDto } from '@playzone/shared';
import { loyaltyAdminApi } from '../api/loyalty-admin.api';

const TIERS_KEY = ['loyalty', 'admin', 'tiers'] as const;
const VOUCHERS_KEY = ['loyalty', 'admin', 'vouchers'] as const;

export function useMembershipTiers() {
  return useQuery({
    queryKey: TIERS_KEY,
    queryFn: loyaltyAdminApi.listTiers,
  });
}

export function useUpdateMembershipTiers() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: UpdateMembershipTiersDto) => loyaltyAdminApi.updateTiers(dto),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: TIERS_KEY });
    },
  });
}

export function usePromotionVouchers() {
  return useQuery({
    queryKey: VOUCHERS_KEY,
    queryFn: loyaltyAdminApi.listVouchers,
  });
}

export function useToggleVoucherStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      loyaltyAdminApi.setVoucherStatus(id, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: VOUCHERS_KEY });
    },
  });
}
