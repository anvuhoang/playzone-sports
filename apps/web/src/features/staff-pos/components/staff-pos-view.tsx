import { Card } from '@/components/ui/card';

export function StaffPosView() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Front-Desk Operations &amp; POS</h1>
      <p className="mt-1 text-sm text-slate-600">
        Manage walk-in reservations, customer check-in/out, equipment rentals, and refreshments.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card>
          <h2 className="font-semibold text-slate-900">Walk-in Reservation</h2>
          <p className="mt-1 text-sm text-slate-600">
            Book available courts or pool sessions directly on the unified schedule.
          </p>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Check-in &amp; Counter Add-ons</h2>
          <p className="mt-1 text-sm text-slate-600">
            Verify customer arrival and attach rental gear or beverages to active bookings.
          </p>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">Check-out &amp; Settlement</h2>
          <p className="mt-1 text-sm text-slate-600">
            Settle remaining balance, issue final receipt, and credit loyalty points.
          </p>
        </Card>
      </div>
    </div>
  );
}
