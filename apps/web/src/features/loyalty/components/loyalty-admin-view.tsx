'use client';

import { FormEvent, useState } from 'react';
import { DiscountType, updateMembershipTiersSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import type { Dictionary } from '@/i18n/en';
import { useLocale, useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { MembershipTierItem, PromotionVoucherItem } from '../api/loyalty-admin.api';
import {
  useMembershipTiers,
  usePromotionVouchers,
  useToggleVoucherStatus,
  useUpdateMembershipTiers,
} from '../hooks/use-loyalty-admin';
import { CreateVoucherModal } from './create-voucher-modal';

function formatShortDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}

function tierDisplayName(name: string, t: Dictionary): string {
  const map = t.loyaltyAdmin.tierNames as Record<string, string>;
  return map[name] ?? name;
}

const INLINE_INPUT =
  'w-32 border border-line bg-white px-3 py-2 text-sm tabular-nums text-ink focus:border-ink focus:outline-none';

export function LoyaltyAdminView() {
  const t = useT();
  const { locale } = useLocale();
  const translateError = useTranslateError();

  const tiersQuery = useMembershipTiers();
  const vouchersQuery = usePromotionVouchers();
  const updateTiers = useUpdateMembershipTiers();
  const toggleVoucher = useToggleVoucherStatus();

  const [modalOpen, setModalOpen] = useState(false);
  const [tierNotice, setTierNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [voucherNotice, setVoucherNotice] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  if (tiersQuery.isPending || vouchersQuery.isPending) return <Spinner />;
  if (tiersQuery.isError) {
    return <Alert tone="error">{translateError(tiersQuery.error.message)}</Alert>;
  }
  if (vouchersQuery.isError) {
    return <Alert tone="error">{translateError(vouchersQuery.error.message)}</Alert>;
  }

  const tiers = tiersQuery.data;
  const vouchers = vouchersQuery.data;

  function handleSaveTiers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTierNotice(null);

    const formData = new FormData(event.currentTarget);
    const payload = {
      tiers: tiers.map((tier) => ({
        id: tier.id,
        minPoints: formData.get(`minPoints_${tier.id}`),
        discountPercent: formData.get(`discountPercent_${tier.id}`),
        pointMultiplier: formData.get(`pointMultiplier_${tier.id}`),
      })),
    };

    const parsed = updateMembershipTiersSchema.safeParse(payload);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setTierNotice({
        tone: 'error',
        text: translateError(firstIssue?.message ?? 'Validation failed'),
      });
      return;
    }

    updateTiers.mutate(parsed.data, {
      onSuccess: () => setTierNotice({ tone: 'success', text: t.loyaltyAdmin.tiersSaved }),
      onError: (error) => setTierNotice({ tone: 'error', text: translateError(error.message) }),
    });
  }

  function handleToggleVoucher(voucher: PromotionVoucherItem) {
    setVoucherNotice(null);
    const nextActive = !voucher.isActive;
    toggleVoucher.mutate(
      { id: voucher.id, isActive: nextActive },
      {
        onSuccess: () =>
          setVoucherNotice({
            tone: 'success',
            text: nextActive ? t.loyaltyAdmin.voucherEnabled : t.loyaltyAdmin.voucherDisabled,
          }),
        onError: (error) =>
          setVoucherNotice({ tone: 'error', text: translateError(error.message) }),
      },
    );
  }

  const tierColumns: Column<MembershipTierItem>[] = [
    {
      header: t.loyaltyAdmin.tier,
      cell: (row) => <span className="font-semibold">{tierDisplayName(row.name, t)}</span>,
    },
    {
      header: t.loyaltyAdmin.fromPoints,
      cell: (row) => (
        <input
          type="number"
          name={`minPoints_${row.id}`}
          min={0}
          step={100}
          defaultValue={row.minPoints}
          aria-label={`${tierDisplayName(row.name, t)} ${t.loyaltyAdmin.fromPoints}`}
          className={INLINE_INPUT}
        />
      ),
    },
    {
      header: t.loyaltyAdmin.discountPercent,
      cell: (row) => (
        <input
          type="number"
          name={`discountPercent_${row.id}`}
          min={0}
          max={100}
          step={1}
          defaultValue={row.discountPercent}
          aria-label={`${tierDisplayName(row.name, t)} ${t.loyaltyAdmin.discountPercent}`}
          className={INLINE_INPUT}
        />
      ),
    },
    {
      header: t.loyaltyAdmin.pointsMultiplier,
      cell: (row) => (
        <input
          type="number"
          name={`pointMultiplier_${row.id}`}
          min={0.1}
          max={10}
          step={0.1}
          defaultValue={row.pointMultiplier}
          aria-label={`${tierDisplayName(row.name, t)} ${t.loyaltyAdmin.pointsMultiplier}`}
          className={INLINE_INPUT}
        />
      ),
    },
  ];

  const voucherColumns: Column<PromotionVoucherItem>[] = [
    {
      header: t.loyaltyAdmin.code,
      cell: (row) => <span className="font-bold tracking-wider">{row.code}</span>,
    },
    {
      header: t.loyaltyAdmin.value,
      cell: (row) =>
        row.discountType === DiscountType.PERCENTAGE
          ? `${row.discountValue}%${row.maxDiscount ? `, ${t.loyaltyAdmin.upTo} ${formatVnd(row.maxDiscount)}` : ''}`
          : formatVnd(row.discountValue),
    },
    {
      header: t.loyaltyAdmin.valid,
      cell: (row) => (
        <span className="tabular-nums">
          {formatShortDate(row.validFrom, locale)} - {formatShortDate(row.validTo, locale)}
        </span>
      ),
    },
    {
      header: t.loyaltyAdmin.used,
      numeric: true,
      cell: (row) =>
        row.usageLimit !== null ? `${row.usedCount} / ${row.usageLimit}` : String(row.usedCount),
    },
    {
      header: t.loyaltyAdmin.status,
      cell: (row) => (
        <Tag tone={row.isActive ? 'success' : 'muted'}>
          {row.isActive ? t.loyaltyAdmin.active : t.loyaltyAdmin.disabled}
        </Tag>
      ),
    },
    {
      header: '',
      cell: (row) => (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            disabled={toggleVoucher.isPending}
            onClick={() => handleToggleVoucher(row)}
          >
            {row.isActive ? t.loyaltyAdmin.turnOff : t.loyaltyAdmin.turnOn}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t.loyaltyAdmin.title}
        actions={
          <Button
            onClick={() => {
              setVoucherNotice(null);
              setModalOpen(true);
            }}
          >
            {t.loyaltyAdmin.newVoucher}
          </Button>
        }
      />

      <form
        key={tiers
          .map(
            (item) =>
              `${item.id}:${item.minPoints}:${item.discountPercent}:${item.pointMultiplier}`,
          )
          .join('|')}
        onSubmit={handleSaveTiers}
        noValidate
      >
        {tierNotice && (
          <div className="mb-4">
            <Alert tone={tierNotice.tone}>{tierNotice.text}</Alert>
          </div>
        )}
        <Table columns={tierColumns} rows={tiers} rowKey={(row) => row.id} />
        <div className="mt-4">
          <Button variant="outline" type="submit" disabled={updateTiers.isPending}>
            {t.loyaltyAdmin.saveTiers}
          </Button>
        </div>
      </form>

      <h2 className="mt-10 mb-4 text-lg font-semibold uppercase">
        {t.loyaltyAdmin.vouchersHeading}
      </h2>
      {voucherNotice && (
        <div className="mb-4">
          <Alert tone={voucherNotice.tone}>{voucherNotice.text}</Alert>
        </div>
      )}
      <Table
        columns={voucherColumns}
        rows={vouchers}
        rowKey={(row) => row.id}
        emptyText={t.loyaltyAdmin.emptyVouchers}
      />

      <CreateVoucherModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          setModalOpen(false);
          setVoucherNotice({ tone: 'success', text: t.loyaltyAdmin.voucherCreated });
        }}
      />
    </>
  );
}
