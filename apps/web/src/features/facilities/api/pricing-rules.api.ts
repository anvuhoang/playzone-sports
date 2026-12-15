import {
  BookingUnit,
  CreatePricingRuleDto,
  DayType,
  TimeSlotTier,
  UpdatePricingRuleDto,
} from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface PricingRuleItem {
  id: string;
  sportId: string;
  facilityTier: string;
  dayType: DayType;
  timeSlotTier: TimeSlotTier;
  startTime: string;
  endTime: string;
  pricePerHour: number;
  depositRate: number;
  isActive: boolean;
  sport: {
    id: string;
    name: string;
    slug: string;
    bookingUnit: BookingUnit;
  };
}

export const pricingRulesApi = {
  list: (sportSlug?: string) =>
    apiFetch<PricingRuleItem[]>(
      sportSlug
        ? `/facilities/pricing-rules?sportSlug=${encodeURIComponent(sportSlug)}`
        : '/facilities/pricing-rules',
    ),
  create: (dto: CreatePricingRuleDto) =>
    apiFetch<PricingRuleItem>('/facilities/pricing-rules', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  update: (id: string, dto: UpdatePricingRuleDto) =>
    apiFetch<PricingRuleItem>(`/facilities/pricing-rules/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
  disable: (id: string) =>
    apiFetch<PricingRuleItem>(`/facilities/pricing-rules/${encodeURIComponent(id)}/disable`, {
      method: 'PATCH',
    }),
};
