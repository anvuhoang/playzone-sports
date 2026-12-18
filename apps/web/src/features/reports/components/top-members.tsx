'use client';

import { useQuery } from '@tanstack/react-query';
import { TopMember } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { reportsApi } from '../api/reports.api';

/** UC-20: who paid the most this month, whatever the filters above say. */
export function TopMembers() {
  const t = useT();
  const translateError = useTranslateError();
  const members = useQuery({
    queryKey: ['reports', 'top-members'],
    queryFn: reportsApi.getTopMembers,
  });

  const columns: Column<TopMember>[] = [
    {
      header: t.reports.member,
      cell: (row) => (
        <>
          <p className="font-semibold">{row.fullName}</p>
          {row.tier && (
            <p className="text-xs text-muted">
              {(t.booking.tiers as Record<string, string>)[row.tier] ?? row.tier}
            </p>
          )}
        </>
      ),
    },
    { header: t.reports.visits, numeric: true, cell: (row) => row.bookingCount },
    { header: t.reports.spent, numeric: true, cell: (row) => formatVnd(row.spent) },
  ];

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
        {t.reports.topMembers}
      </h2>
      {members.error ? (
        <Alert tone="error">{translateError(members.error.message)}</Alert>
      ) : !members.data ? (
        <Spinner />
      ) : (
        <Table
          columns={columns}
          rows={members.data}
          rowKey={(row) => row.id}
          emptyText={t.reports.noMembers}
        />
      )}
    </section>
  );
}
