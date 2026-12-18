'use client';

import { BookingUnit, createSportSchema, updateSportSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useT } from '@/i18n/locale-provider';
import { AdminSportItem, facilitiesAdminApi } from '../api/facilities-admin.api';
import { useConflictForm } from '../hooks/use-conflict-form';
import { ConflictWarning } from './conflict-warning';

export function CreateSportForm({ onSaved }: { onSaved: () => void }) {
  const t = useT();
  const form = useConflictForm({
    schema: createSportSchema,
    submit: facilitiesAdminApi.createSport,
    onSaved,
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Field label={t.courts.sportName} name="name" error={form.errors.name} />
      <Field
        label={t.courts.slug}
        name="slug"
        placeholder="table-tennis"
        error={form.errors.slug}
      />
      <Select
        label={t.courts.bookingUnit}
        name="bookingUnit"
        options={[
          { value: BookingUnit.COURT, label: t.courts.unitCourt },
          { value: BookingUnit.LANE_SESSION, label: t.courts.unitSession },
        ]}
        error={form.errors.bookingUnit}
      />
      <Field label={t.courts.description} name="description" error={form.errors.description} />
      <Button type="submit" className="w-full" disabled={form.pending}>
        {t.courts.save}
      </Button>
    </form>
  );
}

export function EditSportForm({ sport, onSaved }: { sport: AdminSportItem; onSaved: () => void }) {
  const t = useT();
  const form = useConflictForm({
    schema: updateSportSchema,
    submit: (dto) => facilitiesAdminApi.updateSport(sport.id, dto),
    onSaved,
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} onChange={form.onChange} noValidate>
      {form.errorMessage && form.conflicts.length === 0 && (
        <Alert tone="error">{form.errorMessage}</Alert>
      )}
      <Field
        label={t.courts.sportName}
        name="name"
        defaultValue={sport.name}
        error={form.errors.name}
      />
      <Field
        label={t.courts.description}
        name="description"
        defaultValue={sport.description ?? ''}
        error={form.errors.description}
      />
      <Select
        label={t.courts.status}
        name="isActive"
        defaultValue={String(sport.isActive)}
        options={[
          { value: 'true', label: t.courts.available },
          { value: 'false', label: t.courts.retired },
        ]}
        error={form.errors.isActive}
      />
      <ConflictWarning conflicts={form.conflicts} />
      <Button type="submit" className="w-full" disabled={form.pending}>
        {t.courts.save}
      </Button>
    </form>
  );
}
