'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Gift, History, CheckCircle2 } from 'lucide-react';
import { RequireRole } from '@/features/auth';
import { loyaltyApi, RedeemResultDto } from '../api/loyalty.api';
import { UserRole } from '@playzone/shared';

const REDEEM_OPTIONS = [
  { points: 50, label: '50 pts → 50.000 ₫' },
  { points: 100, label: '100 pts → 100.000 ₫' },
  { points: 200, label: '200 pts → 200.000 ₫' },
];

export function MembershipView() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [lastRedeemed, setLastRedeemed] = useState<RedeemResultDto | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['loyalty', 'overview'],
    queryFn: loyaltyApi.getOverview,
  });

  const historyQuery = useQuery({
    queryKey: ['loyalty', 'history', page],
    queryFn: () => loyaltyApi.getHistory(page, 10),
  });

  const redeemMutation = useMutation({
    mutationFn: loyaltyApi.redeem,
    onSuccess: (data) => {
      setLastRedeemed(data);
      queryClient.invalidateQueries({ queryKey: ['loyalty'] });
    },
  });

  const overview = overviewQuery.data;
  const progressPercent = overview?.nextTier
    ? Math.min(100, Math.round((overview.lifetimeEarnedPoints / overview.nextTier.minPoints) * 100))
    : 100;

  return (
    <RequireRole roles={[UserRole.MEMBER, UserRole.STAFF, UserRole.ADMIN]}>
      <div className="mx-auto max-w-4xl space-y-6 p-6">
        <h1 className="text-2xl font-bold">Membership & Loyalty Points</h1>

        {/* 1. Tier Card */}
        <section className="rounded-xl border bg-white p-6 shadow-sm">
          {overviewQuery.isLoading ? (
            <p className="text-sm text-gray-500">Loading membership...</p>
          ) : overview ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Award className="h-8 w-8 text-amber-500" />
                  <div>
                    <p className="text-sm text-gray-500">Current Tier</p>
                    <p className="text-xl font-bold">{overview.currentTier?.name ?? 'Standard'}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">Available Points</p>
                  <p className="text-2xl font-bold text-emerald-600">
                    {overview.loyaltyPoints.toLocaleString('vi-VN')} pts
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Lifetime earned: {overview.lifetimeEarnedPoints} pts</span>
                  <span>
                    {overview.nextTier
                      ? `${overview.pointsToNextTier} pts to ${overview.nextTier.name}`
                      : 'Max tier reached'}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {overview.currentTier && (
                <p className="text-sm text-gray-600">
                  Benefits: <strong>{overview.currentTier.discountPercent}%</strong> booking
                  discount · <strong>{overview.currentTier.pointMultiplier}x</strong> point accrual
                </p>
              )}
            </div>
          ) : null}
        </section>

        {/* 2. Redeem Points */}
        <section className="rounded-xl border bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-semibold">Redeem Points for Voucher</h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {REDEEM_OPTIONS.map((opt) => {
              const disabled =
                redeemMutation.isPending || (overview?.loyaltyPoints ?? 0) < opt.points;
              return (
                <button
                  key={opt.points}
                  type="button"
                  disabled={disabled}
                  onClick={() => redeemMutation.mutate({ points: opt.points })}
                  className="rounded-lg border px-4 py-3 text-left transition hover:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <p className="font-semibold">{opt.label}</p>
                  <p className="text-xs text-gray-500">Single-use · Valid 30 days</p>
                </button>
              );
            })}
          </div>

          {redeemMutation.isError && (
            <p className="text-sm text-red-600">{(redeemMutation.error as Error).message}</p>
          )}

          {lastRedeemed && (
            <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-4 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div className="text-sm">
                Voucher created: <strong className="font-mono">{lastRedeemed.voucher.code}</strong>{' '}
                (worth {lastRedeemed.voucher.discountValue.toLocaleString('vi-VN')} ₫). Valid until{' '}
                {new Date(lastRedeemed.voucher.validTo).toLocaleDateString('vi-VN')}.
              </div>
            </div>
          )}
        </section>

        {/* 3. Point History */}
        <section className="rounded-xl border bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-gray-600" />
            <h2 className="text-lg font-semibold">Point History</h2>
          </div>

          {historyQuery.isLoading ? (
            <p className="text-sm text-gray-500">Loading history...</p>
          ) : historyQuery.data?.items.length === 0 ? (
            <p className="text-sm text-gray-500">No point transactions yet.</p>
          ) : (
            <div className="divide-y">
              {historyQuery.data?.items.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium">{tx.description}</p>
                    <p className="text-xs text-gray-500">
                      {new Date(tx.createdAt).toLocaleString('vi-VN')}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      tx.points >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}

          {historyQuery.data && historyQuery.data.meta.totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 pt-2 text-sm">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border px-3 py-1 disabled:opacity-50"
              >
                Prev
              </button>
              <span>
                Page {page} / {historyQuery.data.meta.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= historyQuery.data.meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border px-3 py-1 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </section>
      </div>
    </RequireRole>
  );
}
