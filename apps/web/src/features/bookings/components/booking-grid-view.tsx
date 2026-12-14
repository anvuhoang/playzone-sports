'use client';

import { Card } from '@/components/ui/card';
import { useT } from '@/i18n/locale-provider';

const SLOT_LEGEND = [
  { label: 'available' as const, color: 'border-success bg-success/10 text-success' },
  { label: 'locked' as const, color: 'border-warning bg-warning/10 text-warning' },
  { label: 'booked' as const, color: 'bg-slate-200 text-ink border-line' },
  { label: 'maintenance' as const, color: 'border-danger bg-danger/10 text-danger' },
  { label: 'tournament' as const, color: 'border-gold bg-gold/20 text-gold-dark' },
];

export function BookingGridView() {
  const t = useT();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t.booking.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.booking.intro}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SLOT_LEGEND.map((item) => (
            <span key={item.label} className={`border px-3 py-1 text-xs font-medium ${item.color}`}>
              {t.booking[item.label]}
            </span>
          ))}
        </div>
      </div>

      <Card className="mt-6">
        <p className="text-sm text-muted">{t.booking.gridPlaceholder}</p>
      </Card>
    </div>
  );
}
