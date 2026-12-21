'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { BookingView, ListBookingsDto } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button, buttonClass } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Stat } from '@/components/ui/stat';
import { Tag } from '@/components/ui/tag';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { bookingsApi } from '../api/bookings.api';
import { joinSlots, sportPhoto, useBookingNames } from '../lib/format';
import { CancelDialog } from './cancel-dialog';
import { RescheduleDialog } from './reschedule-dialog';

const TONES = {
  LOCKED: 'warning',
  CONFIRMED: 'success',
  CHECKED_IN: 'solid',
  COMPLETED: 'muted',
  CANCELLED: 'danger',
  EXPIRED: 'muted',
} as const;

type Action = { kind: 'cancel' | 'reschedule'; booking: BookingView };

/** The member's bookings, from where they are cancelled (UC-05) or rescheduled (UC-06). */
export function MyBookingsView() {
  const t = useT();
  const translate = useTranslateError();
  const [scope, setScope] = useState<ListBookingsDto['scope']>('upcoming');
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action | null>(null);

  const summary = useQuery({ queryKey: ['bookings', 'summary'], queryFn: bookingsApi.summary });
  const list = useQuery({
    queryKey: ['bookings', 'mine', scope, page],
    queryFn: () => bookingsApi.mine(scope, page),
    placeholderData: keepPreviousData,
  });
  const next =
    scope === 'upcoming' && page === 1
      ? list.data?.items.find((booking) => booking.status === 'CONFIRMED')
      : undefined;

  function show(value: ListBookingsDto['scope']) {
    setScope(value);
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        title={t.booking.mineTitle}
        text={t.booking.mineText}
        actions={
          <Link href="/book" className={buttonClass('primary')}>
            {t.booking.newBooking}
          </Link>
        }
      />

      {summary.data && (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Stat label={t.booking.upcoming} value={summary.data.upcoming} />
          <Stat label={t.booking.hoursPlayed} value={summary.data.hoursPlayed} />
          <Stat label={t.booking.courtSpend} value={formatVnd(summary.data.courtSpend)} />
          <Stat label={t.booking.pointsBalance} value={summary.data.loyaltyPoints} />
        </div>
      )}

      {next && <NextBooking booking={next} onAction={setAction} />}

      <div className="mt-5 flex gap-2" role="group">
        {(['upcoming', 'history'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={scope === value}
            onClick={() => show(value)}
            className="border border-line bg-white px-4 py-2 text-sm font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            {value === 'upcoming' ? t.booking.upcoming : t.booking.history}
            {summary.data && ` (${summary.data[value]})`}
          </button>
        ))}
      </div>

      {list.isPending && <Spinner />}
      {list.error && (
        <div className="mt-4">
          <Alert tone="error">{translate(list.error.message)}</Alert>
        </div>
      )}
      {list.data?.items.length === 0 && <p className="mt-6 text-muted">{t.booking.noBookings}</p>}
      <ul className="mt-4 space-y-4">
        {list.data?.items.map((booking) => (
          <Row key={booking.id} booking={booking} onAction={setAction} />
        ))}
      </ul>

      {list.data && list.data.meta.totalPages > 1 && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          <Button
            size="sm"
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            {t.booking.previous}
          </Button>
          {page} / {list.data.meta.totalPages}
          <Button
            size="sm"
            variant="outline"
            disabled={page >= list.data.meta.totalPages}
            onClick={() => setPage(page + 1)}
          >
            {t.booking.nextPage}
          </Button>
        </div>
      )}

      {action?.kind === 'cancel' && (
        <CancelDialog booking={action.booking} onClose={() => setAction(null)} />
      )}
      {action?.kind === 'reschedule' && (
        <RescheduleDialog booking={action.booking} onClose={() => setAction(null)} />
      )}
    </div>
  );
}

/** "Badminton · Court 1" and "Tue 15/12, 19:00 - 20:00". */
function useSummaryText(booking: BookingView) {
  const names = useBookingNames();
  const slots = joinSlots(booking.slots);
  const courts = [...new Set(slots.map((slot) => names.court(slot.facilityName)))];

  return {
    title: `${names.sport(booking.sport)} · ${courts.join(', ')}`,
    time: `${names.day(slots[0].date)}, ${[
      ...new Set(slots.map((slot) => `${slot.startTime} - ${slot.endTime}`)),
    ].join(', ')}`,
  };
}

interface BookingProps {
  booking: BookingView;
  onAction: (action: Action) => void;
}

function Actions({ booking, onAction, dark }: BookingProps & { dark?: boolean }) {
  const t = useT();
  const variant = dark ? 'light' : 'outline';

  return (
    <>
      {booking.status === 'LOCKED' && (
        <Link href={`/book/checkout/${booking.id}`} className={buttonClass('gold', 'sm')}>
          {t.booking.payNow}
        </Link>
      )}
      {booking.canReschedule && (
        <Button
          size="sm"
          variant={variant}
          onClick={() => onAction({ kind: 'reschedule', booking })}
        >
          {t.booking.reschedule}
        </Button>
      )}
      {booking.canCancel && (
        <Button size="sm" variant={variant} onClick={() => onAction({ kind: 'cancel', booking })}>
          {t.booking.cancel}
        </Button>
      )}
    </>
  );
}

function NextBooking({ booking, onAction }: BookingProps) {
  const t = useT();
  const text = useSummaryText(booking);
  const photo = sportPhoto(booking.sport.slug);

  return (
    <section className="mt-5 flex flex-wrap bg-ink text-white">
      {photo && <img src={photo} alt="" className="h-48 w-full object-cover sm:w-48" />}
      <div className="min-w-0 flex-1 p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-gold">{t.booking.next}</p>
        <h2 className="mt-1 text-xl font-semibold uppercase">{text.title}</h2>
        <p>{text.time}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Actions booking={booking} onAction={onAction} dark />
          <Link href="/courts" className={buttonClass('light', 'sm')}>
            {t.pages.map}
          </Link>
        </div>
      </div>
      <div className="grid w-full place-content-center border-t border-dashed border-white/30 p-5 text-center sm:w-auto sm:border-l sm:border-t-0">
        <p className="text-lg font-semibold tabular-nums">{booking.bookingCode}</p>
        <p className="text-sm text-white/70">{t.booking.giveDesk}</p>
      </div>
    </section>
  );
}

function Row({ booking, onAction }: BookingProps) {
  const t = useT();
  const text = useSummaryText(booking);
  const photo = sportPhoto(booking.sport.slug);

  return (
    <li className="flex flex-wrap items-center gap-4 border border-line bg-white p-3.5">
      {photo && <img src={photo} alt="" className="h-18 w-24 object-cover" />}
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{text.title}</p>
        <p>{text.time}</p>
        <p className="text-xs text-muted">
          {booking.bookingCode} · {t.booking.depositPaid.toLowerCase()}{' '}
          {formatVnd(booking.depositPaid)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tag tone={TONES[booking.status]}>{t.booking.status[booking.status]}</Tag>
        <Actions booking={booking} onAction={onAction} />
      </div>
    </li>
  );
}
