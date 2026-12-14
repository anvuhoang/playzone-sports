'use client';

import { Card } from '@/components/ui/card';
import { useT } from '@/i18n/locale-provider';

export function StaffPosView() {
  const t = useT();

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-ink">{t.pos.title}</h1>
      <p className="mt-1 text-sm text-muted">{t.pos.intro}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card>
          <h2 className="font-semibold text-ink">{t.pos.walkInTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.pos.walkInText}</p>
        </Card>

        <Card>
          <h2 className="font-semibold text-ink">{t.pos.checkInTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.pos.checkInText}</p>
        </Card>

        <Card>
          <h2 className="font-semibold text-ink">{t.pos.checkOutTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.pos.checkOutText}</p>
        </Card>
      </div>
    </div>
  );
}
