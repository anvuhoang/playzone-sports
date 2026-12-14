'use client';

import Link from 'next/link';
import { useT } from '@/i18n/locale-provider';

export default function HomePage() {
  const t = useT();

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
        <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          {t.home.badge}
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          {t.home.title}
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600">{t.home.intro}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/book"
            className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            {t.home.checkAvailability}
          </Link>
          <Link
            href="/register"
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            {t.home.becomeMember}
          </Link>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-slate-800">{t.home.supportedSports}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {Object.entries(t.sports).map(([key, sport]) => (
            <div
              key={key}
              className="rounded-xl border border-slate-200 bg-white p-4 text-center text-sm font-medium text-slate-700 shadow-xs"
            >
              {sport}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-6 md:grid-cols-3">
        <Link
          href="/book"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-400"
        >
          <h3 className="text-lg font-semibold text-slate-900">{t.home.customerTitle}</h3>
          <p className="mt-2 text-sm text-slate-600">{t.home.customerText}</p>
        </Link>

        <Link
          href="/pos"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-400"
        >
          <h3 className="text-lg font-semibold text-slate-900">{t.home.staffTitle}</h3>
          <p className="mt-2 text-sm text-slate-600">{t.home.staffText}</p>
        </Link>

        <Link
          href="/dashboard"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-400"
        >
          <h3 className="text-lg font-semibold text-slate-900">{t.home.adminTitle}</h3>
          <p className="mt-2 text-sm text-slate-600">{t.home.adminText}</p>
        </Link>
      </section>
    </div>
  );
}
