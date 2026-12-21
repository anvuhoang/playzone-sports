'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Availability } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { addDays, bookingsApi, useBookingNames } from '@/features/bookings';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd, todayInVietnam } from '@/lib/format';
import { Crumb, PAGE } from './parts';

type Sport = Availability['sports'][number];

const HOURS = Array.from({ length: 14 }, (_, index) => `${String(index + 8).padStart(2, '0')}:00`);
const INFO: Record<string, { key: SportKey; photos: string[] }> = {
  badminton: { key: 'badminton', photos: ['bad2', 'bad1', 'bad3'] },
  pickleball: { key: 'pickleball', photos: ['pic2', 'pic1'] },
  'mini-football': { key: 'miniFootball', photos: ['soc2', 'soc1', 'soc4'] },
  tennis: { key: 'tennis', photos: ['ten4', 'ten3', 'ten1'] },
  basketball: { key: 'basketball', photos: ['bas1', 'bas3', 'bas2'] },
  volleyball: { key: 'volleyball', photos: ['vol2', 'vol3', 'vol1'] },
  swimming: { key: 'swimming', photos: ['swi1', 'swi4', 'swi3'] },
};
type SportKey =
  'badminton' | 'pickleball' | 'miniFootball' | 'tennis' | 'basketball' | 'volleyball' | 'swimming';

/** The first date from `start` that is (or is not) a Saturday or Sunday. */
function nextDay(start: string, weekend: boolean) {
  let date = start;
  while ([0, 6].includes(new Date(date).getUTCDay()) !== weekend) date = addDays(date, 1);
  return date;
}

function useAvailability(date: string) {
  return useQuery({
    queryKey: ['bookings', 'availability', date],
    queryFn: () => bookingsApi.availability(date),
  });
}

