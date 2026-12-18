'use client';

import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HourAvailability } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Stat } from '@/components/ui/stat';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { bookingsApi, useBookingNames } from '@/features/bookings';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd, todayInVietnam } from '@/lib/format';
import { PosBookingDto, staffPosApi } from '../api/staff-pos.api';
import { DaySchedule } from './day-schedule';

type PaymentMethod = 'CASH' | 'BANK_TRANSFER';

const HOURS = Array.from({ length: 17 }, (_, index) => `${String(index + 6).padStart(2, '0')}:00`);
const STATUS_TONES = {
  CONFIRMED: 'success',
  CHECKED_IN: 'solid',
  COMPLETED: 'muted',
  CANCELLED: 'danger',
  LOCKED: 'warning',
} as const;

export function StaffPosView() {
  const t = useT();
  const names = useBookingNames();
  const translateError = useTranslateError();
  const queryClient = useQueryClient();
  const today = todayInVietnam();

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sportId, setSportId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:00');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paymentScope, setPaymentScope] = useState<'DEPOSIT' | 'FULL'>('DEPOSIT');
  const [addonBookingId, setAddonBookingId] = useState<string | null>(null);
  const [checkoutBookingId, setCheckoutBookingId] = useState<string | null>(null);
  const [checkoutMethod, setCheckoutMethod] = useState<PaymentMethod>('CASH');

  // Today's bookings feed the counters and the schedule; a search only changes the list.
  const todayQuery = useQuery({
    queryKey: ['staff-pos', 'bookings', ''],
    queryFn: () => staffPosApi.searchBookings(''),
  });
  const listQuery = useQuery({
    queryKey: ['staff-pos', 'bookings', searchQuery],
    queryFn: () => staffPosApi.searchBookings(searchQuery),
  });
  const availabilityQuery = useQuery({
    queryKey: ['bookings', 'availability', today],
    queryFn: () => bookingsApi.availability(today),
  });
  const addonsQuery = useQuery({
    queryKey: ['staff-pos', 'addons'],
    queryFn: staffPosApi.listAddons,
    enabled: Boolean(addonBookingId),
  });
  const previewQuery = useQuery({
    queryKey: ['staff-pos', 'checkout-preview', checkoutBookingId],
    queryFn: () => staffPosApi.getCheckoutPreview(checkoutBookingId!),
    enabled: Boolean(checkoutBookingId),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['staff-pos', 'bookings'] });
    void queryClient.invalidateQueries({ queryKey: ['bookings', 'availability'] });
  };

  const checkIn = useMutation({ mutationFn: staffPosApi.checkIn, onSuccess: refresh });
  const walkIn = useMutation({
    mutationFn: staffPosApi.createWalkIn,
    onSuccess: () => {
      setWalkInName('');
      setWalkInPhone('');
      refresh();
    },
  });
  const addon = useMutation({
    mutationFn: (line: { bookingId: string; addonId: string; quantity: number }) =>
      staffPosApi.upsertAddon(line.bookingId, line.addonId, line.quantity),
    onSuccess: refresh,
  });
  const checkout = useMutation({
    mutationFn: (bill: { bookingId: string; method: PaymentMethod }) =>
      staffPosApi.checkout(bill.bookingId, bill.method),
    onSuccess: () => {
      setCheckoutBookingId(null);
      refresh();
    },
  });

  const todays = todayQuery.data ?? [];
  const listed = listQuery.data ?? [];
  const count = (status: string) => todays.filter((booking) => booking.status === status).length;
  const addonBooking = [...listed, ...todays].find((booking) => booking.id === addonBookingId);
  const preview = previewQuery.data;

  const sports = availabilityQuery.data?.sports ?? [];
  const sport = sports.find((item) => item.id === sportId) ?? sports[0];
  const court = sport?.facilities.find((item) => item.id === facilityId) ?? sport?.facilities[0];

  const customerName = (booking: PosBookingDto) =>
    booking.customer?.fullName ?? booking.walkInName ?? t.pos.guest;

  function pickHour(pickedCourt: string, hour: HourAvailability) {
    setFacilityId(pickedCourt);
    setDate(today);
    setStartTime(hour.startTime);
    setEndTime(hour.endTime);
  }

  function submitWalkIn(event: FormEvent) {
    event.preventDefault();
    if (!court) return;
    walkIn.mutate({
      facilityId: court.id,
      date,
      startTime,
      endTime,
      quantity: 1,
      walkInName,
      walkInPhone,
      paymentMethod,
      paymentScope,
    });
  }

  const methods = [
    { value: 'CASH', label: t.pos.cash },
    { value: 'BANK_TRANSFER', label: t.pos.transfer },
  ];

  const columns: Column<PosBookingDto>[] = [
    {
      header: t.pos.time,
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {row.slots[0] ? `${row.slots[0].startTime} – ${row.slots[0].endTime}` : '--'}
        </span>
      ),
    },
    {
      header: t.pos.court,
      cell: (row) => {
        const facility = row.slots[0]?.facility;
        return (
          <>
            <p className="font-semibold">{facility ? names.court(facility.name) : '--'}</p>
            <p className="text-xs text-muted">{facility?.sport && names.sport(facility.sport)}</p>
          </>
        );
      },
    },
    {
      header: t.pos.customer,
      cell: (row) => (
        <>
          <p className="font-medium">{customerName(row)}</p>
          <p className="text-xs text-muted">
            {row.bookingCode}
            {row.source === 'WALK_IN' ? ` · ${t.pos.walkInTag}` : ''}
          </p>
        </>
      ),
    },
    {
      header: t.pos.status,
      cell: (row) => (
        <Tag tone={STATUS_TONES[row.status as keyof typeof STATUS_TONES] ?? 'muted'}>
          {(t.pos.statuses as Record<string, string>)[row.status] ?? row.status}
        </Tag>
      ),
    },
    {
      header: '',
      cell: (row) => (
        <div className="flex flex-col items-end gap-1.5">
          {row.status === 'CONFIRMED' && (
            <Button size="sm" disabled={checkIn.isPending} onClick={() => checkIn.mutate(row.id)}>
              {t.pos.checkIn}
            </Button>
          )}
          {row.status === 'CHECKED_IN' && (
            <>
              <Button size="sm" variant="outline" onClick={() => setAddonBookingId(row.id)}>
                {t.pos.addServices}
              </Button>
              <Button size="sm" onClick={() => setCheckoutBookingId(row.id)}>
                {t.pos.checkOut}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const failure = listQuery.error ?? checkIn.error ?? addon.error ?? checkout.error;

  return (
    <>
      <PageHeader title={t.pos.title} text={`${t.pos.today}, ${names.day(today)}`} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label={t.pos.waiting} value={count('CONFIRMED')} />
        <Stat label={t.pos.playing} value={count('CHECKED_IN')} />
        <Stat label={t.pos.done} value={count('COMPLETED')} />
      </div>

      <div className="mt-4">
        {sport ? (
          <DaySchedule
            sports={sports}
            sport={sport}
            date={today}
            bookings={todays}
            onSport={setSportId}
            onPick={pickHour}
          />
        ) : (
          <Spinner />
        )}
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 space-y-3">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setSearchQuery(searchInput.trim());
            }}
          >
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={t.pos.searchPlaceholder}
              aria-label={t.pos.searchPlaceholder}
              className="min-h-11 w-full min-w-0 border border-line bg-white px-3 text-sm focus:border-ink focus:outline-none"
            />
            <Button type="submit">{t.pos.search}</Button>
          </form>
          {failure && <Alert tone="error">{translateError(failure.message)}</Alert>}
          {listQuery.isPending ? (
            <Spinner />
          ) : (
            <Table
              columns={columns}
              rows={listed}
              rowKey={(row) => row.id}
              emptyText={t.pos.empty}
            />
          )}
        </section>

        <form onSubmit={submitWalkIn} className="space-y-3 border border-line bg-white p-5">
          <h2 className="text-lg font-semibold uppercase">{t.pos.walkIn}</h2>
          <Select
            label={t.pos.sport}
            name="sport"
            value={sport?.id ?? ''}
            onChange={(event) => setSportId(event.target.value)}
            options={sports.map((item) => ({ value: item.id, label: names.sport(item) }))}
          />
          <Select
            label={t.pos.court}
            name="facilityId"
            value={court?.id ?? ''}
            onChange={(event) => setFacilityId(event.target.value)}
            options={(sport?.facilities ?? []).map((item) => ({
              value: item.id,
              label: names.court(item.name),
            }))}
          />
          <Field
            label={t.pos.date}
            name="date"
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t.pos.from}
              name="startTime"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              options={HOURS.slice(0, -1).map((hour) => ({ value: hour, label: hour }))}
            />
            <Select
              label={t.pos.to}
              name="endTime"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              options={HOURS.slice(1).map((hour) => ({ value: hour, label: hour }))}
            />
          </div>
          <Field
            label={t.pos.customerName}
            name="walkInName"
            required
            value={walkInName}
            onChange={(event) => setWalkInName(event.target.value)}
          />
          <Field
            label={t.pos.phone}
            name="walkInPhone"
            type="tel"
            required
            value={walkInPhone}
            onChange={(event) => setWalkInPhone(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              label={t.pos.method}
              name="paymentMethod"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
              options={methods}
            />
            <Select
              label={t.pos.collect}
              name="paymentScope"
              value={paymentScope}
              onChange={(event) => setPaymentScope(event.target.value as 'DEPOSIT' | 'FULL')}
              options={[
                { value: 'DEPOSIT', label: t.pos.deposit },
                { value: 'FULL', label: t.pos.full },
              ]}
            />
          </div>
          {walkIn.error && <Alert tone="error">{translateError(walkIn.error.message)}</Alert>}
          <Button type="submit" className="w-full" disabled={walkIn.isPending || !court}>
            {walkIn.isPending ? t.pos.working : t.pos.bookAndCollect}
          </Button>
        </form>
      </div>

      <Modal
        open={Boolean(addonBooking)}
        title={`${t.pos.servicesFor} ${addonBooking ? customerName(addonBooking) : ''}`}
        onClose={() => setAddonBookingId(null)}
      >
        {addonBooking && (
          <>
            {addonsQuery.isPending && <Spinner />}
            <div className="divide-y divide-line">
              {addonsQuery.data?.map((item) => {
                const quantity =
                  addonBooking.addonItems?.find((line) => line.addonServiceId === item.id)
                    ?.quantity ?? 0;
                const change = (next: number) =>
                  addon.mutate({ bookingId: addonBooking.id, addonId: item.id, quantity: next });
                return (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className="text-xs text-muted">{formatVnd(item.unitPrice)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`- ${item.name}`}
                        disabled={quantity <= 0 || addon.isPending}
                        onClick={() => change(quantity - 1)}
                      >
                        -
                      </Button>
                      <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
                      <Button
                        size="sm"
                        aria-label={`+ ${item.name}`}
                        disabled={addon.isPending}
                        onClick={() => change(quantity + 1)}
                      >
                        +
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between border-t border-line py-3 font-semibold">
              <span>{t.pos.servicesTotal}</span>
              <span>{formatVnd(addonBooking.addonSubtotal ?? 0)}</span>
            </div>
            <Button className="w-full" onClick={() => setAddonBookingId(null)}>
              {t.pos.close}
            </Button>
          </>
        )}
      </Modal>

      <Modal
        open={Boolean(checkoutBookingId)}
        title={`${t.pos.checkOut} ${preview?.bookingCode ?? ''}`}
        onClose={() => setCheckoutBookingId(null)}
      >
        {!preview ? (
          <Spinner />
        ) : (
          <div className="space-y-3">
            <dl className="space-y-2 text-sm">
              {[
                [t.pos.courtFee, preview.facilitySubtotal],
                [t.pos.services, preview.addonSubtotal],
                [t.pos.discount, -preview.discountAmount],
                [t.pos.paidDeposit, -preview.depositPaid],
              ]
                .filter(([, amount], index) => index === 0 || index === 3 || amount !== 0)
                .map(([label, amount]) => (
                  <div key={label} className="flex justify-between">
                    <dt className="text-muted">{label}</dt>
                    <dd>{formatVnd(amount as number)}</dd>
                  </div>
                ))}
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
                <dt>{t.pos.due}</dt>
                <dd>{formatVnd(preview.finalAmountDue)}</dd>
              </div>
              {preview.refundDue > 0 && (
                <div className="flex justify-between font-semibold">
                  <dt>{t.pos.refund}</dt>
                  <dd>{formatVnd(preview.refundDue)}</dd>
                </div>
              )}
            </dl>
            <Select
              label={t.pos.method}
              name="checkoutMethod"
              value={checkoutMethod}
              onChange={(event) => setCheckoutMethod(event.target.value as PaymentMethod)}
              options={methods}
            />
            <Button
              className="w-full"
              disabled={checkout.isPending}
              onClick={() =>
                checkout.mutate({ bookingId: checkoutBookingId!, method: checkoutMethod })
              }
            >
              {checkout.isPending ? t.pos.working : t.pos.collectAndInvoice}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setCheckoutBookingId(null)}>
              {t.pos.cancel}
            </Button>
          </div>
        )}
      </Modal>
    </>
  );
}
