import { formatDate } from '@/lib/format';

export function DateRange({ startDate, endDate }: { startDate: string; endDate: string }) {
  const start = formatDate(startDate);
  const end = formatDate(endDate);
  return (
    <span className="whitespace-nowrap tabular-nums">
      {start === end ? start : `${start} – ${end}`}
    </span>
  );
}
