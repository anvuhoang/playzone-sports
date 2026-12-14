import { CheckAvailabilityDto, ConfirmBookingDto, LockSlotDto } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export const bookingsApi = {
  checkAvailability: (query: CheckAvailabilityDto) => {
    const params = new URLSearchParams({ date: query.date });
    if (query.sportId) params.set('sportId', query.sportId);
    return apiFetch<unknown>(`/bookings/availability?${params.toString()}`);
  },
  lockSlot: (dto: LockSlotDto) =>
    apiFetch<unknown>('/bookings/lock', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  confirmBooking: (dto: ConfirmBookingDto) =>
    apiFetch<unknown>('/bookings/confirm', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
};
