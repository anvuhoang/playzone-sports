'use client';

import { ReactNode, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookingUnit, FacilityStatus } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatDate } from '@/lib/format';
import {
  AdminCourtItem,
  AdminSportItem,
  facilitiesAdminApi,
  MaintenanceItem,
} from '../api/facilities-admin.api';
import { CreateCourtForm, EditCourtForm } from './court-form';
import { MaintenanceForm } from './maintenance-form';
import { CreateSportForm, EditSportForm } from './sport-form';

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mb-10">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold uppercase">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** UC-14 and UC-15: courts, maintenance and sports on one page. */
export function FacilitiesAdminView() {
  const t = useT();
  const translateError = useTranslateError();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<{ title: string; form: ReactNode } | null>(null);
  const [saved, setSaved] = useState(false);
  const [sportFilter, setSportFilter] = useState('');

  const sports = useQuery({
    queryKey: ['facilities', 'admin', 'sports'],
    queryFn: facilitiesAdminApi.listSports,
  });
  const courts = useQuery({
    queryKey: ['facilities', 'admin', 'courts'],
    queryFn: facilitiesAdminApi.listCourts,
  });
  const maintenance = useQuery({
    queryKey: ['facilities', 'admin', 'maintenance'],
    queryFn: facilitiesAdminApi.listMaintenance,
  });
  const removal = useMutation({
    mutationFn: facilitiesAdminApi.removeMaintenance,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['facilities'] }),
  });

  const failed = sports.error ?? courts.error ?? maintenance.error;
  if (failed) return <Alert tone="error">{translateError(failed.message)}</Alert>;
  if (!sports.data || !courts.data || !maintenance.data) return <Spinner />;

  function open(title: string, form: ReactNode) {
    setSaved(false);
    setDialog({ title, form });
  }
  function onSaved() {
    setDialog(null);
    setSaved(true);
  }

  const courtStatus = {
    [FacilityStatus.AVAILABLE]: { tone: 'success', label: t.courts.available },
    [FacilityStatus.MAINTENANCE]: { tone: 'warning', label: t.courts.maintenance },
    [FacilityStatus.INACTIVE]: { tone: 'muted', label: t.courts.retired },
  } as const;

  const courtColumns: Column<AdminCourtItem>[] = [
    {
      header: t.courts.court,
      cell: (court) => (
        <>
          <p className="font-semibold">{court.name}</p>
          <p className="text-xs text-muted">{court.code}</p>
        </>
      ),
    },
    { header: t.courts.sport, cell: (court) => court.sport.name },
    { header: t.courts.tier, cell: (court) => court.tier },
    { header: t.courts.capacity, numeric: true, cell: (court) => court.maxCapacity },
    {
      header: t.courts.hours,
      cell: (court) => (
        <span className="whitespace-nowrap tabular-nums">
          {court.openTime}–{court.closeTime}
        </span>
      ),
    },
    {
      header: t.courts.status,
      cell: (court) => (
        <Tag tone={courtStatus[court.status].tone}>{courtStatus[court.status].label}</Tag>
      ),
    },
    {
      header: '',
      numeric: true,
      cell: (court) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            open(t.courts.editCourt, <EditCourtForm court={court} onSaved={onSaved} />)
          }
        >
          {t.courts.edit}
        </Button>
      ),
    },
  ];

  const maintenanceColumns: Column<MaintenanceItem>[] = [
    { header: t.courts.date, cell: (block) => formatDate(block.blockDate) },
    {
      header: t.courts.hours,
      cell: (block) => (
        <span className="whitespace-nowrap tabular-nums">
          {block.startTime}–{block.endTime}
        </span>
      ),
    },
    {
      header: t.courts.court,
      cell: (block) => `${block.facility.code} · ${block.facility.name}`,
    },
    { header: t.courts.note, cell: (block) => block.note },
    {
      header: '',
      numeric: true,
      cell: (block) => (
        <Button
          variant="outline"
          size="sm"
          disabled={removal.isPending}
          onClick={() => {
            setSaved(false);
            removal.mutate(block.id);
          }}
        >
          {t.courts.remove}
        </Button>
      ),
    },
  ];

  const sportColumns: Column<AdminSportItem>[] = [
    { header: t.courts.sport, cell: (sport) => <b className="font-semibold">{sport.name}</b> },
    { header: t.courts.slug, cell: (sport) => sport.slug },
    {
      header: t.courts.bookingUnit,
      cell: (sport) =>
        sport.bookingUnit === BookingUnit.COURT ? t.courts.unitCourt : t.courts.unitSession,
    },
    { header: t.courts.courtCount, numeric: true, cell: (sport) => sport._count.facilities },
    {
      header: t.courts.status,
      cell: (sport) => (
        <Tag tone={sport.isActive ? 'success' : 'muted'}>
          {sport.isActive ? t.courts.available : t.courts.retired}
        </Tag>
      ),
    },
    {
      header: '',
      numeric: true,
      cell: (sport) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            open(t.courts.editSport, <EditSportForm sport={sport} onSaved={onSaved} />)
          }
        >
          {t.courts.edit}
        </Button>
      ),
    },
  ];

  const activeSports = sports.data.filter((sport) => sport.isActive);
  const openCourts = courts.data.filter((court) => court.status !== FacilityStatus.INACTIVE);

  return (
    <>
      <PageHeader title={t.screens.facilities} text={t.courts.intro} />
      <div className="mb-6 space-y-3 empty:hidden">
        {saved && <Alert tone="success">{t.courts.saved}</Alert>}
        {removal.error && <Alert tone="error">{translateError(removal.error.message)}</Alert>}
      </div>

      <Section
        title={t.courts.courts}
        action={
          <Button
            disabled={activeSports.length === 0}
            onClick={() =>
              open(t.courts.addCourt, <CreateCourtForm sports={activeSports} onSaved={onSaved} />)
            }
          >
            {t.courts.addCourt}
          </Button>
        }
      >
        <div className="mb-3 max-w-xs">
          <Select
            label={t.courts.sport}
            name="sportFilter"
            value={sportFilter}
            onChange={(event) => setSportFilter(event.target.value)}
            options={[
              { value: '', label: t.courts.allSports },
              ...sports.data.map((sport) => ({ value: sport.id, label: sport.name })),
            ]}
          />
        </div>
        <Table
          columns={courtColumns}
          rows={courts.data.filter((court) => !sportFilter || court.sport.id === sportFilter)}
          rowKey={(court) => court.id}
        />
      </Section>

      <Section
        title={t.courts.maintenanceTitle}
        action={
          <Button
            disabled={openCourts.length === 0}
            onClick={() =>
              open(
                t.courts.addMaintenance,
                <MaintenanceForm courts={openCourts} onSaved={onSaved} />,
              )
            }
          >
            {t.courts.addMaintenance}
          </Button>
        }
      >
        <Table
          columns={maintenanceColumns}
          rows={maintenance.data}
          rowKey={(block) => block.id}
          emptyText={t.courts.noMaintenance}
        />
      </Section>

      <Section
        title={t.courts.sports}
        action={
          <Button onClick={() => open(t.courts.addSport, <CreateSportForm onSaved={onSaved} />)}>
            {t.courts.addSport}
          </Button>
        }
      >
        <Table columns={sportColumns} rows={sports.data} rowKey={(sport) => sport.id} />
      </Section>

      <Modal open={dialog !== null} title={dialog?.title ?? ''} onClose={() => setDialog(null)}>
        {dialog?.form}
        <Button variant="ghost" className="mt-2 w-full" onClick={() => setDialog(null)}>
          {t.courts.cancel}
        </Button>
      </Modal>
    </>
  );
}
