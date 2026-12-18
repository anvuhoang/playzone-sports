import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { RedeemPointsDto } from '@playzone/shared';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

const POINT_VALUE_VND = 1000;
const VOUCHER_VALID_DAYS = 30;

@Injectable()
export class LoyaltyService {
  constructor(private readonly prisma: PrismaService) {}

  async getMembershipOverview(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        loyaltyPoints: true,
        membershipTier: true,
      },
    });

    if (!user) throw new NotFoundException('User not found');

    const [earnedAgg, allTiers] = await Promise.all([
      this.prisma.pointTransaction.aggregate({
        where: { userId, type: 'EARN' },
        _sum: { points: true },
      }),
      this.prisma.membershipTier.findMany({
        orderBy: { minPoints: 'asc' },
      }),
    ]);

    const lifetimeEarnedPoints = earnedAgg._sum.points ?? 0;
    const currentMin = user.membershipTier?.minPoints ?? 0;
    const nextTier = allTiers.find((t) => t.minPoints > currentMin) ?? null;
    const pointsToNextTier = nextTier ? Math.max(0, nextTier.minPoints - lifetimeEarnedPoints) : 0;

    return {
      loyaltyPoints: user.loyaltyPoints,
      lifetimeEarnedPoints,
      currentTier: user.membershipTier,
      nextTier,
      pointsToNextTier,
      tiers: allTiers,
    };
  }

  /**
   * UC-07: the vouchers a member can use now. Public codes are listed for everyone; a reward code
   * (RWD-) is listed only for the member whose points paid for it.
   */
  async getWallet(userId: string) {
    const now = new Date();
    const redeemed = await this.prisma.pointTransaction.findMany({
      where: { userId, type: 'REDEEM', description: { contains: 'voucher RWD-' } },
      select: { description: true },
    });
    const ownCodes = redeemed.flatMap(({ description }) => description?.match(/RWD-\w+/) ?? []);

    const vouchers = await this.prisma.promotionVoucher.findMany({
      where: {
        isActive: true,
        validFrom: { lte: now },
        validTo: { gte: now },
        OR: [{ NOT: { code: { startsWith: 'RWD-' } } }, { code: { in: ownCodes } }],
      },
      orderBy: { validTo: 'asc' },
    });

    return vouchers
      .filter((voucher) => voucher.usageLimit === null || voucher.usedCount < voucher.usageLimit)
      .map(({ code, discountType, discountValue, maxDiscount, validTo }) => ({
        code,
        discountType,
        discountValue,
        maxDiscount,
        validTo,
      }));
  }

  async getPointHistory(userId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;

    const [items, total] = await Promise.all([
      this.prisma.pointTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: safeLimit,
      }),
      this.prisma.pointTransaction.count({ where: { userId } }),
    ]);

    return {
      items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  }

  async redeemPoints(userId: string, dto: RedeemPointsDto) {
    const discountValue = dto.points * POINT_VALUE_VND;
    const now = new Date();
    const validTo = new Date(now.getTime() + VOUCHER_VALID_DAYS * 24 * 60 * 60 * 1000);

    return this.prisma.$transaction(async (tx) => {
      // Atomic check-and-decrement: prevents negative points on double-click / race condition
      const updated = await tx.user.updateMany({
        where: {
          id: userId,
          loyaltyPoints: { gte: dto.points },
        },
        data: {
          loyaltyPoints: { decrement: dto.points },
        },
      });

      if (updated.count === 0) {
        throw new BadRequestException('Insufficient loyalty points');
      }

      const code = `RWD-${randomBytes(3).toString('hex').toUpperCase()}`;

      const voucher = await tx.promotionVoucher.create({
        data: {
          code,
          description: `Loyalty reward (${dto.points} pts -> ${discountValue.toLocaleString('vi-VN')} VND)`,
          discountType: 'FIXED_AMOUNT',
          discountValue,
          minBookingTotal: 0,
          usageLimit: 1,
          validFrom: now,
          validTo,
          isActive: true,
        },
      });

      await tx.pointTransaction.create({
        data: {
          userId,
          type: 'REDEEM',
          points: -dto.points,
          description: `Redeemed ${dto.points} points for voucher ${code}`,
        },
      });

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { loyaltyPoints: true },
      });

      return {
        voucher,
        remainingPoints: user?.loyaltyPoints ?? 0,
      };
    });
  }
}
