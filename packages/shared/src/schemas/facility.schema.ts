import { z } from 'zod';
import { BookingUnit, FacilityStatus } from '../enums';

/** Slots are priced and booked by the hour, so courts open, close and are blocked on the hour. */
const hourString = z
  .string()
  .regex(/^(([01]\d|2[0-3]):00|24:00)$/, 'Time must be on the hour, such as 06:00');

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

/** Set after the admin has seen the affected booking codes. A ticked checkbox is sent as "on". */
const confirmConflicts = z.preprocess(
  (value) => (value === 'on' ? true : value),
  z.boolean().default(false),
);

const sportFields = {
  name: z.string().trim().min(2, 'Sport name must be at least 2 characters').max(50),
  description: z.string().trim().max(255).optional(),
};

export const createSportSchema = z.object({
  ...sportFields,
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug may only contain a-z, 0-9 and single hyphens')
    .max(50),
  bookingUnit: z.nativeEnum(BookingUnit).default(BookingUnit.COURT),
});

/** The slug and the booking unit stay fixed: links, prices and past bookings depend on them. */
export const updateSportSchema = z.object({
  name: sportFields.name.optional(),
  description: sportFields.description,
  isActive: z.preprocess(
    (value) => (value === 'true' ? true : value === 'false' ? false : value),
    z.boolean().optional(),
  ),
  confirmConflicts,
});

const facilityFields = {
  name: z.string().trim().min(2, 'Court name must be at least 2 characters').max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]+(-[A-Z0-9]+)*$/, 'Code may only contain A-Z, 0-9 and single hyphens')
    .max(40),
  tier: z.string().trim().min(1, 'Please enter a court tier').max(50),
  maxCapacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(1000),
  openTime: hourString,
  closeTime: hourString,
};

const closesAfterOpening = {
  message: 'Closing time must be after opening time',
  path: ['closeTime'],
};

export const createFacilitySchema = z
  .object({ sportId: z.string().uuid('Please choose a sport'), ...facilityFields })
  .refine((data) => data.openTime < data.closeTime, closesAfterOpening);

export const updateFacilitySchema = z
  .object(facilityFields)
  .partial()
  .extend({ status: z.nativeEnum(FacilityStatus).optional(), confirmConflicts })
  .refine(
    (data) => !data.openTime || !data.closeTime || data.openTime < data.closeTime,
    closesAfterOpening,
  );

export const createMaintenanceSchema = z
  .object({
    facilityId: z.string().uuid('Please choose a court'),
    startDate: dateString,
    endDate: dateString,
    startTime: hourString,
    endTime: hourString,
    note: z.string().trim().max(255).optional(),
    confirmConflicts,
  })
  .refine((data) => data.startDate <= data.endDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  })
  .refine((data) => data.startTime < data.endTime, {
    message: 'End time must be later than start time',
    path: ['endTime'],
  });

export type CreateSportDto = z.infer<typeof createSportSchema>;
export type UpdateSportDto = z.infer<typeof updateSportSchema>;
export type CreateFacilityDto = z.infer<typeof createFacilitySchema>;
export type UpdateFacilityDto = z.infer<typeof updateFacilitySchema>;
export type CreateMaintenanceDto = z.infer<typeof createMaintenanceSchema>;
