import { z } from 'zod';

export const checkAvailabilitySchema = z.object({
  sportId: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
});

export const lockSlotSchema = z.object({
  facilityId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  quantity: z.number().int().min(1).default(1),
});

export const confirmBookingSchema = z.object({
  bookingId: z.string().uuid(),
  voucherCode: z.string().trim().optional(),
  pointsToRedeem: z.number().int().min(0).default(0),
  paymentMethod: z.enum(['PAYOS_QR', 'BANK_TRANSFER', 'CASH', 'CARD']).default('PAYOS_QR'),
});

export type CheckAvailabilityDto = z.infer<typeof checkAvailabilitySchema>;
export type LockSlotDto = z.infer<typeof lockSlotSchema>;
export type ConfirmBookingDto = z.infer<typeof confirmBookingSchema>;
