import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DayType, TimeSlotTier, UserRole } from '@playzone/shared';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingRulesController } from './pricing-rules.controller';
import { hasPricingOverlap, PricingRulesService } from './pricing-rules.service';

const SPORT_ID = '11111111-1111-4111-8111-111111111111';
const RULE_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_RULE_ID = '33333333-3333-4333-8333-333333333333';

describe('hasPricingOverlap', () => {
  const existing = [
    { id: RULE_ID, facilityTier: 'Standard', startTime: '06:00', endTime: '17:00' },
  ];

  it('allows adjacent time ranges that touch at the boundary', () => {
    expect(hasPricingOverlap(existing, 'Standard', '17:00', '22:00')).toBe(false);
  });

  it('detects partial, identical, and containing overlaps for the same tier', () => {
    expect(hasPricingOverlap(existing, 'Standard', '16:00', '19:00')).toBe(true);
    expect(hasPricingOverlap(existing, 'standard', '06:00', '17:00')).toBe(true);
    expect(hasPricingOverlap(existing, 'Standard', '08:00', '10:00')).toBe(true);
  });

  it('allows overlapping hours for a different court tier', () => {
    expect(hasPricingOverlap(existing, '7-a-side', '06:00', '17:00')).toBe(false);
  });

  it('excludes the rule being edited from overlapping with itself', () => {
    expect(hasPricingOverlap(existing, 'Standard', '06:00', '18:00', RULE_ID)).toBe(false);
  });
});

describe('PricingRulesService (UC-16)', () => {
  const tx = {
    sportCategory: { findUnique: jest.fn() },
    pricingRule: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $queryRaw: jest.fn(),
  };

  const prisma = {
    pricingRule: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
  };

  const service = new PricingRulesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
    tx.$queryRaw.mockResolvedValue([{ id: SPORT_ID }]);
  });

  it('requires ADMIN role on PricingRulesController', () => {
    const reflector = new Reflector();
    const roles = reflector.get<UserRole[]>(ROLES_KEY, PricingRulesController);
    expect(roles).toEqual([UserRole.ADMIN]);
  });

  it('lists pricing rules filtered by sportSlug and active flag', async () => {
    prisma.pricingRule.findMany.mockResolvedValue([]);

    await service.listRules({ sportSlug: 'badminton', includeInactive: false });

    expect(prisma.pricingRule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { sport: { slug: 'badminton' }, isActive: true },
      }),
    );
  });

  it('rejects creating a rule for an unknown sport', async () => {
    tx.sportCategory.findUnique.mockResolvedValue(null);

    await expect(
      service.createRule({
        sportId: SPORT_ID,
        facilityTier: 'Standard',
        dayType: DayType.WEEKDAY,
        timeSlotTier: TimeSlotTier.PEAK,
        startTime: '17:00',
        endTime: '22:00',
        pricePerHour: 150000,
        depositRate: 0.5,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects creating a rule that overlaps an existing active rule', async () => {
    tx.sportCategory.findUnique.mockResolvedValue({ id: SPORT_ID });
    tx.pricingRule.findMany.mockResolvedValue([
      { id: RULE_ID, facilityTier: 'Standard', startTime: '06:00', endTime: '17:00' },
    ]);

    await expect(
      service.createRule({
        sportId: SPORT_ID,
        facilityTier: 'Standard',
        dayType: DayType.WEEKDAY,
        timeSlotTier: TimeSlotTier.PEAK,
        startTime: '16:00',
        endTime: '22:00',
        pricePerHour: 150000,
        depositRate: 0.5,
      }),
    ).rejects.toThrow(ConflictException);
    expect(tx.pricingRule.create).not.toHaveBeenCalled();
  });

  it('creates a non-overlapping rule cleanly', async () => {
    tx.sportCategory.findUnique.mockResolvedValue({ id: SPORT_ID });
    tx.pricingRule.findMany.mockResolvedValue([
      { id: RULE_ID, facilityTier: 'Standard', startTime: '06:00', endTime: '17:00' },
    ]);
    tx.pricingRule.create.mockResolvedValue({ id: OTHER_RULE_ID });

    const created = await service.createRule({
      sportId: SPORT_ID,
      facilityTier: 'Standard',
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.PEAK,
      startTime: '17:00',
      endTime: '22:00',
      pricePerHour: 160000,
      depositRate: 0.5,
    });

    expect(created).toEqual({ id: OTHER_RULE_ID });
    expect(tx.pricingRule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sportId: SPORT_ID,
          pricePerHour: 160000,
          depositRate: 0.5,
          isActive: true,
        }),
      }),
    );
  });

  it('rejects updating a rule when merged start/end times are inverted', async () => {
    tx.pricingRule.findUnique.mockResolvedValue({
      id: RULE_ID,
      sportId: SPORT_ID,
      facilityTier: 'Standard',
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.REGULAR,
      startTime: '06:00',
      endTime: '17:00',
      pricePerHour: 100000,
      depositRate: 0.3,
      isActive: true,
    });

    await expect(service.updateRule(RULE_ID, { startTime: '18:00' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects editing or re-enabling a rule into an overlapping active range', async () => {
    tx.pricingRule.findUnique.mockResolvedValue({
      id: RULE_ID,
      sportId: SPORT_ID,
      facilityTier: 'Standard',
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.REGULAR,
      startTime: '06:00',
      endTime: '17:00',
      pricePerHour: 100000,
      depositRate: 0.3,
      isActive: true,
    });
    tx.pricingRule.findMany.mockResolvedValue([
      { id: RULE_ID, facilityTier: 'Standard', startTime: '06:00', endTime: '17:00' },
      { id: OTHER_RULE_ID, facilityTier: 'Standard', startTime: '17:00', endTime: '22:00' },
    ]);

    await expect(service.updateRule(RULE_ID, { endTime: '18:00' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('allows updating price and deposit rate without overlapping or touching bookings', async () => {
    tx.pricingRule.findUnique.mockResolvedValue({
      id: RULE_ID,
      sportId: SPORT_ID,
      facilityTier: 'Standard',
      dayType: DayType.WEEKDAY,
      timeSlotTier: TimeSlotTier.REGULAR,
      startTime: '06:00',
      endTime: '17:00',
      pricePerHour: 100000,
      depositRate: 0.3,
      isActive: true,
    });
    tx.pricingRule.findMany.mockResolvedValue([
      { id: RULE_ID, facilityTier: 'Standard', startTime: '06:00', endTime: '17:00' },
    ]);
    tx.pricingRule.update.mockResolvedValue({
      id: RULE_ID,
      pricePerHour: 120000,
      depositRate: 0.4,
    });

    const updated = await service.updateRule(RULE_ID, { pricePerHour: 120000, depositRate: 0.4 });

    expect(updated).toEqual({ id: RULE_ID, pricePerHour: 120000, depositRate: 0.4 });
    expect(tx.pricingRule.update).toHaveBeenCalledTimes(1);
  });

  it('disables an existing rule and rejects unknown rule ids', async () => {
    prisma.pricingRule.findUnique.mockResolvedValueOnce(null);
    await expect(service.disableRule(RULE_ID)).rejects.toThrow(NotFoundException);

    prisma.pricingRule.findUnique.mockResolvedValueOnce({ id: RULE_ID });
    prisma.pricingRule.update.mockResolvedValueOnce({ id: RULE_ID, isActive: false });
    const disabled = await service.disableRule(RULE_ID);
    expect(disabled).toEqual({ id: RULE_ID, isActive: false });
  });
});
