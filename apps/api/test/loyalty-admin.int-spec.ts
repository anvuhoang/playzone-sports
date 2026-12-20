import { DiscountType } from '@playzone/shared';
import { LoyaltyAdminService } from '../src/modules/loyalty/loyalty-admin.service';
import { PrismaService } from '../src/prisma/prisma.service';

/** Needs DATABASE_URL pointing at a migrated, disposable database. It creates its own rows. */
describe('loyalty admin (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const service = new LoyaltyAdminService(prisma);
  const run = Date.now();
  const createdTierIds: string[] = [];
  const createdVoucherIds: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
    const t1 = await prisma.membershipTier.create({
      data: { name: `UC17-Base-${run}`, minPoints: 0, discountPercent: 0, pointMultiplier: 1.0 },
    });
    const t2 = await prisma.membershipTier.create({
      data: { name: `UC17-Plus-${run}`, minPoints: 500, discountPercent: 5, pointMultiplier: 1.2 },
    });
    createdTierIds.push(t1.id, t2.id);
  });

  afterAll(async () => {
    if (createdVoucherIds.length > 0) {
      await prisma.promotionVoucher.deleteMany({ where: { id: { in: createdVoucherIds } } });
    }
    if (createdTierIds.length > 0) {
      await prisma.membershipTier.deleteMany({ where: { id: { in: createdTierIds } } });
    }
    await prisma.$disconnect();
  });

  it('updates membership tiers and creates, deduplicates, disables, and re-enables vouchers', async () => {
    const updated = await service.updateTiers({
      tiers: [
        { id: createdTierIds[0], minPoints: 0, discountPercent: 0, pointMultiplier: 1.0 },
        { id: createdTierIds[1], minPoints: 600, discountPercent: 6, pointMultiplier: 1.3 },
      ],
    });
    const updatedPlus = updated.find((tier) => tier.id === createdTierIds[1]);
    expect(updatedPlus?.minPoints).toBe(600);
    expect(updatedPlus?.discountPercent).toBe(6);

    const code = `UC17_${String(run).slice(-6)}`;
    const voucher = await service.createVoucher({
      code,
      description: 'Test promo',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 15,
      minBookingTotal: 0,
      maxDiscount: 50000,
      usageLimit: 50,
      validFrom: new Date('2026-12-01T00:00:00.000Z'),
      validTo: new Date('2026-12-31T23:59:59.000Z'),
    });
    createdVoucherIds.push(voucher.id);
    expect(voucher.code).toBe(code);
    expect(voucher.isActive).toBe(true);

    await expect(
      service.createVoucher({
        code,
        description: 'Duplicate',
        discountType: DiscountType.FIXED_AMOUNT,
        discountValue: 20000,
        minBookingTotal: 0,
        maxDiscount: null,
        usageLimit: null,
        validFrom: new Date('2026-12-01T00:00:00.000Z'),
        validTo: new Date('2026-12-31T23:59:59.000Z'),
      }),
    ).rejects.toMatchObject({ status: 409 });

    const disabled = await service.setVoucherStatus(voucher.id, false);
    expect(disabled.isActive).toBe(false);

    const enabled = await service.setVoucherStatus(voucher.id, true);
    expect(enabled.isActive).toBe(true);
  });
});
