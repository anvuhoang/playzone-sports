'use client';

import { useState } from 'react';
import { DayType, TimeSlotTier } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import type { Dictionary } from '@/i18n/en';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { SportCategoryItem } from '../api/facilities.api';
import { PricingRuleItem } from '../api/pricing-rules.api';
import {
  useDisablePricingRule,
  usePricingRules,
  useUpdatePricingRule,
} from '../hooks/use-pricing-rules';
import { useSports } from '../hooks/use-sports';
import { PricingRuleModal } from './pricing-rule-modal';

const SPORT_SLUG_TO_KEY: Record<string, keyof Dictionary['sports']> = {
  badminton: 'badminton',
  pickleball: 'pickleball',
  'mini-football': 'miniFootball',
  tennis: 'tennis',
  basketball: 'basketball',
  volleyball: 'volleyball',
  swimming: 'swimming',
};

function labelForSport(sport: SportCategoryItem, t: Dictionary): string {
  const key = SPORT_SLUG_TO_KEY[sport.slug];
  return key ? t.sports[key] : sport.name;
}

export function PricingRulesView() {
  const t = useT();
  const translateError = useTranslateError();
  const sportsQuery = useSports();

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PricingRuleItem | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const sports = sportsQuery.data ?? [];
  const activeSport =
    sports.find((item) => item.slug === selectedSlug) ?? (sports.length > 0 ? sports[0] : null);

  const rulesQuery = usePricingRules(activeSport?.slug);
  const disableMutation = useDisablePricingRule();
  const enableMutation = useUpdatePricingRule();

  const isMutatingRow = disableMutation.isPending || enableMutation.isPending;

  function openCreate() {
    setNotice(null);
    setEditingRule(null);
    setModalOpen(true);
  }

  function openEdit(rule: PricingRuleItem) {
    setNotice(null);
    setEditingRule(rule);
    setModalOpen(true);
  }

  function handleDisable(rule: PricingRuleItem) {
    setNotice(null);
    disableMutation.mutate(rule.id, {
      onSuccess: () => setNotice({ tone: 'success', text: t.pricing.disabledDone }),
      onError: (error) => setNotice({ tone: 'error', text: translateError(error.message) }),
    });
  }

  function handleEnable(rule: PricingRuleItem) {
    setNotice(null);
    enableMutation.mutate(
      { id: rule.id, dto: { isActive: true } },
      {
        onSuccess: () => setNotice({ tone: 'success', text: t.pricing.enabledDone }),
        onError: (error) => setNotice({ tone: 'error', text: translateError(error.message) }),
      },
    );
  }

  if (sportsQuery.isPending) return <Spinner />;
  if (sportsQuery.isError) {
    return <Alert tone="error">{translateError(sportsQuery.error.message)}</Alert>;
  }

  const columns: Column<PricingRuleItem>[] = [
    {
      header: t.pricing.tier,
      cell: (row) => <span className={row.isActive ? '' : 'text-muted'}>{row.facilityTier}</span>,
    },
    {
      header: t.pricing.days,
      cell: (row) => (
        <span className={row.isActive ? '' : 'text-muted'}>
          {row.dayType === DayType.WEEKDAY ? t.pricing.weekday : t.pricing.weekend}
        </span>
      ),
    },
    {
      header: t.pricing.time,
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className={`tabular-nums ${row.isActive ? '' : 'text-muted'}`}>
            {row.startTime} - {row.endTime}
          </span>
          {row.timeSlotTier === TimeSlotTier.PEAK && <Tag tone="warning">{t.pricing.peak}</Tag>}
        </div>
      ),
    },
    {
      header: t.pricing.pricePerHour,
      numeric: true,
      cell: (row) => (
        <span className={row.isActive ? 'font-medium' : 'text-muted'}>
          {formatVnd(row.pricePerHour)}
        </span>
      ),
    },
    {
      header: t.pricing.deposit,
      numeric: true,
      cell: (row) => (
        <span className={row.isActive ? '' : 'text-muted'}>
          {Math.round(row.depositRate * 100)}%
        </span>
      ),
    },
    {
      header: t.pricing.status,
      cell: (row) => (
        <Tag tone={row.isActive ? 'success' : 'muted'}>
          {row.isActive ? t.pricing.active : t.pricing.disabled}
        </Tag>
      ),
    },
    {
      header: '',
      cell: (row) => (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
            {t.pricing.edit}
          </Button>
          {row.isActive ? (
            <Button
              variant="outline"
              size="sm"
              disabled={isMutatingRow}
              onClick={() => handleDisable(row)}
            >
              {t.pricing.disable}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={isMutatingRow}
              onClick={() => handleEnable(row)}
            >
              {t.pricing.enable}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t.pricing.title}
        text={t.pricing.intro}
        actions={
          <Button onClick={openCreate} disabled={!activeSport}>
            {t.pricing.addRule}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label={t.pricing.title}>
        {sports.map((sport) => {
          const active = sport.slug === activeSport?.slug;
          return (
            <button
              key={sport.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedSlug(sport.slug);
                setNotice(null);
              }}
              className={`border px-4 py-2 text-sm font-medium transition ${
                active
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-white text-ink hover:border-ink'
              }`}
            >
              {labelForSport(sport, t)}
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="mb-4">
          <Alert tone={notice.tone}>{notice.text}</Alert>
        </div>
      )}

      {rulesQuery.isPending && <Spinner />}
      {rulesQuery.isError && <Alert tone="error">{translateError(rulesQuery.error.message)}</Alert>}
      {rulesQuery.data && (
        <Table
          columns={columns}
          rows={rulesQuery.data}
          rowKey={(row) => row.id}
          emptyText={t.pricing.empty}
        />
      )}

      <PricingRuleModal
        open={modalOpen}
        sport={activeSport}
        sportLabel={activeSport ? labelForSport(activeSport, t) : ''}
        rule={editingRule}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false);
          setNotice({ tone: 'success', text: t.pricing.saved });
        }}
      />
    </>
  );
}
