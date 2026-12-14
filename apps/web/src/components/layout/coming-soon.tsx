'use client';

import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { useT } from '@/i18n/locale-provider';
import type { Dictionary } from '@/i18n/en';

/**
 * Stands in for a screen that is not built yet. Replace the whole page with the feature's view;
 * the menu entry and the layout are already in place.
 */
export function ComingSoon({ screen }: { screen: keyof Dictionary['screens'] }) {
  const t = useT();

  return (
    <>
      <PageHeader title={t.screens[screen]} />
      <Card>
        <p className="text-sm text-muted">{t.common.comingSoon}</p>
      </Card>
    </>
  );
}
