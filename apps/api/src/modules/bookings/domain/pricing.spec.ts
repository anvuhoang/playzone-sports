import { calculateQuote, isVoucherUsable, VoucherTerms } from './pricing';

const voucher: VoucherTerms = {
  discountType: 'PERCENTAGE',
  discountValue: 20,
  maxDiscount: 30_000,
  minBookingTotal: 100_000,
  usageLimit: 1,
  usedCount: 0,
  validFrom: new Date('2026-01-01T00:00:00Z'),
  validTo: new Date('2026-12-31T00:00:00Z'),
  isActive: true,
};

describe('calculateQuote', () => {
  it('computes the deposit from the plain subtotal', () => {
    const quote = calculateQuote({ facilitySubtotal: 150_000, depositRate: 0.5 });
    expect(quote.depositRequired).toBe(75_000);
    expect(quote.discountAmount).toBe(0);
  });

  it('applies tier, then capped voucher, then points, before the deposit', () => {
    const quote = calculateQuote({
      facilitySubtotal: 300_000,
      depositRate: 0.3,
      tierDiscountPercent: 10,
      voucher,
      pointsToRedeem: 40,
      pointsBalance: 100,
    });
    expect(quote).toMatchObject({
      tierDiscount: 30_000,
      voucherDiscount: 30_000,
      pointsDiscount: 40_000,
      pointsUsed: 40,
      netFacilityAmount: 200_000,
      depositRequired: 60_000,
    });
  });

  it('limits points to half of the amount left and to the balance', () => {
    const base = { facilitySubtotal: 100_000, depositRate: 0.3 };
    expect(calculateQuote({ ...base, pointsToRedeem: 500, pointsBalance: 500 }).pointsUsed).toBe(
      50,
    );
    expect(calculateQuote({ ...base, pointsToRedeem: 500, pointsBalance: 7 }).pointsUsed).toBe(7);
  });

  it('never goes below zero with a large fixed voucher', () => {
    const quote = calculateQuote({
      facilitySubtotal: 100_000,
      depositRate: 0.3,
      voucher: { ...voucher, discountType: 'FIXED_AMOUNT', discountValue: 500_000 },
    });
    expect(quote.netFacilityAmount).toBe(0);
    expect(quote.depositRequired).toBe(0);
  });
});

describe('isVoucherUsable', () => {
  const now = new Date('2026-06-01T00:00:00Z');

  it('checks validity window, usage limit and minimum total', () => {
    expect(isVoucherUsable(voucher, 100_000, now)).toBe(true);
    expect(isVoucherUsable(voucher, 99_000, now)).toBe(false);
    expect(isVoucherUsable({ ...voucher, usedCount: 1 }, 100_000, now)).toBe(false);
    expect(isVoucherUsable(voucher, 100_000, new Date('2027-01-01T00:00:00Z'))).toBe(false);
  });
});
