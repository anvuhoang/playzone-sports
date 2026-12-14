import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .default('postgresql://playzone:playzone_secret@localhost:5432/playzone_db?schema=public'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('dev-only-secret-change-in-prod-2026'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  SLOT_LOCK_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  PAYOS_CLIENT_ID: z.string().optional().default(''),
  PAYOS_API_KEY: z.string().optional().default(''),
  PAYOS_CHECKSUM_KEY: z.string().optional().default(''),
  PAYOS_RETURN_URL: z.string().default('http://localhost:3000/book?payment=success'),
  PAYOS_CANCEL_URL: z.string().default('http://localhost:3000/book?payment=cancelled'),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const formatted = JSON.stringify(parsed.error.flatten().fieldErrors, null, 2);
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }
  return parsed.data;
}
