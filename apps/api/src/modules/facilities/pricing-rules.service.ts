import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreatePricingRuleDto,
  ListPricingRulesQueryDto,
  UpdatePricingRuleDto,
} from '@playzone/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface PricingOverlapCandidate {
  id: string;
  facilityTier: string;
  startTime: string;
  endTime: string;
}

/**
 * Checks whether [startTime, endTime) overlaps any active rule for the same court tier.
 * Adjacent bands like 06:00–17:00 and 17:00–22:00 do not overlap.
 */
export function hasPricingOverlap(
  existingRules: PricingOverlapCandidate[],
  facilityTier: string,
  startTime: string,
  endTime: string,
  excludeId?: string,
): boolean {
  const normalizedTier = facilityTier.trim().toLowerCase();
  return existingRules.some(
    (rule) =>
      rule.id !== excludeId &&
      rule.facilityTier.trim().toLowerCase() === normalizedTier &&
      rule.startTime < endTime &&
      rule.endTime > startTime,
  );
}

const SPORT_SELECT = {
  id: true,
  name: true,
  slug: true,
  bookingUnit: true,
} as const;

@Injectable()
export class PricingRulesService {
  constructor(private readonly prisma: PrismaService) {}

  listRules(query: ListPricingRulesQueryDto) {
    const where: Prisma.PricingRuleWhereInput = {};
    if (query.sportId) where.sportId = query.sportId;
    if (query.sportSlug) where.sport = { slug: query.sportSlug };
    if (query.includeInactive === false) where.isActive = true;

    return this.prisma.pricingRule.findMany({
      where,
      include: { sport: { select: SPORT_SELECT } },
      orderBy: [
        { sport: { name: 'asc' } },
        { facilityTier: 'asc' },
        { dayType: 'asc' },
        { startTime: 'asc' },
      ],
    });
  }

  createRule(dto: CreatePricingRuleDto) {
    return this.prisma.$transaction(async (tx) => {
      const sport = await tx.sportCategory.findUnique({
        where: { id: dto.sportId },
        select: { id: true },
      });
      if (!sport) throw new NotFoundException('Sport category not found');

      // Serialize concurrent rule writes for the same sport so overlapping ranges cannot slip in.
      await tx.$queryRaw`SELECT id FROM "SportCategory" WHERE id = ${dto.sportId} FOR UPDATE`;

      const activeRules = await tx.pricingRule.findMany({
        where: {
          sportId: dto.sportId,
          dayType: dto.dayType,
          isActive: true,
        },
        select: { id: true, facilityTier: true, startTime: true, endTime: true },
      });

      if (hasPricingOverlap(activeRules, dto.facilityTier, dto.startTime, dto.endTime)) {
        throw new ConflictException('This time range overlaps an existing active pricing rule');
      }

      return tx.pricingRule.create({
        data: {
          sportId: dto.sportId,
          facilityTier: dto.facilityTier.trim(),
          dayType: dto.dayType,
          timeSlotTier: dto.timeSlotTier,
          startTime: dto.startTime,
          endTime: dto.endTime,
          pricePerHour: dto.pricePerHour,
          depositRate: dto.depositRate,
          isActive: true,
        },
        include: { sport: { select: SPORT_SELECT } },
      });
    });
  }

  updateRule(id: string, dto: UpdatePricingRuleDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.pricingRule.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Pricing rule not found');

      await tx.$queryRaw`SELECT id FROM "SportCategory" WHERE id = ${existing.sportId} FOR UPDATE`;

      const facilityTier = (dto.facilityTier ?? existing.facilityTier).trim();
      const dayType = dto.dayType ?? existing.dayType;
      const timeSlotTier = dto.timeSlotTier ?? existing.timeSlotTier;
      const startTime = dto.startTime ?? existing.startTime;
      const endTime = dto.endTime ?? existing.endTime;
      const pricePerHour = dto.pricePerHour ?? existing.pricePerHour;
      const depositRate = dto.depositRate ?? existing.depositRate;
      const isActive = dto.isActive ?? existing.isActive;

      if (endTime <= startTime) {
        throw new BadRequestException('End time must be after start time');
      }

      if (isActive) {
        const activeRules = await tx.pricingRule.findMany({
          where: {
            sportId: existing.sportId,
            dayType,
            isActive: true,
          },
          select: { id: true, facilityTier: true, startTime: true, endTime: true },
        });

        if (hasPricingOverlap(activeRules, facilityTier, startTime, endTime, id)) {
          throw new ConflictException('This time range overlaps an existing active pricing rule');
        }
      }

      // Existing Booking and BookingSlot records store snapshotted prices and remain untouched.
      return tx.pricingRule.update({
        where: { id },
        data: {
          facilityTier,
          dayType,
          timeSlotTier,
          startTime,
          endTime,
          pricePerHour,
          depositRate,
          isActive,
        },
        include: { sport: { select: SPORT_SELECT } },
      });
    });
  }

  async disableRule(id: string) {
    const existing = await this.prisma.pricingRule.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Pricing rule not found');

    return this.prisma.pricingRule.update({
      where: { id },
      data: { isActive: false },
      include: { sport: { select: SPORT_SELECT } },
    });
  }
}
