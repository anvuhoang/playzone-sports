'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createTournamentSchema, FacilityStatus } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { LABEL } from '@/components/ui/control';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useZodForm } from '@/features/auth';
import { facilitiesApi, HOUR_OPTIONS, SportCategoryItem } from '@/features/facilities';
import { useT } from '@/i18n/locale-provider';
import { todayInVietnam } from '@/lib/format';
import { tournamentsApi } from '../api/tournaments.api';

/** UC-18. On a conflict the API creates nothing, so the admin changes the courts or dates here. */
export function TournamentForm({
  sports,
  onCreated,
}: {
  sports: SportCategoryItem[];
  onCreated: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [slug, setSlug] = useState(sports[0].slug);
  const [courtIds, setCourtIds] = useState<string[]>([]);
  const today = todayInVietnam();

  const courts = useQuery({
    queryKey: ['facilities', 'courts', slug],
    queryFn: () => facilitiesApi.listFacilities(slug),
  });
  const form = useZodForm({
    schema: createTournamentSchema,
    submit: tournamentsApi.create,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      onCreated();
    },
  });

  const available = (courts.data ?? []).filter(
    (court) => court.status === FacilityStatus.AVAILABLE,
  );
  const allChosen = available.length > 0 && courtIds.length === available.length;

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      <Field label={t.events.title} name="title" error={form.errors.title} />
      <Field label={t.events.description} name="description" error={form.errors.description} />
      <div className="grid grid-cols-2 gap-4">
        <Field label={t.events.organizer} name="organizerName" error={form.errors.organizerName} />
        <Field
          label={t.events.organizerPhone}
          name="organizerPhone"
          type="tel"
          error={form.errors.organizerPhone}
        />
        <Field
          label={t.events.fromDate}
          name="startDate"
          type="date"
          min={today}
          error={form.errors.startDate}
        />
        <Field
          label={t.events.toDate}
          name="endDate"
          type="date"
          min={today}
          error={form.errors.endDate}
        />
        <Select
          label={t.events.fromTime}
          name="startTime"
          options={HOUR_OPTIONS.slice(0, -1)}
          defaultValue="07:00"
          error={form.errors.startTime}
        />
        <Select
          label={t.events.toTime}
          name="endTime"
          options={HOUR_OPTIONS.slice(1)}
          defaultValue="21:00"
          error={form.errors.endTime}
        />
        <Field
          label={t.events.feeInput}
          name="registrationFee"
          type="number"
          min={0}
          step={10000}
          defaultValue={0}
          error={form.errors.registrationFee}
        />
        <Field
          label={t.events.maxParticipants}
          name="maxParticipants"
          type="number"
          min={2}
          defaultValue={16}
          error={form.errors.maxParticipants}
        />
      </div>

      <Select
        label={t.events.sport}
        name="sport"
        value={slug}
        onChange={(event) => {
          setSlug(event.target.value);
          setCourtIds([]);
        }}
        options={sports.map((sport) => ({ value: sport.slug, label: sport.name }))}
        error={form.errors.sportId}
      />
      <input
        type="hidden"
        name="sportId"
        value={sports.find((sport) => sport.slug === slug)?.id ?? ''}
      />
      <input type="hidden" name="facilityIds" value={courtIds.join(',')} />

      <fieldset>
        <legend className={LABEL}>{t.events.courts}</legend>
        <div className="mt-1.5 max-h-48 space-y-2 overflow-y-auto border border-line bg-white p-3 text-sm">
          {available.length === 0 && (
            <p className="text-muted">{courts.isLoading ? t.common.loading : t.events.noCourts}</p>
          )}
          {available.length > 1 && (
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                className="accent-ink"
                checked={allChosen}
                onChange={() => setCourtIds(allChosen ? [] : available.map((court) => court.id))}
              />
              {t.events.allCourts}
            </label>
          )}
          {available.map((court) => (
            <label key={court.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                className="accent-ink"
                checked={courtIds.includes(court.id)}
                onChange={(event) =>
                  setCourtIds((ids) =>
                    event.target.checked
                      ? [...ids, court.id]
                      : ids.filter((courtId) => courtId !== court.id),
                  )
                }
              />
              {court.name} <span className="text-muted">({court.code})</span>
            </label>
          ))}
        </div>
        {form.errors.facilityIds && (
          <p role="alert" className="mt-1 text-xs font-semibold text-danger">
            {form.errors.facilityIds}
          </p>
        )}
      </fieldset>

      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Button type="submit" className="w-full" disabled={form.pending}>
        {t.events.create}
      </Button>
    </form>
  );
}
