'use client';

import { FormEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { ZodType, ZodTypeDef } from 'zod';
import { useTranslateError } from '@/i18n/locale-provider';
import { ApiError } from '@/lib/api';
import { FieldErrors, validateForm } from '@/lib/form';

/**
 * The form pattern used across the app: read the inputs by `name`, validate with the shared Zod
 * schema, send, and show field errors from either side next to the input.
 */
export function useZodForm<TDto, TResult>(options: {
  schema: ZodType<TDto, ZodTypeDef, unknown>;
  submit: (dto: TDto) => Promise<TResult>;
  onSuccess?: (result: TResult, form: HTMLFormElement) => void;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const mutation = useMutation({ mutationFn: options.submit });
  const translateError = useTranslateError();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const checked = validateForm(options.schema, Object.fromEntries(new FormData(form)));
    setErrors(checked.errors ?? {});
    if (checked.errors) return;

    mutation.mutate(checked.data, {
      onSuccess: (result) => options.onSuccess?.(result, form),
      onError: (error) => {
        if (error instanceof ApiError && error.details && !Array.isArray(error.details)) {
          const details = error.details as Record<string, string[]>;
          setErrors(Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v[0]])));
        }
      },
    });
  }

  return {
    onSubmit,
    errors: Object.fromEntries(
      Object.entries(errors).map(([field, message]) => [field, message && translateError(message)]),
    ) as FieldErrors,
    pending: mutation.isPending,
    succeeded: mutation.isSuccess,
    errorMessage: mutation.error ? translateError(mutation.error.message) : undefined,
  };
}
