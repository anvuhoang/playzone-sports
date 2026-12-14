'use client';

import { Card } from '@/components/ui/card';
import { useT } from '@/i18n/locale-provider';

export function AdminDashboardView() {
  const t = useT();

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-ink">{t.admin.title}</h1>
      <p className="mt-1 text-sm text-muted">{t.admin.intro}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card>
          <h2 className="font-semibold text-ink">{t.admin.facilitiesTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.admin.facilitiesText}</p>
        </Card>

        <Card>
          <h2 className="font-semibold text-ink">{t.admin.tournamentsTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.admin.tournamentsText}</p>
        </Card>

        <Card>
          <h2 className="font-semibold text-ink">{t.admin.reportsTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.admin.reportsText}</p>
        </Card>
      </div>
    </div>
  );
}
