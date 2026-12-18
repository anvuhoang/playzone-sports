'use client';

import { RevenueReportQueryDto } from '@playzone/shared';
import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '../api/reports.api';

export function useRevenueReport(query: RevenueReportQueryDto, enabled = true) {
  return useQuery({
    queryKey: [
      'reports',
      'revenue',
      query.fromDate ?? null,
      query.toDate ?? null,
      query.sportSlug ?? null,
      query.sportId ?? null,
    ],
    queryFn: () => reportsApi.getRevenueReport(query),
    enabled,
  });
}
