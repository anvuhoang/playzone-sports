import { z } from 'zod';
import { BookingUnit, PaymentMethod, PaymentType } from '../enums';

export interface TopMember {
  id: string;
  fullName: string;
  tier: string | null;
  bookingCount: number;
  spent: number;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const MAX_REPORT_RANGE_DAYS = 366;

function isValidCalendarDate(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const optionalDateString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .regex(DATE_REGEX, 'Date must be in YYYY-MM-DD format')
    .refine(isValidCalendarDate, 'Invalid calendar date')
    .optional(),
);

const optionalTrimmedString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).max(60).optional(),
);

const optionalUuidString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().uuid('Invalid sport identifier').optional(),
);

export const reportExportFormatSchema = z.enum(['csv', 'xlsx', 'pdf'], {
  errorMap: () => ({ message: 'Export format must be csv, xlsx, or pdf' }),
});

export type ReportExportFormat = z.infer<typeof reportExportFormatSchema>;

const revenueReportBaseSchema = z.object({
  fromDate: optionalDateString,
  toDate: optionalDateString,
  sportSlug: optionalTrimmedString,
  sportId: optionalUuidString,
});

function validateDateRange(
  data: { fromDate?: string; toDate?: string },
  ctx: z.RefinementCtx,
): void {
  if (data.fromDate && data.toDate) {
    const startMs = Date.parse(`${data.fromDate}T00:00:00.000Z`);
    const endMs = Date.parse(`${data.toDate}T00:00:00.000Z`);
    if (endMs < startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toDate'],
        message: 'End date must be on or after start date',
      });
      return;
    }
    const daySpan = Math.floor((endMs - startMs) / DAY_MS) + 1;
    if (daySpan > MAX_REPORT_RANGE_DAYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toDate'],
        message: 'Date range cannot exceed 366 days',
      });
    }
  }
}

export const revenueReportQuerySchema = revenueReportBaseSchema.superRefine(validateDateRange);

export const exportRevenueReportQuerySchema = revenueReportBaseSchema
  .extend({
    format: reportExportFormatSchema.default('csv'),
  })
  .superRefine(validateDateRange);

export type RevenueReportQueryDto = z.infer<typeof revenueReportQuerySchema>;
export type ExportRevenueReportQueryDto = z.infer<typeof exportRevenueReportQuerySchema>;

export interface RevenueReportFilters {
  fromDate: string;
  toDate: string;
  days: number;
  sportId: string | null;
  sportSlug: string | null;
  sportName: string | null;
}

export interface RevenueReportSummary {
  netRevenue: number;
  grossPaid: number;
  refundedAmount: number;
  forfeitedDeposits: number;
  bookingCount: number;
  utilizationPercent: number;
  bookedCapacityHours: number;
  availableCapacityHours: number;
}

export interface DailyRevenuePoint {
  date: string;
  netRevenue: number;
  grossPaid: number;
  refundedAmount: number;
  bookingCount: number;
}

export interface SportUtilizationItem {
  sportId: string;
  sportName: string;
  sportSlug: string;
  bookingUnit: BookingUnit;
  utilizationPercent: number;
  bookedCapacityHours: number;
  availableCapacityHours: number;
  netRevenue: number;
  bookingCount: number;
}

export interface HourlyDemandPoint {
  hour: number;
  label: string;
  utilizationPercent: number;
  bookedCapacityHours: number;
  availableCapacityHours: number;
}

export interface ReportPeakHours {
  fromHour: number;
  toHour: number;
  peakHour: number | null;
  peakPercent: number;
}

export interface ReportPaymentItem {
  id: string;
  bookingId: string;
  bookingCode: string;
  customerName: string;
  sportName: string;
  sportSlug: string;
  facilityName: string;
  type: PaymentType;
  method: PaymentMethod;
  amount: number;
  paidAt: string;
}

export interface RevenueReport {
  filters: RevenueReportFilters;
  generatedAt: string;
  summary: RevenueReportSummary;
  dailyRevenue: DailyRevenuePoint[];
  utilizationBySport: SportUtilizationItem[];
  demandByHour: HourlyDemandPoint[];
  peakHours: ReportPeakHours;
  recentPayments: ReportPaymentItem[];
}
