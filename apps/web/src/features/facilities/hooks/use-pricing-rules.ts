'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UpdatePricingRuleDto } from '@playzone/shared';
import { pricingRulesApi } from '../api/pricing-rules.api';

const PRICING_RULES_KEY = ['facilities', 'pricing-rules'] as const;

export function usePricingRules(sportSlug?: string) {
  return useQuery({
    queryKey: [...PRICING_RULES_KEY, sportSlug ?? 'all'],
    queryFn: () => pricingRulesApi.list(sportSlug),
    enabled: Boolean(sportSlug),
  });
}

export function useDisablePricingRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => pricingRulesApi.disable(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PRICING_RULES_KEY });
    },
  });
}

export function useUpdatePricingRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdatePricingRuleDto }) =>
      pricingRulesApi.update(id, dto),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PRICING_RULES_KEY });
    },
  });
}
