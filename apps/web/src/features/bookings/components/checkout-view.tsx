'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { BookingView, QuoteBookingDto } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button, buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { useSession } from '@/lib/session';
import { bookingsApi } from '../api/bookings.api';
import { joinSlots, sportPhoto, useBookingNames } from '../lib/format';
import { BookingSteps } from './booking-steps';

/** UC-04: pays the deposit of a held booking, then shows its code. */
export function CheckoutView({ id }: { id: string }) {
  const t = useT();
  const translate = useTranslateError();
  /** Set after the member is sent to PayOS, so the page waits for the webhook. */
  const [waiting, setWaiting] = useState(false);
  const query = useQuery({
    queryKey: ['bookings', id],
    queryFn: () => bookingsApi.detail(id),
    refetchInterval: (current) =>
      current.state.data?.status === 'LOCKED' ? (waiting ? 3_000 : 15_000) : false,
  });

  if (query.isPending) return <Spinner />;
  if (query.error) {
    return (
      <Narrow>
        <Alert tone="error">{translate(query.error.message)}</Alert>
      </Narrow>
    );
  }

  const booking = query.data;
  if (booking.status === 'LOCKED') {
    return <Payment booking={booking} onRedirect={() => setWaiting(true)} />;
  }
  if (booking.status === 'EXPIRED' || booking.status === 'CANCELLED') {
    return (
      <Narrow>
        <Alert tone="error">{t.booking.holdExpired}</Alert>
        <Link href="/book" className={buttonClass('primary')}>
          {t.booking.chooseAgain}
        </Link>
      </Narrow>
    );
  }
  return <Success booking={booking} />;
}

function Narrow({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-xl space-y-4 px-4 py-10">{children}</div>;
}

/** Counts down to the end of the hold, as "09:59". */
function useCountdown(until: string, onEnd: () => void) {
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((Date.parse(until) - now) / 1000));

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left === 0) onEnd();
    // onEnd changes on every render; only the end of the countdown matters.
  }, [left === 0]);

  return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
}

