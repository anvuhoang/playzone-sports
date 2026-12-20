'use client';

import { useState } from 'react';
import { UserStatus } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { StaffAccountItem } from '../api/staff.api';
import { useLockStaff, useStaffAccounts, useUnlockStaff } from '../hooks/use-staff-accounts';
import { StaffAccountModal } from './staff-account-modal';

export function StaffAccountsView() {
  const t = useT();
  const translateError = useTranslateError();

  const staffQuery = useStaffAccounts();
  const lockMutation = useLockStaff();
  const unlockMutation = useUnlockStaff();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffAccountItem | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const isMutating = lockMutation.isPending || unlockMutation.isPending;

  if (staffQuery.isPending) return <Spinner />;
  if (staffQuery.isError) {
    return <Alert tone="error">{translateError(staffQuery.error.message)}</Alert>;
  }

  function handleLock(staff: StaffAccountItem) {
    setNotice(null);
    lockMutation.mutate(staff.id, {
      onSuccess: () => setNotice({ tone: 'success', text: t.staffAdmin.lockedDone }),
      onError: (error) => setNotice({ tone: 'error', text: translateError(error.message) }),
    });
  }

  function handleUnlock(staff: StaffAccountItem) {
    setNotice(null);
    unlockMutation.mutate(staff.id, {
      onSuccess: () => setNotice({ tone: 'success', text: t.staffAdmin.unlockedDone }),
      onError: (error) => setNotice({ tone: 'error', text: translateError(error.message) }),
    });
  }

  const columns: Column<StaffAccountItem>[] = [
    {
      header: t.staffAdmin.name,
      cell: (row) => <span className="font-semibold">{row.fullName}</span>,
    },
    {
      header: t.staffAdmin.email,
      cell: (row) => row.email,
    },
    {
      header: t.staffAdmin.phone,
      cell: (row) => <span className="tabular-nums">{row.phone}</span>,
    },
    {
      header: t.staffAdmin.status,
      cell: (row) => (
        <Tag tone={row.status === UserStatus.ACTIVE ? 'success' : 'danger'}>
          {row.status === UserStatus.ACTIVE ? t.staffAdmin.active : t.staffAdmin.locked}
        </Tag>
      ),
    },
    {
      header: '',
      cell: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setNotice(null);
              setEditingStaff(row);
              setModalOpen(true);
            }}
          >
            {t.staffAdmin.edit}
          </Button>
          {row.status === UserStatus.ACTIVE ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isMutating}
              onClick={() => handleLock(row)}
            >
              {t.staffAdmin.lock}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={isMutating}
              onClick={() => handleUnlock(row)}
            >
              {t.staffAdmin.unlock}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t.staffAdmin.title}
        text={t.staffAdmin.intro}
        actions={
          <Button
            onClick={() => {
              setNotice(null);
              setEditingStaff(null);
              setModalOpen(true);
            }}
          >
            {t.staffAdmin.addStaff}
          </Button>
        }
      />

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone}>{notice.text}</Alert>
        </div>
      )}

      <Table
        columns={columns}
        rows={staffQuery.data}
        rowKey={(row) => row.id}
        emptyText={t.staffAdmin.empty}
      />

      <StaffAccountModal
        open={modalOpen}
        staff={editingStaff}
        onClose={() => setModalOpen(false)}
        onCreated={(tempPassword) => {
          setModalOpen(false);
          setNotice(
            tempPassword
              ? { tone: 'info', text: `${t.staffAdmin.tempPasswordCreated} ${tempPassword}` }
              : { tone: 'success', text: t.staffAdmin.created },
          );
        }}
        onUpdated={() => {
          setModalOpen(false);
          setNotice({ tone: 'success', text: t.staffAdmin.updated });
        }}
      />
    </>
  );
}
