'use client';

import { useT } from '@/i18n/locale-provider';

export function Spinner({ label }: { label?: string }) {
  const t = useT();

  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-sm text-muted">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-gold" />
      {label ?? t.common.loading}
    </div>
  );
}
