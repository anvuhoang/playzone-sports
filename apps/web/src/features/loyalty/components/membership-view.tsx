'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@playzone/shared';
import { CheckCircle2 } from 'lucide-react';
import { RequireRole } from '@/features/auth';
import { loyaltyApi, RedeemResultDto } from '../api/loyalty.api';

const REDEEM_OPTIONS = [
  { points: 50, label: '50.000đ', sub: '50 điểm · hạn 30 ngày' },
  { points: 100, label: '100.000đ', sub: '100 điểm · hạn 30 ngày' },
  { points: 200, label: '200.000đ', sub: '200 điểm · hạn 30 ngày' },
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
      <div className="min-h-screen bg-[#F2F1ED] text-[#0D0D0C]">
        <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
          {/* Header */}
          <header className="space-y-1">
            <h1 className="text-3xl font-extrabold uppercase tracking-wide">ĐIỂM VÀ VOUCHER</h1>
            <p className="text-sm text-[#45433D]">Đổi điểm không làm bạn bị tụt hạng.</p>
          </header>

          {/* 1. Tier Card & Points Balance */}
          {overviewQuery.isLoading ? (
            <p className="text-sm text-[#45433D]">Đang tải thông tin hội viên...</p>
          ) : overview ? (
            <section className="grid gap-4 md:grid-cols-2">
              {/* Left: Dark Gold Tier Card */}
              <div className="flex min-h-[180px] flex-col justify-between border border-[#0D0D0C]/20 bg-gradient-to-br from-[#0D0D0C] via-[#261E10] to-[#6B5222] p-6 text-white">
                <p className="text-xs font-bold uppercase tracking-widest text-[#C6AA72]">
                  PLAYZONE CLUB
                </p>
                <p className="text-3xl font-extrabold italic uppercase tracking-wider text-[#C6AA72]">
                  {overview.currentTier?.name ?? 'STANDARD'}
                </p>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold uppercase tracking-wide">HỘI VIÊN PLAYZONE</p>
                  {overview.currentTier && (
                    <p className="text-xs text-white/80">
                      {overview.currentTier.discountPercent}% giảm · điểm x
                      {overview.currentTier.pointMultiplier}
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Available Points & Progress */}
              <div className="flex min-h-[180px] flex-col justify-between border border-[#0D0D0C]/20 bg-white p-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#45433D]">
                    ĐIỂM ĐANG CÓ
                  </p>
                  <p className="mt-2 text-4xl font-extrabold tracking-tight">
                    {overview.loyaltyPoints.toLocaleString('vi-VN')}
                  </p>
                  <p className="mt-1 text-sm text-[#45433D]">
                    tương đương {(overview.loyaltyPoints * 1000).toLocaleString('vi-VN')}đ
                  </p>
                </div>

                <div className="space-y-2 pt-4">
                  <div className="h-2 w-full bg-[#0D0D0C]/10">
                    <div
                      className="h-full bg-[#C6AA72] transition-all"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#45433D]">
                    {overview.nextTier
                      ? `${overview.lifetimeEarnedPoints} / ${overview.nextTier.minPoints} · ${overview.pointsToNextTier} điểm nữa lên hạng ${overview.nextTier.name}`
                      : `${overview.lifetimeEarnedPoints} điểm tích lũy · Đã đạt hạng cao nhất`}
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {/* 2. Redeem Points */}
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold uppercase tracking-wide">ĐỔI ĐIỂM LẤY VOUCHER</h2>

            <div className="grid gap-4 sm:grid-cols-3">
              {REDEEM_OPTIONS.map((opt) => {
                const disabled =
                  redeemMutation.isPending || (overview?.loyaltyPoints ?? 0) < opt.points;
                return (
                  <div
                    key={opt.points}
                    className="flex flex-col justify-between border border-[#0D0D0C]/20 bg-white p-5"
                  >
                    <div>
                      <p className="text-lg font-bold">{opt.label}</p>
                      <p className="mt-1 text-sm text-[#45433D]">{opt.sub}</p>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => redeemMutation.mutate({ points: opt.points })}
                      className="mt-4 w-fit border border-[#0D0D0C] px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition hover:bg-[#0D0D0C] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ĐỔI
                    </button>
                  </div>
                );
              })}
            </div>

            {redeemMutation.isError && (
              <p className="text-sm text-red-700">{(redeemMutation.error as Error).message}</p>
            )}

            {lastRedeemed && (
              <div className="flex items-center gap-3 border border-[#6B5222] bg-white p-4 text-sm">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#6B5222]" />
                <div>
                  Đã tạo voucher: <strong className="font-mono">{lastRedeemed.voucher.code}</strong>{' '}
                  (trị giá {lastRedeemed.voucher.discountValue.toLocaleString('vi-VN')}đ). Hạn dùng
                  đến {new Date(lastRedeemed.voucher.validTo).toLocaleDateString('vi-VN')}.
                </div>
              </div>
            )}
          </section>

          {/* 3. Point History Table */}
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold uppercase tracking-wide">LỊCH SỬ ĐIỂM</h2>

            <div className="overflow-x-auto border border-[#0D0D0C]/20 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#0D0D0C]/20 text-xs font-bold uppercase tracking-wider text-[#45433D]">
                    <th className="px-4 py-3">NGÀY</th>
                    <th className="px-4 py-3">NỘI DUNG</th>
                    <th className="px-4 py-3 text-right">ĐIỂM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0D0D0C]/15">
                  {historyQuery.isLoading ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-4 text-[#45433D]">
                        Đang tải lịch sử điểm...
                      </td>
                    </tr>
                  ) : historyQuery.data?.items.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-4 text-[#45433D]">
                        Chưa có giao dịch điểm nào.
                      </td>
                    </tr>
                  ) : (
                    historyQuery.data?.items.map((tx) => (
                      <tr key={tx.id}>
                        <td className="whitespace-nowrap px-4 py-3 text-[#45433D]">
                          {new Date(tx.createdAt).toLocaleDateString('vi-VN')}
                        </td>
                        <td className="px-4 py-3">{tx.description}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                          {tx.points >= 0 ? `+${tx.points}` : tx.points}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {historyQuery.data && historyQuery.data.meta.totalPages > 1 && (
              <div className="flex items-center justify-end gap-2 text-xs font-bold uppercase">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="border border-[#0D0D0C]/20 bg-white px-3 py-1.5 disabled:opacity-40"
                >
                  Trước
                </button>
                <span className="px-2 text-[#45433D]">
                  Trang {page} / {historyQuery.data.meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= historyQuery.data.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="border border-[#0D0D0C]/20 bg-white px-3 py-1.5 disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </RequireRole>
  );
}
