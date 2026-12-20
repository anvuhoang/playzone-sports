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
  addonSubtotal: number;
  totalAmount: number;
  customer: { id: string; fullName: string; phone: string } | null;
  slots: {
    id: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    facility: { id: string; name: string; sport?: { name: string; slug: string } };
  }[];
  addonItems?: {
    id: string;
    addonServiceId: string;
    quantity: number;
    lineTotal: number;
  }[];
}

export interface PosFacilityDto {
  id: string;
  name: string;
  sport: { name: string };
}

export interface AddonServiceDto {
  id: string;
  name: string;
  unitPrice: number;
}

export interface CheckoutPreviewDto {
  bookingId: string;
  bookingCode: string;
  facilitySubtotal: number;
  addonSubtotal: number;
  discountAmount: number;
  grandTotal: number;
  depositPaid: number;
  finalAmountDue: number;
  refundDue: number;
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
  listAddons: () => apiFetch<AddonServiceDto[]>('/staff-pos/addons'),
  upsertAddon: (bookingId: string, addonId: string, quantity: number) =>
    apiFetch(`/staff-pos/bookings/${bookingId}/addons`, {
      method: 'PUT',
      body: JSON.stringify({ addonId, quantity }),
    }),
  getCheckoutPreview: (bookingId: string) =>
    apiFetch<CheckoutPreviewDto>(`/staff-pos/bookings/${bookingId}/checkout-preview`),
  checkout: (bookingId: string, paymentMethod: 'CASH' | 'BANK_TRANSFER') =>
    apiFetch(`/staff-pos/bookings/${bookingId}/checkout`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethod }),
    }),
};