function Payment({ booking, onRedirect }: { booking: BookingView; onRedirect: () => void }) {
  const t = useT();
  const names = useBookingNames();
  const translate = useTranslateError();
  const session = useSession();
  const queryClient = useQueryClient();
  const [voucherCode, setVoucherCode] = useState('');
  const [points, setPoints] = useState('');
  const [applied, setApplied] = useState<QuoteBookingDto>({ pointsToRedeem: 0 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['bookings', booking.id] });
  const countdown = useCountdown(booking.lockExpiresAt!, refresh);

  const quoteKey = (dto: QuoteBookingDto) => ['bookings', booking.id, 'quote', dto];
  const quoteQuery = useQuery({
    queryKey: quoteKey(applied),
    queryFn: () => bookingsApi.quote(booking.id, applied),
  });
  const quote = quoteQuery.data;

  // Discounts are applied only once the API accepts them, so a wrong code keeps the old price.
  const apply = useMutation({
    mutationFn: async () => {
      const dto = {
        voucherCode: voucherCode.trim() || undefined,
        pointsToRedeem: Math.max(0, Math.floor(Number(points)) || 0),
      };
      queryClient.setQueryData(quoteKey(dto), await bookingsApi.quote(booking.id, dto));
      return dto;
    },
    onSuccess: setApplied,
  });

  const pay = useMutation({
    mutationFn: () => bookingsApi.confirm({ bookingId: booking.id, ...applied }),
    onSuccess: ({ booking: updated, checkoutUrl }) => {
      if (checkoutUrl) {
        onRedirect();
        window.location.assign(checkoutUrl);
        return;
      }
      queryClient.setQueryData(['bookings', booking.id], updated);
      queryClient.invalidateQueries({ queryKey: ['bookings', 'mine'] });
      queryClient.invalidateQueries({ queryKey: ['bookings', 'summary'] });
    },
    onError: refresh,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    apply.mutate();
  }

  const slots = joinSlots(booking.slots);
  const photo = sportPhoto(booking.sport.slug);
  const error = apply.error ?? pay.error ?? quoteQuery.error;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8">
      <PageHeader
        title={t.booking.payTitle}
        text={t.booking.payText}
        actions={<BookingSteps current={2} />}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-5">
          <Card className="flex items-center gap-4 !p-4">
            {photo && <img src={photo} alt="" className="h-20 w-28 object-cover" />}
            <p>
              <span className="block font-semibold">{names.sport(booking.sport)}</span>
              {session?.user.fullName} · {session?.user.phone}
            </p>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold uppercase">
              {names.sport(booking.sport)}, {names.day(slots[0].date)}
            </h2>
            <ul className="mt-3 divide-y divide-line text-sm">
              {slots.map((slot) => (
                <li
                  key={`${slot.facilityId}-${slot.startTime}`}
                  className="flex flex-wrap justify-between gap-2 py-3 tabular-nums"
                >
                  <span>
                    {names.court(slot.facilityName)}
                    {booking.sport.bookingUnit === 'LANE_SESSION' &&
                      ` × ${slot.quantity} ${t.booking.people}`}
                  </span>
                  <span>
                    {slot.startTime} - {slot.endTime}
                  </span>
                  <span>{formatVnd(slot.amount)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold uppercase">{t.booking.discounts}</h2>
            <form onSubmit={submit} className="mt-3 space-y-4">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Field
                    label={t.booking.voucher}
                    name="voucher"
                    value={voucherCode}
                    onChange={(event) => setVoucherCode(event.target.value.toUpperCase())}
                  />
                </div>
                <Button type="submit" variant="outline" disabled={apply.isPending}>
                  {t.booking.apply}
                </Button>
              </div>
              <Field
                label={`${t.booking.usePoints} (${t.booking.youHave} ${quote?.pointsBalance ?? 0})`}
                name="points"
                type="number"
                min={0}
                value={points}
                placeholder="0"
                onChange={(event) => setPoints(event.target.value)}
                onBlur={() => apply.mutate()}
              />
              <Alert tone="info">{t.booking.pointsNote}</Alert>
            </form>
          </Card>
        </div>

        <aside className="bg-ink p-6 text-white lg:sticky lg:top-20">
          <p className="text-center text-xs font-bold uppercase tracking-widest text-gold">
            {t.booking.heldFor}
          </p>
          <p className="text-center text-5xl font-semibold tabular-nums" role="timer">
            {countdown}
          </p>
          {quote && (
            <dl className="mt-4 space-y-2 text-sm tabular-nums">
              <Line label={t.booking.courtFee} value={formatVnd(quote.facilitySubtotal)} />
              {quote.tierDiscount > 0 && (
                <Line
                  label={`${t.booking.tier} ${names.tier(quote.tierName ?? '')} ${quote.tierPercent}%`}
                  value={`−${formatVnd(quote.tierDiscount)}`}
                />
              )}
              {quote.voucherDiscount > 0 && (
                <Line
                  label={`${t.booking.voucher} ${quote.voucherCode}`}
                  value={`−${formatVnd(quote.voucherDiscount)}`}
                />
              )}
              {quote.pointsDiscount > 0 && (
                <Line
                  label={`${quote.pointsUsed} ${t.booking.points}`}
                  value={`−${formatVnd(quote.pointsDiscount)}`}
                />
              )}
              <Line label={t.booking.afterDiscount} value={formatVnd(quote.netFacilityAmount)} />
              <div className="flex justify-between border-t border-white/20 pt-3 text-lg font-semibold">
                <dt>
                  {t.booking.deposit} {Math.round(quote.depositRate * 100)}%
                </dt>
                <dd>{formatVnd(quote.depositRequired)}</dd>
              </div>
            </dl>
          )}
          {quote && (
            <p className="mt-4 text-sm text-white/70">
              {quote.simulated ? t.booking.simulatedNote : t.booking.payosNote}
            </p>
          )}
          <Button
            variant="gold"
            className="mt-4 w-full"
            disabled={!quote || pay.isPending || apply.isPending}
            onClick={() => pay.mutate()}
          >
            {quote?.simulated ? t.booking.paid : t.booking.payOnline}
          </Button>
          {error && (
            <div className="mt-3 bg-white">
              <Alert tone="error">{translate(error.message)}</Alert>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-white/70">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function Success({ booking }: { booking: BookingView }) {
  const t = useT();
  const names = useBookingNames();
  const slots = joinSlots(booking.slots);

  return (
    <Narrow>
      <div className="bg-ink p-6 text-center text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-gold">{t.booking.success}</p>
        <h1 className="mt-2 text-3xl font-semibold tabular-nums">{booking.bookingCode}</h1>
        <p className="mt-2">{t.booking.showCode}</p>
      </div>
      <Card>
        <h2 className="text-lg font-semibold uppercase">
          {names.sport(booking.sport)}, {names.day(slots[0].date)}
        </h2>
        <dl className="mt-3 space-y-2 text-sm tabular-nums">
          {slots.map((slot) => (
            <div key={`${slot.facilityId}-${slot.startTime}`} className="flex justify-between">
              <dt className="text-muted">{names.court(slot.facilityName)}</dt>
              <dd className="font-semibold">
                {slot.startTime} - {slot.endTime}
              </dd>
            </div>
          ))}
          <div className="flex justify-between">
            <dt className="text-muted">{t.booking.depositPaid}</dt>
            <dd className="font-semibold">{formatVnd(booking.depositPaid)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
            <dt>{t.booking.payLater}</dt>
            <dd>{formatVnd(Math.max(0, booking.totalAmount - booking.depositPaid))}</dd>
          </div>
        </dl>
      </Card>
      <div className="flex gap-2">
        <Link href="/bookings" className={buttonClass('primary')}>
          {t.account.bookings}
        </Link>
        <Link href="/" className={buttonClass('outline')}>
          {t.booking.home}
        </Link>
      </div>
    </Narrow>
  );
}
