'use client';

import { Card } from '@/components/ui/card';
import { useT } from '@/i18n/locale-provider';

export function AdminDashboardView() {
  const t = useT();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{t.admin.title}</h1>
      <p className="mt-1 text-sm text-slate-600">{t.admin.intro}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card>
          <h2 className="font-semibold text-slate-900">{t.admin.facilitiesTitle}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.admin.facilitiesText}</p>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">{t.admin.tournamentsTitle}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.admin.tournamentsText}</p>
        </Card>

        <Card>
          <h2 className="font-semibold text-slate-900">{t.admin.reportsTitle}</h2>
          <p className="mt-1 text-sm text-slate-600">{t.admin.reportsText}</p>
        </Card>
      </div>
    </div>
  );
}
