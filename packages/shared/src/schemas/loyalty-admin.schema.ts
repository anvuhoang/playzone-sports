import { z } from 'zod';
import { DiscountType } from '../enums';

const VOUCHER_CODE_REGEX = /^[A-Z0-9_-]{3,32}$/;

export const updateMembershipTierItemSchema = z.object({
  id: z.string().uuid('Invalid membership tier'),
  minPoints: z.coerce
    .number()
    .int('Minimum points must be a whole number')
    .min(0, 'Minimum points cannot be negative'),
  discountPercent: z.coerce
    .number()
    .int('Discount percentage must be a whole number')
    .min(0, 'Discount percentage must be between 0 and 100')
    .max(100, 'Discount percentage must be between 0 and 100'),
  pointMultiplier: z.coerce
    .number()
    .positive('Points multiplier must be greater than 0')
    .max(10, 'Points multiplier cannot exceed 10'),
});

export const updateMembershipTiersSchema = z
  .object({
    tiers: z.array(updateMembershipTierItemSchema).min(1, 'At least one tier is required'),
  })
  .superRefine((data, ctx) => {
    for (let index = 1; index < data.tiers.length; index++) {
      if (data.tiers[index].minPoints <= data.tiers[index - 1].minPoints) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Tier minimum points must strictly increase from tier to tier',
          path: ['tiers', index, 'minPoints'],
        });
      }
    }
  });

export const updateSingleTierSchema = z.object({
  minPoints: z.coerce
    .number()
    .int('Minimum points must be a whole number')
    .min(0, 'Minimum points cannot be negative')
    .optional(),
  discountPercent: z.coerce
    .number()
    .int('Discount percentage must be a whole number')
    .min(0, 'Discount percentage must be between 0 and 100')
    .max(100, 'Discount percentage must be between 0 and 100')
    .optional(),
  pointMultiplier: z.coerce
    .number()
    .positive('Points multiplier must be greater than 0')
    .max(10, 'Points multiplier cannot exceed 10')
    .optional(),
});

const optionalPositiveInt = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? null : value),
  z.coerce.number().int('Must be a whole number').positive('Must be greater than 0').nullable(),
);

const optionalNonNegativeInt = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? 0 : value),
  z.coerce.number().int('Must be a whole number').min(0, 'Cannot be negative'),
);

export const createVoucherSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .refine((value) => VOUCHER_CODE_REGEX.test(value), {
        message: 'Voucher code must be 3-32 uppercase letters, digits, hyphens, or underscores',
      }),
    description: z.string().trim().max(255).optional().default(''),
    discountType: z.nativeEnum(DiscountType),
    discountValue: z.coerce
      .number()
      .int('Discount value must be a whole number')
      .positive('Discount value must be greater than 0'),
    minBookingTotal: optionalNonNegativeInt.optional().default(0),
    maxDiscount: optionalPositiveInt.optional().default(null),
    usageLimit: optionalPositiveInt.optional().default(null),
    validFrom: z.coerce.date({ invalid_type_error: 'Invalid start date' }),
    validTo: z.coerce.date({ invalid_type_error: 'Invalid end date' }),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === DiscountType.PERCENTAGE && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Percentage discount cannot exceed 100',
        path: ['discountValue'],
      });
    }
    if (data.validTo <= data.validFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End date must be after start date',
        path: ['validTo'],
      });
    }
  });

export const toggleVoucherStatusSchema = z.object({
  isActive: z.boolean(),
});

/** Web modal form schema using YYYY-MM-DD calendar date inputs converted to UTC+7 boundaries. */
export const createVoucherFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .refine((value) => VOUCHER_CODE_REGEX.test(value), {
        message: 'Voucher code must be 3-32 uppercase letters, digits, hyphens, or underscores',
      }),
    description: z.string().trim().max(255).optional().default(''),
    discountType: z.nativeEnum(DiscountType),
    discountValue: z.coerce
      .number()
      .int('Discount value must be a whole number')
      .positive('Discount value must be greater than 0'),
    minBookingTotal: optionalNonNegativeInt.optional().default(0),
    maxDiscount: optionalPositiveInt.optional().default(null),
    usageLimit: optionalPositiveInt.optional().default(null),
    validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid start date'),
    validTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid end date'),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === DiscountType.PERCENTAGE && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Percentage discount cannot exceed 100',
        path: ['discountValue'],
      });
    }
    if (data.validTo < data.validFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End date must not be before start date',
        path: ['validTo'],
      });
    }
  });

export type UpdateMembershipTierItemDto = z.infer<typeof updateMembershipTierItemSchema>;
export type UpdateMembershipTiersDto = z.infer<typeof updateMembershipTiersSchema>;
export type UpdateSingleTierDto = z.infer<typeof updateSingleTierSchema>;
export type CreateVoucherDto = z.infer<typeof createVoucherSchema>;
export type ToggleVoucherStatusDto = z.infer<typeof toggleVoucherStatusSchema>;
export type CreateVoucherFormDto = z.infer<typeof createVoucherFormSchema>;
