'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  HourAvailability,
  MAX_BOOKING_LINES,
  SlotState,
  SportAvailability,
  UserRole,
} from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd, todayInVietnam } from '@/lib/format';
import { useSession } from '@/lib/session';
import { bookingsApi } from '../api/bookings.api';
import { sportPhoto, upcomingDates, useBookingNames } from '../lib/format';
import { BookingSteps } from './booking-steps';

const HATCH =
  'bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,rgb(13_13_12/0.18)_4px,rgb(13_13_12/0.18)_6px)]';

const STATE_STYLE: Record<SlotState, string> = {
  AVAILABLE: 'border-line bg-white hover:border-ink',
  LOCKED: 'border-warning bg-warning/15 text-warning',
  BOOKED: `border-line text-muted ${HATCH}`,
  MAINTENANCE: 'border-danger bg-danger/10 text-danger',
  TOURNAMENT: 'border-gold bg-gold/30 text-gold-dark',
  CLOSED: 'border-dashed border-line text-muted',
};

const shortPrice = (price: number) => `${price / 1000}k`;

export function BookingGridView({
  initialSport,
  initialDate,
}: {
  initialSport?: string;
  initialDate?: string;
}) {
  const t = useT();
  const names = useBookingNames();
  const translate = useTranslateError();
  const router = useRouter();
  const session = useSession();
  const queryClient = useQueryClient();

  // A date from the address bar is used only if it is a real one that has not passed.
  const [date, setDate] = useState(() => {
    const today = todayInVietnam();
    return initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) && initialDate >= today
      ? initialDate
      : today;
  });
  const [slug, setSlug] = useState<string | null>(initialSport ?? null);
  /** "facilityId|HH:mm" of every chosen hour. */
  const [chosen, setChosen] = useState<string[]>([]);
  const [swimmers, setSwimmers] = useState(1);

  const query = useQuery({
    queryKey: ['bookings', 'availability', date],
    queryFn: () => bookingsApi.availability(date),
    refetchInterval: 15_000,
  });
  const sports = query.data?.sports ?? [];
  const sport = sports.find((item) => item.slug === slug) ?? sports[0];
  const pool = sport?.bookingUnit === 'LANE_SESSION';
  const quantity = pool ? swimmers : 1;

  // Hours taken by someone else since they were chosen drop out of the selection.
  const lines = (sport?.facilities ?? []).flatMap((facility) =>
    facility.hours
      .filter(
        (hour) =>
          chosen.includes(`${facility.id}|${hour.startTime}`) &&
          hour.state === 'AVAILABLE' &&
          hour.remaining >= quantity,
      )
      .map((hour) => ({ facility, hour })),
  );
  const subtotal = lines.reduce((sum, line) => sum + line.hour.price * quantity, 0);
  const depositRate = Math.max(0, ...lines.map((line) => line.hour.depositRate));

  const hold = useMutation({
    mutationFn: () =>
      bookingsApi.hold({
        date,
        slots: lines.map(({ facility, hour }) => ({
          facilityId: facility.id,
          startTime: hour.startTime,
          endTime: hour.endTime,
          quantity,
        })),
      }),
    onSuccess: (booking) => router.push(`/book/checkout/${booking.id}`),
    onError: () => queryClient.invalidateQueries({ queryKey: ['bookings', 'availability'] }),
  });

  function choose(next: { date?: string; slug?: string }) {
    if (next.date) setDate(next.date);
    if (next.slug) setSlug(next.slug);
    setChosen([]);
    hold.reset();
  }

  function toggle(key: string) {
    hold.reset();
    setChosen((keys) => {
      if (keys.includes(key)) return keys.filter((item) => item !== key);
      return keys.length < MAX_BOOKING_LINES ? [...keys, key] : keys;
    });
  }

  function review() {
    if (!session) router.push('/login');
    else hold.mutate();
  }

  const notMember = Boolean(session && session.user.role !== UserRole.MEMBER);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8">
      <PageHeader
        title={t.booking.title}
        text={t.booking.intro}
        actions={<BookingSteps current={1} />}
      />

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t.booking.date}>
        {[...new Set([...upcomingDates(7), date])].map((day) => (
          <button
            key={day}
            type="button"
            aria-pressed={day === date}
            onClick={() => choose({ date: day })}
            className="min-w-20 border border-line bg-white px-3 py-2 text-center aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            <span className="block text-xs font-bold uppercase">{names.weekday(day)}</span>
            <span className="text-xl font-semibold tabular-nums">{Number(day.slice(8))}</span>
          </button>
        ))}
      </div>

      {query.isPending && <Spinner />}
      {query.error && (
        <div className="mt-6">
          <Alert tone="error">{translate(query.error.message)}</Alert>
        </div>
      )}

      {sport && (
        <>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t.booking.sport}>
            {sports.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === sport.id}
                onClick={() => choose({ slug: item.slug })}
                className="border border-line bg-white px-4 py-2 text-sm font-semibold aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
              >
                {names.sport(item)} <span className="opacity-60">{item.facilities.length}</span>
              </button>
            ))}
          </div>

          <SportBanner sport={sport} />

          {pool && (
            <label className="mt-4 flex items-center gap-3 text-sm font-semibold">
              {t.booking.swimmers}
              <input
                type="number"
                min={1}
                max={sport.facilities[0].maxCapacity}
                value={swimmers}
                onChange={(event) =>
                  setSwimmers(Math.max(1, Math.floor(Number(event.target.value)) || 1))
                }
                className="min-h-10 w-24 border border-line bg-white px-3"
              />
            </label>
          )}

          <Legend />
          <Grid
            sport={sport}
            chosen={lines.map((l) => `${l.facility.id}|${l.hour.startTime}`)}
            quantity={quantity}
            onToggle={toggle}
          />
          <p className="mt-2 text-sm text-muted">{t.booking.gridHint}</p>

          <div
            className={`mt-4 flex flex-wrap items-center gap-x-8 gap-y-3 bg-ink px-5 py-4 text-white ${lines.length > 0 ? 'sticky bottom-0 z-10' : ''}`}
          >
            <p className="mr-auto">
              <span className="block text-xs uppercase tracking-widest text-gold">
                {t.booking.selection}
              </span>
              <span className="font-semibold">
                {lines.length === 0
                  ? t.booking.nothingSelected
                  : `${lines.length} ${t.booking.hoursUnit} · ${names.day(date)}`}
              </span>
            </p>
            <Amount label={t.booking.courtFee} value={formatVnd(subtotal)} />
            <Amount
              label={t.booking.deposit}
              value={formatVnd(Math.round(subtotal * depositRate))}
            />
            <Button
              variant="gold"
              disabled={lines.length === 0 || notMember || hold.isPending}
              onClick={review}
            >
              {session === null ? t.booking.loginToBook : t.booking.review}
            </Button>
          </div>
          <div className="mt-3 space-y-2">
            {notMember && <Alert tone="info">{t.booking.membersOnly}</Alert>}
            {hold.error && <Alert tone="error">{translate(hold.error.message)}</Alert>}
          </div>

          <FreeCourts sports={sports} />
        </>
      )}
    </div>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="block text-xs uppercase tracking-widest text-white/60">{label}</span>
      <span className="text-lg font-semibold tabular-nums">{value}</span>
    </p>
  );
}

