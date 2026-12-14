'use client';

import { useQuery } from '@tanstack/react-query';
import { facilitiesApi } from '../api/facilities.api';

export function useSports() {
  return useQuery({
    queryKey: ['facilities', 'sports'],
    queryFn: facilitiesApi.listSports,
  });
}
