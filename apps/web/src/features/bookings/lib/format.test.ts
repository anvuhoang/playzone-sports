import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookingSlotView } from '@playzone/shared';
import { addDays, joinSlots, sportPhoto, upcomingDates } from './format';

const slot = (startTime: string, endTime: string, over: Partial<BookingSlotView> = {}) => ({
  facilityId: 'court-1',
  facilityName: 'Badminton Court 01',
  date: '2026-12-20',
  quantity: 1,
  unitPrice: 100000,
  startTime,
  endTime,
  ...over,
});

describe('booking dates and slots', () => {
  afterEach(() => vi.useRealTimers());

  it('adds days across a month end', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('lists the coming days, starting today', () => {
    vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z') });
    expect(upcomingDates(3)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  });

  it('joins hours that follow each other on one court', () => {
    const joined = joinSlots([slot('19:00', '20:00'), slot('18:00', '19:00')]);

    expect(joined).toHaveLength(1);
    expect(joined[0]).toMatchObject({
      startTime: '18:00',
      endTime: '20:00',
      hours: 2,
      amount: 200000,
    });
  });

  it('keeps gaps and other courts apart', () => {
    const joined = joinSlots([
      slot('08:00', '09:00'),
      slot('10:00', '11:00'),
      slot('09:00', '10:00', { facilityId: 'court-2', facilityName: 'Badminton Court 02' }),
    ]);

    expect(joined).toHaveLength(3);
  });

  it('has a photo for a seeded sport only', () => {
    expect(sportPhoto('badminton')).toBe('/sports/badminton.jpg');
    expect(sportPhoto('chess')).toBeNull();
  });
});
