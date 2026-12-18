'use client';

import { FormEvent, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ZodType, ZodTypeDef } from 'zod';
import { useZodForm } from '@/features/auth';
import { ApiError } from '@/lib/api';

export interface BookingConflict {
  bookingCode: string;
  facilityCode: string;
  date: string;
  startTime: string;
  endTime: string;
}

/**
 * useZodForm for changes that may hit existing bookings. The API answers the first attempt with the
 * affected bookings; show them with <ConflictWarning>, whose checkbox lets the admin send again.
 */
export function useConflictForm<TDto>(options: {
  schema: ZodType<TDto, ZodTypeDef, unknown>;
  submit: (dto: TDto) => Promise<unknown>;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [conflicts, setConflicts] = useState<BookingConflict[]>([]);

  const form = useZodForm({
    schema: options.schema,
    submit: async (dto: TDto) => {
      try {
        return await options.submit(dto);
      } catch (error) {
        if (error instanceof ApiError && error.status === 409 && Array.isArray(error.details)) {
          setConflicts(error.details as BookingConflict[]);
        }
        throw error;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['facilities'] });
      options.onSaved();
    },
  });

  /** The admin agreed to the listed bookings only, so any other edit asks again. */
  function onChange(event: FormEvent<HTMLFormElement>) {
    if ((event.target as HTMLInputElement).name !== 'confirmConflicts') setConflicts([]);
  }

  return { ...form, conflicts, onChange };
}
