import {
  datesBetween,
  dayTypeOf,
  localToday,
  parseBookingDate,
  slotStartAt,
  splitIntoHours,
} from './time';

describe('time rules', () => {
  it('treats Saturday and Sunday as weekend', () => {
    expect(dayTypeOf('2026-12-18')).toBe('WEEKDAY');
    expect(dayTypeOf('2026-12-19')).toBe('WEEKEND');
    expect(dayTypeOf('2026-12-20')).toBe('WEEKEND');
  });

  it('reads slot times as UTC+7', () => {
    expect(slotStartAt('2026-12-18', '06:00').toISOString()).toBe('2026-12-17T23:00:00.000Z');
  });

  it('rejects dates that do not exist', () => {
    expect(() => parseBookingDate('2026-02-31')).toThrow(RangeError);
  });

  it('starts a new day at midnight in Vietnam, not in UTC', () => {
    expect(localToday(new Date('2026-12-17T16:59:00Z'))).toBe('2026-12-17');
    expect(localToday(new Date('2026-12-17T17:00:00Z'))).toBe('2026-12-18');
  });

  it('lists the dates of a period, both ends included', () => {
    const dates = datesBetween('2026-12-30', '2027-01-01', 3);
    expect(dates.map((date) => date.toISOString().slice(0, 10))).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
    expect(() => datesBetween('2026-12-30', '2027-01-02', 3)).toThrow(RangeError);
    expect(() => datesBetween('2026-12-30', '2026-12-29', 3)).toThrow(RangeError);
  });

  it('splits a range into hourly slots', () => {
    expect(splitIntoHours({ startTime: '16:00', endTime: '18:00' })).toEqual([
      { startTime: '16:00', endTime: '17:00' },
      { startTime: '17:00', endTime: '18:00' },
    ]);
    expect(() => splitIntoHours({ startTime: '16:30', endTime: '17:30' })).toThrow(RangeError);
    expect(() => splitIntoHours({ startTime: '18:00', endTime: '17:00' })).toThrow(RangeError);
  });
});
