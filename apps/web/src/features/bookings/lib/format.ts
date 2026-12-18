'use client';

import { BookingSlotView, SportSummary } from '@playzone/shared';
import { useLocale, useT } from '@/i18n/locale-provider';
import { todayInVietnam } from '@/lib/format';

const SPORT_KEYS = {
  badminton: 'badminton',
  pickleball: 'pickleball',
  'mini-football': 'miniFootball',
  tennis: 'tennis',
  basketball: 'basketball',
  volleyball: 'volleyball',
  swimming: 'swimming',
} as const;

/** The photo of a seeded sport; a sport the admin adds later has none. */
export function sportPhoto(slug: string): string | null {
  return slug in SPORT_KEYS ? `/sports/${slug}.jpg` : null;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** The next `count` calendar dates at the complex, starting today. */
export function upcomingDates(count: number): string[] {
  const today = todayInVietnam();
  return Array.from({ length: count }, (_, index) => addDays(today, index));
}

/** Slot lines that follow each other on one court, joined into one. */
export function joinSlots(slots: BookingSlotView[]) {
  const sorted = [...slots].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.facilityName.localeCompare(b.facilityName) ||
      a.startTime.localeCompare(b.startTime),
  );
  const joined: (BookingSlotView & { amount: number; hours: number })[] = [];
  for (const slot of sorted) {
    const hours = Number(slot.endTime.slice(0, 2)) - Number(slot.startTime.slice(0, 2));
    const amount = slot.unitPrice * slot.quantity * hours;
    const last = joined[joined.length - 1];
    if (
      last &&
      last.facilityId === slot.facilityId &&
      last.date === slot.date &&
      last.quantity === slot.quantity &&
      last.endTime === slot.startTime
    ) {
      last.endTime = slot.endTime;
      last.amount += amount;
      last.hours += hours;
    } else {
      joined.push({ ...slot, amount, hours });
    }
  }
  return joined;
}

/** Sport, court and day names in the current language. */
export function useBookingNames() {
  const t = useT();
  const { locale } = useLocale();

  return {
    sport(sport: Pick<SportSummary, 'slug' | 'name'>): string {
      const key = SPORT_KEYS[sport.slug as keyof typeof SPORT_KEYS];
      return key ? t.sports[key] : sport.name;
    },
    /** Seeded courts are named "Badminton Court 01"; other names are shown as typed. */
    court(name: string): string {
      const match = /(Court|Pitch) 0*(\w+)$/.exec(name);
      if (match) return `${t.booking.court} ${match[2]}`;
      return /Pool/.test(name) ? t.booking.pool : name;
    },
    weekday(date: string): string {
      return t.booking.weekdays[new Date(date).getUTCDay()];
    },
    /** "T3 15/12" */
    day(date: string): string {
      const [, month, day] = date.split('-');
      return `${t.booking.weekdays[new Date(date).getUTCDay()]} ${day}/${month}`;
    },
    tier(name: string): string {
      return (t.booking.tiers as Record<string, string>)[name] ?? name;
    },
    locale,
  };
}
