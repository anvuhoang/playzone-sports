'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Tag } from '@/components/ui/tag';
import { sportPhoto, useBookingNames } from '@/features/bookings';
import { OpenTournament, tournamentsApi } from '@/features/tournaments/api/tournaments.api';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd, todayInVietnam } from '@/lib/format';
import { Band, Crumb, TextCards } from './parts';

/** The public tournament calendar. Entering one happens in the member's account (UC-08). */
export function EventsView() {
  const t = useT();
  const names = useBookingNames();
  const translateError = useTranslateError();
  const [filter, setFilter] = useState('');
  const open = useQuery({ queryKey: ['tournaments', 'open'], queryFn: tournamentsApi.listOpen });

  const all = [...(open.data ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const sports = [...new Map(all.map((item) => [item.sport.slug, item.sport])).values()];
  const shown = all.filter((item) => !filter || item.sport.slug === filter);
  const next = all.find((item) => item.placesLeft > 0);

  const fee = (item: OpenTournament) =>
    item.registrationFee ? formatVnd(item.registrationFee) : t.pages.freeEntry;
  const dates = (item: OpenTournament) => {
    const from = names.day(item.startDate.slice(0, 10));
    const to = names.day(item.endDate.slice(0, 10));
    return from === to ? from : `${from} - ${to}`;
  };

  return (
    <>
      <header className="grid bg-ink text-white md:grid-cols-2">
        {next && sportPhoto(next.sport.slug) && (
          <img
            src={sportPhoto(next.sport.slug)!}
            alt=""
            className="h-56 w-full object-cover md:h-full md:min-h-96"
          />
        )}
        <div className="self-center p-6 sm:p-12">
          <Crumb name={t.pages.eventsCrumb} />
          <p className="text-xs font-bold uppercase tracking-widest text-gold">
            {t.pages.nextEvent}
          </p>
          <h1 className="mt-2 text-3xl font-semibold uppercase sm:text-4xl">
            {next?.title ?? t.pages.upcoming}
          </h1>
          {next && (
            <>
              <p className="mt-3">{dates(next)}</p>
              <dl className="mt-4 flex flex-wrap gap-x-9 gap-y-3">
                {[
                  [
                    t.pages.startsIn,
                    `${Math.max(0, Math.round((Date.parse(next.startDate.slice(0, 10)) - Date.parse(todayInVietnam())) / 86_400_000))} ${t.pages.days}`,
                  ],
                  [t.pages.fee, fee(next)],
                  [t.pages.placesLeft, `${next.placesLeft} / ${next.maxParticipants}`],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[11px] font-bold uppercase tracking-widest text-gold">
                      {label}
                    </dt>
                    <dd className="text-lg font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/tournaments" className={`${buttonClass('gold')} mt-6`}>
                {t.pages.registerNow}
              </Link>
            </>
          )}
        </div>
      </header>

      <Band eyebrow={t.pages.calendar} title={t.pages.upcoming}>
        {open.error && <Alert tone="error">{translateError(open.error.message)}</Alert>}
        {open.isPending && <Spinner />}
        {open.data?.length === 0 && <p className="text-muted">{t.pages.noEvents}</p>}
        {sports.length > 0 && (
          <div className="mb-5 flex flex-wrap gap-2">
            {[{ slug: '', name: t.pages.all }, ...sports].map((sport) => (
              <button
                key={sport.slug}
                type="button"
                aria-pressed={filter === sport.slug}
                onClick={() => setFilter(sport.slug)}
                className={`min-h-9 border px-3 text-xs font-semibold ${
                  filter === sport.slug
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-white hover:border-ink'
                }`}
              >
                {sport.slug ? names.sport(sport) : sport.name}
              </button>
            ))}
          </div>
        )}
        <ul className="space-y-3">
          {shown.map((item) => {
            const taken = item.maxParticipants - item.placesLeft;
            const photo = sportPhoto(item.sport.slug);
            return (
              <li
                key={item.id}
                className="rise zoom flex flex-wrap items-center gap-5 border border-line bg-white p-4"
              >
                <div className="w-16 text-center">
                  <p className="text-3xl font-semibold leading-none">
                    {item.startDate.slice(8, 10)}
                  </p>
                  <p className="text-xs text-muted">
                    {item.startDate.slice(5, 7)}/{item.startDate.slice(0, 4)}
                  </p>
                </div>
                {photo && (
                  <div className="hidden h-24 w-40 overflow-clip sm:block">
                    <img src={photo} alt="" className="size-full object-cover" />
                  </div>
                )}
                <div className="min-w-48 flex-1">
                  <p className="text-xs font-bold uppercase tracking-widest text-gold-dark">
                    {names.sport(item.sport)}
                  </p>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="text-sm">
                    {dates(item)} · {t.pages.fee.toLowerCase()} {fee(item)}
                  </p>
                  <div className="mt-2 h-1.5 max-w-xs bg-ink/10">
                    <div
                      className="h-full bg-gold"
                      style={{ width: `${(taken / item.maxParticipants) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {taken} / {item.maxParticipants} {t.pages.registeredCount}
                  </p>
                </div>
                {item.placesLeft > 0 ? (
                  <Link href="/tournaments" className={buttonClass()}>
                    {t.pages.register}
                  </Link>
                ) : (
                  <Tag tone="muted">{t.pages.soldOut}</Tag>
                )}
              </li>
            );
          })}
        </ul>
      </Band>

      <Band eyebrow={t.pages.howToEnter} title={t.pages.threeSteps} white>
        <TextCards items={t.pages.entrySteps} numbered />
      </Band>
    </>
  );
}
