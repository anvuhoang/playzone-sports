'use client';

import { useQueryClient } from '@tanstack/react-query';
import { DayType, pricingRuleFormSchema, TimeSlotTier } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { useZodForm } from '@/features/auth';
import { useT } from '@/i18n/locale-provider';
import { SportCategoryItem } from '../api/facilities.api';
import { PricingRuleItem, pricingRulesApi } from '../api/pricing-rules.api';

const START_HOURS = Array.from(
  { length: 16 },
  (_, idx) => `${String(6 + idx).padStart(2, '0')}:00`,
);
const END_HOURS = Array.from({ length: 16 }, (_, idx) => `${String(7 + idx).padStart(2, '0')}:00`);

function buildHourOptions(base: string[], current?: string) {
  const values = current && !base.includes(current) ? [...base, current].sort() : base;
  return values.map((value) => ({ value, label: value }));
}

interface PricingRuleFormProps {
  sport: SportCategoryItem;
  rule: PricingRuleItem | null;
  onSaved: () => void;
  onCancel: () => void;
}

function PricingRuleForm({ sport, rule, onSaved, onCancel }: PricingRuleFormProps) {
  const queryClient = useQueryClient();
  const t = useT();

  const defaultTier =
    rule?.facilityTier ?? (sport.slug === 'mini-football' ? '5-a-side' : 'Standard');
  const defaultDayType = rule?.dayType ?? DayType.WEEKDAY;
  const defaultSlotTier = rule?.timeSlotTier ?? TimeSlotTier.PEAK;
  const defaultStart = rule?.startTime ?? '17:00';
  const defaultEnd = rule?.endTime ?? '22:00';
  const defaultPrice = rule?.pricePerHour ?? 150000;
  const defaultDepositPercent = rule ? Math.round(rule.depositRate * 100) : 50;

  const form = useZodForm({
    schema: pricingRuleFormSchema,
    submit: (values) => {
      const payload = {
        facilityTier: values.facilityTier,
        dayType: values.dayType,
        timeSlotTier: values.timeSlotTier,
        startTime: values.startTime,
        endTime: values.endTime,
        pricePerHour: values.pricePerHour,
        depositRate: Number((values.depositPercent / 100).toFixed(4)),
      };
      return rule
        ? pricingRulesApi.update(rule.id, payload)
        : pricingRulesApi.create({ sportId: sport.id, ...payload });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['facilities', 'pricing-rules'] });
      onSaved();
    },
  });

  const dayOptions = [
    { value: DayType.WEEKDAY, label: t.pricing.weekday },
    { value: DayType.WEEKEND, label: t.pricing.weekend },
  ];

  const slotTierOptions = [
    { value: TimeSlotTier.REGULAR, label: t.pricing.regular },
    { value: TimeSlotTier.PEAK, label: t.pricing.peak },
  ];

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Field
        label={t.pricing.courtTier}
        name="facilityTier"
        defaultValue={defaultTier}
        error={form.errors.facilityTier}
      />
      <div className="grid grid-cols-2 gap-4">
        <Select
          label={t.pricing.dayType}
          name="dayType"
          options={dayOptions}
          defaultValue={defaultDayType}
          error={form.errors.dayType}
        />
        <Select
          label={t.pricing.timeSlotTier}
          name="timeSlotTier"
          options={slotTierOptions}
          defaultValue={defaultSlotTier}
          error={form.errors.timeSlotTier}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Select
          label={t.pricing.from}
          name="startTime"
          options={buildHourOptions(START_HOURS, rule?.startTime)}
          defaultValue={defaultStart}
          error={form.errors.startTime}
        />
        <Select
          label={t.pricing.to}
          name="endTime"
          options={buildHourOptions(END_HOURS, rule?.endTime)}
          defaultValue={defaultEnd}
          error={form.errors.endTime}
        />
      </div>
      <Field
        label={t.pricing.pricePerHourInput}
        name="pricePerHour"
        type="number"
        step={10000}
        min={1000}
        defaultValue={defaultPrice}
        error={form.errors.pricePerHour}
      />
      <Field
        label={t.pricing.depositPercentInput}
        name="depositPercent"
        type="number"
        min={0}
        max={100}
        step={1}
        defaultValue={defaultDepositPercent}
        error={form.errors.depositPercent}
      />
      <div className="flex gap-3 pt-2">
        <Button type="submit" className="flex-1" disabled={form.pending}>
          {t.pricing.save}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={form.pending}>
          {t.pricing.cancel}
        </Button>
      </div>
    </form>
  );
}

interface PricingRuleModalProps {
  open: boolean;
  sport: SportCategoryItem | null;
  sportLabel: string;
  rule: PricingRuleItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export function PricingRuleModal({
  open,
  sport,
  sportLabel,
  rule,
  onClose,
  onSaved,
}: PricingRuleModalProps) {
  return (
    <Modal open={open} title={sportLabel} onClose={onClose}>
      {open && sport && (
        <PricingRuleForm
          key={`${sport.id}-${rule?.id ?? 'new'}`}
          sport={sport}
          rule={rule}
          onSaved={onSaved}
          onCancel={onClose}
        />
      )}
    </Modal>
  );
}
