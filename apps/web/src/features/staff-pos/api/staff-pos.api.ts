import { CreateWalkInDto } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface PosBookingDto {
  id: string;
  bookingCode: string;
  source: 'ONLINE' | 'WALK_IN';
  status: string;
  walkInName: string | null;
  walkInPhone: string | null;
  checkedInAt: string | null;
  totalAmount: number;
  customer: { id: string; fullName: string; phone: string } | null;
  slots: {
    id: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    facility: { id: string; name: string; sport?: { name: string } };
  }[];
}

export interface PosFacilityDto {
  id: string;
  name: string;
  sport: { name: string };
}

export const staffPosApi = {
  searchBookings: (q?: string) => {
    const params = q ? `?q=${encodeURIComponent(q)}` : '';
    return apiFetch<PosBookingDto[]>(`/staff-pos/bookings${params}`);
  },
  checkIn: (id: string) =>
    apiFetch<PosBookingDto>(`/staff-pos/bookings/${id}/check-in`, {
      method: 'POST',
    }),
  createWalkIn: (dto: CreateWalkInDto) =>
    apiFetch<PosBookingDto>('/staff-pos/walk-in', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  listFacilities: () => apiFetch<PosFacilityDto[]>('/facilities'),
};
