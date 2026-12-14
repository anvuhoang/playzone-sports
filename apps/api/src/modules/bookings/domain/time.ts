/** All dates and "HH:mm" times are local to the complex (Asia/Ho_Chi_Minh, UTC+7, no DST). */
const UTC_OFFSET = '+07:00';

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function toTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Converts "YYYY-MM-DD" to the value stored in a @db.Date column. Rejects dates like 2026-02-31. */
export function parseBookingDate(date: string): Date {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Invalid calendar date: ${date}`);
  }
  return parsed;
}

export function dayTypeOf(date: string): 'WEEKDAY' | 'WEEKEND' {
  const day = parseBookingDate(date).getUTCDay();
  return day === 0 || day === 6 ? 'WEEKEND' : 'WEEKDAY';
}

export function slotStartAt(date: string, time: string): Date {
  return new Date(`${date}T${time}:00${UTC_OFFSET}`);
}

export interface TimeRange {
  startTime: string;
  endTime: string;
}

/** Splits a range into the 1-hour slots that are priced and capacity-checked separately. */
export function splitIntoHours({ startTime, endTime }: TimeRange): TimeRange[] {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (!(end > start) || start % 60 !== 0 || end % 60 !== 0) {
    throw new RangeError('Slots must start and end on the hour, with end after start');
  }

  const slots: TimeRange[] = [];
  for (let minute = start; minute < end; minute += 60) {
    slots.push({ startTime: toTime(minute), endTime: toTime(minute + 60) });
  }
  return slots;
}
