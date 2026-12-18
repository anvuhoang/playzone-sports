import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateVoucherDto,
  DiscountType,
  UpdateMembershipTiersDto,
  UpdateSingleTierDto,
} from '@playzone/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class LoyaltyAdminService {
  constructor(private readonly prisma: PrismaService) {}

  listTiers() {
    return this.prisma.membershipTier.findMany({
      orderBy: { minPoints: 'asc' },
    });
  }

  updateTiers(dto: UpdateMembershipTiersDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.membershipTier.findMany({
        select: { id: true },
      });
      const existingIds = new Set(existing.map((tier) => tier.id));
      for (const item of dto.tiers) {
        if (!existingIds.has(item.id)) {
          throw new NotFoundException('Membership tier not found');
        }
      }

      const uniqueIds = new Set(dto.tiers.map((item) => item.id));
      if (uniqueIds.size !== dto.tiers.length) {
        throw new BadRequestException('Duplicate membership tier in update payload');
      }

      for (const item of dto.tiers) {
        await tx.membershipTier.update({
          where: { id: item.id },
          data: {
            minPoints: item.minPoints,
            discountPercent: item.discountPercent,
            pointMultiplier: item.pointMultiplier,
          },
        });
      }

      return tx.membershipTier.findMany({ orderBy: { minPoints: 'asc' } });
    });
  }

  async updateSingleTier(id: string, dto: UpdateSingleTierDto) {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.membershipTier.findUnique({ where: { id } });
      if (!target) throw new NotFoundException('Membership tier not found');

      const allTiers = await tx.membershipTier.findMany({ orderBy: { minPoints: 'asc' } });
      const merged = allTiers.map((tier) =>
        tier.id === id
          ? {
              ...tier,
              minPoints: dto.minPoints ?? tier.minPoints,
              discountPercent: dto.discountPercent ?? tier.discountPercent,
              pointMultiplier: dto.pointMultiplier ?? tier.pointMultiplier,
            }
          : tier,
      );

      for (let index = 1; index < merged.length; index++) {
        if (merged[index].minPoints <= merged[index - 1].minPoints) {
          throw new BadRequestException(
            'Tier minimum points must strictly increase from tier to tier',
          );
        }
      }

      return tx.membershipTier.update({
        where: { id },
        data: {
          minPoints: dto.minPoints ?? target.minPoints,
          discountPercent: dto.discountPercent ?? target.discountPercent,
          pointMultiplier: dto.pointMultiplier ?? target.pointMultiplier,
        },
      });
    });
  }

  listVouchers() {
    return this.prisma.promotionVoucher.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createVoucher(dto: CreateVoucherDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.promotionVoucher.findUnique({
      where: { code },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Voucher code already exists');
    }

    const description =
      dto.description?.trim() ||
      (dto.discountType === DiscountType.PERCENTAGE
        ? dto.maxDiscount
          ? `${dto.discountValue}% off, up to ${dto.maxDiscount.toLocaleString('en-US')} VND`
          : `${dto.discountValue}% off`
        : `${dto.discountValue.toLocaleString('en-US')} VND off`);

    try {
      return await this.prisma.promotionVoucher.create({
        data: {
          code,
          description,
          discountType: dto.discountType,
          discountValue: dto.discountValue,
          minBookingTotal: dto.minBookingTotal ?? 0,
          maxDiscount:
            dto.discountType === DiscountType.PERCENTAGE ? (dto.maxDiscount ?? null) : null,
          usageLimit: dto.usageLimit ?? null,
          validFrom: dto.validFrom,
          validTo: dto.validTo,
          isActive: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Voucher code already exists');
      }
      throw error;
    }
  }

  async setVoucherStatus(id: string, isActive: boolean) {
    const existing = await this.prisma.promotionVoucher.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Voucher not found');

    return this.prisma.promotionVoucher.update({
      where: { id },
      data: { isActive },
    });
  }
}
