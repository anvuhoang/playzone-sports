'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createVoucherFormSchema, DiscountType } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { useZodForm } from '@/features/auth';
import { useT } from '@/i18n/locale-provider';
import { loyaltyAdminApi } from '../api/loyalty-admin.api';

function todayIsoVietnam(): string {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
}

function monthLaterIsoVietnam(): string {
  return new Date(Date.now() + 7 * 3_600_000 + 30 * 86_400_000).toISOString().slice(0, 10);
}

function CreateVoucherForm({
  onCreated,
  onCancel,
}: {
  onCreated: () => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const t = useT();
  const [discountType, setDiscountType] = useState<DiscountType>(DiscountType.PERCENTAGE);

  const form = useZodForm({
    schema: createVoucherFormSchema,
    submit: (values) =>
      loyaltyAdminApi.createVoucher({
        code: values.code,
        description: values.description ?? '',
        discountType: values.discountType,
        discountValue: values.discountValue,
        minBookingTotal: values.minBookingTotal ?? 0,
        maxDiscount:
          values.discountType === DiscountType.PERCENTAGE ? (values.maxDiscount ?? null) : null,
        usageLimit: values.usageLimit ?? null,
        validFrom: new Date(`${values.validFrom}T00:00:00+07:00`),
        validTo: new Date(`${values.validTo}T23:59:59+07:00`),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['loyalty', 'admin', 'vouchers'] });
      onCreated();
    },
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Field
        label={t.loyaltyAdmin.voucherCode}
        name="code"
        placeholder="SUMMER15"
        error={form.errors.code}
      />
      <Field
        label={t.loyaltyAdmin.description}
        name="description"
        error={form.errors.description}
      />
      <div className="grid grid-cols-2 gap-4">
        <Select
          label={t.loyaltyAdmin.discountType}
          name="discountType"
          value={discountType}
          onChange={(event) => setDiscountType(event.target.value as DiscountType)}
          options={[
            { value: DiscountType.PERCENTAGE, label: t.loyaltyAdmin.percentage },
            { value: DiscountType.FIXED_AMOUNT, label: t.loyaltyAdmin.fixedAmount },
          ]}
          error={form.errors.discountType}
        />
        <Field
          label={t.loyaltyAdmin.discountValue}
          name="discountValue"
          type="number"
          min={1}
          max={discountType === DiscountType.PERCENTAGE ? 100 : undefined}
          step={discountType === DiscountType.PERCENTAGE ? 1 : 5000}
          defaultValue={discountType === DiscountType.PERCENTAGE ? 10 : 20000}
          error={form.errors.discountValue}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        {discountType === DiscountType.PERCENTAGE && (
          <Field
            label={t.loyaltyAdmin.maxDiscount}
            name="maxDiscount"
            type="number"
            min={1000}
            step={5000}
            error={form.errors.maxDiscount}
          />
        )}
        <Field
          label={t.loyaltyAdmin.minBookingTotal}
          name="minBookingTotal"
          type="number"
          min={0}
          step={10000}
          defaultValue={0}
          error={form.errors.minBookingTotal}
        />
        <Field
          label={t.loyaltyAdmin.usageLimit}
          name="usageLimit"
          type="number"
          min={1}
          step={1}
          error={form.errors.usageLimit}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field
          label={t.loyaltyAdmin.validFrom}
          name="validFrom"
          type="date"
          defaultValue={todayIsoVietnam()}
          error={form.errors.validFrom}
        />
        <Field
          label={t.loyaltyAdmin.validTo}
          name="validTo"
          type="date"
          defaultValue={monthLaterIsoVietnam()}
          error={form.errors.validTo}
        />
      </div>
      <div className="flex gap-3 pt-2">
        <Button type="submit" className="flex-1" disabled={form.pending}>
          {t.loyaltyAdmin.create}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={form.pending}>
          {t.loyaltyAdmin.cancel}
        </Button>
      </div>
    </form>
  );
}

export function CreateVoucherModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const t = useT();

  return (
    <Modal open={open} title={t.loyaltyAdmin.newVoucher} onClose={onClose}>
      {open && <CreateVoucherForm onCreated={onCreated} onCancel={onClose} />}
    </Modal>
  );
}
