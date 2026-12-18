'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Stat } from '@/components/ui/stat';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { todayInVietnam } from '@/lib/format';
import { Participant, tournamentsApi } from '../api/tournaments.api';
import { DateRange } from './date-range';

const timeOf = (timestamp: string) =>
  new Date(timestamp).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  });

/** "07:00 – 21:00": from the first hour any court is held to the last. */
function hoursOf(blocks: { startTime: string; endTime: string }[]) {
  if (blocks.length === 0) return '--';
  const starts = blocks.map((block) => block.startTime).sort();
  const ends = blocks.map((block) => block.endTime).sort();
  return `${starts[0]} – ${ends[ends.length - 1]}`;
}

/** UC-13: the courts held by tournaments on a date, and who has arrived. */
export function MatchDayView() {
  const t = useT();
  const translateError = useTranslateError();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(todayInVietnam);

  const matchDay = useQuery({
    queryKey: ['tournaments', 'match-day', date],
    queryFn: () => tournamentsApi.listMatchDay(date),
    enabled: date !== '',
  });
  const checkIn = useMutation({
    mutationFn: tournamentsApi.checkIn,
    // Also after an error: someone else may have checked the participant in already.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['tournaments'] }),
  });

  const isToday = date === todayInVietnam();

  const columns: Column<Participant>[] = [
    {
      header: t.events.participant,
      cell: (row) => (
        <>
          <p className="font-semibold">{row.teamName ?? row.contactName ?? row.user.fullName}</p>
          {row.memberNames.length > 0 && (
            <p className="text-xs text-muted">{row.memberNames.join(', ')}</p>
          )}
        </>
      ),
    },
    {
      header: t.events.contact,
      cell: (row) => (
        <>
          <p>{row.contactName ?? row.user.fullName}</p>
          <p className="text-xs tabular-nums text-muted">{row.contactPhone ?? row.user.phone}</p>
        </>
      ),
    },
    {
      header: t.events.status,
      cell: (row) =>
        row.checkedIn ? (
          <Tag tone="success">
            {t.events.checkedIn} {row.checkedInAt && timeOf(row.checkedInAt)}
          </Tag>
        ) : (
          <Tag tone="muted">{t.events.notArrived}</Tag>
        ),
    },
    {
      header: '',
      numeric: true,
      cell: (row) =>
        !row.checkedIn && (
          <Button
            size="sm"
            disabled={!isToday || checkIn.isPending}
            onClick={() => checkIn.mutate(row.id)}
          >
            {t.events.checkIn}
          </Button>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t.screens.matchDay}
        text={t.events.matchDayIntro}
        actions={
          <Field
            label={t.events.date}
            name="date"
            type="date"
            value={date}
            onChange={(event) => {
              checkIn.reset();
              setDate(event.target.value);
            }}
          />
        }
      />
      <div className="mb-6 space-y-3 empty:hidden">
        {!isToday && <Alert tone="info">{t.events.onlyToday}</Alert>}
        {checkIn.error && <Alert tone="error">{translateError(checkIn.error.message)}</Alert>}
        {matchDay.error && <Alert tone="error">{translateError(matchDay.error.message)}</Alert>}
      </div>

      {matchDay.isLoading && <Spinner />}
      {matchDay.data?.length === 0 && (
        <Card>
          <p className="text-sm text-muted">{t.events.noMatchDay}</p>
        </Card>
      )}
      <div className="space-y-10">
        {matchDay.data?.map((tournament) => (
          <section key={tournament.id}>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{tournament.title}</h2>
                <p className="text-sm text-muted">
                  {tournament.sport.name} · <DateRange {...tournament} />
                </p>
              </div>
            </div>
            <div className="mb-4 grid gap-4 sm:grid-cols-3">
              <Stat
                label={t.events.arrived}
                value={`${tournament.registrations.filter((row) => row.checkedIn).length} / ${tournament.registrations.length}`}
              />
              <Stat
                label={t.events.courtsHeld}
                value={new Set(tournament.blocks.map((block) => block.facility.name)).size}
                hint={[...new Set(tournament.blocks.map((block) => block.facility.name))].join(
                  ', ',
                )}
              />
              <Stat label={t.events.timeWindow} value={hoursOf(tournament.blocks)} />
            </div>
            <Table
              columns={columns}
              rows={tournament.registrations}
              rowKey={(row) => row.id}
              emptyText={t.events.noParticipants}
            />
          </section>
        ))}
      </div>
    </>
  );
}
