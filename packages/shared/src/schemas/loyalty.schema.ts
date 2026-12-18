import { z } from 'zod';

export const redeemPointsSchema = z.object({
  points: z
    .number()
    .int('Points must be an integer')
    .min(10, 'Minimum 10 points required to redeem')
    .max(5000, 'Maximum 5,000 points per voucher'),
});

export type RedeemPointsDto = z.infer<typeof redeemPointsSchema>;
