'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { apiFetch } from '@/lib/api';
import { formatVnd } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Band, Crumb, PAGE, TextCards } from './parts';

interface Tier {
  id: string;
  name: string;
  minPoints: number;
  discountPercent: number;
  pointMultiplier: number;
}

/** What membership gives, from the tiers the admin has set (UC-17). */
export function ClubView() {
  const t = useT();
  const translateError = useTranslateError();
  const user = useSession()?.user;
  const [spend, setSpend] = useState(1_200_000);
  const tiers = useQuery({
    queryKey: ['loyalty', 'tiers'],
    queryFn: () => apiFetch<Tier[]>('/loyalty/tiers'),
  });

  const list = tiers.data ?? [];
  const tierName = (name: string) => (t.booking.tiers as Record<string, string>)[name] ?? name;
  // Month by month, because a higher tier earns points faster (UC-07).
  const tierAt = (points: number) => [...list].reverse().find((tier) => points >= tier.minPoints);
  let points = 0;
  let saved = 0;
  for (let month = 0; month < 12; month += 1) {
    const tier = tierAt(points);
    saved += (spend * (tier?.discountPercent ?? 0)) / 100;
    points += Math.floor((spend / 10_000) * (tier?.pointMultiplier ?? 1));
  }
  const reached = tierAt(points);
  const results = reached
    ? [
        [t.pages.perMonth, formatVnd(spend)],
        [t.pages.tierAfter, tierName(reached.name)],
        [t.pages.saved, formatVnd(saved)],
        [t.pages.pointsYear, points.toLocaleString('vi-VN')],
      ]
    : [];

  return (
    <>
      <header className="bg-ink text-white">
        <div className={`${PAGE} flex flex-wrap items-center justify-between gap-9 py-12`}>
          <div>
            <Crumb name={t.pages.clubCrumb} />
            <h1 className="text-4xl font-semibold uppercase sm:text-5xl">{t.pages.clubTitle}</h1>
            <p className="mt-3">{t.pages.clubLead}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {!user && (
                <Link href="/register" className={buttonClass('gold')}>
                  {t.pages.join}
                </Link>
              )}
              <Link href="/membership" className={buttonClass('light')}>
                {t.pages.myCard}
              </Link>
            </div>
          </div>
          <div className="flex aspect-[1.6] w-full max-w-sm rotate-3 flex-col justify-between bg-gradient-to-br from-ink via-gold-dark/60 to-gold-dark p-6 shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.3em]">PlayZone Club</p>
            <p className="text-4xl font-extrabold uppercase italic">
              {tierName(list[2]?.name ?? 'Gold')}
            </p>
            <p className="text-sm font-bold uppercase tracking-widest">
              {user?.fullName ?? t.pages.clubMember}
            </p>
          </div>
        </div>
      </header>

      <Band eyebrow={t.pages.tiers} title={t.pages.tiersTitle}>
        {tiers.error && <Alert tone="error">{translateError(tiers.error.message)}</Alert>}
        {tiers.isPending && <Spinner />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((tier, index) => (
            <div
              key={tier.id}
              className={`topline border border-line bg-white p-5 ${index === 2 ? 'border-t-4 border-t-gold' : ''}`}
            >
              <h3 className="font-semibold">{tierName(tier.name)}</h3>
              <p className="text-5xl font-semibold">{tier.discountPercent}%</p>
              <p className="text-xs text-muted">{t.pages.offFees}</p>
              <ul className="mt-4 list-disc space-y-1 pl-4 text-sm">
                <li>
                  {tier.minPoints
                    ? `${t.pages.fromPoints} ${tier.minPoints.toLocaleString('vi-VN')} ${t.pages.pointsWord}`
                    : t.pages.onRegistration}
                </li>
                <li>
                  {t.pages.pointsTimes}
                  {tier.pointMultiplier}
                </li>
                <li>{t.pages.perks[index]}</li>
              </ul>
            </div>
          ))}
        </div>
      </Band>

      <Band eyebrow={t.pages.calculator} title={t.pages.calcTitle} white>
        <div className="border border-line bg-stone p-6">
          <label className="block font-semibold">
            {t.pages.monthly}
            <input
              type="range"
              min={200_000}
              max={4_000_000}
              step={100_000}
              value={spend}
              onChange={(event) => setSpend(Number(event.target.value))}
              className="mt-3 block w-full accent-gold-dark"
            />
          </label>
          <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
            {results.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
                  {label}
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Band>

      <Band eyebrow={t.pages.rewards} title={t.pages.howPoints}>
        <TextCards items={t.pages.pointRules} numbered />
      </Band>

      <Band eyebrow={t.pages.questions} title={t.pages.aboutClub} white>
        {t.pages.clubFaq.map(([question, answer]) => (
          <details key={question} className="accordion border-b border-line py-4">
            <summary className="cursor-pointer font-semibold">{question}</summary>
            <p className="mt-2">{answer}</p>
          </details>
        ))}
      </Band>
    </>
  );
}
