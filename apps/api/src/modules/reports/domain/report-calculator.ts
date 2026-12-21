import {
  BookingStatus,
  BookingUnit,
  FacilityStatus,
  PaymentMethod,
  PaymentType,
  RevenueReport,
  SportUtilizationItem,
} from '@playzone/shared';
import { parseBookingDate, toMinutes } from '../../bookings/domain/time';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const DEFAULT_REPORT_DAYS = 7;
const DEMAND_START_HOUR = 6;
const DEMAND_END_HOUR = 21;
const RECENT_PAYMENTS_LIMIT = 20;

export const ACTIVE_UTILIZATION_STATUSES: ReadonlySet<BookingStatus> = new Set([
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.COMPLETED,
]);

export interface ResolvedDateRange {
  fromDate: string;
  toDate: string;
  dates: string[];
  fromDateDb: Date;
  toDateDb: Date;
  periodStartUtc: Date;
  periodEndExclusiveUtc: Date;
}

export interface ReportSportRecord {
  id: string;
  name: string;
  slug: string;
  bookingUnit: BookingUnit;
}

export interface ReportFacilityRecord {
  id: string;
  sportId: string;
  name: string;
  maxCapacity: number;
  openTime: string;
  closeTime: string;
  status: FacilityStatus;
}

export interface ReportMaintenanceBlockRecord {
  facilityId: string;
  blockDate: string;
  startTime: string;
  endTime: string;
}

export interface ReportBookingSlotRecord {
  bookingId: string;
  bookingStatus: BookingStatus;
  facilityId: string;
  sportId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  quantity: number;
}

export interface ReportPaymentRecord {
  id: string;
  bookingId: string;
  bookingCode: string;
  bookingStatus: BookingStatus;
  hasPaidRefund: boolean;
  customerName: string;
  sportId: string | null;
  sportName: string;
  sportSlug: string;
  facilityName: string;
  type: PaymentType;
  method: PaymentMethod;
  amount: number;
  paidAt: Date;
}

export interface ComputeRevenueReportInput {
  fromDate: string;
  toDate: string;
  dates: string[];
  sportFilter: { id: string; name: string; slug: string } | null;
  generatedAt: Date;
  sports: ReportSportRecord[];
  facilities: ReportFacilityRecord[];
  maintenanceBlocks: ReportMaintenanceBlockRecord[];
  bookingSlots: ReportBookingSlotRecord[];
  payments: ReportPaymentRecord[];
}

export function todayInVietnam(now: Date = new Date()): string {
  return toVietnamDateString(now);
}

