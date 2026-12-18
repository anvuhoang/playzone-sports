'use client';

import { createMaintenanceSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useT } from '@/i18n/locale-provider';
import { todayInVietnam } from '@/lib/format';
import { AdminCourtItem, facilitiesAdminApi } from '../api/facilities-admin.api';
import { useConflictForm } from '../hooks/use-conflict-form';
import { ConflictWarning } from './conflict-warning';
import { HOUR_OPTIONS } from './hour-options';

export function MaintenanceForm({
  courts,
  onSaved,
}: {
  courts: AdminCourtItem[];
  onSaved: () => void;
}) {
  const t = useT();
  const today = todayInVietnam();
  const form = useConflictForm({
    schema: createMaintenanceSchema,
    submit: facilitiesAdminApi.createMaintenance,
    onSaved,
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} onChange={form.onChange} noValidate>
      {form.errorMessage && form.conflicts.length === 0 && (
        <Alert tone="error">{form.errorMessage}</Alert>
      )}
      <Select
        label={t.courts.court}
        name="facilityId"
        options={courts.map((court) => ({
          value: court.id,
          label: `${court.code} · ${court.name}`,
        }))}
        error={form.errors.facilityId}
      />
      <div className="grid grid-cols-2 gap-4">
        <Field
          label={t.courts.fromDate}
          name="startDate"
          type="date"
          min={today}
          defaultValue={today}
          error={form.errors.startDate}
        />
        <Field
          label={t.courts.toDate}
          name="endDate"
          type="date"
          min={today}
          defaultValue={today}
          error={form.errors.endDate}
        />
        <Select
          label={t.courts.fromTime}
          name="startTime"
          options={HOUR_OPTIONS.slice(0, -1)}
          defaultValue="06:00"
          error={form.errors.startTime}
        />
        <Select
          label={t.courts.toTime}
          name="endTime"
          options={HOUR_OPTIONS.slice(1)}
          defaultValue="22:00"
          error={form.errors.endTime}
        />
      </div>
      <p className="text-xs text-muted">{t.courts.maintenanceHint}</p>
      <Field label={t.courts.note} name="note" error={form.errors.note} />
      <ConflictWarning conflicts={form.conflicts} />
      <Button type="submit" className="w-full" disabled={form.pending}>
        {t.courts.save}
      </Button>
    </form>
  );
}
