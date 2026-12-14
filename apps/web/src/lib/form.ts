import type { ZodType, ZodTypeDef } from 'zod';

export type FieldErrors = Partial<Record<string, string>>;

/** Validates form data with the same Zod schema the API uses. */
export function validateForm<T>(
  schema: ZodType<T, ZodTypeDef, unknown>,
  values: unknown,
): { data: T; errors?: undefined } | { data?: undefined; errors: FieldErrors } {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data };

  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? 'form');
    errors[field] ??= issue.message;
  }
  return { errors };
}
