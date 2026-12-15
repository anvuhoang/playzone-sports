import { DiscountType } from '@playzone/shared';
import { LoyaltyAdminService } from '../src/modules/loyalty/loyalty-admin.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('loyalty admin (PostgreSQL)', () => {
  const prisma = new PrismaService();
  const service = new LoyaltyAdminService(prisma);
  const run = Date.now();
  const createdVoucherIds: string[] = [];

  beforeAll(() => prisma.$connect());

  afterAll(async () => {
    if (createdVoucherIds.length > 0) {
      await prisma.promotionVoucher.deleteMany({ where: { id: { in: createdVoucherIds } } });
    }
    await prisma.$disconnect();
  });

  it('lists seeded tiers and creates, deduplicates, disables, and re-enables vouchers', async () => {
    const tiers = await service.listTiers();
    expect(tiers.length).toBeGreaterThanOrEqual(4);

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
