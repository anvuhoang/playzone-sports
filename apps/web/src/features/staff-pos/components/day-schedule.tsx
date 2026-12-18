'use client';

import { Availability, HourAvailability } from '@playzone/shared';
import { useBookingNames } from '@/features/bookings';
import { useT } from '@/i18n/locale-provider';
import { PosBookingDto } from '../api/staff-pos.api';

type Sport = Availability['sports'][number];

interface DayScheduleProps {
  sports: Sport[];
  sport: Sport;
  date: string;
  /** Today's bookings, to name the taken hours. */
  bookings: PosBookingDto[];
  onSport: (sportId: string) => void;
  onPick: (facilityId: string, hour: HourAvailability) => void;
}

const BOOKING_TONES: Record<string, string> = {
  CHECKED_IN: 'border-ink bg-ink text-white',
  CONFIRMED: 'border-gold bg-gold/40',
  LOCKED: 'border-gold border-dashed bg-gold/15',
  COMPLETED: 'border-line bg-stone text-muted',
};

/** A booking's hours on one court; hours that follow each other become one block. */
function blocksOf(bookings: PosBookingDto[], facilityId: string, date: string) {
  return bookings.flatMap((booking) => {
    if (!(booking.status in BOOKING_TONES)) return [];
    const blocks: { startTime: string; endTime: string }[] = [];
    const slots = booking.slots
      .filter((slot) => slot.facility.id === facilityId && slot.bookingDate.startsWith(date))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    for (const { startTime, endTime } of slots) {
      const last = blocks[blocks.length - 1];
      if (last?.endTime === startTime) last.endTime = endTime;
      else blocks.push({ startTime, endTime });
    }
    return blocks.map((slot) => ({ booking, slot }));
  });
}

/** UC-09: every court of one sport, hour by hour, for today. */
export function DaySchedule({ sports, sport, date, bookings, onSport, onPick }: DayScheduleProps) {
  const t = useT();
  const names = useBookingNames();
  const hours = [
    ...new Set(sport.facilities.flatMap((facility) => facility.hours.map((h) => h.startTime))),
  ].sort();
  // Several people share a pool lane, so it shows places left instead of one name.
  const shared = sport.bookingUnit === 'LANE_SESSION';

  return (
    <section className="min-w-0 border border-line bg-white p-5">
      <h2 className="text-lg font-semibold uppercase">{t.pos.schedule}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {sports.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === sport.id}
            onClick={() => onSport(item.id)}
            className={`min-h-9 border px-3 text-xs font-semibold ${
              item.id === sport.id ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink'
            }`}
          >
            {names.sport(item)}
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto">
        <div
          className="grid min-w-[760px] gap-0.5 text-[11px]"
          style={{ gridTemplateColumns: `64px repeat(${hours.length}, minmax(0, 1fr))` }}
        >
          <span />
          {hours.map((hour) => (
            <span key={hour} className="pb-1 text-center text-muted">
              {Number(hour.slice(0, 2))}h
            </span>
          ))}

          {sport.facilities.map((facility, row) => {
            const taken = shared ? [] : blocksOf(bookings, facility.id, date);
            const line = row + 2;

            return (
              <div key={facility.id} className="contents">
                <span
                  className="self-center truncate font-semibold"
                  style={{ gridRow: line, gridColumn: 1 }}
                >
                  {names.court(facility.name)}
                </span>
                {facility.hours.map((hour) => {
                  const column = hours.indexOf(hour.startTime) + 2;
                  const covered = taken.some(
                    ({ slot }) => slot.startTime < hour.endTime && slot.endTime > hour.startTime,
                  );
                  if (covered) return null;
                  const free = hour.state === 'AVAILABLE';
                  return (
                    <button
                      key={hour.startTime}
                      type="button"
                      disabled={!free}
                      aria-label={`${names.court(facility.name)} ${hour.startTime}`}
                      onClick={() => onPick(facility.id, hour)}
                      className={`h-9 border border-line ${free ? 'hover:border-ink hover:bg-gold/20' : 'bg-stone'}`}
                      style={{ gridRow: line, gridColumn: column }}
                    >
                      {shared && free ? hour.remaining : ''}
                    </button>
                  );
                })}
                {taken.map(({ booking, slot }) => {
                  const from = hours.findIndex((hour) => hour >= slot.startTime);
                  const until = hours.filter((hour) => hour < slot.endTime).length;
                  const name = booking.customer?.fullName ?? booking.walkInName ?? t.pos.guest;
                  return (
                    <span
                      key={`${booking.id}-${slot.startTime}`}
                      title={`${name} · ${slot.startTime} – ${slot.endTime}`}
                      className={`flex h-9 min-w-0 items-center border px-1.5 font-semibold ${BOOKING_TONES[booking.status]}`}
                      style={{ gridRow: line, gridColumn: `${from + 2} / ${until + 2}` }}
                    >
                      <span className="truncate">{name}</span>
                    </span>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">{t.pos.scheduleHint}</p>
    </section>
  );
}
