import {
  Availability,
  BookingPage,
  BookingQuote,
  BookingSummary,
  BookingView,
  ConfirmBookingDto,
  ConfirmBookingResult,
  ListBookingsDto,
  LockSlotDto,
  QuoteBookingDto,
  RescheduleBookingDto,
  RescheduleResult,
} from '@playzone/shared';
import { apiFetch } from '@/lib/api';

const post = <T>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const bookingsApi = {
  availability: (date: string) => apiFetch<Availability>(`/bookings/availability?date=${date}`),
  hold: (dto: LockSlotDto) => post<BookingView>('/bookings/lock', dto),
  detail: (id: string) => apiFetch<BookingView>(`/bookings/${id}`),
  quote: (id: string, dto: QuoteBookingDto) => post<BookingQuote>(`/bookings/${id}/quote`, dto),
  confirm: (dto: ConfirmBookingDto) => post<ConfirmBookingResult>('/bookings/confirm', dto),
  mine: (scope: ListBookingsDto['scope'], page: number) =>
    apiFetch<BookingPage>(`/bookings/mine?scope=${scope}&page=${page}&limit=10`),
  summary: () => apiFetch<BookingSummary>('/bookings/summary'),
  cancel: (id: string, confirmForfeit: boolean) =>
    post<BookingView>(`/bookings/${id}/cancel`, { confirmForfeit }),
  reschedule: (id: string, dto: RescheduleBookingDto) =>
    post<RescheduleResult>(`/bookings/${id}/reschedule`, dto),
};
