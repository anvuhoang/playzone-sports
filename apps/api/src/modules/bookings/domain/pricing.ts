/** Money rules from docs/business-rules.md sections 2 and 3. All amounts are integer VND. */
export const POINT_VALUE_VND = 1000;
export const MAX_POINTS_SHARE = 0.5;

export interface VoucherTerms {
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  maxDiscount: number | null;
  minBookingTotal: number;
  usageLimit: number | null;
  usedCount: number;
  validFrom: Date;
  validTo: Date;
  isActive: boolean;
}

export function isVoucherUsable(voucher: VoucherTerms, subtotal: number, now: Date): boolean {
  return (
    voucher.isActive &&
    now >= voucher.validFrom &&
    now <= voucher.validTo &&
    (voucher.usageLimit === null || voucher.usedCount < voucher.usageLimit) &&
    subtotal >= voucher.minBookingTotal
  );
}

export interface QuoteInput {
  facilitySubtotal: number;
  depositRate: number;
  tierDiscountPercent?: number;
  /** Check isVoucherUsable() before passing a voucher in. */
  voucher?: VoucherTerms;
  pointsToRedeem?: number;
  pointsBalance?: number;
}

export interface Quote {
  facilitySubtotal: number;
  tierDiscount: number;
  voucherDiscount: number;
  pointsDiscount: number;
  pointsUsed: number;
  discountAmount: number;
  netFacilityAmount: number;
  depositRequired: number;
}

/** Discounts apply in a fixed order: membership tier, then voucher, then points. */
export function calculateQuote(input: QuoteInput): Quote {
  const { facilitySubtotal, depositRate, voucher } = input;
  const tierDiscount = Math.round((facilitySubtotal * (input.tierDiscountPercent ?? 0)) / 100);
  const afterTier = facilitySubtotal - tierDiscount;

  let voucherDiscount = 0;
  if (voucher?.discountType === 'PERCENTAGE') {
    const raw = Math.round((afterTier * voucher.discountValue) / 100);
    voucherDiscount = voucher.maxDiscount === null ? raw : Math.min(raw, voucher.maxDiscount);
  } else if (voucher) {
    voucherDiscount = voucher.discountValue;
  }
  voucherDiscount = Math.min(voucherDiscount, afterTier);
  const afterVoucher = afterTier - voucherDiscount;

  const requestedPoints = Math.min(input.pointsToRedeem ?? 0, input.pointsBalance ?? 0);
  const pointsDiscount = Math.min(
    requestedPoints * POINT_VALUE_VND,
    Math.floor(afterVoucher * MAX_POINTS_SHARE),
  );

  const discountAmount = tierDiscount + voucherDiscount + pointsDiscount;
  const netFacilityAmount = facilitySubtotal - discountAmount;

  return {
    facilitySubtotal,
    tierDiscount,
    voucherDiscount,
    pointsDiscount,
    pointsUsed: Math.ceil(pointsDiscount / POINT_VALUE_VND),
    discountAmount,
    netFacilityAmount,
    depositRequired: Math.round(netFacilityAmount * depositRate),
  };
}
