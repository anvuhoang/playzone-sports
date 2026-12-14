/** Cancellation and rescheduling windows (UC-05, UC-06). */
export const FREE_CHANGE_WINDOW_MS = 24 * 60 * 60 * 1000;

export type CancellationOutcome = 'RELEASE' | 'REFUND' | 'FORFEIT' | 'NOT_ALLOWED';

export function cancellationOutcome(
  status: string,
  slotStart: Date,
  now: Date,
): CancellationOutcome {
  const leadTime = slotStart.getTime() - now.getTime();
  if (leadTime <= 0) return 'NOT_ALLOWED';
  if (status === 'LOCKED') return 'RELEASE';
  if (status !== 'CONFIRMED') return 'NOT_ALLOWED';
  return leadTime >= FREE_CHANGE_WINDOW_MS ? 'REFUND' : 'FORFEIT';
}

export function canReschedule(status: string, slotStart: Date, now: Date): boolean {
  return status === 'CONFIRMED' && slotStart.getTime() - now.getTime() >= FREE_CHANGE_WINDOW_MS;
}
