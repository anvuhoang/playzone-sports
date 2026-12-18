import { z } from 'zod';

const bookingDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((value) => {
    const time = Date.parse(value);
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
  }, 'Date must be YYYY-MM-DD');
const hourTime = z.string().regex(/^\d{2}:00$/, 'Time must be on the hour, such as 06:00');

/** The most court hours one booking may hold. */
export const MAX_BOOKING_LINES = 12;

export const slotSelectionSchema = z.object({
  facilityId: z.string().uuid(),
  startTime: hourTime,
  endTime: hourTime,
  /** Swimmers for a pool session; 1 for a court. */
  quantity: z.number().int().min(1).default(1),
});

const slotSelections = z
  .array(slotSelectionSchema)
  .min(1, 'Choose at least one time slot')
  .max(MAX_BOOKING_LINES, 'You have chosen too many time slots');

export const checkAvailabilitySchema = z.object({ date: bookingDate });

export const lockSlotSchema = z.object({ date: bookingDate, slots: slotSelections });

const discounts = {
  voucherCode: z.string().trim().max(40).optional(),
  pointsToRedeem: z.number().int().min(0).default(0),
};

export const quoteBookingSchema = z.object(discounts);

export const confirmBookingSchema = z.object({ bookingId: z.string().uuid(), ...discounts });

export const listBookingsSchema = z.object({
  scope: z.enum(['upcoming', 'history']).default('upcoming'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const cancelBookingSchema = z.object({ confirmForfeit: z.boolean().default(false) });

export const rescheduleBookingSchema = z.object({
  date: bookingDate,
  slots: slotSelections,
  /** Only reports the price of the change, without making it. */
  preview: z.boolean().default(false),
});

export type SlotSelection = z.infer<typeof slotSelectionSchema>;
export type CheckAvailabilityDto = z.infer<typeof checkAvailabilitySchema>;
export type LockSlotDto = z.infer<typeof lockSlotSchema>;
export type QuoteBookingDto = z.infer<typeof quoteBookingSchema>;
export type ConfirmBookingDto = z.infer<typeof confirmBookingSchema>;
export type ListBookingsDto = z.infer<typeof listBookingsSchema>;
export type CancelBookingDto = z.infer<typeof cancelBookingSchema>;
export type RescheduleBookingDto = z.infer<typeof rescheduleBookingSchema>;

export type SlotState = 'AVAILABLE' | 'LOCKED' | 'BOOKED' | 'MAINTENANCE' | 'TOURNAMENT' | 'CLOSED';

export interface HourAvailability {
  startTime: string;
  endTime: string;
  state: SlotState;
  /** Price per hour (per swimmer for a pool). 0 when no price is set. */
  price: number;
  peak: boolean;
  depositRate: number;
  /** Courts: 1 or 0. Pools: places left. */
  remaining: number;
}

export interface FacilityAvailability {
  id: string;
  name: string;
  tier: string;
  maxCapacity: number;
  hours: HourAvailability[];
}

export interface SportSummary {
  id: string;
  name: string;
  slug: string;
  bookingUnit: 'COURT' | 'LANE_SESSION';
}

export interface SportAvailability extends SportSummary {
  facilities: FacilityAvailability[];
}

export interface Availability {
  date: string;
  sports: SportAvailability[];
}

export interface BookingSlotView {
  facilityId: string;
  facilityName: string;
  date: string;
  startTime: string;
  endTime: string;
  quantity: number;
  unitPrice: number;
}

export interface BookingView {
  id: string;
  bookingCode: string;
  status: 'LOCKED' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
  sport: SportSummary;
  slots: BookingSlotView[];
  lockExpiresAt: string | null;
  facilitySubtotal: number;
  discountAmount: number;
  pointsRedeemed: number;
  depositRequired: number;
  depositPaid: number;
  totalAmount: number;
  /** What the member may still do with it, decided by the API's clock. */
  canCancel: boolean;
  forfeitsDeposit: boolean;
  canReschedule: boolean;
}

export interface BookingQuote {
  facilitySubtotal: number;
  tierName: string | null;
  tierPercent: number;
  tierDiscount: number;
  voucherCode: string | null;
  voucherDiscount: number;
  pointsDiscount: number;
  pointsUsed: number;
  pointsBalance: number;
  netFacilityAmount: number;
  depositRate: number;
  depositRequired: number;
  /** True when no PayOS keys are set, so no money moves. */
  simulated: boolean;
}

export interface BookingPage {
  items: BookingView[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface BookingSummary {
  upcoming: number;
  history: number;
  hoursPlayed: number;
  courtSpend: number;
  loyaltyPoints: number;
}

export interface ConfirmBookingResult {
  booking: BookingView;
  /** Set when the member still has to pay at PayOS. Null once the booking is confirmed. */
  checkoutUrl: string | null;
}

export interface RescheduleResult {
  booking: BookingView;
  depositRequired: number;
  depositPaid: number;
  extraDeposit: number;
  totalAmount: number;
  checkoutUrl: string | null;
}
