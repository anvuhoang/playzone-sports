import { RedeemPointsDto } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface MembershipTierDto {
  id: string;
  name: string;
  minPoints: number;
  discountPercent: number;
  pointMultiplier: number;
}

export interface MembershipOverviewDto {
  loyaltyPoints: number;
  lifetimeEarnedPoints: number;
  currentTier: MembershipTierDto | null;
  nextTier: MembershipTierDto | null;
  pointsToNextTier: number;
  tiers: MembershipTierDto[];
}

export interface PointTransactionDto {
  id: string;
  type: 'EARN' | 'REDEEM' | 'ADJUST';
  points: number;
  description: string;
  createdAt: string;
}

export interface PointHistoryResponseDto {
  items: PointTransactionDto[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RedeemResultDto {
  voucher: {
    id: string;
    code: string;
    discountValue: number;
    validTo: string;
  };
  remainingPoints: number;
}

export interface WalletVoucherDto {
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  maxDiscount: number | null;
  validTo: string;
}

export const loyaltyApi = {
  getWallet: () => apiFetch<WalletVoucherDto[]>('/loyalty/vouchers'),
  getOverview: () => apiFetch<MembershipOverviewDto>('/loyalty/me'),
  getHistory: (page = 1, limit = 10) =>
    apiFetch<PointHistoryResponseDto>(`/loyalty/history?page=${page}&limit=${limit}`),
  redeem: (dto: RedeemPointsDto) =>
    apiFetch<RedeemResultDto>('/loyalty/redeem', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
};
