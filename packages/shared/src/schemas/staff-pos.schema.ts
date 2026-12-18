import { z } from 'zod';

export const createWalkInSchema = z.object({
  facilityId: z.string().uuid('Invalid facility ID'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Start time must be HH:mm'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'End time must be HH:mm'),
  quantity: z.number().int().min(1).default(1),
  walkInName: z.string().trim().min(1, 'Customer name is required'),
  walkInPhone: z.string().trim().min(8, 'Valid phone number is required'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER']),
  paymentScope: z.enum(['DEPOSIT', 'FULL']).default('DEPOSIT'),
});

export type CreateWalkInDto = z.infer<typeof createWalkInSchema>;

export const upsertAddonSchema = z.object({
  addonId: z.string().uuid('Invalid add-on ID'),
  quantity: z.number().int().min(0, 'Quantity must be >= 0'),
});

export type UpsertAddonDto = z.infer<typeof upsertAddonSchema>;

export const checkoutSchema = z.object({
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER']),
});

export type CheckoutDto = z.infer<typeof checkoutSchema>;