function SportBanner({ sport }: { sport: SportAvailability }) {
  const t = useT();
  const names = useBookingNames();
  const photo = sportPhoto(sport.slug);
  const prices = sport.facilities.flatMap((f) => f.hours.map((h) => h.price)).filter(Boolean);

  return (
    <section className="mt-4 grid bg-ink text-white sm:grid-cols-[18rem_1fr]">
      {photo ? (
        <img
          src={photo}
          alt=""
          title={t.booking.photoCredit}
          className="h-44 w-full object-cover"
        />
      ) : (
        <span />
      )}
      <div className="p-5">
        <h2 className="text-2xl font-semibold uppercase">{names.sport(sport)}</h2>
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-2">
          <div>
            <dt className="text-xs uppercase tracking-widest text-white/60">{t.booking.courts}</dt>
            <dd className="text-lg font-semibold">{sport.facilities.length}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-widest text-white/60">
              {t.booking.pricePerHour}
            </dt>
            <dd className="text-lg font-semibold">
              {prices.length > 0
                ? `${formatVnd(Math.min(...prices))} – ${formatVnd(Math.max(...prices))}`
                : '—'}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function Legend() {
  const t = useT();
  const items = [
    { label: t.booking.available, style: STATE_STYLE.AVAILABLE },
    { label: t.booking.selected, style: 'border-ink bg-ink' },
    { label: t.booking.locked, style: STATE_STYLE.LOCKED },
    { label: t.booking.booked, style: STATE_STYLE.BOOKED },
    { label: t.booking.maintenance, style: STATE_STYLE.MAINTENANCE },
    { label: t.booking.tournament, style: STATE_STYLE.TOURNAMENT },
    { label: t.booking.peak, style: 'border-gold bg-gold/15' },
  ];

  return (
    <ul className="mt-4 flex flex-wrap gap-4 text-sm">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span className={`size-4 border ${item.style}`} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function Grid({
  sport,
  chosen,
  quantity,
  onToggle,
}: {
  sport: SportAvailability;
  chosen: string[];
  quantity: number;
  onToggle: (key: string) => void;
}) {
  const t = useT();
  const names = useBookingNames();
  const pool = sport.bookingUnit === 'LANE_SESSION';
  const times = [
    ...new Set(sport.facilities.flatMap((f) => f.hours.map((h) => h.startTime))),
  ].sort();

  const stateLabel = (state: SlotState) =>
    ({
      AVAILABLE: t.booking.available,
      LOCKED: t.booking.locked,
      BOOKED: t.booking.booked,
      MAINTENANCE: t.booking.maintenance,
      TOURNAMENT: t.booking.tournament,
      CLOSED: t.booking.closed,
    })[state];

  function cell(facilityId: string, court: string, time: string, hour?: HourAvailability) {
    if (!hour) return null;
    const key = `${facilityId}|${time}`;
    const selected = chosen.includes(key);
    const open = hour.state === 'AVAILABLE' && hour.remaining >= quantity;
    const style = selected
      ? 'border-ink bg-ink text-white'
      : hour.state === 'AVAILABLE' && hour.peak
        ? 'border-gold bg-gold/15 hover:border-ink'
        : STATE_STYLE[hour.state];

    return (
      <button
        type="button"
        disabled={!open}
        aria-pressed={selected}
        aria-label={`${court} ${time}: ${stateLabel(hour.state)}`}
        title={stateLabel(hour.state)}
        onClick={() => onToggle(key)}
        className={`h-12 w-16 border text-xs font-semibold tabular-nums disabled:cursor-not-allowed ${style}`}
      >
        {hour.state === 'AVAILABLE' && shortPrice(hour.price)}
        {hour.state === 'AVAILABLE' && pool && (
          <span className="block font-normal">
            {hour.remaining} {t.booking.placesLeft}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="mt-3 overflow-x-auto border border-line bg-white">
      <table className="border-separate border-spacing-1">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-[1] bg-white px-2 text-left text-xs">
              {t.booking.court}
            </th>
            {times.map((time) => (
              <th key={time} scope="col" className="text-xs font-semibold tabular-nums">
                {time}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sport.facilities.map((facility) => (
            <tr key={facility.id}>
              <th
                scope="row"
                className="sticky left-0 z-[1] whitespace-nowrap bg-white px-2 text-left text-sm"
              >
                {names.court(facility.name)}
              </th>
              {times.map((time) => (
                <td key={time}>
                  {cell(
                    facility.id,
                    names.court(facility.name),
                    time,
                    facility.hours.find((hour) => hour.startTime === time),
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** How many courts of each sport are still free, hour by hour. */
function FreeCourts({ sports }: { sports: SportAvailability[] }) {
  const t = useT();
  const names = useBookingNames();
  const times = [
    ...new Set(sports.flatMap((s) => s.facilities.flatMap((f) => f.hours.map((h) => h.startTime)))),
  ].sort();

  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold uppercase">{t.booking.freeByHour}</h2>
      <div className="mt-3 overflow-x-auto border border-line bg-white">
        <table className="w-full text-center text-sm tabular-nums">
          <thead className="border-b-2 border-ink text-xs">
            <tr>
              <th scope="col" className="px-3 py-2 text-left">
                {t.booking.sport}
              </th>
              {times.map((time) => (
                <th key={time} scope="col" className="px-2">
                  {time.slice(0, 2)}h
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sports.map((sport) => (
              <tr key={sport.id} className="border-t border-line">
                <th scope="row" className="whitespace-nowrap px-3 py-2 text-left">
                  {names.sport(sport)}
                </th>
                {times.map((time) => {
                  const free = sport.facilities.filter((f) =>
                    f.hours.some((h) => h.startTime === time && h.state === 'AVAILABLE'),
                  ).length;
                  return (
                    <td key={time} className={free === 0 ? 'text-muted' : 'font-semibold'}>
                      {free}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
