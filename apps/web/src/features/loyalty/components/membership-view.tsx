'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { RequireRole } from '@/features/auth';
import { useLocale, useT, useTranslateError } from '@/i18n/locale-provider';
import { formatDate, formatVnd } from '@/lib/format';
import { useSession } from '@/lib/session';
import { loyaltyApi } from '../api/loyalty.api';

const REDEEM_OPTIONS = [50, 100, 200];
const POINT_VALUE_VND = 1000;
const HEADING = 'mb-3 text-lg font-semibold uppercase';

type Entry = Awaited<ReturnType<typeof loyaltyApi.getHistory>>['items'][number];

/** The API writes point history in English; the two common lines are reworded for Vietnamese. */
function inVietnamese(description: string) {
  return description
    .replace(/^Booking (\S+)$/, 'Đơn $1')
    .replace(/^Redeemed (\d+) points for voucher (\S+)$/, 'Đổi $1 điểm lấy voucher $2')
    .replace(/^Points used for booking (\S+)$/, 'Dùng điểm cho đơn $1')
    .replace(/^Points returned for booking (\S+)$/, 'Hoàn điểm đơn $1');
}

/** UC-07: tier, points, rewards, the vouchers in hand and the point history. */
export function MembershipView() {
  const t = useT();
  const { locale } = useLocale();
  const translateError = useTranslateError();
  const user = useSession()?.user;
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const overviewQuery = useQuery({
    queryKey: ['loyalty', 'overview'],
    queryFn: loyaltyApi.getOverview,
  });
  const walletQuery = useQuery({ queryKey: ['loyalty', 'wallet'], queryFn: loyaltyApi.getWallet });
  const historyQuery = useQuery({
    queryKey: ['loyalty', 'history', page],
    queryFn: () => loyaltyApi.getHistory(page, 10),
  });
  const redeem = useMutation({
    mutationFn: loyaltyApi.redeem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['loyalty'] }),
  });

  const overview = overviewQuery.data;
  const tierName = (name: string) => (t.booking.tiers as Record<string, string>)[name] ?? name;
  const number = (value: number) => value.toLocaleString('vi-VN');
  const progress = overview?.nextTier
    ? Math.min(100, Math.round((overview.lifetimeEarnedPoints / overview.nextTier.minPoints) * 100))
    : 100;

  const columns: Column<Entry>[] = [
    { header: t.wallet.date, cell: (row) => formatDate(row.createdAt) },
    {
      header: t.wallet.detail,
      cell: (row) => {
        const text = row.description ?? '';
        return locale === 'vi' ? inVietnamese(text) : text;
      },
    },
    {
      header: t.wallet.pointsColumn,
      numeric: true,
      cell: (row) => (row.points > 0 ? `+${row.points}` : row.points),
    },
  ];

  const failed = overviewQuery.error ?? walletQuery.error ?? historyQuery.error;
  const history = historyQuery.data;

  return (
    <RequireRole roles={[UserRole.MEMBER, UserRole.STAFF, UserRole.ADMIN]}>
      <PageHeader title={t.wallet.title} text={t.wallet.intro} />
      {failed && <Alert tone="error">{translateError(failed.message)}</Alert>}

      {!overview ? (
        <Spinner />
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          <div className="flex min-h-44 flex-col justify-between gap-4 bg-gradient-to-br from-ink via-ink to-gold-dark p-6 text-white shadow-lg">
            <p className="text-xs font-bold uppercase tracking-widest text-gold">PlayZone Club</p>
            <p className="text-3xl font-extrabold uppercase italic tracking-wider text-gold">
              {tierName(overview.currentTier?.name ?? 'Standard')}
            </p>
            <div>
              <p className="text-sm font-bold uppercase tracking-wide">
                {user?.fullName ?? t.wallet.clubMember}
              </p>
              {overview.currentTier && (
                <p className="text-xs text-white/80">
                  {overview.currentTier.discountPercent}% {t.wallet.discount} ·{' '}
                  {t.wallet.multiplier} x{overview.currentTier.pointMultiplier}
                </p>
              )}
            </div>
          </div>

          <div className="flex min-h-44 flex-col justify-between gap-4 border border-line bg-white p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-muted">
                {t.wallet.balance}
              </p>
              <p className="mt-1 text-4xl font-semibold tabular-nums">
                {number(overview.loyaltyPoints)}
              </p>
              <p className="text-sm text-muted">
                {t.wallet.worth} {formatVnd(overview.loyaltyPoints * POINT_VALUE_VND)}
              </p>
            </div>
            <div>
              <div className="h-1.5 bg-ink/10">
                <div className="h-full bg-gold" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted">
                {overview.nextTier
                  ? `${overview.lifetimeEarnedPoints} / ${overview.nextTier.minPoints} · ${overview.pointsToNextTier} ${t.wallet.toNext} ${tierName(overview.nextTier.name)}`
                  : `${overview.lifetimeEarnedPoints} ${t.wallet.earned} · ${t.wallet.topTier}`}
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className={HEADING}>{t.wallet.redeemTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {REDEEM_OPTIONS.map((points) => (
            <div key={points} className="border border-line bg-white p-5">
              <p className="text-lg font-semibold">{formatVnd(points * POINT_VALUE_VND)}</p>
              <p className="text-sm text-muted">
                {points} {t.wallet.points} · {t.wallet.validDays}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                disabled={redeem.isPending || (overview?.loyaltyPoints ?? 0) < points}
                onClick={() => redeem.mutate({ points })}
              >
                {t.wallet.redeem}
              </Button>
            </div>
          ))}
        </div>
        <div className="mt-3 empty:hidden">
          {redeem.error && <Alert tone="error">{translateError(redeem.error.message)}</Alert>}
          {redeem.data && (
            <Alert tone="success">
              {t.wallet.created} <b>{redeem.data.voucher.code}</b>
            </Alert>
          )}
        </div>
      </section>

      <section className="mt-8">
        <h2 className={HEADING}>{t.wallet.wallet}</h2>
        {walletQuery.data?.length === 0 && (
          <p className="text-sm text-muted">{t.wallet.noVouchers}</p>
        )}
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {walletQuery.data?.map((voucher) => (
            <li key={voucher.code} className="flex border border-dashed border-line bg-white">
              <span className="flex w-24 flex-none items-center justify-center bg-gold/30 p-2 text-center text-sm font-bold">
                {voucher.discountType === 'PERCENTAGE'
                  ? `${voucher.discountValue}%`
                  : formatVnd(voucher.discountValue)}
              </span>
              <div className="min-w-0 p-3">
                <p className="truncate font-semibold">{voucher.code}</p>
                <p className="text-xs text-muted">
                  {t.wallet.until} {formatDate(voucher.validTo)}
                  {voucher.maxDiscount !== null &&
                    `, ${t.wallet.upTo} ${formatVnd(voucher.maxDiscount)}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className={HEADING}>{t.wallet.history}</h2>
        {!history ? (
          <Spinner />
        ) : (
          <Table
            columns={columns}
            rows={history.items}
            rowKey={(row) => row.id}
            emptyText={t.wallet.noHistory}
          />
        )}
        {history && history.meta.totalPages > 1 && (
          <div className="mt-3 flex items-center justify-end gap-3 text-xs font-semibold">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t.wallet.previous}
            </Button>
            <span className="text-muted">
              {t.wallet.page} {page} / {history.meta.totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= history.meta.totalPages}
              onClick={() => setPage(page + 1)}
            >
              {t.wallet.next}
            </Button>
          </div>
        )}
      </section>
    </RequireRole>
  );
}
