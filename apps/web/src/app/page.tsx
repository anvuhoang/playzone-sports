'use client';

import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { useT } from '@/i18n/locale-provider';

export default function HomePage() {
  const t = useT();

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <section className="bg-ink p-8 text-white sm:p-12">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          {t.home.badge}
        </span>
        <h1 className="mt-3 max-w-3xl text-3xl font-semibold uppercase sm:text-5xl">
          {t.home.title}
        </h1>
        <p className="mt-4 max-w-2xl text-white/75">{t.home.intro}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/book" className={buttonClass('gold')}>
            {t.home.checkAvailability}
          </Link>
          <Link href="/register" className={buttonClass('light')}>
            {t.home.becomeMember}
          </Link>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-ink">{t.home.supportedSports}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {Object.entries(t.sports).map(([key, sport]) => (
            <div
              key={key}
              className="border border-line bg-white p-4 text-center text-sm font-medium text-ink"
            >
              {sport}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-3">
        <Link href="/book" className="border border-line bg-white p-6 transition hover:border-ink">
          <h3 className="text-lg font-semibold text-ink">{t.home.customerTitle}</h3>
          <p className="mt-2 text-sm text-muted">{t.home.customerText}</p>
        </Link>

        <Link href="/pos" className="border border-line bg-white p-6 transition hover:border-ink">
          <h3 className="text-lg font-semibold text-ink">{t.home.staffTitle}</h3>
          <p className="mt-2 text-sm text-muted">{t.home.staffText}</p>
        </Link>

        <Link
          href="/dashboard"
          className="border border-line bg-white p-6 transition hover:border-ink"
        >
          <h3 className="text-lg font-semibold text-ink">{t.home.adminTitle}</h3>
          <p className="mt-2 text-sm text-muted">{t.home.adminText}</p>
        </Link>
      </section>
    </div>
  );
}