/** Every sport: photos, facts, price list and the hours still free today. */
export function SportsView() {
  const t = useT();
  const names = useBookingNames();
  const translateError = useTranslateError();
  const today = todayInVietnam();
  const now = useAvailability(today);
  const weekday = useAvailability(nextDay(today, false));
  const weekend = useAvailability(nextDay(today, true));

  const sports = now.data?.sports ?? [];
  const courtCount = sports.reduce((sum, sport) => sum + sport.facilities.length, 0);

  /** Hourly price of a court tier, before and from 17:00, on the day of a response. */
  function priceRow(data: Availability | undefined, sport: Sport, tier: string) {
    const court = data?.sports
      .find((item) => item.id === sport.id)
      ?.facilities.find((item) => item.tier === tier);
    return ['09:00', '18:00'].map((time) => {
      const price = court?.hours.find((hour) => hour.startTime === time)?.price;
      return price ? formatVnd(price) : '-';
    });
  }

  return (
    <>
      <header className="bg-ink text-white">
        <div className="grid grid-cols-3 gap-0.5">
          {['bad1', 'soc2', 'swi1'].map((photo) => (
            <img
              key={photo}
              src={`/photos/${photo}.jpg`}
              alt=""
              className="h-40 w-full object-cover sm:h-72"
            />
          ))}
        </div>
        <div className={`${PAGE} py-7`}>
          <Crumb name={t.pages.sportsCrumb} />
          <h1 className="text-3xl font-semibold uppercase sm:text-4xl">{t.pages.sportsTitle}</h1>
          <p className="mt-2 text-white/80">
            {courtCount} {t.pages.sportsLead}
          </p>
        </div>
      </header>

      <div className="z-20 border-b border-line bg-white lg:sticky lg:top-16">
        <div className={`${PAGE} flex gap-2 overflow-x-auto py-2.5`}>
          {sports.map((sport) => (
            <a
              key={sport.id}
              href={`#${sport.slug}`}
              className="whitespace-nowrap rounded-full border border-line px-4 py-1.5 text-xs font-semibold hover:border-ink"
            >
              {names.sport(sport)}
            </a>
          ))}
        </div>
      </div>

      {now.error && (
        <div className={`${PAGE} py-6`}>
          <Alert tone="error">{translateError(now.error.message)}</Alert>
        </div>
      )}
      {now.isPending && <Spinner />}

      {sports.map((sport, index) => {
        const info = INFO[sport.slug];
        const copy = info && t.pages.sportInfo[info.key];
        const shared = sport.bookingUnit === 'LANE_SESSION';
        const tiers = [...new Set(sport.facilities.map((court) => court.tier))];
        const link = `/book?sport=${sport.slug}&date=${today}`;

        return (
          <section
            key={sport.id}
            id={sport.slug}
            className={`scroll-mt-32 py-10 ${index % 2 ? 'bg-white' : ''}`}
          >
            <div className={PAGE}>
              {info && (
                <div
                  className={`mb-6 grid gap-2 ${info.photos.length === 2 ? 'sm:grid-cols-[3fr_2fr]' : 'sm:grid-cols-[2fr_1fr_1fr]'}`}
                >
                  {info.photos.map((photo) => (
                    <img
                      key={photo}
                      src={`/photos/${photo}.jpg`}
                      alt={names.sport(sport)}
                      className="h-52 w-full object-cover sm:h-72"
                    />
                  ))}
                </div>
              )}
              <div className="grid gap-8 lg:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest text-gold-dark">
                    {copy && `${copy.at} · `}
                    {shared ? t.pages.onePool : `${sport.facilities.length} ${t.pages.courtsWord}`}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold uppercase">{names.sport(sport)}</h2>
                  {copy && (
                    <>
                      <p className="mt-2">{copy.text}</p>
                      <dl className="my-5 flex flex-wrap gap-x-10 gap-y-3">
                        {copy.spec.map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
                              {label}
                            </dt>
                            <dd className="text-lg font-semibold">{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <h3 className="font-semibold uppercase">{t.pages.hire}</h3>
                      <ul>
                        {copy.rent.map(([item, price]) => (
                          <li key={item} className="flex justify-between border-b border-line py-2">
                            <span>{item}</span>
                            <b>{price ? formatVnd(Number(price)) : t.pages.free}</b>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="mb-2 font-semibold uppercase">{t.pages.prices}</h3>
                  <div className="overflow-x-auto border border-line bg-white">
                    <table className="w-full text-sm">
                      <thead className="border-b border-ink text-xs uppercase text-muted">
                        <tr>
                          <th className="p-3" />
                          <th className="p-3 text-right">{t.pages.before}</th>
                          <th className="p-3 text-right">{t.pages.from}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {tiers.flatMap((tier) =>
                          [
                            [t.pages.weekdays, priceRow(weekday.data, sport, tier)] as const,
                            [t.pages.weekend, priceRow(weekend.data, sport, tier)] as const,
                          ].map(([day, prices]) => (
                            <tr key={`${tier}-${day}`}>
                              <td className="p-3">
                                {tiers.length > 1
                                  ? tier
                                  : shared
                                    ? t.pages.perSwimmer
                                    : t.pages.perHour}{' '}
                                · {day}
                              </td>
                              {prices.map((price, column) => (
                                <td key={column} className="p-3 text-right tabular-nums">
                                  {price}
                                </td>
                              ))}
                            </tr>
                          )),
                        )}
                      </tbody>
                    </table>
                  </div>

                  <h3 className="mb-2 mt-5 font-semibold uppercase">
                    {t.pages.freeToday} {names.day(today)}
                  </h3>
                  <div className="grid grid-cols-7 gap-1.5">
                    {HOURS.map((time) => {
                      const free = sport.facilities.filter((court) =>
                        court.hours.some(
                          (hour) => hour.startTime === time && hour.state === 'AVAILABLE',
                        ),
                      ).length;
                      const label = (
                        <>
                          <b className="block">{time.slice(0, 2)}</b>
                          <small className={free ? 'text-success' : 'text-muted'}>
                            {!free
                              ? t.pages.full
                              : shared
                                ? t.pages.open
                                : `${free} ${t.pages.freeCourts}`}
                          </small>
                        </>
                      );
                      const style = 'border border-line bg-white py-1.5 text-center leading-tight';
                      return free ? (
                        <Link key={time} href={link} className={`${style} hover:border-ink`}>
                          {label}
                        </Link>
                      ) : (
                        <span key={time} className={`${style} opacity-50`}>
                          {label}
                        </span>
                      );
                    })}
                  </div>
                  <Link href={link} className={`${buttonClass()} mt-4 w-full`}>
                    {t.pages.book} {names.sport(sport).toLowerCase()}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
