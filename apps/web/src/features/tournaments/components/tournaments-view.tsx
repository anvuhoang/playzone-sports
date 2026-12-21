'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { registerTournamentSchema, UserRole } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { useZodForm } from '@/features/auth';
import { sportPhoto, useBookingNames } from '@/features/bookings';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { useSession } from '@/lib/session';
import { MyRegistration, OpenTournament, tournamentsApi } from '../api/tournaments.api';
import { DateRange } from './date-range';

function RegisterForm({
  tournament,
  onRegistered,
}: {
  tournament: OpenTournament;
  onRegistered: () => void;
}) {
  const t = useT();
  const user = useSession()?.user;
  const queryClient = useQueryClient();
  const form = useZodForm({
    schema: registerTournamentSchema,
    submit: (dto) => tournamentsApi.register(tournament.id, dto),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      onRegistered();
    },
  });

  return (
    <form className="space-y-4" onSubmit={form.onSubmit} noValidate>
      {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
      <Field
        label={t.events.contactName}
        name="contactName"
        defaultValue={user?.fullName}
        error={form.errors.contactName}
      />
      <Field
        label={t.events.contactPhone}
        name="contactPhone"
        type="tel"
        defaultValue={user?.phone}
        error={form.errors.contactPhone}
      />
      <Field label={t.events.teamName} name="teamName" error={form.errors.teamName} />
      <Field
        label={t.events.memberNames}
        name="memberNames"
        placeholder={t.events.memberNamesHint}
        error={form.errors.memberNames}
      />
      <Button type="submit" className="w-full" disabled={form.pending}>
        {t.events.register}
      </Button>
    </form>
  );
}

/** UC-08: open tournaments, the registration form and my registrations. */
export function TournamentsView() {
  const t = useT();
  const translateError = useTranslateError();
  const names = useBookingNames();
  const session = useSession();
  const [selected, setSelected] = useState<OpenTournament | null>(null);
  const [registered, setRegistered] = useState(false);

  const open = useQuery({ queryKey: ['tournaments', 'open'], queryFn: tournamentsApi.listOpen });
  const mine = useQuery({
    queryKey: ['tournaments', 'mine', session?.user.id],
    queryFn: tournamentsApi.listMine,
  });

  const failed = open.error ?? mine.error;
  if (failed) return <Alert tone="error">{translateError(failed.message)}</Alert>;
  if (!open.data || !mine.data) return <Spinner />;

  const myIds = new Set(mine.data.map((registration) => registration.tournament.id));
  const isMember = session?.user.role === UserRole.MEMBER;

  const columns: Column<MyRegistration>[] = [
    {
      header: t.events.tournament,
      cell: ({ tournament }) => (
        <>
          <p className="font-semibold">{tournament.title}</p>
          <p className="text-xs text-muted">{tournament.sport.name}</p>
        </>
      ),
    },
    { header: t.events.date, cell: ({ tournament }) => <DateRange {...tournament} /> },
    { header: t.events.team, cell: (registration) => registration.teamName ?? '-' },
    {
      header: t.events.status,
      cell: (registration) => (
        <Tag tone={registration.checkedIn ? 'success' : 'solid'}>
          {registration.checkedIn ? t.events.checkedIn : t.events.registered}
        </Tag>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={t.screens.tournaments} text={t.events.intro} />
      {registered && (
        <div className="mb-6">
          <Alert tone="success">{t.events.registeredDone}</Alert>
        </div>
      )}

      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold uppercase">{t.events.open}</h2>
        {open.data.length === 0 && (
          <Card>
            <p className="text-sm text-muted">{t.events.noOpen}</p>
          </Card>
        )}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {open.data.map((tournament) => {
            const joined = myIds.has(tournament.id);
            const full = tournament.placesLeft === 0;
            const taken = tournament.maxParticipants - tournament.placesLeft;
            const photo = sportPhoto(tournament.sport.slug);
            return (
              <Card key={tournament.id} className="flex flex-col gap-3">
                {photo && <img src={photo} alt="" className="aspect-[4/3] w-full object-cover" />}
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-gold-dark">
                    {names.sport(tournament.sport)}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold">{tournament.title}</h3>
                  {tournament.description && (
                    <p className="mt-1 text-sm text-muted">{tournament.description}</p>
                  )}
                </div>
                <p className="text-sm">
                  <DateRange {...tournament} /> ·{' '}
                  {tournament.registrationFee > 0
                    ? formatVnd(tournament.registrationFee)
                    : t.events.free}
                </p>
                <div>
                  <div className="h-1.5 bg-ink/10">
                    <div
                      className="h-full bg-gold"
                      style={{ width: `${(taken / tournament.maxParticipants) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs tabular-nums text-muted">
                    {t.events.placesLeft}: {tournament.placesLeft} / {tournament.maxParticipants}
                  </p>
                </div>
                <p className="text-xs text-muted">
                  {tournament.organizerName} · {tournament.organizerPhone}
                </p>
                <Button
                  className="mt-auto w-full"
                  disabled={!isMember || joined || full}
                  onClick={() => {
                    setRegistered(false);
                    setSelected(tournament);
                  }}
                >
                  {joined ? t.events.registered : full ? t.events.full : t.events.register}
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold uppercase">{t.events.mine}</h2>
        <Table
          columns={columns}
          rows={mine.data}
          rowKey={(registration) => registration.id}
          emptyText={t.events.noMine}
        />
      </section>

      <Modal
        open={selected !== null}
        title={selected?.title ?? ''}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <RegisterForm
            tournament={selected}
            onRegistered={() => {
              setSelected(null);
              setRegistered(true);
            }}
          />
        )}
        <Button variant="ghost" className="mt-2 w-full" onClick={() => setSelected(null)}>
          {t.events.cancel}
        </Button>
      </Modal>
    </>
  );
}
