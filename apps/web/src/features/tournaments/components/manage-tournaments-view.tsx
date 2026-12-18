'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { useSports } from '@/features/facilities';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { AdminTournament, tournamentsApi } from '../api/tournaments.api';
import { DateRange } from './date-range';
import { TournamentForm } from './tournament-form';

/** UC-18: every tournament, and the form that schedules one and blocks its courts. */
export function ManageTournamentsView() {
  const t = useT();
  const translateError = useTranslateError();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);

  const sports = useSports();
  const tournaments = useQuery({
    queryKey: ['tournaments', 'all'],
    queryFn: tournamentsApi.listAll,
  });

  const failed = sports.error ?? tournaments.error;
  if (failed) return <Alert tone="error">{translateError(failed.message)}</Alert>;
  if (!sports.data || !tournaments.data) return <Spinner />;

  const columns: Column<AdminTournament>[] = [
    {
      header: t.events.tournament,
      cell: (row) => (
        <>
          <p className="font-semibold">{row.title}</p>
          <p className="text-xs text-muted">
            {row.sport.name} · {row.organizerName}
          </p>
        </>
      ),
    },
    {
      header: t.events.date,
      cell: (row) => (
        <>
          <DateRange {...row} />
          {row.startTime && (
            <p className="text-xs tabular-nums text-muted">
              {row.startTime}–{row.endTime}
            </p>
          )}
        </>
      ),
    },
    { header: t.events.courts, cell: (row) => row.courts.join(', ') },
    { header: t.events.fee, numeric: true, cell: (row) => formatVnd(row.registrationFee) },
    {
      header: t.events.registered,
      numeric: true,
      cell: (row) => `${row.registrationCount} / ${row.maxParticipants}`,
    },
  ];

  return (
    <>
      <PageHeader
        title={t.screens.manageTournaments}
        text={t.events.manageIntro}
        actions={
          <Button
            disabled={sports.data.length === 0}
            onClick={() => {
              setCreated(false);
              setCreating(true);
            }}
          >
            {t.events.add}
          </Button>
        }
      />
      {created && (
        <div className="mb-6">
          <Alert tone="success">{t.events.createdDone}</Alert>
        </div>
      )}
      <Table
        columns={columns}
        rows={tournaments.data}
        rowKey={(row) => row.id}
        emptyText={t.events.noTournaments}
      />

      <Modal open={creating} title={t.events.add} onClose={() => setCreating(false)}>
        {creating && (
          <TournamentForm
            sports={sports.data}
            onCreated={() => {
              setCreating(false);
              setCreated(true);
            }}
          />
        )}
        <Button variant="ghost" className="mt-2 w-full" onClick={() => setCreating(false)}>
          {t.events.cancel}
        </Button>
      </Modal>
    </>
  );
}
