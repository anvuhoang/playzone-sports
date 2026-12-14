import { canReschedule, cancellationOutcome } from './policy';

const now = new Date('2026-12-10T10:00:00Z');
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

describe('cancellation and rescheduling windows', () => {
  it('refunds at 24 hours or more and forfeits below that', () => {
    expect(cancellationOutcome('CONFIRMED', hoursFromNow(24), now)).toBe('REFUND');
    expect(cancellationOutcome('CONFIRMED', hoursFromNow(23.9), now)).toBe('FORFEIT');
  });

  it('releases an unpaid hold without money movement', () => {
    expect(cancellationOutcome('LOCKED', hoursFromNow(1), now)).toBe('RELEASE');
  });

  it('refuses once the slot has started or the booking is closed', () => {
    expect(cancellationOutcome('CONFIRMED', hoursFromNow(0), now)).toBe('NOT_ALLOWED');
    expect(cancellationOutcome('COMPLETED', hoursFromNow(48), now)).toBe('NOT_ALLOWED');
  });

  it('allows rescheduling only for confirmed bookings 24 hours ahead', () => {
    expect(canReschedule('CONFIRMED', hoursFromNow(24), now)).toBe(true);
    expect(canReschedule('CONFIRMED', hoursFromNow(23), now)).toBe(false);
    expect(canReschedule('LOCKED', hoursFromNow(48), now)).toBe(false);
  });
});
