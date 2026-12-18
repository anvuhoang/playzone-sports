'use client';

import { useT } from '@/i18n/locale-provider';
import { formatDate } from '@/lib/format';
import { BookingConflict } from '../hooks/use-conflict-form';

/** Lists the bookings a change affects, with the checkbox that lets the admin go on anyway. */
export function ConflictWarning({ conflicts }: { conflicts: BookingConflict[] }) {
  const t = useT();
  if (conflicts.length === 0) return null;

  return (
    <div role="alert" className="border-l-4 border-warning bg-warning/10 px-4 py-3 text-sm">
      <p className="font-semibold">{t.courts.conflictTitle}</p>
      <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto tabular-nums">
        {conflicts.map((conflict) => (
          <li key={`${conflict.bookingCode}-${conflict.date}-${conflict.startTime}`}>
            <span className="font-semibold">{conflict.bookingCode}</span> · {conflict.facilityCode}{' '}
            · {formatDate(conflict.date)} {conflict.startTime}–{conflict.endTime}
          </li>
        ))}
      </ul>
      <label className="mt-3 flex items-start gap-2">
        <input type="checkbox" name="confirmConflicts" className="mt-1 accent-ink" />
        {t.courts.conflictConfirm}
      </label>
    </div>
  );
}
