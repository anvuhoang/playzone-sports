import {
  ReportExportFormat,
  RevenueReport,
  RevenueReportQueryDto,
  TopMember,
} from '@playzone/shared';
import { ApiError, apiFetch } from '@/lib/api';
import { getSession, setSession } from '@/lib/session';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

function buildQueryParams(
  query: RevenueReportQueryDto,
  extra?: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  if (query.fromDate) params.set('fromDate', query.fromDate);
  if (query.toDate) params.set('toDate', query.toDate);
  if (query.sportSlug) params.set('sportSlug', query.sportSlug);
  if (query.sportId) params.set('sportId', query.sportId);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value) params.set(key, value);
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function parseContentDispositionFilename(header: string | null): string | null {
  if (!header) return null;
  const match = /filename="([^"]+)"/i.exec(header) ?? /filename=([^;\s]+)/i.exec(header);
  return match?.[1] ?? null;
}

export const reportsApi = {
  getTopMembers: () => apiFetch<TopMember[]>('/reports/top-members'),

  getRevenueReport: (query: RevenueReportQueryDto) =>
    apiFetch<RevenueReport>(`/reports/revenue${buildQueryParams(query)}`),

  downloadRevenueReport: async (
    query: RevenueReportQueryDto,
    format: ReportExportFormat,
  ): Promise<string> => {
    const session = getSession();
    const headers = new Headers();
    if (session) headers.set('Authorization', `Bearer ${session.accessToken}`);

    const url = `${API_BASE_URL}/reports/revenue/export${buildQueryParams(query, { format })}`;
    const response = await fetch(url, { headers }).catch(() => {
      throw new ApiError('Cannot reach the server. Please try again.', 0);
    });

    if (!response.ok) {
      if (response.status === 401 && session) setSession(null);
      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string; details?: unknown };
      } | null;
      throw new ApiError(
        payload?.error?.message ?? (response.statusText || 'API error'),
        response.status,
        payload?.error?.details,
      );
    }

    const blob = await response.blob();
    const fallbackName = `playzone-revenue-${query.fromDate ?? 'report'}-to-${query.toDate ?? 'now'}.${format}`;
    const filename =
      parseContentDispositionFilename(response.headers.get('Content-Disposition')) ?? fallbackName;

    const objectUrl = window.URL.createObjectURL(blob);
    try {
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      window.URL.revokeObjectURL(objectUrl);
    }

    return filename;
  },
};
