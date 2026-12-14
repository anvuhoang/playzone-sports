import Link from 'next/link';

const SPORTS = [
  'Badminton',
  'Pickleball',
  'Mini-football',
  'Tennis',
  'Basketball',
  'Volleyball',
  'Swimming',
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
        <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
          Multi-Sport Facility Platform
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Real-time Court &amp; Swimming Lane Reservations
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Unified online booking, front-desk counter POS, membership loyalty rewards, and tournament
          court scheduling across seven sports.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/book"
            className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Check Availability
          </Link>
          <Link
            href="/register"
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Become a Member
          </Link>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-slate-800">Supported Sports</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {SPORTS.map((sport) => (
            <div
              key={sport}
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
          <h3 className="text-lg font-semibold text-slate-900">Customer Portal</h3>
          <p className="mt-2 text-sm text-slate-600">
            Live slot grid, temporary slot lock, online deposit, rescheduling, loyalty &amp; events.
          </p>
        </Link>

        <Link
          href="/pos"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-400"
        >
          <h3 className="text-lg font-semibold text-slate-900">Staff Front-Desk POS</h3>
          <p className="mt-2 text-sm text-slate-600">
            Walk-in reservations, check-in/out, equipment rentals, beverages, and settlement.
          </p>
        </Link>

        <Link
          href="/dashboard"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-emerald-400"
        >
          <h3 className="text-lg font-semibold text-slate-900">Admin Console</h3>
          <p className="mt-2 text-sm text-slate-600">
            Facilities, maintenance blocks, dynamic pricing, tournament bulk-blocking &amp; reports.
          </p>
        </Link>
      </section>
    </div>
  );
}
