'use client';

import {
  DailyRevenuePoint,
  PaymentMethod,
  PaymentType,
  ReportExportFormat,
  ReportPaymentItem,
} from '@playzone/shared';
import { useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { Stat } from '@/components/ui/stat';
import { Column, Table } from '@/components/ui/table';
import { Tag } from '@/components/ui/tag';
import { useSports } from '@/features/facilities';
import { Dictionary } from '@/i18n/en';
import { useLocale, useT, useTranslateError } from '@/i18n/locale-provider';
import { formatVnd } from '@/lib/format';
import { reportsApi } from '../api/reports.api';
import { useRevenueReport } from '../hooks/use-revenue-report';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

const SPORT_SLUG_TO_KEY: Record<string, keyof Dictionary['sports']> = {
  badminton: 'badminton',
  pickleball: 'pickleball',
  'mini-football': 'miniFootball',
  tennis: 'tennis',
  basketball: 'basketball',
  volleyball: 'volleyball',
  swimming: 'swimming',
};

function todayInVn(): string {
  return new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function shiftDate(isoDate: string, deltaDays: number): string {
  const base = Date.parse(`${isoDate}T00:00:00.000Z`);
  return new Date(base + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

function dateSpanDays(fromDate: string, toDate: string): number {
  const start = Date.parse(`${fromDate}T00:00:00.000Z`);
  const end = Date.parse(`${toDate}T00:00:00.000Z`);
  return Math.floor((end - start) / DAY_MS) + 1;
}

function formatShortMillions(amount: number, locale: 'en' | 'vi', suffix: string): string {
  if (Math.abs(amount) < 1_000_000) {
    return formatVnd(amount);
  }
  const millions = (amount / 1_000_000).toFixed(1);
  return `${locale === 'vi' ? millions.replace('.', ',') : millions}${suffix}`;
}

function formatMillionsTick(amount: number, locale: 'en' | 'vi'): string {
  const millions = (amount / 1_000_000).toFixed(1);
  return locale === 'vi' ? millions.replace('.', ',') : millions;
}

function formatPercent(value: number, locale: 'en' | 'vi'): string {
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return `${locale === 'vi' ? text.replace('.', ',') : text}%`;
}

function formatAxisDay(isoDate: string, locale: 'en' | 'vi'): string {
  const d = new Date(`${isoDate}T00:00:00.000Z`);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const weekday = d.getUTCDay();
  const viDays = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `${locale === 'vi' ? viDays[weekday] : enDays[weekday]} ${day}/${month}`;
}

function formatDateDdMmYyyy(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

function formatVnDateTime(isoTimestamp: string): string {
  const shifted = new Date(Date.parse(isoTimestamp) + VN_OFFSET_MS);
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${day}/${month} ${hours}:${minutes}`;
}

function formatVnTime(isoTimestamp: string): string {
  const shifted = new Date(Date.parse(isoTimestamp) + VN_OFFSET_MS);
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function paymentTypeTone(type: PaymentType): 'success' | 'warning' | 'danger' {
  if (type === PaymentType.FINAL_SETTLEMENT) return 'success';
  if (type === PaymentType.REFUND) return 'danger';
  return 'warning';
}

export function AdminDashboardView() {
  const t = useT();
  const { locale } = useLocale();
  const translateError = useTranslateError();
  const errorText = (error: unknown) =>
    translateError(error instanceof Error ? error.message : 'Internal server error');

  const initialTo = useMemo(() => todayInVn(), []);
  const [fromDate, setFromDate] = useState(() => shiftDate(initialTo, -6));
  const [toDate, setToDate] = useState(() => initialTo);
  const [sportSlug, setSportSlug] = useState('');
  const [showTable, setShowTable] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ReportExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const rangeDays = useMemo(() => dateSpanDays(fromDate, toDate), [fromDate, toDate]);
  const rangeValidationError = useMemo(() => {
    if (!fromDate || !toDate) return t.reports.invalidDateRange;
    if (rangeDays < 1) return t.reports.invalidDateRange;
    if (rangeDays > 366) return t.reports.maxDateRange;
    return null;
  }, [fromDate, toDate, rangeDays, t.reports.invalidDateRange, t.reports.maxDateRange]);

  const query = useMemo(
    () => ({
      fromDate,
      toDate,
      sportSlug: sportSlug || undefined,
    }),
    [fromDate, toDate, sportSlug],
  );

  const sportsQuery = useSports();
  const reportQuery = useRevenueReport(query, !rangeValidationError);

  const isPreset7 = toDate === initialTo && rangeDays === 7;
  const isPreset30 = toDate === initialTo && rangeDays === 30;

  const selectPreset = (days: number) => {
    const today = todayInVn();
    setToDate(today);
    setFromDate(shiftDate(today, -(days - 1)));
    setExportError(null);
  };

  const localizeSport = (slug: string, fallbackName: string): string => {
    const key = SPORT_SLUG_TO_KEY[slug];
    return key ? t.sports[key] : fallbackName;
  };

  const paymentTypeLabel = (type: PaymentType): string => t.reports.paymentTypes[type];
  const paymentMethodLabel = (method: PaymentMethod): string => t.reports.paymentMethods[method];

  const handleExport = async (format: ReportExportFormat) => {
    if (rangeValidationError) return;
    setExportError(null);
    setExportingFormat(format);
    try {
      await reportsApi.downloadRevenueReport(query, format);
    } catch (error) {
      setExportError(errorText(error));
    } finally {
      setExportingFormat(null);
    }
  };

  const report = reportQuery.data;

  const dailyColumns: Column<DailyRevenuePoint>[] = [
    {
      header: t.reports.colDate,
      cell: (row) => formatAxisDay(row.date, locale),
    },
    {
      header: t.reports.colBookings,
      numeric: true,
      cell: (row) => row.bookingCount.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US'),
    },
    {
      header: t.reports.colGrossPaid,
      numeric: true,
      cell: (row) => formatVnd(row.grossPaid),
    },
    {
      header: t.reports.colRefunded,
      numeric: true,
      cell: (row) => (row.refundedAmount > 0 ? `-${formatVnd(row.refundedAmount)}` : formatVnd(0)),
    },
    {
      header: t.reports.colNetRevenue,
      numeric: true,
      cell: (row) => <span className="font-semibold">{formatVnd(row.netRevenue)}</span>,
    },
  ];

  const paymentColumns: Column<ReportPaymentItem>[] = [
    {
      header: t.reports.colCustomer,
      cell: (row) => (
        <div>
          <p className="font-medium text-ink">{row.customerName}</p>
          <p className="text-xs text-muted">{row.bookingCode}</p>
        </div>
      ),
    },
    {
      header: t.reports.colCourt,
      cell: (row) => (
        <div>
          <p className="font-medium text-ink">{localizeSport(row.sportSlug, row.sportName)}</p>
          <p className="text-xs text-muted">{row.facilityName}</p>
        </div>
      ),
    },
    {
      header: t.reports.colType,
      cell: (row) => (
        <div className="flex flex-col items-start gap-1">
          <Tag tone={paymentTypeTone(row.type)}>{paymentTypeLabel(row.type)}</Tag>
          <span className="text-xs text-muted">{paymentMethodLabel(row.method)}</span>
        </div>
      ),
    },
    {
      header: t.reports.colPaidAt,
      cell: (row) => (
        <span className="tabular-nums text-muted">{formatVnDateTime(row.paidAt)}</span>
      ),
    },
    {
      header: t.reports.colPaid,
      numeric: true,
      cell: (row) => (
        <span
          className={
            row.type === PaymentType.REFUND ? 'font-semibold text-danger' : 'font-semibold text-ink'
          }
        >
          {row.type === PaymentType.REFUND ? `-${formatVnd(row.amount)}` : formatVnd(row.amount)}
        </span>
      ),
    },
  ];

  const subtitle = report
    ? `${t.reports.updatedAt} ${formatVnTime(report.generatedAt)} · ${formatDateDdMmYyyy(report.filters.fromDate)} – ${formatDateDdMmYyyy(report.filters.toDate)}`
    : `${formatDateDdMmYyyy(fromDate)} – ${formatDateDdMmYyyy(toDate)}`;

  const maxDailyRevenue = report
    ? Math.max(0, ...report.dailyRevenue.map((item) => Math.max(0, item.netRevenue)))
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title={t.reports.title}
        text={subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(rangeValidationError) || exportingFormat !== null}
              onClick={() => handleExport('csv')}
            >
              {exportingFormat === 'csv' ? t.reports.exporting : t.reports.exportCsv}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(rangeValidationError) || exportingFormat !== null}
              onClick={() => handleExport('xlsx')}
            >
              {exportingFormat === 'xlsx' ? t.reports.exporting : t.reports.exportExcel}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(rangeValidationError) || exportingFormat !== null}
              onClick={() => handleExport('pdf')}
            >
              {exportingFormat === 'pdf' ? t.reports.exporting : t.reports.exportPdf}
            </Button>
          </div>
        }
      />

      {/* Filters bar */}
      <div className="flex flex-wrap items-end gap-3">
        <div
          className="inline-flex border border-line bg-white"
          role="group"
          aria-label={t.reports.title}
        >
          <button
            type="button"
            onClick={() => selectPreset(7)}
            className={`min-h-11 px-4 text-xs font-bold uppercase tracking-wider transition ${
              isPreset7 ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5'
            }`}
          >
            {t.reports.range7}
          </button>
          <button
            type="button"
            onClick={() => selectPreset(30)}
            className={`min-h-11 border-l border-line px-4 text-xs font-bold uppercase tracking-wider transition ${
              isPreset30 ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5'
            }`}
          >
            {t.reports.range30}
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-muted">
            {t.reports.fromDate}
          </span>
          <input
            type="date"
            value={fromDate}
            onChange={(event) => {
              setFromDate(event.target.value);
              setExportError(null);
            }}
            className="min-h-11 border border-line bg-white px-3 text-sm text-ink focus:outline-2 focus:outline-gold"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-muted">
            {t.reports.toDate}
          </span>
          <input
            type="date"
            value={toDate}
            onChange={(event) => {
              setToDate(event.target.value);
              setExportError(null);
            }}
            className="min-h-11 border border-line bg-white px-3 text-sm text-ink focus:outline-2 focus:outline-gold"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-muted">
            {t.reports.sportFilter}
          </span>
          <select
            value={sportSlug}
            onChange={(event) => {
              setSportSlug(event.target.value);
              setExportError(null);
            }}
            className="min-h-11 border border-line bg-white px-3 text-sm text-ink focus:outline-2 focus:outline-gold"
          >
            <option value="">{t.reports.allSports}</option>
            {(sportsQuery.data ?? []).map((sport) => (
              <option key={sport.id} value={sport.slug}>
                {localizeSport(sport.slug, sport.name)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {rangeValidationError && <Alert tone="error">{rangeValidationError}</Alert>}
      {exportError && <Alert tone="error">{exportError}</Alert>}
      {reportQuery.isError && <Alert tone="error">{errorText(reportQuery.error)}</Alert>}

      {reportQuery.isPending && !rangeValidationError && <Spinner />}

      {report && !rangeValidationError && (
        <>
          {/* 4 KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label={t.reports.netRevenue}
              value={formatShortMillions(
                report.summary.netRevenue,
                locale,
                t.reports.millionSuffix,
              )}
              hint={formatVnd(report.summary.netRevenue)}
            />
            <Stat
              label={t.reports.bookings}
              value={report.summary.bookingCount.toLocaleString(
                locale === 'vi' ? 'vi-VN' : 'en-US',
              )}
              hint={t.reports.bookingsHint}
            />
            <Stat
              label={t.reports.utilisation}
              value={formatPercent(report.summary.utilizationPercent, locale)}
              hint={t.reports.utilisationHint}
            />
            <Stat
              label={t.reports.forfeitedDeposits}
              value={formatShortMillions(
                report.summary.forfeitedDeposits,
                locale,
                t.reports.millionSuffix,
              )}
              hint={
                Math.abs(report.summary.forfeitedDeposits) >= 1_000_000
                  ? `${formatVnd(report.summary.forfeitedDeposits)} · ${t.reports.forfeitedHint}`
                  : t.reports.forfeitedHint
              }
            />
          </div>

          {/* Revenue by day chart / table */}
          <Card>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
                {showTable ? t.reports.dailyRevenueTableTitle : t.reports.dailyRevenueChartTitle}
              </h2>
              <Button variant="outline" size="sm" onClick={() => setShowTable((prev) => !prev)}>
                {showTable ? t.reports.showChart : t.reports.showTable}
              </Button>
            </div>

            {showTable ? (
              <Table
                columns={dailyColumns}
                rows={report.dailyRevenue}
                rowKey={(row) => row.date}
                emptyText={t.reports.noRevenueInRange}
              />
            ) : maxDailyRevenue <= 0 ? (
              <p className="py-12 text-center text-sm text-muted">{t.reports.noRevenueInRange}</p>
            ) : (
              <div>
                <div className="flex h-48 items-end gap-1.5 border-b border-line px-1 pt-6 sm:gap-3">
                  {report.dailyRevenue.map((day) => {
                    const value = Math.max(0, day.netRevenue);
                    const heightPct = maxDailyRevenue > 0 ? (value / maxDailyRevenue) * 100 : 0;
                    const showLabel =
                      report.dailyRevenue.length <= 10 || (value === maxDailyRevenue && value > 0);
                    return (
                      <div
                        key={day.date}
                        className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                        title={`${formatAxisDay(day.date, locale)}: ${formatVnd(day.netRevenue)}`}
                      >
                        <span className="h-4 text-[11px] font-bold tabular-nums text-ink">
                          {showLabel && value > 0 ? formatMillionsTick(value, locale) : ''}
                        </span>
                        <div className="flex w-full flex-1 items-end justify-center">
                          <div
                            className="w-full max-w-10 rounded-t-xs bg-gold-dark transition-all"
                            style={{ height: `${value > 0 ? Math.max(4, heightPct) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-1.5 px-1 sm:gap-3">
                  {report.dailyRevenue.map((day, index) => {
                    const showTick =
                      report.dailyRevenue.length <= 10 ||
                      index === 0 ||
                      index === report.dailyRevenue.length - 1 ||
                      index % Math.ceil(report.dailyRevenue.length / 7) === 0;
                    return (
                      <span
                        key={day.date}
                        className="min-w-0 flex-1 truncate text-center text-[11px] tabular-nums text-muted"
                      >
                        {showTick
                          ? report.dailyRevenue.length <= 10
                            ? formatAxisDay(day.date, locale)
                            : day.date.slice(8)
                          : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>

          {/* 2-column analytics: Utilisation by sport + Demand by start hour */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-5 text-sm font-bold uppercase tracking-wider text-ink">
                {t.reports.utilisationBySport}
              </h2>
              {report.utilizationBySport.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">{t.common.noData}</p>
              ) : (
                <div className="space-y-3.5">
                  {report.utilizationBySport.map((item) => (
                    <div
                      key={item.sportId}
                      className="grid grid-cols-[120px_1fr_52px] items-center gap-3 text-sm"
                    >
                      <span className="truncate text-ink">
                        {localizeSport(item.sportSlug, item.sportName)}
                      </span>
                      <div className="h-2.5 w-full overflow-hidden bg-stone">
                        <div
                          className="h-full bg-gold-dark transition-all"
                          style={{ width: `${Math.min(100, item.utilizationPercent)}%` }}
                        />
                      </div>
                      <span className="text-right font-bold tabular-nums text-ink">
                        {formatPercent(item.utilizationPercent, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <h2 className="mb-5 text-sm font-bold uppercase tracking-wider text-ink">
                {t.reports.demandByHour}
              </h2>
              <div>
                <div className="flex h-44 items-end gap-1 border-b border-line pt-5">
                  {report.demandByHour.map((point) => {
                    const isPeak =
                      report.peakHours.peakHour !== null &&
                      point.hour === report.peakHours.peakHour &&
                      point.utilizationPercent > 0;
                    const maxHourPct = Math.max(100, report.peakHours.peakPercent);
                    const heightPct =
                      point.utilizationPercent > 0
                        ? Math.max(4, (point.utilizationPercent / maxHourPct) * 100)
                        : 0;
                    return (
                      <div
                        key={point.hour}
                        className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                        title={`${point.label}: ${formatPercent(point.utilizationPercent, locale)}`}
                      >
                        <span className="h-4 text-[10px] font-bold tabular-nums text-ink">
                          {isPeak ? formatPercent(point.utilizationPercent, locale) : ''}
                        </span>
                        <div className="flex w-full flex-1 items-end justify-center">
                          <div
                            className="w-full rounded-t-xs bg-gold-dark transition-all"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-1">
                  {report.demandByHour.map((point) => (
                    <span
                      key={point.hour}
                      className="min-w-0 flex-1 text-center text-[10px] tabular-nums text-muted"
                    >
                      {point.hour}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted">
                  {report.peakHours.peakHour !== null
                    ? `${t.reports.demandCaptionPrefix} ${String(report.peakHours.fromHour).padStart(2, '0')}:00 ${t.reports.demandCaptionTo} ${String(report.peakHours.toHour).padStart(2, '0')}:00.`
                    : t.reports.demandCaptionEmpty}
                </p>
              </div>
            </Card>
          </div>

          {/* Latest payments table (Top members table intentionally excluded per design guide) */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
              {t.reports.latestPayments}
            </h2>
            <Table
              columns={paymentColumns}
              rows={report.recentPayments}
              rowKey={(row) => row.id}
              emptyText={t.reports.noPaymentsInRange}
            />
          </section>
        </>
      )}
    </div>
  );
}