export function toVietnamDateString(date: Date): string {
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function shiftCalendarDate(dateStr: string, deltaDays: number): string {
  const base = parseBookingDate(dateStr);
  return new Date(base.getTime() + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

export function enumerateDates(fromDate: string, toDate: string): string[] {
  const start = parseBookingDate(fromDate).getTime();
  const end = parseBookingDate(toDate).getTime();
  const dates: string[] = [];
  for (let ms = start; ms <= end; ms += DAY_MS) {
    dates.push(new Date(ms).toISOString().slice(0, 10));
  }
  return dates;
}

export function resolveReportDateRange(
  fromDate?: string,
  toDate?: string,
  now: Date = new Date(),
): ResolvedDateRange {
  let resolvedFrom: string;
  let resolvedTo: string;

  if (fromDate && toDate) {
    resolvedFrom = fromDate;
    resolvedTo = toDate;
  } else if (fromDate) {
    resolvedFrom = fromDate;
    resolvedTo = fromDate;
  } else if (toDate) {
    resolvedTo = toDate;
    resolvedFrom = shiftCalendarDate(toDate, -(DEFAULT_REPORT_DAYS - 1));
  } else {
    resolvedTo = todayInVietnam(now);
    resolvedFrom = shiftCalendarDate(resolvedTo, -(DEFAULT_REPORT_DAYS - 1));
  }

  const dates = enumerateDates(resolvedFrom, resolvedTo);
  const nextDayAfterTo = shiftCalendarDate(resolvedTo, 1);

  return {
    fromDate: resolvedFrom,
    toDate: resolvedTo,
    dates,
    fromDateDb: parseBookingDate(resolvedFrom),
    toDateDb: parseBookingDate(resolvedTo),
    periodStartUtc: new Date(`${resolvedFrom}T00:00:00.000+07:00`),
    periodEndExclusiveUtc: new Date(`${nextDayAfterTo}T00:00:00.000+07:00`),
  };
}

export function clipAndMergeIntervals(
  intervals: ReadonlyArray<[number, number]>,
  minStart: number,
  maxEnd: number,
): Array<[number, number]> {
  const clipped: Array<[number, number]> = [];
  for (const [start, end] of intervals) {
    const s = Math.max(minStart, start);
    const e = Math.min(maxEnd, end);
    if (e > s) clipped.push([s, e]);
  }
  if (clipped.length === 0) return [];

  clipped.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [clipped[0]];
  for (let i = 1; i < clipped.length; i++) {
    const current = clipped[i];
    const previous = merged[merged.length - 1];
    if (current[0] <= previous[1]) {
      previous[1] = Math.max(previous[1], current[1]);
    } else {
      merged.push([current[0], current[1]]);
    }
  }
  return merged;
}

function overlapMinutes(startA: number, endA: number, startB: number, endB: number): number {
  return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function utilizationPercentOf(booked: number, available: number): number {
  if (available <= 0) return 0;
  return Math.min(100, round1((booked / available) * 100));
}

export function computeRevenueReport(input: ComputeRevenueReportInput): RevenueReport {
  const sportMap = new Map(input.sports.map((sport) => [sport.id, sport]));
  const activeFacilities = input.facilities.filter(
    (facility) => facility.status !== FacilityStatus.INACTIVE && sportMap.has(facility.sportId),
  );
  const facilityMap = new Map(activeFacilities.map((facility) => [facility.id, facility]));

  const presentUnits = new Set(
    activeFacilities.map((facility) => sportMap.get(facility.sportId)!.bookingUnit),
  );
  const mixedUnits = presentUnits.size > 1;

  // Daily buckets (pre-populated so every day in the range renders cleanly)
  const dailyMap = new Map(
    input.dates.map((date) => [
      date,
      {
        date,
        netRevenue: 0,
        grossPaid: 0,
        refundedAmount: 0,
        bookingIds: new Set<string>(),
      },
    ]),
  );

  // Per-sport accumulators
  const sportAccMap = new Map(
    input.sports.map((sport) => [
      sport.id,
      {
        sport,
        bookedCapacityHours: 0,
        availableCapacityHours: 0,
        netRevenue: 0,
        bookingIds: new Set<string>(),
      },
    ]),
  );

  // Hourly demand accumulators (06:00..21:00)
  const hourlyMap = new Map<number, { booked: number; available: number }>();
  for (let hour = DEMAND_START_HOUR; hour <= DEMAND_END_HOUR; hour++) {
    hourlyMap.set(hour, { booked: 0, available: 0 });
  }

  // 1. Revenue & Forfeited Deposits (docs/business-rules.md Section 7)
  let grossPaid = 0;
  let refundedAmount = 0;
  let forfeitedDeposits = 0;

  for (const payment of input.payments) {
    const localDate = toVietnamDateString(payment.paidAt);
    const dayBucket = dailyMap.get(localDate);
    const sportAcc = payment.sportId ? sportAccMap.get(payment.sportId) : undefined;

    if (payment.type === PaymentType.DEPOSIT || payment.type === PaymentType.FINAL_SETTLEMENT) {
      grossPaid += payment.amount;
      if (dayBucket) {
        dayBucket.grossPaid += payment.amount;
        dayBucket.netRevenue += payment.amount;
      }
      if (sportAcc) sportAcc.netRevenue += payment.amount;

      if (
        payment.type === PaymentType.DEPOSIT &&
        payment.bookingStatus === BookingStatus.CANCELLED &&
        !payment.hasPaidRefund
      ) {
        forfeitedDeposits += payment.amount;
      }
    } else if (payment.type === PaymentType.REFUND) {
      refundedAmount += payment.amount;
      if (dayBucket) {
        dayBucket.refundedAmount += payment.amount;
        dayBucket.netRevenue -= payment.amount;
      }
      if (sportAcc) sportAcc.netRevenue -= payment.amount;
    }
  }

  const netRevenue = grossPaid - refundedAmount;

  // 2. Maintenance blocks indexed by facility + calendar date
  const maintenanceByFacilityDay = new Map<string, Array<[number, number]>>();
  for (const block of input.maintenanceBlocks) {
    const key = `${block.facilityId}|${block.blockDate}`;
    const list = maintenanceByFacilityDay.get(key);
    const interval: [number, number] = [toMinutes(block.startTime), toMinutes(block.endTime)];
    if (list) list.push(interval);
    else maintenanceByFacilityDay.set(key, [interval]);
  }

  // 3. Available operating capacity (excluding MAINTENANCE status & MAINTENANCE FacilityBlocks)
  let totalAvailableCapacity = 0;

  for (const facility of activeFacilities) {
    const sport = sportMap.get(facility.sportId)!;
    const sportAcc = sportAccMap.get(facility.sportId)!;
    const isPool = sport.bookingUnit === BookingUnit.LANE_SESSION;
    const capacityMultiplier = isPool ? Math.max(1, facility.maxCapacity) : 1;
    const openMin = toMinutes(facility.openTime);
    const closeMin = toMinutes(facility.closeTime);
    if (closeMin <= openMin) continue;

    const operatingHours = (closeMin - openMin) / 60;

    for (const date of input.dates) {
      const mergedMaint: Array<[number, number]> =
        facility.status === FacilityStatus.MAINTENANCE
          ? [[openMin, closeMin]]
          : clipAndMergeIntervals(
              maintenanceByFacilityDay.get(`${facility.id}|${date}`) ?? [],
              openMin,
              closeMin,
            );

      const maintenanceHours =
        mergedMaint.reduce((sum, [start, end]) => sum + (end - start), 0) / 60;
      const netAvailableHours = Math.max(0, operatingHours - maintenanceHours);

      sportAcc.availableCapacityHours += netAvailableHours * capacityMultiplier;
      totalAvailableCapacity += mixedUnits
        ? netAvailableHours
        : netAvailableHours * capacityMultiplier;

      for (let hour = DEMAND_START_HOUR; hour <= DEMAND_END_HOUR; hour++) {
        const hourStart = hour * 60;
        const hourEnd = (hour + 1) * 60;
        const openInHour = overlapMinutes(openMin, closeMin, hourStart, hourEnd);
        if (openInHour <= 0) continue;
        const maintInHour = mergedMaint.reduce(
          (sum, [start, end]) => sum + overlapMinutes(start, end, hourStart, hourEnd),
          0,
        );
        const availFraction = Math.max(0, openInHour - maintInHour) / 60;
        const hourBucket = hourlyMap.get(hour)!;
        hourBucket.available += mixedUnits ? availFraction : availFraction * capacityMultiplier;
      }
    }
  }

  // 4. Booked capacity hours & active booking counts (CONFIRMED | CHECKED_IN | COMPLETED)
  const overallBookingIds = new Set<string>();
  let totalBookedCapacity = 0;

  for (const slot of input.bookingSlots) {
    if (!ACTIVE_UTILIZATION_STATUSES.has(slot.bookingStatus)) continue;

    overallBookingIds.add(slot.bookingId);
    const dayBucket = dailyMap.get(slot.bookingDate);
    if (dayBucket) dayBucket.bookingIds.add(slot.bookingId);

    const sportAcc = sportAccMap.get(slot.sportId);
    if (sportAcc) sportAcc.bookingIds.add(slot.bookingId);

    const facility = facilityMap.get(slot.facilityId);
    if (!facility || !sportAcc) continue;

    const slotStart = toMinutes(slot.startTime);
    const slotEnd = toMinutes(slot.endTime);
    if (slotEnd <= slotStart) continue;

    const slotHours = (slotEnd - slotStart) / 60;
    const isPool = sportAcc.sport.bookingUnit === BookingUnit.LANE_SESSION;
    const poolCapacity = Math.max(1, facility.maxCapacity);
    const rawBookedCapacity = isPool ? slotHours * slot.quantity : slotHours;

    sportAcc.bookedCapacityHours += rawBookedCapacity;
    totalBookedCapacity += mixedUnits
      ? isPool
        ? rawBookedCapacity / poolCapacity
        : slotHours
      : rawBookedCapacity;

    for (let hour = DEMAND_START_HOUR; hour <= DEMAND_END_HOUR; hour++) {
      const overlapHours = overlapMinutes(slotStart, slotEnd, hour * 60, (hour + 1) * 60) / 60;
      if (overlapHours <= 0) continue;
      const hourRaw = isPool ? overlapHours * slot.quantity : overlapHours;
      const hourBucket = hourlyMap.get(hour)!;
      hourBucket.booked += mixedUnits ? (isPool ? hourRaw / poolCapacity : overlapHours) : hourRaw;
    }
  }

  // 5. Assemble final report structures
  const dailyRevenue = input.dates.map((date) => {
    const bucket = dailyMap.get(date)!;
    return {
      date: bucket.date,
      netRevenue: bucket.netRevenue,
      grossPaid: bucket.grossPaid,
      refundedAmount: bucket.refundedAmount,
      bookingCount: bucket.bookingIds.size,
    };
  });

  const utilizationBySport: SportUtilizationItem[] = Array.from(sportAccMap.values())
    .map((acc) => ({
      sportId: acc.sport.id,
      sportName: acc.sport.name,
      sportSlug: acc.sport.slug,
      bookingUnit: acc.sport.bookingUnit,
      utilizationPercent: utilizationPercentOf(acc.bookedCapacityHours, acc.availableCapacityHours),
      bookedCapacityHours: round2(acc.bookedCapacityHours),
      availableCapacityHours: round2(acc.availableCapacityHours),
      netRevenue: acc.netRevenue,
      bookingCount: acc.bookingIds.size,
    }))
    .sort(
      (a, b) =>
        b.utilizationPercent - a.utilizationPercent ||
        b.netRevenue - a.netRevenue ||
        a.sportName.localeCompare(b.sportName),
    );

  const demandByHour = Array.from(hourlyMap.entries()).map(([hour, bucket]) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    utilizationPercent: utilizationPercentOf(bucket.booked, bucket.available),
    bookedCapacityHours: round2(bucket.booked),
    availableCapacityHours: round2(bucket.available),
  }));

  let peakHour: number | null = null;
  let peakPercent = 0;
  for (const point of demandByHour) {
    if (point.utilizationPercent > peakPercent) {
      peakPercent = point.utilizationPercent;
      peakHour = point.hour;
    }
  }

  let peakFromHour = 17;
  let peakToHour = 21;
  if (peakHour !== null && peakPercent > 0) {
    const threshold = peakPercent * 0.7;
    const peakIndex = demandByHour.findIndex((point) => point.hour === peakHour);
    let left = peakIndex;
    let right = peakIndex;
    while (left > 0 && demandByHour[left - 1].utilizationPercent >= threshold) left--;
    while (
      right < demandByHour.length - 1 &&
      demandByHour[right + 1].utilizationPercent >= threshold
    ) {
      right++;
    }
    peakFromHour = demandByHour[left].hour;
    peakToHour = demandByHour[right].hour + 1;
  }

  const recentPayments = [...input.payments]
    .sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())
    .slice(0, RECENT_PAYMENTS_LIMIT)
    .map((payment) => ({
      id: payment.id,
      bookingId: payment.bookingId,
      bookingCode: payment.bookingCode,
      customerName: payment.customerName,
      sportName: payment.sportName,
      sportSlug: payment.sportSlug,
      facilityName: payment.facilityName,
      type: payment.type,
      method: payment.method,
      amount: payment.amount,
      paidAt: payment.paidAt.toISOString(),
    }));

  return {
    filters: {
      fromDate: input.fromDate,
      toDate: input.toDate,
      days: input.dates.length,
      sportId: input.sportFilter?.id ?? null,
      sportSlug: input.sportFilter?.slug ?? null,
      sportName: input.sportFilter?.name ?? null,
    },
    generatedAt: input.generatedAt.toISOString(),
    summary: {
      netRevenue,
      grossPaid,
      refundedAmount,
      forfeitedDeposits,
      bookingCount: overallBookingIds.size,
      utilizationPercent: utilizationPercentOf(totalBookedCapacity, totalAvailableCapacity),
      bookedCapacityHours: round2(totalBookedCapacity),
      availableCapacityHours: round2(totalAvailableCapacity),
    },
    dailyRevenue,
    utilizationBySport,
    demandByHour,
    peakHours: {
      fromHour: peakFromHour,
      toHour: peakToHour,
      peakHour,
      peakPercent,
    },
    recentPayments,
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildRevenueReportCsv(report: RevenueReport): string {
  const rows: Array<Array<string | number>> = [
    ['PlayZone Sports Complex - Revenue & Utilization Report'],
    ['Period', `${report.filters.fromDate} to ${report.filters.toDate}`],
    ['Sport Filter', report.filters.sportName ?? 'All sports'],
    ['Generated At (UTC)', report.generatedAt],
    [],
    ['SUMMARY'],
    ['Metric', 'Value'],
    ['Net Recognized Revenue (VND)', report.summary.netRevenue],
    ['Gross Paid (VND)', report.summary.grossPaid],
    ['Refunded Amount (VND)', report.summary.refundedAmount],
    ['Forfeited Deposits (VND)', report.summary.forfeitedDeposits],
    ['Bookings (Confirmed / Checked-in / Completed)', report.summary.bookingCount],
    ['Overall Utilization (%)', report.summary.utilizationPercent],
    [],
    ['DAILY REVENUE'],
    ['Date', 'Net Revenue (VND)', 'Gross Paid (VND)', 'Refunded (VND)', 'Bookings'],
    ...report.dailyRevenue.map((day) => [
      day.date,
      day.netRevenue,
      day.grossPaid,
      day.refundedAmount,
      day.bookingCount,
    ]),
    [],
    ['UTILIZATION BY SPORT'],
    [
      'Sport',
      'Booking Unit',
      'Utilization (%)',
      'Booked Capacity Hours',
      'Available Capacity Hours',
      'Net Revenue (VND)',
      'Bookings',
    ],
    ...report.utilizationBySport.map((sport) => [
      sport.sportName,
      sport.bookingUnit,
      sport.utilizationPercent,
      sport.bookedCapacityHours,
      sport.availableCapacityHours,
      sport.netRevenue,
      sport.bookingCount,
    ]),
    [],
    ['DEMAND BY START HOUR'],
    ['Hour', 'Utilization (%)'],
    ...report.demandByHour.map((point) => [point.label, point.utilizationPercent]),
    [],
    ['LATEST PAYMENTS'],
    [
      'Paid At (UTC)',
      'Booking Code',
      'Customer',
      'Sport',
      'Facility',
      'Type',
      'Method',
      'Amount (VND)',
    ],
    ...report.recentPayments.map((payment) => [
      payment.paidAt,
      payment.bookingCode,
      payment.customerName,
      payment.sportName,
      payment.facilityName,
      payment.type,
      payment.method,
      payment.type === PaymentType.REFUND ? -payment.amount : payment.amount,
    ]),
  ];

  const body = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  return `\uFEFF${body}\r\n`;
}

/** Converts Vietnamese diacritics into clean ASCII for PDF standard Helvetica fonts. */
export function toPdfAscii(text: string): string {
  return text
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .trim();
}
