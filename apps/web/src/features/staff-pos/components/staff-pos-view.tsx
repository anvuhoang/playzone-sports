'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@playzone/shared';
import { RequireRole } from '@/features/auth';
import { staffPosApi } from '../api/staff-pos.api';

function todayStr() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const STATUS_LABEL: Record<string, string> = {
  CONFIRMED: 'ĐÃ XÁC NHẬN',
  CHECKED_IN: 'ĐANG CHƠI',
  COMPLETED: 'HOÀN TẤT',
  CANCELLED: 'ĐÃ HỦY',
  LOCKED: 'ĐANG GIỮ',
};

export function StaffPosView() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:00');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK_TRANSFER'>('CASH');
  const [paymentScope, setPaymentScope] = useState<'DEPOSIT' | 'FULL'>('DEPOSIT');

  const bookingsQuery = useQuery({
    queryKey: ['staff-pos', 'bookings', searchQuery],
    queryFn: () => staffPosApi.searchBookings(searchQuery),
  });

  const facilitiesQuery = useQuery({
    queryKey: ['facilities'],
    queryFn: staffPosApi.listFacilities,
  });

  const checkInMutation = useMutation({
    mutationFn: staffPosApi.checkIn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-pos', 'bookings'] });
    },
  });

  const walkInMutation = useMutation({
    mutationFn: staffPosApi.createWalkIn,
    onSuccess: () => {
      setWalkInName('');
      setWalkInPhone('');
      queryClient.invalidateQueries({ queryKey: ['staff-pos', 'bookings'] });
    },
  });

  const bookings = bookingsQuery.data ?? [];
  const waitingCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const playingCount = bookings.filter((b) => b.status === 'CHECKED_IN').length;
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
  };

  const handleWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facilityId) return;
    walkInMutation.mutate({
      facilityId,
      date,
      startTime,
      endTime,
      quantity: 1,
      walkInName,
      walkInPhone,
      paymentMethod,
      paymentScope,
    });
  };

  return (
    <RequireRole roles={[UserRole.STAFF, UserRole.ADMIN]}>
      <div className="min-h-screen bg-[#F2F1ED] text-[#0D0D0C]">
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
          {/* Header */}
          <header className="space-y-1">
            <h1 className="text-3xl font-extrabold uppercase tracking-wide">QUẦY LỄ TÂN</h1>
            <p className="text-sm text-[#45433D]">Hôm nay, {date}</p>
          </header>

          {/* 3 KPI Summary Cards */}
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="border border-[#0D0D0C]/20 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#45433D]">
                CHỜ NHẬN SÂN
              </p>
              <p className="mt-2 text-3xl font-extrabold">{waitingCount}</p>
            </div>
            <div className="border border-[#0D0D0C]/20 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#45433D]">
                ĐANG CHƠI
              </p>
              <p className="mt-2 text-3xl font-extrabold">{playingCount}</p>
            </div>
            <div className="border border-[#0D0D0C]/20 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#45433D]">ĐÃ XONG</p>
              <p className="mt-2 text-3xl font-extrabold">{completedCount}</p>
            </div>
          </section>

          {/* Main 2-column POS Layout */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left: Search & Bookings Table (UC-10) */}
            <section className="space-y-4 lg:col-span-2">
              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Mã đơn, tên hoặc số điện thoại"
                  className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 text-sm focus:border-[#0D0D0C] focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-[#0D0D0C] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#0D0D0C]/90"
                >
                  TÌM
                </button>
              </form>

              <div className="overflow-x-auto border border-[#0D0D0C]/20 bg-white">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#0D0D0C]/20 text-xs font-bold uppercase tracking-wider text-[#45433D]">
                      <th className="px-4 py-3">GIỜ</th>
                      <th className="px-4 py-3">SÂN</th>
                      <th className="px-4 py-3">KHÁCH</th>
                      <th className="px-4 py-3">TRẠNG THÁI</th>
                      <th className="px-4 py-3 text-right">THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0D0D0C]/15">
                    {bookingsQuery.isLoading ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-4 text-[#45433D]">
                          Đang tải danh sách đặt sân...
                        </td>
                      </tr>
                    ) : bookings.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-4 text-[#45433D]">
                          Không có đơn đặt sân nào.
                        </td>
                      </tr>
                    ) : (
                      bookings.map((b) => {
                        const customerName =
                          b.customer?.fullName ?? b.walkInName ?? 'Khách vãng lai';
                        const firstSlot = b.slots[0];
                        return (
                          <tr key={b.id}>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-[#45433D]">
                              {firstSlot ? `${firstSlot.startTime} - ${firstSlot.endTime}` : '--'}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold">{firstSlot?.facility.name ?? '--'}</p>
                              {firstSlot?.facility.sport?.name && (
                                <p className="text-xs text-[#45433D]">
                                  {firstSlot.facility.sport.name}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium">{customerName}</p>
                              <p className="font-mono text-xs text-[#45433D]">
                                {b.bookingCode}
                                {b.source === 'WALK_IN' ? ' · vãng lai' : ''}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className={`inline-block border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                                  b.status === 'CHECKED_IN'
                                    ? 'border-[#0D0D0C] bg-[#0D0D0C] text-white'
                                    : 'border-[#0D0D0C]/30 bg-white text-[#0D0D0C]'
                                }`}
                              >
                                {STATUS_LABEL[b.status] ?? b.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              {b.status === 'CONFIRMED' && (
                                <button
                                  type="button"
                                  disabled={checkInMutation.isPending}
                                  onClick={() => checkInMutation.mutate(b.id)}
                                  className="bg-[#0D0D0C] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#0D0D0C]/90 disabled:opacity-40"
                                >
                                  CHECK IN
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right: Walk-in Booking Form (UC-09) */}
            <section className="h-fit border border-[#0D0D0C]/20 bg-white p-6 space-y-4">
              <h2 className="text-base font-extrabold uppercase tracking-wide">ĐẶT SÂN TẠI QUẦY</h2>

              <form onSubmit={handleWalkInSubmit} className="space-y-3 text-sm">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                    SÂN
                  </label>
                  <select
                    required
                    value={facilityId}
                    onChange={(e) => setFacilityId(e.target.value)}
                    className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                  >
                    <option value="">Chọn sân...</option>
                    {facilitiesQuery.data?.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.sport.name} — {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                    NGÀY
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                      GIỜ BẮT ĐẦU
                    </label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                      GIỜ KẾT THÚC
                    </label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                    TÊN KHÁCH
                  </label>
                  <input
                    type="text"
                    required
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                    SỐ ĐIỆN THOẠI
                  </label>
                  <input
                    type="text"
                    required
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                      HÌNH THỨC
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as 'CASH' | 'BANK_TRANSFER')}
                      className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                    >
                      <option value="CASH">Tiền mặt</option>
                      <option value="BANK_TRANSFER">Chuyển khoản</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#45433D]">
                      THU NGAY
                    </label>
                    <select
                      value={paymentScope}
                      onChange={(e) => setPaymentScope(e.target.value as 'DEPOSIT' | 'FULL')}
                      className="w-full border border-[#0D0D0C]/20 bg-white px-3 py-2 focus:border-[#0D0D0C] focus:outline-none"
                    >
                      <option value="DEPOSIT">Tiền cọc</option>
                      <option value="FULL">Thu đủ 100%</option>
                    </select>
                  </div>
                </div>

                {walkInMutation.isError && (
                  <p className="text-xs text-red-700">{(walkInMutation.error as Error).message}</p>
                )}

                <button
                  type="submit"
                  disabled={walkInMutation.isPending}
                  className="w-full bg-[#0D0D0C] py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#0D0D0C]/90 disabled:opacity-40"
                >
                  {walkInMutation.isPending ? 'ĐANG XỬ LÝ...' : 'ĐẶT VÀ THU TIỀN'}
                </button>
              </form>
            </section>
          </div>
        </div>
      </div>
    </RequireRole>
  );
}
