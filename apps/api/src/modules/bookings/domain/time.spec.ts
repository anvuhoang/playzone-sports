import { dayTypeOf, parseBookingDate, slotStartAt, splitIntoHours } from './time';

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

  it('splits a range into hourly slots', () => {
    expect(splitIntoHours({ startTime: '16:00', endTime: '18:00' })).toEqual([
      { startTime: '16:00', endTime: '17:00' },
      { startTime: '17:00', endTime: '18:00' },
    ]);
    expect(() => splitIntoHours({ startTime: '16:30', endTime: '17:30' })).toThrow(RangeError);
    expect(() => splitIntoHours({ startTime: '18:00', endTime: '17:00' })).toThrow(RangeError);
  });
});
