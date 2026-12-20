import { CreateVoucherDto, DiscountType, UpdateMembershipTiersDto } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface MembershipTierItem {
  id: string;
  name: string;
  minPoints: number;
  discountPercent: number;
  pointMultiplier: number;
}

export interface PromotionVoucherItem {
  id: string;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minBookingTotal: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  validFrom: string;
  validTo: string;
  isActive: boolean;
}

export const loyaltyAdminApi = {
  listTiers: () => apiFetch<MembershipTierItem[]>('/loyalty/admin/tiers'),
  updateTiers: (dto: UpdateMembershipTiersDto) =>
    apiFetch<MembershipTierItem[]>('/loyalty/admin/tiers', {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),
  listVouchers: () => apiFetch<PromotionVoucherItem[]>('/loyalty/admin/vouchers'),
  createVoucher: (dto: CreateVoucherDto) =>
    apiFetch<PromotionVoucherItem>('/loyalty/admin/vouchers', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  setVoucherStatus: (id: string, isActive: boolean) =>
    apiFetch<PromotionVoucherItem>(`/loyalty/admin/vouchers/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
};
