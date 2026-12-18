'use client';

import { useState } from 'react';
import {
  BookingUnit,
  createFacilitySchema,
  FacilityStatus,
  updateFacilitySchema,
} from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useT } from '@/i18n/locale-provider';
import type { FieldErrors } from '@/lib/form';
import { AdminCourtItem, AdminSportItem, facilitiesAdminApi } from '../api/facilities-admin.api';
import { useConflictForm } from '../hooks/use-conflict-form';
import { ConflictWarning } from './conflict-warning';
import { HOUR_OPTIONS } from './hour-options';

/** The inputs that creating and editing a court share. */
function CourtFields({
  court,
  unit,
  errors,
}: {
  court?: AdminCourtItem;
  unit?: BookingUnit;
  errors: FieldErrors;
}) {
  const t = useT();
  return (
    <>
      <Field
        label={t.courts.courtName}
        name="name"
        defaultValue={court?.name}
        error={errors.name}
      />
      <div className="grid grid-cols-2 gap-4">
        <Field
          label={t.courts.code}
          name="code"
          placeholder="TENNIS-03"
          defaultValue={court?.code}
          error={errors.code}
        />
        <Field
          label={t.courts.tier}
          name="tier"
          defaultValue={court?.tier ?? 'Standard'}
          error={errors.tier}
        />
      </div>
      <p className="text-xs text-muted">{t.courts.tierHint}</p>
      {unit === BookingUnit.LANE_SESSION ? (
        <Field
          label={t.courts.capacity}
          name="maxCapacity"
          type="number"
          min={1}
          defaultValue={court?.maxCapacity ?? 20}
          error={errors.maxCapacity}
        />
      ) : (
        <input type="hidden" name="maxCapacity" value={1} />
      )}
      <div className="grid grid-cols-2 gap-4">
        <Select
          label={t.courts.openTime}
          name="openTime"
          options={HOUR_OPTIONS.slice(0, -1)}
          defaultValue={court?.openTime ?? '06:00'}
          error={errors.openTime}
        />
        <Select
          label={t.courts.closeTime}
          name="closeTime"
          options={HOUR_OPTIONS.slice(1)}
          defaultValue={court?.closeTime ?? '22:00'}
          error={errors.closeTime}
        />
      </div>
    </>
  );
}

export function CreateCourtForm({
  sports,
  onSaved,
}: {
  sports: AdminSportItem[];
  onSaved: () => void;
}) {
  const t = useT();
  const [sportId, setSportId] = useState(sports[0]?.id ?? '');
  const form = useConflictForm({
    schema: createFacilitySchema,
    submit: facilitiesAdminApi.createCourt,
    onSaved,
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Select
        label={t.courts.sport}
        name="sportId"
        value={sportId}
        onChange={(event) => setSportId(event.target.value)}
        options={sports.map((sport) => ({ value: sport.id, label: sport.name }))}
        error={form.errors.sportId}
      />
      <CourtFields
        unit={sports.find((sport) => sport.id === sportId)?.bookingUnit}
        errors={form.errors}
      />
      <Button type="submit" className="w-full" disabled={form.pending}>
        {t.courts.save}
      </Button>
    </form>
  );
}

export function EditCourtForm({ court, onSaved }: { court: AdminCourtItem; onSaved: () => void }) {
  const t = useT();
  const form = useConflictForm({
    schema: updateFacilitySchema,
    submit: (dto) => facilitiesAdminApi.updateCourt(court.id, dto),
    onSaved,
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} onChange={form.onChange} noValidate>
      {form.errorMessage && form.conflicts.length === 0 && (
        <Alert tone="error">{form.errorMessage}</Alert>
      )}
      <CourtFields court={court} unit={court.sport.bookingUnit} errors={form.errors} />
      <Select
        label={t.courts.status}
        name="status"
        defaultValue={court.status}
        options={[
          { value: FacilityStatus.AVAILABLE, label: t.courts.available },
          { value: FacilityStatus.MAINTENANCE, label: t.courts.maintenance },
          { value: FacilityStatus.INACTIVE, label: t.courts.retired },
        ]}
        error={form.errors.status}
      />
      <ConflictWarning conflicts={form.conflicts} />
      <Button type="submit" className="w-full" disabled={form.pending}>
        {t.courts.save}
      </Button>
    </form>
  );
}
