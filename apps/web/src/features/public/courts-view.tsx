'use client';

import Link from 'next/link';
import { MouseEvent, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Tag } from '@/components/ui/tag';
import { bookingsApi, sportPhoto, useBookingNames } from '@/features/bookings';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { todayInVietnam } from '@/lib/format';
import { PLAN_MARKUP, PLAN_VIEW_BOX } from './court-plan';
import { Band, Crumb, PAGE, TextCards } from './parts';

/** The design names sports in English on the plan's clickable courts. */
const PLAN_NAMES: Record<string, string> = {
  badminton: 'Badminton',
  pickleball: 'Pickleball',
  'mini-football': 'Mini-football',
  tennis: 'Tennis',
  basketball: 'Basketball',
  volleyball: 'Volleyball',
  swimming: 'Swimming',
};

/** The plan of the complex and what each court is doing this hour. */
export function CourtsView() {
  const t = useT();
  const names = useBookingNames();
  const translateError = useTranslateError();
  const today = todayInVietnam();
  const [picked, setPicked] = useState('');
  const plan = useRef<SVGSVGElement>(null);

  const availability = useQuery({
    queryKey: ['bookings', 'availability', today],
    queryFn: () => bookingsApi.availability(today),
  });
  const sports = availability.data?.sports ?? [];
  const chosen = sports.find((sport) => sport.slug === picked);
  const hourNow = `${new Date(Date.now() + 7 * 3_600_000).toISOString().slice(11, 13)}:00`;

  // The plan is drawn in English; other languages replace its labels.
  const markup = t.pages.planLabels.reduce(
    (svg, [from, to]) => svg.replace(`>${from}<`, `>${to}<`),
    PLAN_MARKUP,
  );

  useEffect(() => {
    plan.current?.querySelectorAll('.pl').forEach((court) => {
      court.classList.toggle('on', court.getAttribute('data-s') === PLAN_NAMES[picked]);
    });

    const first = plan.current?.querySelector('.pl.on');
    const box = plan.current?.parentElement;
    if (first && box && box.scrollWidth > box.clientWidth) {
      const left = first.getBoundingClientRect().left - box.getBoundingClientRect().left - 40;
      box.scrollBy({ left, behavior: 'smooth' });
    }
  }, [picked, markup]);

  function pickFromPlan(event: MouseEvent) {
    const name = (event.target as Element).closest('.pl')?.getAttribute('data-s');
    const slug = Object.keys(PLAN_NAMES).find((key) => PLAN_NAMES[key] === name);
    if (slug) setPicked(slug);
  }

  return (
    <>
      <div className="bg-ink pb-10 text-white">
        <div className={`${PAGE} py-7`}>
          <Crumb name={t.pages.map} />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-3xl font-semibold uppercase">{t.pages.mapTitle}</h1>
            <p>{t.pages.address}</p>
          </div>
        </div>
        <div className={`${PAGE} grid items-start gap-8 lg:grid-cols-[220px_minmax(0,1fr)]`}>
          <ul className="grid grid-cols-2 gap-x-4 lg:grid-cols-1">
            {sports.map((sport) => (
              <li key={sport.id} className="border-t border-white/15">
                <button
                  type="button"
                  aria-pressed={sport.slug === picked}
                  onClick={() => setPicked(sport.slug)}
                  className={`flex w-full justify-between gap-3 border-l-2 py-3 pl-3 text-left ${
                    sport.slug === picked
                      ? 'border-gold text-gold'
                      : 'border-transparent hover:border-gold'
                  }`}
                >
                  <span>
                    <b className="block text-sm uppercase tracking-wide">{names.sport(sport)}</b>
                    <small className="text-white/60">
                      {
                        t.pages.places[
                          (sport.slug === 'mini-football'
                            ? 'miniFootball'
                            : sport.slug) as keyof typeof t.pages.places
                        ]
                      }
                    </small>
                  </span>
                  <span className="text-xs text-white/70">
                    {sport.facilities.length} {t.pages.courtsWord}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="min-w-0">
            <div className="overflow-x-auto border border-white/15 p-3">
              <svg
                ref={plan}
                viewBox={PLAN_VIEW_BOX}
                role="img"
                aria-label={t.pages.mapTitle}
                onClick={pickFromPlan}
                className="court-plan"
                dangerouslySetInnerHTML={{ __html: markup }}
              />
            </div>
            <div className="flex min-h-20 flex-wrap items-center justify-between gap-4 pt-3">
              <p className="font-semibold">{chosen ? names.sport(chosen) : t.pages.chooseOnPlan}</p>
              {chosen && (
                <Link href={`/book?sport=${chosen.slug}`} className={buttonClass('gold')}>
                  {t.pages.seeHours}
                </Link>
              )}
            </div>
          </div>
        </div>
        <dl className={`${PAGE} mt-8`}>
          <div className="grid gap-6 border-t border-white/15 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {t.pages.visit.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-bold uppercase tracking-widest text-gold">{label}</dt>
                <dd className="mt-2 text-sm">{value}</dd>
              </div>
            ))}
          </div>
        </dl>
      </div>

      <Band eyebrow={`${t.pages.now}, ${hourNow}`} title={t.pages.courtByCourt}>
        {availability.error && (
          <Alert tone="error">{translateError(availability.error.message)}</Alert>
        )}
        {availability.isPending && <Spinner />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sports.map((sport) => {
            const photo = sportPhoto(sport.slug);
            return (
              <div key={sport.id} className="border border-line bg-white">
                {photo && <img src={photo} alt="" className="h-28 w-full object-cover" />}
                <div className="p-4">
                  <h3 className="font-semibold">{names.sport(sport)}</h3>
                  <ul className="mt-2">
                    {sport.facilities.map((court) => {
                      const state = court.hours.find((hour) => hour.startTime === hourNow)?.state;
                      // A court that has started is closed for booking but still stands empty.
                      const taken = state === 'BOOKED' || state === 'TOURNAMENT';
                      const shut = !state || state === 'MAINTENANCE';
                      return (
                        <li
                          key={court.id}
                          className="flex items-center justify-between border-b border-line py-1.5 text-sm"
                        >
                          <span>{names.court(court.name)}</span>
                          <Tag tone={taken ? 'solid' : shut ? 'muted' : 'success'}>
                            {taken ? t.pages.playing : shut ? t.pages.unavailable : t.pages.vacant}
                          </Tag>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </Band>

      <Band eyebrow={t.pages.onSite} title={t.pages.around} white>
        <TextCards items={t.pages.amenities} />
      </Band>
      <Band eyebrow={t.pages.gettingHere} title={t.pages.findUs}>
        <TextCards items={t.pages.routes} />
      </Band>
    </>
  );
}
