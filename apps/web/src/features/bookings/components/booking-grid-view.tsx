'use client';

import { Card } from '@/components/ui/card';
import { useT } from '@/i18n/locale-provider';

const SLOT_LEGEND = [
  { label: 'available' as const, color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { label: 'locked' as const, color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { label: 'booked' as const, color: 'bg-slate-200 text-slate-700 border-slate-300' },
  { label: 'maintenance' as const, color: 'bg-rose-100 text-rose-800 border-rose-200' },
  { label: 'tournament' as const, color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
];

export function BookingGridView() {
  const t = useT();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.booking.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.booking.intro}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SLOT_LEGEND.map((item) => (
            <span
              key={item.label}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${item.color}`}
            >
              {t.booking[item.label]}
            </span>
          ))}
        </div>
      </div>

      <Card className="mt-6">
        <p className="text-sm text-slate-600">{t.booking.gridPlaceholder}</p>
      </Card>
    </div>
  );
}
