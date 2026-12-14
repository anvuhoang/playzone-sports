import { BookingUnit, FacilityStatus } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface SportCategoryItem {
  id: string;
  name: string;
  slug: string;
  bookingUnit: BookingUnit;
}

export interface FacilityItem {
  id: string;
  name: string;
  code: string;
  tier: string;
  maxCapacity: number;
  openTime: string;
  closeTime: string;
  status: FacilityStatus;
}

export const facilitiesApi = {
  listSports: () => apiFetch<SportCategoryItem[]>('/facilities/sports'),
  listFacilities: (sportSlug?: string) =>
    apiFetch<FacilityItem[]>(
      sportSlug ? `/facilities?sportSlug=${encodeURIComponent(sportSlug)}` : '/facilities',
    ),
};
