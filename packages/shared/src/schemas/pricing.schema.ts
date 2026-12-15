import { z } from 'zod';
import { DayType, TimeSlotTier } from '../enums';

const HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

const timeString = z.string().regex(HH_MM_REGEX, 'Time must be in HH:mm format');

const pricingRuleFields = {
  facilityTier: z.string().trim().min(1, 'Court tier is required').max(50),
  dayType: z.nativeEnum(DayType),
  timeSlotTier: z.nativeEnum(TimeSlotTier),
  startTime: timeString,
  endTime: timeString,
  pricePerHour: z.coerce
    .number()
    .int('Price per hour must be a whole number')
    .positive('Price per hour must be greater than 0'),
  depositRate: z.coerce
    .number()
    .min(0, 'Deposit rate must be between 0 and 1')
    .max(1, 'Deposit rate must be between 0 and 1'),
};

export const createPricingRuleSchema = z
  .object({
    sportId: z.string().uuid('Invalid sport category'),
    ...pricingRuleFields,
  })
  .refine((data) => data.endTime > data.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

export const updatePricingRuleSchema = z
  .object({
    facilityTier: pricingRuleFields.facilityTier.optional(),
    dayType: pricingRuleFields.dayType.optional(),
    timeSlotTier: pricingRuleFields.timeSlotTier.optional(),
    startTime: pricingRuleFields.startTime.optional(),
    endTime: pricingRuleFields.endTime.optional(),
    pricePerHour: pricingRuleFields.pricePerHour.optional(),
    depositRate: pricingRuleFields.depositRate.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => !(data.startTime && data.endTime) || data.endTime > data.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

export const listPricingRulesQuerySchema = z.object({
  sportId: z.string().uuid('Invalid sport category').optional(),
  sportSlug: z.string().trim().min(1).optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

/** Web form contract where admins enter deposit as 0–100% before converting to a 0–1 rate. */
export const pricingRuleFormSchema = z
  .object({
    facilityTier: pricingRuleFields.facilityTier,
    dayType: pricingRuleFields.dayType,
    timeSlotTier: pricingRuleFields.timeSlotTier,
    startTime: pricingRuleFields.startTime,
    endTime: pricingRuleFields.endTime,
    pricePerHour: pricingRuleFields.pricePerHour,
    depositPercent: z.coerce
      .number()
      .min(0, 'Deposit must be between 0 and 100%')
      .max(100, 'Deposit must be between 0 and 100%'),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

export type CreatePricingRuleDto = z.infer<typeof createPricingRuleSchema>;
export type UpdatePricingRuleDto = z.infer<typeof updatePricingRuleSchema>;
export type ListPricingRulesQueryDto = z.infer<typeof listPricingRulesQuerySchema>;
export type PricingRuleFormDto = z.infer<typeof pricingRuleFormSchema>;
