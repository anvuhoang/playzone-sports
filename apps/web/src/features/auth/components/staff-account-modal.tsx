'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createStaffSchema, updateStaffSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useT } from '@/i18n/locale-provider';
import { StaffAccountItem, staffApi } from '../api/staff.api';
import { useZodForm } from '../hooks/use-zod-form';

function CreateStaffForm({
  onCreated,
  onCancel,
}: {
  onCreated: (temporaryPassword?: string) => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const t = useT();

  const form = useZodForm({
    schema: createStaffSchema,
    submit: staffApi.create,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['staff', 'accounts'] });
      onCreated(result.temporaryPassword);
    },
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Field label={t.fields.fullName} name="fullName" error={form.errors.fullName} />
      <Field label={t.fields.email} name="email" type="email" error={form.errors.email} />
      <Field label={t.fields.phone} name="phone" type="tel" error={form.errors.phone} />
      <Field
        label={t.staffAdmin.optionalPassword}
        name="password"
        type="password"
        autoComplete="new-password"
        error={form.errors.password}
      />
      <p className="text-xs text-muted">{t.staffAdmin.tempPasswordHint}</p>
      <div className="flex gap-3 pt-2">
        <Button type="submit" className="flex-1" disabled={form.pending}>
          {t.staffAdmin.create}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={form.pending}>
          {t.staffAdmin.cancel}
        </Button>
      </div>
    </form>
  );
}

function EditStaffForm({
  staff,
  onUpdated,
  onCancel,
}: {
  staff: StaffAccountItem;
  onUpdated: () => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const t = useT();

  const form = useZodForm({
    schema: updateStaffSchema,
    submit: (dto) => staffApi.update(staff.id, dto),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff', 'accounts'] });
      onUpdated();
    },
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Field
        label={t.fields.fullName}
        name="fullName"
        defaultValue={staff.fullName}
        error={form.errors.fullName}
      />
      <Field
        label={t.fields.email}
        name="email"
        type="email"
        defaultValue={staff.email}
        error={form.errors.email}
      />
      <Field
        label={t.fields.phone}
        name="phone"
        type="tel"
        defaultValue={staff.phone}
        error={form.errors.phone}
      />
      <div className="flex gap-3 pt-2">
        <Button type="submit" className="flex-1" disabled={form.pending}>
          {t.staffAdmin.save}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={form.pending}>
          {t.staffAdmin.cancel}
        </Button>
      </div>
    </form>
  );
}

export function StaffAccountModal({
  open,
  staff,
  onClose,
  onCreated,
  onUpdated,
}: {
  open: boolean;
  staff: StaffAccountItem | null;
  onClose: () => void;
  onCreated: (temporaryPassword?: string) => void;
  onUpdated: () => void;
}) {
  const t = useT();

  return (
    <Modal
      open={open}
      title={staff ? t.staffAdmin.editStaff : t.staffAdmin.addStaff}
      onClose={onClose}
    >
      {open &&
        (staff ? (
          <EditStaffForm key={staff.id} staff={staff} onUpdated={onUpdated} onCancel={onClose} />
        ) : (
          <CreateStaffForm key="create-staff" onCreated={onCreated} onCancel={onClose} />
        ))}
    </Modal>
  );
}
