import { z } from 'zod';

const DEV_JWT_SECRET = 'dev-only-secret-change-in-prod-2026';
/** Values anyone can read in the repository, so they must never sign real tokens. */
const PUBLIC_SECRETS = [DEV_JWT_SECRET, 'change-me-to-a-strong-random-secret-in-production'];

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
    .default(DEV_JWT_SECRET),
  JWT_EXPIRES_IN: z.string().default('7d'),
  /** Login, register and password change attempts allowed per address and minute. */
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(10),
  /** Reverse proxies in front of the API, whose X-Forwarded-For entries are believed. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  /** Swagger UI is on outside production; set to "true" to keep it in production too. */
  SWAGGER_ENABLED: z.enum(['true', 'false']).optional(),
  SLOT_LOCK_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  PAYOS_CLIENT_ID: z.string().optional().default(''),
  PAYOS_API_KEY: z.string().optional().default(''),
  PAYOS_CHECKSUM_KEY: z.string().optional().default(''),
  PAYOS_RETURN_URL: z.string().default('http://localhost:3000/book?payment=success'),
  PAYOS_CANCEL_URL: z.string().default('http://localhost:3000/book?payment=cancelled'),
});

const checkedSchema = envSchema.superRefine((env, ctx) => {
  if (env.NODE_ENV !== 'production') return;
  if (PUBLIC_SECRETS.includes(env.JWT_SECRET) || env.JWT_SECRET.length < 32) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['JWT_SECRET'],
      message: 'Set JWT_SECRET to your own random value of at least 32 characters in production',
    });
  }
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = checkedSchema.safeParse(config);
  if (!parsed.success) {
    const formatted = JSON.stringify(parsed.error.flatten().fieldErrors, null, 2);
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }
  return parsed.data;
}
