import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  createVoucherSchema,
  DiscountType,
  updateMembershipTiersSchema,
  UserRole,
} from '@playzone/shared';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { LoyaltyAdminController } from './loyalty-admin.controller';
import { LoyaltyAdminService } from './loyalty-admin.service';

const TIER_1 = '11111111-1111-4111-8111-111111111111';
const TIER_2 = '22222222-2222-4222-8222-222222222222';
const VOUCHER_ID = '33333333-3333-4333-8333-333333333333';

describe('loyalty-admin Zod schemas (UC-17)', () => {
  it('rejects percentage vouchers above 100 and inverted date ranges', () => {
    const over100 = createVoucherSchema.safeParse({
      code: 'SUPER110',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 110,
      validFrom: '2026-12-01T00:00:00.000Z',
      validTo: '2026-12-31T23:59:59.000Z',
    });
    expect(over100.success).toBe(false);

    const badDates = createVoucherSchema.safeParse({
      code: 'BADDATE',
      discountType: DiscountType.FIXED_AMOUNT,
      discountValue: 20000,
      validFrom: '2026-12-31T00:00:00.000Z',
      validTo: '2026-12-01T00:00:00.000Z',
    });
    expect(badDates.success).toBe(false);
  });

  it('rejects non-increasing tier minPoints', () => {
    const result = updateMembershipTiersSchema.safeParse({
      tiers: [
        { id: TIER_1, minPoints: 500, discountPercent: 0, pointMultiplier: 1 },
        { id: TIER_2, minPoints: 500, discountPercent: 5, pointMultiplier: 1.2 },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe('LoyaltyAdminService (UC-17)', () => {
  const tx = {
    membershipTier: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const prisma = {
    membershipTier: { findMany: jest.fn() },
    promotionVoucher: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
  };

  const service = new LoyaltyAdminService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('restricts LoyaltyAdminController to ADMIN role', () => {
    const reflector = new Reflector();
    const roles = reflector.get<UserRole[]>(ROLES_KEY, LoyaltyAdminController);
    expect(roles).toEqual([UserRole.ADMIN]);
  });

  it('updates multiple membership tiers atomically and rejects unknown tier ids', async () => {
    tx.membershipTier.findMany.mockResolvedValueOnce([{ id: TIER_1 }]);
    await expect(
      service.updateTiers({
        tiers: [{ id: TIER_2, minPoints: 0, discountPercent: 0, pointMultiplier: 1 }],
      }),
    ).rejects.toThrow(NotFoundException);

    tx.membershipTier.findMany
      .mockResolvedValueOnce([{ id: TIER_1 }, { id: TIER_2 }])
      .mockResolvedValueOnce([
        { id: TIER_1, minPoints: 0, discountPercent: 0, pointMultiplier: 1 },
        { id: TIER_2, minPoints: 600, discountPercent: 6, pointMultiplier: 1.25 },
      ]);
    tx.membershipTier.update.mockResolvedValue({});

    const updated = await service.updateTiers({
      tiers: [
        { id: TIER_1, minPoints: 0, discountPercent: 0, pointMultiplier: 1 },
        { id: TIER_2, minPoints: 600, discountPercent: 6, pointMultiplier: 1.25 },
      ],
    });
    expect(tx.membershipTier.update).toHaveBeenCalledTimes(2);
    expect(updated).toHaveLength(2);
  });

  it('rejects single-tier edits that break strict threshold ordering', async () => {
    tx.membershipTier.findUnique.mockResolvedValue({
      id: TIER_2,
      minPoints: 500,
      discountPercent: 5,
      pointMultiplier: 1.2,
    });
    tx.membershipTier.findMany.mockResolvedValue([
      { id: TIER_1, minPoints: 0, discountPercent: 0, pointMultiplier: 1 },
      { id: TIER_2, minPoints: 500, discountPercent: 5, pointMultiplier: 1.2 },
    ]);

    await expect(service.updateSingleTier(TIER_2, { minPoints: 0 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects duplicate voucher codes and creates valid vouchers normalized to uppercase', async () => {
    prisma.promotionVoucher.findUnique.mockResolvedValueOnce({ id: VOUCHER_ID });
    await expect(
      service.createVoucher({
        code: 'WELCOME10',
        description: '',
        discountType: DiscountType.PERCENTAGE,
        discountValue: 10,
        minBookingTotal: 0,
        maxDiscount: 50000,
        usageLimit: 100,
        validFrom: new Date('2026-12-01T00:00:00.000Z'),
        validTo: new Date('2026-12-31T23:59:59.000Z'),
      }),
    ).rejects.toThrow(ConflictException);

    prisma.promotionVoucher.findUnique.mockResolvedValueOnce(null);
    prisma.promotionVoucher.create.mockResolvedValueOnce({ id: VOUCHER_ID, code: 'SUMMER20' });
    const created = await service.createVoucher({
      code: 'summer20',
      description: '',
      discountType: DiscountType.FIXED_AMOUNT,
      discountValue: 20000,
      minBookingTotal: 0,
      maxDiscount: 50000,
      usageLimit: null,
      validFrom: new Date('2026-12-01T00:00:00.000Z'),
      validTo: new Date('2026-12-31T23:59:59.000Z'),
    });
    expect(created).toEqual({ id: VOUCHER_ID, code: 'SUMMER20' });
    expect(prisma.promotionVoucher.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          code: 'SUMMER20',
          maxDiscount: null,
          isActive: true,
        }),
      }),
    );
  });

  it('enables and disables vouchers and rejects missing voucher ids', async () => {
    prisma.promotionVoucher.findUnique.mockResolvedValueOnce(null);
    await expect(service.setVoucherStatus(VOUCHER_ID, false)).rejects.toThrow(NotFoundException);

    prisma.promotionVoucher.findUnique.mockResolvedValueOnce({ id: VOUCHER_ID });
    prisma.promotionVoucher.update.mockResolvedValueOnce({ id: VOUCHER_ID, isActive: false });
    await expect(service.setVoucherStatus(VOUCHER_ID, false)).resolves.toEqual({
      id: VOUCHER_ID,
      isActive: false,
    });
  });
});
