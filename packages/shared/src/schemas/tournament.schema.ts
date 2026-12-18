import { z } from 'zod';

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

/** Slots are booked by the hour, so tournaments start and end on the hour. */
const hourString = z
  .string()
  .regex(/^(([01]\d|2[0-3]):00|24:00)$/, 'Time must be on the hour, such as 06:00');

const vietnamesePhone = z
  .string()
  .trim()
  .regex(/^(0|\+84)[0-9]{9,10}$/, 'Invalid Vietnamese phone number format');

/** A form sends a list as one comma-separated text; the API also takes a JSON array. */
const listOf = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess(
    (value) =>
      typeof value === 'string'
        ? value
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
        : value,
    z.array(item),
  );

export const createTournamentSchema = z
  .object({
    sportId: z.string().uuid('Please choose a sport'),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    description: z.string().trim().max(1000).optional(),
    organizerName: z
      .string()
      .trim()
      .min(2, 'Organizer name must be at least 2 characters')
      .max(100),
    organizerPhone: vietnamesePhone,
    startDate: dateString,
    endDate: dateString,
    startTime: hourString,
    endTime: hourString,
    facilityIds: listOf(z.string().uuid()).refine((ids) => ids.length > 0, {
      message: 'Choose at least one court',
    }),
    registrationFee: z.coerce.number().int().min(0, 'Fee cannot be negative').max(1_000_000_000),
    maxParticipants: z.coerce.number().int().min(2, 'At least 2 participants are needed').max(1000),
  })
  .refine((data) => data.startDate <= data.endDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  })
  .refine((data) => data.startTime < data.endTime, {
    message: 'End time must be later than start time',
    path: ['endTime'],
  });

export const registerTournamentSchema = z.object({
  teamName: z.string().trim().max(100).optional(),
  memberNames: listOf(z.string().trim().min(1).max(100)).refine((names) => names.length <= 30, {
    message: 'A team can have at most 30 members',
  }),
  contactName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  contactPhone: vietnamesePhone,
});

export const matchDayQuerySchema = z.object({ date: dateString.optional() });

export type CreateTournamentDto = z.infer<typeof createTournamentSchema>;
export type RegisterTournamentDto = z.infer<typeof registerTournamentSchema>;
export type MatchDayQueryDto = z.infer<typeof matchDayQuerySchema>;
