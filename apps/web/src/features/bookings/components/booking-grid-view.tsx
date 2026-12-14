import { Card } from '@/components/ui/card';

const SLOT_LEGEND = [
  { label: 'Available', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { label: 'Locked', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { label: 'Booked', color: 'bg-slate-200 text-slate-700 border-slate-300' },
  { label: 'Maintenance', color: 'bg-rose-100 text-rose-800 border-rose-200' },
  { label: 'Tournament', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
];

export function BookingGridView() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Facility Availability &amp; Booking</h1>
          <p className="mt-1 text-sm text-slate-600">
            Select a sport, date, and time slot to lock your reservation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SLOT_LEGEND.map((item) => (
            <span
              key={item.label}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${item.color}`}
            >
              {item.label}
            </span>
          ))}
        </div>
      </div>

      <Card className="mt-6">
        <p className="text-sm text-slate-600">
          Real-time court &amp; swimming lane time-slot grid container.
        </p>
      </Card>
    </div>
  );
}
