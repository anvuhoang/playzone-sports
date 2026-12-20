import { z } from 'zod';
import { newPasswordSchema } from './auth.schema';

const VN_PHONE_REGEX = /^(0|\+84)[0-9]{9,10}$/;

const optionalPassword = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : value),
  newPasswordSchema.optional(),
);

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().email('Invalid email format'),
  phone: z.string().trim().regex(VN_PHONE_REGEX, 'Invalid Vietnamese phone number format'),
  password: optionalPassword,
});

export const updateStaffSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100)
      .optional(),
    email: z.string().trim().toLowerCase().email('Invalid email format').optional(),
    phone: z
      .string()
      .trim()
      .regex(VN_PHONE_REGEX, 'Invalid Vietnamese phone number format')
      .optional(),
  })
  .refine(
    (data) => data.fullName !== undefined || data.email !== undefined || data.phone !== undefined,
    { message: 'At least one field must be provided' },
  );

export type CreateStaffDto = z.infer<typeof createStaffSchema>;
export type UpdateStaffDto = z.infer<typeof updateStaffSchema>;
